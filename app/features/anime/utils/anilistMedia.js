/** Client AniList enrich for tooltips. Public GraphQL — no key, CORS OK. */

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

/** AniList total-episode label when DB/list has no count. */
export function formatAnilistEpisodeTotal(episodes) {
    const n = Number(episodes)
    if (!Number.isFinite(n) || n <= 0) return null
    return `共${n}集`
}

/** Prefer local count; AniList totals use 共x集; else episode-map size. */
export function resolveEpisodeLabel(episodeCount, anilistEpisodes, episodesMap) {
    const fromAnilist = formatAnilistEpisodeTotal(anilistEpisodes)
    const local = episodeCount != null && episodeCount !== '' ? String(episodeCount) : null
    if (local && !(fromAnilist && Number(local) === Number(anilistEpisodes))) return local
    if (fromAnilist) return fromAnilist
    const n = episodesMap ? Object.keys(episodesMap).length : 0
    return n || null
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
