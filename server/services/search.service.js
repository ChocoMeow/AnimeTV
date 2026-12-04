import * as cheerio from 'cheerio'
import { GAMER_BASE_URL } from '#shared/utils/anime'
import { cfFetch } from '~~/server/lib/anime/cfFetch'
import { mapGamerThemeCards } from '~~/server/lib/anime/gamerListing'
import { searchAnimeMeta } from '~~/server/lib/anime/pgroongaSearch'
import { formatYearMonth } from '#shared/utils/format'

function truncateDescription(text, max = 140) {
    if (!text || typeof text !== 'string') return null
    const s = text.trim()
    if (!s) return null
    if (s.length <= max) return s
    return `${s.slice(0, max).trimEnd()}…`
}

function toResult(row) {
    const scoreRaw = row.score
    const score = scoreRaw != null && Number(scoreRaw) > 0 ? Number(scoreRaw) : null
    return {
        refId: row.source_id,
        title: row.title,
        image: row.thumbnail,
        year: formatYearMonth(row.premiere_date),
        episodes: null,
        views: row.views ?? null,
        description: truncateDescription(row.description),
        score,
    }
}

export async function searchAnimeResults(client, query) {
    if (!query) return { results: [] }

    const [dbData, gamerRes] = await Promise.all([
        searchAnimeMeta(client, query, { limit: 30 }),
        cfFetch(`${GAMER_BASE_URL}search.php?keyword=${encodeURIComponent(query)}`),
    ])

    // RPC does not return description; hydrate snippets for list highlighting
    const sourceIds = dbData.map((row) => row.source_id).filter((id) => id != null)
    let descriptionById = new Map()
    if (sourceIds.length) {
        const { data: descRows } = await client.from('anime_meta').select('source_id, description').in('source_id', sourceIds)
        descriptionById = new Map((descRows || []).map((row) => [String(row.source_id), row.description]))
    }

    const ageRestrictedIds = new Set()
    const gamerList = gamerRes?.html
        ? mapGamerThemeCards(
            cheerio.load(gamerRes.html),
            '.animate-theme-list .theme-list-block .theme-list-main',
            {
                formatYear: (raw) => formatYearMonth(raw),
                ageRestrictedIds,
            },
        ).map((g) => ({ ...g, description: null, score: null }))
        : []

    // Hide DB rows that match gamer 年齡限制版 SNs (often stored earlier without the marker in title).
    const dbResults = dbData
        .filter((row) => !ageRestrictedIds.has(String(row.source_id)))
        .map((row) =>
            toResult({
                ...row,
                description: descriptionById.get(String(row.source_id)) ?? row.description,
            }),
        )
    const dbIds = new Set(dbResults.map((r) => String(r.refId)))

    return {
        results: [
            ...dbResults,
            ...gamerList.filter((g) => !dbIds.has(String(g.refId))),
        ],
    }
}
