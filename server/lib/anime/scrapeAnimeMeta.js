import * as cheerio from 'cheerio'
import {
    GAMER_BASE_URL,
    parsePremiereDate,
    seasonFromPremiereDate,
} from '#shared/utils/anime'
import { DEFAULT_VIDEO_SOURCE, fillFromDefaultProvider } from '~~/server/lib/videoProviders'
import { cfFetch } from '~~/server/lib/anime/cfFetch'
import {
    isAgeRestrictedGamerDetail,
    isMissingGamerAnimePage,
    mapGamerThemeCards,
} from '~~/server/lib/anime/gamerListing'
import { isNumericString, parseViews } from '#shared/utils/format'
import { moduleLogger } from '~~/server/utils/logger'

const scrapeLog = moduleLogger('scrapeAnimeMeta')

export const normalizeUserRating = (userRating) => {
    if (!userRating) return { score: '0.0', votes: 0 }
    const raw = Number(userRating.score ?? 0) || 0
    return {
        score: (Math.round(raw * 10) / 10).toFixed(1),
        votes: Number(String(userRating.count ?? userRating.votes ?? 0).replace(/[^\d]/g, '')) || 0,
    }
}

export async function scrapeAnimeDetailByRefId(refId, { autofill = true } = {}) {
    if (!isNumericString(refId)) throw new Error(`Invalid reference ID: "${refId}"`)

    try {
        const { html } = await cfFetch(`${GAMER_BASE_URL}animeRef.php?sn=${refId}`)
        const $ = cheerio.load(html)
        const get = (sel, attr = null) => {
            const el = $(sel)
            return attr ? el.attr(attr)?.trim() || null : el.text().trim() || null
        }

        if (isMissingGamerAnimePage($)) {
            scrapeLog.info({ refId }, 'ani.gamer sn not found')
            return null
        }

        // Poster alt only (not h1). animeRef→animeVideo: alt omits「年齡限制版」, h1/title keep it.
        const imgAlt = get('.data-file img', 'alt')
        const h1 = $('h1').first().text().replace(/\s+/g, ' ').trim() || null
        const docTitle = $('title').first().text().trim() || null
        const ogTitle = $('meta[property="og:title"]').attr('content')?.trim() || null
        if (!imgAlt) {
            scrapeLog.error({ refId }, 'No title found for refId')
            return null
        }
        if (isAgeRestrictedGamerDetail(imgAlt, h1, docTitle, ogTitle)) {
            scrapeLog.info({ refId, title: imgAlt }, 'Skipping age-restricted listing')
            return null
        }

        const title = imgAlt
        const premiereDate = get('.type-list li:nth-child(1) .content')
        const relatedAnime = mapGamerThemeCards($, '.old_list .anime_slider .theme-list-main')
        const filled = autofill ? await fillFromDefaultProvider(title, premiereDate) : null

        return {
            refId,
            detailId: get('.data .data-intro .link-button', 'href')?.match(/s=(\d+)/)?.[1] || null,
            title,
            englishTitle: filled?.english_title || null,
            anilistId: filled?.anilist_id ?? null,
            description: get('.data .data-intro p'),
            views: get('.anime-title .anime_name .newanime-count span'),
            image: get('.data .data-img', 'data-src'),
            premiereDate,
            director: get('.type-list li:nth-child(2) .content'),
            distributor: get('.type-list li:nth-child(3) .content'),
            productionCompany: get('.type-list li:nth-child(4) .content'),
            tags: $('.type-list .tag-list li').map((_, tag) => $(tag).text().trim()).get(),
            userRating: {
                score: get('.score-overall-number'),
                count: get('.score-overall-people')?.replace('人評價', '') || null,
            },
            relatedAnime,
            videoId: filled?.video_id ?? null,
            season: filled?.season || null,
        }
    } catch (err) {
        scrapeLog.error({ err, refId }, 'Error scraping anime detail')
        return null
    }
}

export function buildAnimeMetaPayload(scraped) {
    const { score, votes } = normalizeUserRating(scraped.userRating)
    const premiere_date = parsePremiereDate(scraped.premiereDate)
    return {
        title: scraped.title,
        english_title: scraped.englishTitle || null,
        anilist_id: scraped.anilistId ?? null,
        description: scraped.description,
        thumbnail: scraped.image,
        premiere_date,
        director: scraped.director,
        distributor: scraped.distributor,
        production_company: scraped.productionCompany,
        tags: scraped.tags || [],
        views: parseViews(scraped.views),
        score,
        votes,
        related_anime_source_ids: (scraped.relatedAnime || []).map((a) => a.refId).filter(Boolean),
        source_id: scraped.refId,
        source_details_id: scraped.detailId,
        video_id: scraped.videoId || null,
        video_source: scraped.videoId ? DEFAULT_VIDEO_SOURCE : null,
        season: scraped.season || seasonFromPremiereDate(premiere_date) || null,
    }
}
