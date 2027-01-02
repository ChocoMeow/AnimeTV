/** Client AniList enrich for tooltips + watch page. Public GraphQL — no key, CORS OK. */

const ANILIST_URL = 'https://graphql.anilist.co'
const MEDIA_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    status
    format
    duration
    episodes
    bannerImage
    coverImage { extraLarge large medium }
    trailer { id site thumbnail }
    nextAiringEpisode {
      episode
      airingAt
      timeUntilAiring
    }
  }
}
`

const cache = new Map()
const inflight = new Map()

const STATUS_META = {
    RELEASING: { label: '連載中', tone: 'releasing' },
    FINISHED: { label: '已完結', tone: 'finished' },
    NOT_YET_RELEASED: { label: '即將上映', tone: 'upcoming' },
    HIATUS: { label: '暫停中', tone: 'hiatus' },
    CANCELLED: { label: '已取消', tone: 'cancelled' },
}

const FORMAT_META = {
    TV: { label: 'TV', icon: 'tv' },
    TV_SHORT: { label: 'TV Short', icon: 'tv' },
    MOVIE: { label: 'Movie', icon: 'theaters' },
    SPECIAL: { label: 'Special', icon: 'auto_awesome' },
    OVA: { label: 'OVA', icon: 'video_library' },
    ONA: { label: 'ONA', icon: 'language' },
    MUSIC: { label: 'Music', icon: 'music_note' },
}

function youtubeTrailerId(trailer) {
    if (!trailer?.id) return null
    const site = String(trailer.site || '').toLowerCase()
    if (site && site !== 'youtube') return null
    return String(trailer.id)
}

/** AniList broadcast status → zh label + tone key for UI. */
export function resolveAnilistStatus(status) {
    return STATUS_META[status] || null
}

/** AniList media format → `{ label, icon }` for UI pills. */
export function resolveAnilistFormat(format) {
    if (!format) return null
    return FORMAT_META[format] || {
        label: String(format).replaceAll('_', ' '),
        icon: 'category',
    }
}

/** Total-episode label (共x集). */
export function formatAnilistEpisodeTotal(episodes) {
    const n = Number(episodes)
    if (!Number.isFinite(n) || n <= 0) return null
    return `共${n}集`
}

/** Pick first available total (local → AniList → episode-map size), then format. */
export function resolveEpisodeLabel(episodeCount, anilistEpisodes, episodesMap) {
    const total = [episodeCount, anilistEpisodes, episodesMap ? Object.keys(episodesMap).length : null]
        .map(Number)
        .find((n) => Number.isFinite(n) && n > 0)
    return formatAnilistEpisodeTotal(total)
}

/** Muted autoplay embed; poster curtain covers load chrome. */
export function youtubeTrailerEmbedUrl(videoId) {
    const id = String(videoId || '')
    if (!id) return null
    const q = new URLSearchParams({
        autoplay: '1', mute: '1', controls: '0', disablekb: '1', fs: '0',
        iv_load_policy: '3', cc_load_policy: '0', rel: '0',
        modestbranding: '1', playsinline: '1', loop: '1', playlist: id,
    })
    return `https://www.youtube.com/embed/${id}?${q}`
}

export async function fetchAnilistMedia(anilistId) {
    const id = Number(anilistId)
    if (!Number.isFinite(id) || id <= 0) return null
    if (cache.has(id)) {
        const hit = cache.get(id)
        // Drop older-session cache entries missing newer enrich fields
        if (hit && 'duration' in hit) return hit
        cache.delete(id)
    }
    if (inflight.has(id)) return inflight.get(id)

    const request = (async () => {
        try {
            const res = await fetch(ANILIST_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ query: MEDIA_QUERY, variables: { id } }),
            })
            if (!res.ok) return null
            const media = (await res.json())?.data?.Media
            if (!media?.id) return null

            const trailerId = youtubeTrailerId(media.trailer)
            const cover = media.coverImage
            const next = media.nextAiringEpisode || null
            const normalized = {
                id: media.id,
                status: media.status || null,
                format: media.format || null,
                duration: media.duration ?? null,
                episodes: media.episodes ?? null,
                bannerImage: media.bannerImage || null,
                coverImage: cover?.extraLarge || cover?.large || cover?.medium || null,
                trailerId,
                trailerThumb: media.trailer?.thumbnail
                    || (trailerId ? `https://i.ytimg.com/vi/${trailerId}/hqdefault.jpg` : null),
                nextAiring: next
                    ? {
                        episode: next.episode ?? null,
                        airingAt: next.airingAt ?? null,
                        timeUntilAiring: next.timeUntilAiring ?? null,
                    }
                    : null,
            }
            cache.set(id, normalized)
            return normalized
        } catch {
            return null
        } finally {
            inflight.delete(id)
        }
    })()

    inflight.set(id, request)
    return request
}

const DETAIL_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    format
    status
    duration
    nextAiringEpisode { episode airingAt timeUntilAiring }
    characters(sort: [ROLE, RELEVANCE], perPage: 12) {
      edges {
        role
        node { id name { full native } image { large medium } siteUrl }
        voiceActors(language: JAPANESE, sort: [RELEVANCE]) {
          id name { full native } image { medium } siteUrl
        }
      }
    }
    staff(sort: [RELEVANCE], perPage: 10) {
      edges {
        role
        node { id name { full native } image { medium } siteUrl }
      }
    }
  }
}
`

const detailCache = new Map()
const detailInflight = new Map()

function personName(name) {
    return String(name?.native || name?.full || '').trim() || null
}

function normalizePerson(node) {
    if (!node?.id) return null
    const name = personName(node.name)
    if (!name) return null
    return {
        id: node.id,
        name,
        image: usablePersonImage(node.image?.large || node.image?.medium),
        siteUrl: node.siteUrl || null,
    }
}

function usablePersonImage(url) {
    const src = String(url || '')
    if (!src || /\/default\.(jpg|png|gif|webp)(\?|$)/i.test(src)) return null
    return src
}

function normalizeAnilistDetail(media) {
    const next = media.nextAiringEpisode || null
    return {
        id: media.id,
        format: media.format || null,
        status: media.status || null,
        duration: media.duration ?? null,
        nextAiring: next
            ? {
                episode: next.episode ?? null,
                airingAt: next.airingAt ?? null,
                timeUntilAiring: next.timeUntilAiring ?? null,
            }
            : null,
        characters: (media.characters?.edges || []).map((edge) => {
            const person = normalizePerson(edge?.node)
            if (!person) return null
            return {
                ...person,
                role: edge.role || null,
                voiceActor: normalizePerson(edge.voiceActors?.[0]),
            }
        }).filter(Boolean),
        staff: (media.staff?.edges || []).map((edge) => {
            const person = normalizePerson(edge?.node)
            if (!person) return null
            return { ...person, role: edge.role || null }
        }).filter(Boolean),
    }
}

/** Watch-page AniList payload for stats, characters, and staff. */
export async function fetchAnilistDetail(anilistId) {
    const id = Number(anilistId)
    if (!Number.isFinite(id) || id <= 0) return null
    if (detailCache.has(id)) return normalizeAnilistDetail(detailCache.get(id))
    if (detailInflight.has(id)) {
        const media = await detailInflight.get(id)
        return media ? normalizeAnilistDetail(media) : null
    }

    const request = (async () => {
        try {
            const res = await fetch(ANILIST_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ query: DETAIL_QUERY, variables: { id } }),
            })
            if (!res.ok) return null
            const media = (await res.json())?.data?.Media
            if (!media?.id) return null
            detailCache.set(id, media)
            return media
        } catch {
            return null
        } finally {
            detailInflight.delete(id)
        }
    })()

    detailInflight.set(id, request)
    const media = await request
    return media ? normalizeAnilistDetail(media) : null
}
