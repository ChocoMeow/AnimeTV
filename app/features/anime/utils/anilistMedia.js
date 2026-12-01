/** Client AniList enrich for tooltips. Public GraphQL — no key, CORS OK. */

const ANILIST_URL = 'https://graphql.anilist.co'

const MEDIA_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    episodes
    genres
    bannerImage
    coverImage { extraLarge large medium }
    title { romaji english }
    trailer { id site thumbnail }
  }
}
`

const cache = new Map()
const inflight = new Map()

function youtubeTrailerId(trailer) {
    if (!trailer?.id) return null
    const site = String(trailer.site || '').toLowerCase()
    if (site && site !== 'youtube') return null
    return String(trailer.id)
}

/** Muted autoplay embed; poster curtain covers load chrome. */
export function youtubeTrailerEmbedUrl(videoId) {
    const id = String(videoId || '')
    if (!id) return null
    const q = new URLSearchParams({
        autoplay: '1',
        mute: '1',
        controls: '0',
        disablekb: '1',
        fs: '0',
        iv_load_policy: '3',
        cc_load_policy: '0',
        rel: '0',
        modestbranding: '1',
        playsinline: '1',
        loop: '1',
        playlist: id,
    })
    return `https://www.youtube.com/embed/${id}?${q}`
}

export async function fetchAnilistMedia(anilistId) {
    const id = Number(anilistId)
    if (!Number.isFinite(id) || id <= 0) return null
    if (cache.has(id)) return cache.get(id)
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
            const normalized = {
                id: media.id,
                episodes: media.episodes ?? null,
                genres: Array.isArray(media.genres) ? media.genres.filter(Boolean) : [],
                bannerImage: media.bannerImage || null,
                coverImage: media.coverImage?.extraLarge || media.coverImage?.large || media.coverImage?.medium || null,
                title: {
                    romaji: media.title?.romaji || null,
                    english: media.title?.english || null,
                },
                trailerId,
                trailerThumb: media.trailer?.thumbnail
                    || (trailerId ? `https://i.ytimg.com/vi/${trailerId}/mqdefault.jpg` : null),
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
