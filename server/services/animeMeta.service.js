import { createError } from 'h3'
import { CUSTOM_SOURCE_ID_MIN } from '#shared/utils/anime'
import { parseTimestamp, parseViews } from '#shared/utils/format'
import { createLoggedError, getRequestLogger, moduleLogger } from '~~/server/utils/logger'
import {
    buildAnimeMetaPayload,
    normalizeUserRating,
    scrapeAnimeDetailByRefId,
} from '~~/server/lib/anime/scrapeAnimeMeta'
import { scrapeAcgDetail } from '~~/server/lib/anime/scrapeAcgDetail'

const log = moduleLogger('anime-detail')
const ONE_MONTH_MS = 1000 * 60 * 60 * 24 * 30
const DESC_MAX = 200
const TITLE_MAX = 70

const isStale = (meta) => {
    const ms = parseTimestamp(meta?.updated_at).getTime()
    return !isNaN(ms) && Date.now() - ms > ONE_MONTH_MS
}

/** Always read anime_meta via service role. */
const fetchMeta = async (serviceClient, sourceId) => {
    const { data } = await serviceClient
        .from('anime_meta')
        .select('*')
        .eq('source_id', sourceId)
        .maybeSingle()
    return data || null
}

/** User client is only for the caller's favorite flag. */
const fetchIsFavorite = async (client, sourceId, userId) => {
    if (!userId) return false
    const { data } = await client
        .from('favorites')
        .select('id')
        .eq('anime_ref_id', sourceId)
        .eq('user_id', userId)
        .maybeSingle()
    return !!data
}

const upsertAnimeMeta = async (serviceClient, payload, { ignoreDuplicates = false } = {}) => {
    const { data, error } = await serviceClient
        .from('anime_meta')
        .upsert(payload, { onConflict: 'source_id', ignoreDuplicates })
        .select('*')
        .maybeSingle()
    if (error) {
        log.error({ err: error }, 'Error upserting anime_meta')
        throw error
    }
    return data
}

// Refreshes volatile stats; related ids = existing row (manual + prior) plus any new ref ids from scrape, never dropping extras
const refreshAnimeStats = async (serviceClient, sourceId, scraped, existingRelatedIds) => {
    const { score, votes } = normalizeUserRating(scraped.userRating)
    const fromDb = Array.isArray(existingRelatedIds) ? existingRelatedIds.filter(Boolean) : []
    const fromScrape = (scraped.relatedAnime || []).map((a) => a.refId).filter(Boolean)
    const related_anime_source_ids = [...new Set([...fromDb, ...fromScrape])]
    const { data, error } = await serviceClient
        .from('anime_meta')
        .update({
            views: parseViews(scraped.views),
            score,
            votes,
            updated_at: new Date().toISOString(),
            related_anime_source_ids,
        })
        .eq('source_id', sourceId)
        .select('*')
        .single()
    if (error) log.error({ err: error, sourceId }, 'Error refreshing anime stats')
    return data
}

// Related from DB; missing ids scraped in background (Bahamut only, max 3 at a time).
const fetchRelatedAnime = async (serviceClient, ids, event) => {
    if (!ids?.length) return []

    const { data } = await serviceClient.from('anime_meta').select('*').in('source_id', ids)
    const found = data || []
    const foundIds = new Set(found.map((a) => String(a.source_id)))
    const missing = ids.filter((id) => !foundIds.has(String(id)))

    if (missing.length) {
        const reqLog = getRequestLogger(event)
        event.waitUntil((async () => {
            for (let i = 0; i < missing.length; i += 3) {
                await Promise.allSettled(missing.slice(i, i + 3).map(async (refId) => {
                    try {
                        const scraped = await scrapeAnimeDetailByRefId(refId, { autofill: false })
                        // ignoreDuplicates: never overwrite an existing row with null video/anilist fields
                        if (scraped) {
                            await upsertAnimeMeta(serviceClient, buildAnimeMetaPayload(scraped), {
                                ignoreDuplicates: true,
                            })
                        }
                    } catch (err) {
                        if (!err.code?.includes('23505') && !err.message?.includes('duplicate')) {
                            reqLog.error({ err, refId }, 'Background scrape failed for related anime')
                        }
                    }
                }))
            }
        })())
    }

    return found
}

const buildAnimeResponse = (meta, relatedAnime, isFavorite) => ({
    refId: meta.source_id,
    detailId: meta.source_details_id,
    title: meta.title,
    anilistId: meta.anilist_id != null ? Number(meta.anilist_id) : null,
    description: meta.description,
    views: meta.views,
    image: meta.thumbnail,
    premiereDate: meta.premiere_date,
    director: meta.director,
    distributor: meta.distributor,
    productionCompany: meta.production_company,
    tags: meta.tags || [],
    userRating: normalizeUserRating({ score: meta.score, votes: meta.votes }),
    relatedAnime: [...relatedAnime]
        .sort((a, b) => String(b.premiere_date || '').localeCompare(a.premiere_date || ''))
        .map((a) => ({
            refId: a.source_id,
            title: a.title,
            image: a.thumbnail,
            premiereDate: a.premiere_date || null,
            views: a.views,
            score: a.score != null && Number(a.score) > 0 ? Number(a.score) : null,
        })),
    videoId: meta.video_id,
    season: meta.season,
    isFavorite,
})

export async function getAnimeDetail(event, { client, serviceClient, refId, userId, withRelated }) {
    const reqLog = getRequestLogger(event)

    // Meta via service role; favorite via user client (auth only).
    let [meta, isFavorite] = await Promise.all([
        fetchMeta(serviceClient, refId),
        fetchIsFavorite(client, refId, userId),
    ])

    if (!meta) {
        // Scrape returns null for missing SNs and 年齡限制版 — never invent a row.
        const scraped = await scrapeAnimeDetailByRefId(refId)
        if (!scraped) throw createError({ statusCode: 404, statusMessage: 'Anime not found' })
        meta = await upsertAnimeMeta(serviceClient, buildAnimeMetaPayload(scraped))
    } else if (isStale(meta) && Number(meta.source_id) < CUSTOM_SOURCE_ID_MIN) {
        event.waitUntil(
            scrapeAnimeDetailByRefId(refId, { autofill: false })
                .then((scraped) => scraped && refreshAnimeStats(serviceClient, refId, scraped, meta.related_anime_source_ids))
                .catch((err) => reqLog.error({ err, refId }, 'Background refresh failed'))
        )
    }

    const relatedAnime = withRelated
        ? await fetchRelatedAnime(serviceClient, meta.related_anime_source_ids, event)
        : []

    return buildAnimeResponse(meta, relatedAnime, isFavorite)
}

export async function getAnimeWiki(refId) {
    const scraped = await scrapeAcgDetail(refId, { includeWiki: true })
    if (!scraped) {
        throw createError({ statusCode: 404, statusMessage: 'Anime not found' })
    }
    return { wikiContentHtml: scraped.wikiContentHtml }
}

export async function getPublicAnimeSeo(event, client, refId) {
    const { data, error } = await client
        .from('anime_meta')
        .select('title, description, thumbnail, views, score, premiere_date, tags')
        .eq('source_id', refId)
        .maybeSingle()

    if (error) {
        throw createLoggedError(event, {
            statusCode: 500,
            statusMessage: 'Failed to load anime',
            err: error,
            context: { module: 'public-anime-seo' },
        })
    }
    if (!data) throw createError({ statusCode: 404, statusMessage: 'Anime not found' })

    return {
        title: data.title?.slice(0, TITLE_MAX) ?? '',
        description: data.description?.slice(0, DESC_MAX) ?? '',
        image: data.thumbnail ?? null,
        views: data.views ?? 0,
        score: Number(data.score) > 0 ? Number(data.score).toFixed(1) : 0,
        premiereDate: data.premiere_date ?? null,
        tags: Array.isArray(data.tags) ? data.tags.filter(Boolean).slice(0, 3) : [],
    }
}
