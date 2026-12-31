import * as cheerio from "cheerio"
import { CHINESE_WEEKDAY_MAP, CUSTOM_SOURCE_ID_MIN, GAMER_BASE_URL, isUsableGamerListing } from "#shared/utils/anime"
import { cfFetch } from "~~/server/lib/anime/cfFetch"
import { isGamerCardAgeRestricted, mapGamerThemeCards } from "~~/server/lib/anime/gamerListing"
import { formatYearMonth } from "#shared/utils/format"

/** Server-only in-memory home catalog cache. */
let ANIME_CACHE = {
    timestamp: 0,
    data: null,
}

const TWO_HOURS = 1000 * 60 * 60 * 2
const CONTINUE_WATCHING_TITLE = "繼續觀看"
const SUGGESTIONS_TITLE = "你可能會喜歡的動畫"

const SPOTLIGHT_CANDIDATE_LIMIT = 50
const SPOTLIGHT_RESULT_LIMIT = 5
const SUGGESTION_HISTORY_LIMIT = 200
const SUGGESTION_TAG_LIMIT = 8
const SUGGESTION_RESULT_LIMIT = 18

const WELCOME_ROW_LIMIT = 60
const WELCOME_SPOTLIGHT_LIMIT = 5
const WELCOME_BROWSE_LIMIT = 12
const WELCOME_POSTER_LIMIT = 40

const THEME_SELECTOR = [
    "#blockHotAnime.animate-theme-list",
    "#blockAnimeNewArrive.animate-theme-list",
    '[id^="blockAnimeNewArrive-"].animate-theme-list',
].join(", ")

const ITEM_SELECTOR = [
    ".theme-list-block", ".theme-list .theme-list-block",
    ".theme-item", ".theme-list-item",
    ".theme-list a", ".theme-list-block a",
].join(", ")

// Spotlight's "top 50 recent anime" query is identical for every visitor —
// only the per-user watched-filter differs — so it gets its own cache
// instead of being re-run on every request.
const SPOTLIGHT_CACHE = { data: null, timestamp: 0 }

const text = ($, el, sel) => $(el).find(sel).text().trim() || null
const attr = ($, el, sel, a) => $(el).find(sel).attr(a)?.trim() || null

// Walk up the tree to check ancestor relationship
function isAncestor(ancestor, node) {
    for (let n = node?.parent; n; n = n.parent)
        if (n === ancestor) return true
    return false
}

const leafOnly = nodes => nodes.filter(el => !nodes.some(other => other !== el && isAncestor(el, other)))

function extractDateLabel($, $el) {
    const fns = [
        () => $el.find(".anime-date-info").first().text(),
        () => $el.children(".anime-date-info").first().text(),
        () => $el.find(".anime-date-info-block-arrow").first().text(),
        () => $el.find(".anime-date-info-block-rectangle").first().text(),
        () => $el.nextAll(".anime-date-info").first().text(),
        () => $el.parent().find(".anime-date-info").first().text(),
    ]
    for (const fn of fns) {
        const t = fn()?.trim()
        if (t) return t
    }
    return ""
}

function resolveDayCode(dateLabel, $el) {
    const m = dateLabel.match(/(\d{1,2}\s*\/\s*\d{1,2})(?:\s*[\uFF08(]\s*([一二三四五六日])\s*[\uFF09)])?/)
    if (m?.[2] && CHINESE_WEEKDAY_MAP[m[2]]) return CHINESE_WEEKDAY_MAP[m[2]]
    return $el.attr("data-date-code") ? String($el.attr("data-date-code")) : null
}

function scrapeAnimeBlocks($) {
    const items = []
    $(".newanime-date-area").each((_, el) => {
        const $el = $(el)
        const dayCode = resolveDayCode(extractDateLabel($, $el), $el)
        const refId = $el.attr("data-animesn") || null
        const title = text($, el, ".anime-name")
        const thumbnail = attr($, el, ".anime-blocker img", "data-src") || attr($, el, ".anime-blocker img", "src")
        if (!dayCode || !thumbnail || !isUsableGamerListing({ refId, title, ageRestricted: isGamerCardAgeRestricted($, el) })) return
        items.push({ refId, title, episode: text($, el, ".anime-episode p"), thumbnail, dayCode })
    })
    return items
}

function scrapeThemes($) {
    const allRawItems = []
    const themeRanges = []

    $(THEME_SELECTOR).each((i, el) => {
        const $el = $(el)
        const themeTitle = $el.find(".theme-title").text().trim() || $el.attr("id") || `unknown-${i}`

        let $items = $el.find(ITEM_SELECTOR)
        if (!$items.length) $items = $el.nextAll().find(ITEM_SELECTOR)
        if (!$items.length) $items = $el.parent().find(ITEM_SELECTOR)

        const rawList = mapGamerThemeCards($, null, { nodes: leafOnly($items.toArray()) })
        if (!rawList.length) return

        themeRanges.push({ themeTitle, start: allRawItems.length, count: rawList.length })
        allRawItems.push(...rawList)
    })

    return { allRawItems, themeRanges }
}

/** Parses the raw Gamer homepage HTML into the byDay / themes cache shape. */
function parseAnimePage(html, fetchedAt) {
    const $ = cheerio.load(html)
    const blockItems = scrapeAnimeBlocks($)
    const { allRawItems: themeRawItems, themeRanges } = scrapeThemes($)
    const allRaw = [...blockItems, ...themeRawItems]

    if (!allRaw.length) return { byDay: {}, themes: {}, fetchedAt }

    const blockCount = blockItems.length

    const byDay = {}
    for (let i = 0; i < blockCount; i++) {
        const item = allRaw[i]
        if (!item?.dayCode) continue
        const { dayCode, ...rest } = item
        ;(byDay[dayCode] ??= []).push(rest)
    }

    const themes = {}
    for (const { themeTitle, start, count } of themeRanges)
        themes[themeTitle] = allRaw.slice(blockCount + start, blockCount + start + count)

    return { byDay, themes, fetchedAt }
}

async function getContinueWatching(client, userId) {
    if (!userId) return []

    const { data, error } = await client
        .from("watch_history_latest_updates")
        .select(`anime_ref_id, episode_number, progress_percentage, updated_at, anime_meta!anime_ref_id(title, thumbnail, premiere_date, views)`)
        .eq("user_id", userId)
        .lt("progress_percentage", 90)
        .order("updated_at", { ascending: false })
        .limit(6)

    if (error) return []

    const seen = new Set()
    return data
        .filter(row => !seen.has(row.anime_ref_id) && seen.add(row.anime_ref_id))
        .map(row => {
            const meta = row.anime_meta
            const premiereDate = meta?.premiere_date?.split("-")
            return {
                refId: row.anime_ref_id,
                title: meta?.title || '',
                image: meta?.thumbnail || '',
                episodes: row.episode_number != null ? `第 ${row.episode_number} 集` : null,
                year: premiereDate ? `${premiereDate[0]}/${premiereDate[1]}` : null,
                views: meta?.views ?? null,
                progress_percentage: row.progress_percentage,
            }
        })
}

async function getSuggestions(client, userId) {
    if (!userId) return []

    const { data: history } = await client
        .from("watch_history_latest_updates")
        .select("anime_ref_id, anime_meta!anime_ref_id(tags)")
        .eq("user_id", userId)
        .limit(SUGGESTION_HISTORY_LIMIT)

    if (!history?.length) return []

    const watchedSet = new Set(history.map(r => r.anime_ref_id))

    // Count tag frequency across watched anime
    const tagCounts = new Map()
    for (const { anime_meta } of history)
        for (const tag of Array.isArray(anime_meta?.tags) ? anime_meta.tags : []) {
            const t = String(tag).trim()
            if (t) tagCounts.set(t, (tagCounts.get(t) || 0) + 1)
        }

    const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, SUGGESTION_TAG_LIMIT).map(([tag]) => tag)
    if (!topTags.length) return []

    // Only fetch anime that share at least one top tag, excluding watched, pre-sorted by views/score
    let query = client
        .from("anime_meta")
        .select("source_id, title, thumbnail, premiere_date, views, tags")
        .overlaps("tags", topTags)
        .not("video_id", "is", null)
        .order("views", { ascending: false })
        .order("score", { ascending: false })
        .limit(SUGGESTION_RESULT_LIMIT)

    if (watchedSet.size) query = query.not("source_id", "in", `(${[...watchedSet].join(",")})`)

    const { data: candidates } = await query

    return (candidates || [])
        .map(row => {
            const rowTags = new Set(row.tags?.map(String) ?? [])
            return { ...row, _score: topTags.filter(t => rowTags.has(t)).length }
        })
        .sort((a, b) => b._score - a._score || b.views - a.views)
        .map(({ source_id, title, thumbnail, premiere_date, views }) => ({
            refId: source_id, title, image: thumbnail,
            year: premiere_date ? `${premiere_date.split("-")[0]}/${premiere_date.split("-")[1]}` : null,
            episodes: null, views: views ?? null,
        }))
}

/** Top-50 recent/popular anime — identical for every visitor, so it's cached independently. */
async function getSpotlightCandidates(client) {
    const now = Date.now()
    if (SPOTLIGHT_CACHE.data && now - SPOTLIGHT_CACHE.timestamp < TWO_HOURS)
        return SPOTLIGHT_CACHE.data

    const end = new Date()
    const start = new Date()
    start.setMonth(start.getMonth() - 3)
    const toDate = d => d.toISOString().slice(0, 10)

    const { data, error } = await client
        .from("anime_meta")
        .select("source_id, title, thumbnail")
        .not("video_id", "is", null)
        .gte("premiere_date", toDate(start))
        .lte("premiere_date", toDate(end))
        .order("views", { ascending: false })
        .order("score", { ascending: false })
        .limit(SPOTLIGHT_CANDIDATE_LIMIT)

    if (error || !data?.length) return SPOTLIGHT_CACHE.data || []

    SPOTLIGHT_CACHE.data = data
    SPOTLIGHT_CACHE.timestamp = now
    return data
}

async function getSpotlight(client, userId) {
    const candidates = await getSpotlightCandidates(client)
    if (!candidates.length) return []

    let watchedIds = null
    if (userId) {
        const { data: watched } = await client
            .from("watch_history_latest_updates")
            .select("anime_ref_id")
            .eq("user_id", userId)
            .in("anime_ref_id", candidates.map(c => c.source_id))
        watchedIds = new Set(watched?.map(w => w.anime_ref_id))
    }

    const result = []
    for (const row of candidates) {
        if (watchedIds?.has(row.source_id)) continue
        result.push({ refId: String(row.source_id), title: row.title, image: row.thumbnail })
        if (result.length === SPOTLIGHT_RESULT_LIMIT) break
    }
    return result
}

async function getUserThemes(client, userId) {
    if (!userId) return {}

    const [continueWatching, suggestions] = await Promise.allSettled([
        getContinueWatching(client, userId),
        getSuggestions(client, userId),
    ])

    const out = {}
    if (continueWatching.status === "fulfilled" && continueWatching.value.length)
        out[CONTINUE_WATCHING_TITLE] = continueWatching.value
    if (suggestions.status === "fulfilled" && suggestions.value.length)
        out[SUGGESTIONS_TITLE] = suggestions.value
    return out
}

export async function getAnimeHome(client, userId) {
    const now = Date.now()
    const fetchedAt = new Date(now).toISOString()
    const empty = { byDay: {}, themes: {}, fetchedAt }

    // Kick off user-specific data immediately — it doesn't depend on the
    // page scrape, so there's no reason to wait for that to finish first.
    const userDataPromise = Promise.allSettled([
        getUserThemes(client, userId),
        getSpotlight(client, userId),
    ])

    let base
    if (ANIME_CACHE.data && now - ANIME_CACHE.timestamp < TWO_HOURS) {
        base = ANIME_CACHE.data
    } else {
        const pageResult = await cfFetch(GAMER_BASE_URL)
        base = pageResult?.html ? parseAnimePage(pageResult.html, fetchedAt) : (ANIME_CACHE.data || empty)
        ANIME_CACHE.timestamp = now
        ANIME_CACHE.data = base
    }

    const [userThemesResult, spotlightResult] = await userDataPromise
    const userThemes = userThemesResult.status === "fulfilled" ? userThemesResult.value : {}
    const spotlight = spotlightResult.status === "fulfilled" ? spotlightResult.value : []

    return { ...base, themes: { ...userThemes, ...base.themes }, spotlight }
}

async function fetchManualAnime(client, { page, tags, sort }) {
    const pageNum = Math.max(1, Number(page) || 1)
    const from = (pageNum - 1) * 30
    const cleanTags = tags.filter(Boolean)

    let dbQuery = client
        .from("anime_meta")
        .select("source_id, title, thumbnail, premiere_date, views", { count: "exact" })
        .gte("source_id", CUSTOM_SOURCE_ID_MIN)

    if (cleanTags.length) dbQuery = dbQuery.overlaps("tags", cleanTags)

    dbQuery = (sort === "2"
        ? dbQuery.order("views", { ascending: false, nullsFirst: false })
        : dbQuery.order("premiere_date", { ascending: false, nullsFirst: false })
    ).range(from, from + 29)

    const { data, error, count } = await dbQuery
    if (error) throw error

    return {
        results: (data || []).map((row) => ({
            refId: String(row.source_id),
            image: row.thumbnail,
            title: row.title,
            year: formatYearMonth(row.premiere_date),
            episodes: null,
            views: row.views ?? null,
        })),
        totalPage: String(Math.max(1, Math.ceil((count || 0) / 30))),
    }
}

export async function getAnimeList(client, { page, tags, categories, sort, category }) {
    if (category === "自訂作品") {
        return fetchManualAnime(client, { page, tags, sort })
    }

    const params = new URLSearchParams({ page })
    if (tags.length) params.set("tags", tags.join(","))
    if (categories.length) params.set("c", categories.join(","))
    if (sort) params.set("sort", sort)

    const url = `${GAMER_BASE_URL}animeList.php?${params.toString()}`
    const { html } = await cfFetch(url)
    const $ = cheerio.load(html)
    const animeList = mapGamerThemeCards($, ".theme-list-block .theme-list-main")
    const totalPage = $(".page_number a:last-child").text().trim() || "1"

    return { results: animeList, totalPage }
}

/** Map JS weekday (0=Sun) to app day codes used on the home schedule. */
function premiereToDayCode(premiereDate) {
    if (!premiereDate) return null
    const d = new Date(premiereDate)
    if (!Number.isFinite(d.getTime())) return null
    const map = { 0: "7", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6" }
    return map[d.getDay()] ?? null
}

const ANILIST_GRAPHQL_URL = "https://graphql.anilist.co"
const ANILIST_BATCH_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: ANIME, isAdult: false) {
      id
      bannerImage
      coverImage { extraLarge large }
      duration
      episodes
      format
      averageScore
      studios(isMain: true) { nodes { name } }
    }
  }
}
`

const WELCOME_ACTION_TAGS = new Set(["動作", "冒險", "奇幻", "異世界", "科幻", "超能力", "魔法", "機甲", "懸疑", "黑暗"])
const WELCOME_DAILY_TAGS = new Set(["校園", "戀愛", "喜劇", "青春", "溫馨", "悠閒", "感人", "勵志", "音樂", "料理", "親情", "職場"])

async function queryAnilistMedia(query, variables) {
    try {
        const res = await fetch(ANILIST_GRAPHQL_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(variables ? { query, variables } : { query }),
            signal: AbortSignal.timeout(5000),
        })
        if (!res.ok) return []
        return (await res.json())?.data?.Page?.media ?? []
    } catch {
        return []
    }
}

async function fetchAnilistBatch(ids) {
    const cleanIds = [...new Set(ids.map(Number).filter((n) => Number.isFinite(n) && n > 0))].slice(0, 50)
    if (!cleanIds.length) return new Map()
    const mediaList = await queryAnilistMedia(ANILIST_BATCH_QUERY, { ids: cleanIds })
    return new Map(mediaList.map((m) => [m.id, m]))
}

function mapWelcomeRow(row, anilistMap) {
    const al = row.anilist_id ? anilistMap?.get(Number(row.anilist_id)) : null
    const dbScore = Number(row.score)
    const score = Number.isFinite(dbScore) && dbScore > 0
        ? dbScore.toFixed(1)
        : (al?.averageScore ? (al.averageScore / 20).toFixed(1) : null)
    const cover = al?.coverImage?.extraLarge || al?.coverImage?.large || row.thumbnail

    return {
        refId: String(row.source_id),
        title: row.title,
        englishTitle: row.english_title || null,
        image: cover,
        thumbnail: row.thumbnail,
        banner: al?.bannerImage || null,
        year: formatYearMonth(row.premiere_date),
        premiereYear: row.premiere_date ? String(row.premiere_date).slice(0, 4) : null,
        premiereDate: row.premiere_date || null,
        views: row.views ?? null,
        score,
        tags: Array.isArray(row.tags) ? row.tags.filter(Boolean).slice(0, 4) : [],
        studio: row.production_company || al?.studios?.nodes?.[0]?.name || null,
        duration: al?.duration ?? null,
        episodes: al?.episodes ?? null,
        format: al?.format || null,
        anilistId: row.anilist_id ?? null,
    }
}

function pickUnique(primary, fallback, limit) {
    const out = []
    const seen = new Set()
    for (const item of [...primary, ...fallback]) {
        if (!item?.refId || seen.has(item.refId)) continue
        seen.add(item.refId)
        out.push(item)
        if (out.length >= limit) break
    }
    return out
}

const ANILIST_TRENDING_QUERY = `
query {
  Page(page: 1, perPage: 20) {
    media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
      id
      title { native romaji english }
      bannerImage
      coverImage { extraLarge large }
      duration
      episodes
      format
      averageScore
      seasonYear
      genres
      studios(isMain: true) { nodes { name } }
    }
  }
}
`

const ANILIST_GENRE_ZH = {
    Action: "動作",
    Adventure: "冒險",
    Comedy: "喜劇",
    Drama: "劇情",
    Fantasy: "奇幻",
    Music: "音樂",
    Mystery: "懸疑",
    Romance: "戀愛",
    "Sci-Fi": "科幻",
    "Slice of Life": "日常",
    Sports: "運動",
    Supernatural: "超能力",
    Thriller: "推理",
}

export async function fetchAnilistWelcomeFallback() {
    const mediaList = await queryAnilistMedia(ANILIST_TRENDING_QUERY)
    if (!mediaList.length) return null

    const mapped = mediaList.map((m) => ({
        refId: null,
        title: m.title?.native || m.title?.romaji || m.title?.english || "Anime",
        englishTitle: m.title?.english || m.title?.romaji || null,
        image: m.coverImage?.extraLarge || m.coverImage?.large || null,
        thumbnail: m.coverImage?.large || m.coverImage?.extraLarge || null,
        banner: m.bannerImage || null,
        year: m.seasonYear ? String(m.seasonYear) : null,
        premiereYear: m.seasonYear ? String(m.seasonYear) : null,
        premiereDate: null,
        views: null,
        score: m.averageScore ? (m.averageScore / 20).toFixed(1) : null,
        tags: (m.genres || []).map((g) => ANILIST_GENRE_ZH[g] || g).slice(0, 4),
        studio: m.studios?.nodes?.[0]?.name || null,
        duration: m.duration ?? null,
        episodes: m.episodes ?? null,
        format: m.format || null,
        anilistId: m.id,
    }))

    const withBanner = mapped.filter((m) => Boolean(m.banner))
    const action = mapped.filter((m) => m.tags.some((t) => WELCOME_ACTION_TAGS.has(t)))
    const daily = mapped.filter((m) => m.tags.some((t) => WELCOME_DAILY_TAGS.has(t) || t === "日常"))

    return {
        spotlight: mapped.slice(0, WELCOME_SPOTLIGHT_LIMIT),
        byDay: {},
        browse: mapped.slice(0, WELCOME_BROWSE_LIMIT),
        posters: mapped.map((m) => m.thumbnail).filter(Boolean),
        heroSlides: (withBanner.length >= 3 ? withBanner : mapped).slice(0, 7),
        tastePicks: mapped.slice(0, 7),
        popularTabs: [
            { id: "popular", label: "人氣排行", items: mapped.slice(0, 10) },
            { id: "recent", label: "近期新番", items: [...mapped].reverse().slice(0, 10) },
            { id: "action", label: "奇幻動作", items: (action.length >= 6 ? action : mapped).slice(0, 10) },
            { id: "daily", label: "校園日常", items: (daily.length >= 6 ? daily : mapped).slice(0, 10) },
        ],
    }
}

export async function getWelcomePreview(client) {
    const columns = "source_id, title, english_title, anilist_id, thumbnail, premiere_date, views, score, tags, production_company"

    const [popularRes, recentRes] = await Promise.all([
        client
            .from("anime_meta")
            .select(columns)
            .not("thumbnail", "is", null)
            .not("video_id", "is", null)
            .order("views", { ascending: false, nullsFirst: false })
            .order("premiere_date", { ascending: false, nullsFirst: false })
            .limit(WELCOME_ROW_LIMIT),
        client
            .from("anime_meta")
            .select(columns)
            .not("thumbnail", "is", null)
            .not("video_id", "is", null)
            .not("premiere_date", "is", null)
            .order("premiere_date", { ascending: false, nullsFirst: false })
            .order("views", { ascending: false, nullsFirst: false })
            .limit(36),
    ])

    if (popularRes.error) throw popularRes.error

    const rowMap = new Map()
    for (const row of [...(popularRes.data ?? []), ...(recentRes.data ?? [])]) {
        if (!isUsableGamerListing({ refId: row.source_id, title: row.title })) continue
        if (!rowMap.has(row.source_id)) rowMap.set(row.source_id, row)
    }

    const popularRows = (popularRes.data ?? []).filter((r) => rowMap.has(r.source_id))
    const recentRows = (recentRes.data ?? []).filter((r) => rowMap.has(r.source_id))
    const allRows = [...rowMap.values()]

    if (allRows.length < 3) {
        const fallback = await fetchAnilistWelcomeFallback()
        if (fallback) return fallback
    }

    // Prioritize AniList enrichment for top popular + recent entries (single batched request)
    const anilistIds = [...popularRows.slice(0, 35), ...recentRows.slice(0, 20)]
        .map((r) => r.anilist_id)
        .filter(Boolean)
    const anilistMap = await fetchAnilistBatch(anilistIds)

    const mappedPopular = popularRows.map((r) => mapWelcomeRow(r, anilistMap))
    const mappedRecent = recentRows.map((r) => mapWelcomeRow(r, anilistMap))
    const mappedAll = allRows.map((r) => mapWelcomeRow(r, anilistMap))

    const spotlight = mappedPopular.slice(0, WELCOME_SPOTLIGHT_LIMIT)
    const browse = mappedPopular.slice(0, WELCOME_BROWSE_LIMIT)
    const posters = popularRows
        .map((row) => row.thumbnail)
        .filter((url) => typeof url === "string" && /^https?:\/\//.test(url))
        .slice(0, WELCOME_POSTER_LIMIT)

    const byDay = {}
    for (let i = 0; i < popularRows.length; i++) {
        const dayCode = premiereToDayCode(popularRows[i].premiere_date)
        if (!dayCode) continue
        ;(byDay[dayCode] ??= []).push(mappedPopular[i])
    }

    // Hero carousel: prefer titles with AniList widescreen banners for cinema framing
    const withBanner = mappedPopular.filter((item) => Boolean(item.banner))
    const recentWithBanner = mappedRecent.filter((item) => Boolean(item.banner))
    const heroSlides = pickUnique([...recentWithBanner.slice(0, 3), ...withBanner], mappedPopular, 7)

    // "Your taste" 3D coverflow: high-rated portrait covers (distinct mix from hero if possible)
    const topRated = [...mappedAll]
        .filter((item) => item.image)
        .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || (b.views || 0) - (a.views || 0))
    const heroSet = new Set(heroSlides.slice(0, 2).map((i) => i.refId))
    const tastePicks = pickUnique(
        topRated.filter((i) => !heroSet.has(i.refId)),
        topRated,
        7,
    )

    // "Popular shows" 2-row staggered grid tabs
    const actionFantasy = mappedAll.filter((i) => i.tags.some((t) => WELCOME_ACTION_TAGS.has(t)))
    const dailyRomance = mappedAll.filter((i) => i.tags.some((t) => WELCOME_DAILY_TAGS.has(t)))
    const sortBannerFirst = (list) => [...list].sort((a, b) => Number(Boolean(b.banner)) - Number(Boolean(a.banner)))

    const popularTabs = [
        { id: "popular", label: "人氣排行", items: pickUnique(sortBannerFirst(mappedPopular), mappedAll, 10) },
        { id: "recent", label: "近期新番", items: pickUnique(mappedRecent, mappedPopular, 10) },
        { id: "action", label: "奇幻動作", items: pickUnique(sortBannerFirst(actionFantasy), mappedPopular, 10) },
        { id: "daily", label: "校園日常", items: pickUnique(sortBannerFirst(dailyRomance), mappedPopular, 10) },
    ]

    return {
        spotlight,
        byDay,
        browse,
        posters,
        heroSlides,
        tastePicks,
        popularTabs,
    }
}
