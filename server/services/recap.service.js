import { parseTimestamp } from '#shared/utils/format'
import {
    RECAP_THEMES,
    formatRecapWatchTime,
    getRecapThemeById,
    getRecapWindowStatus,
    resolveSafeTimeZone,
} from '#shared/utils/recap'

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const WEEKDAY_LABELS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']

const TIME_BANDS = [
    { max: 4, id: 'late-night', label: '深夜不睡檔', caption: '半夜還在點下一集，明天真的不用早起嗎？' },
    { max: 10, id: 'early-bird', label: '早鳥追番派', caption: '別人還在賴床，你已經配早餐看完一集了。' },
    { max: 16, id: 'afternoon', label: '午後偷閒場', caption: '把下午的零碎時光都留給動畫，配飲料剛剛好。' },
    { max: 21, id: 'prime-time', label: '黃金下班檔', caption: '忙完一整天準時報到，打開 AnimeTV 才算真正下班。' },
    { max: 23, id: 'midnight-owl', label: '睡前加映組', caption: '「看完這集就睡」——今年說過最多次的善意謊言。' },
]

function makeFormatters(tz) {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz })
    const hour = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hour12: false })
    const wday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' })
    return {
        dateKey: (d) => date.format(d),
        hour: (d) => Number(hour.format(d)) % 24,
        weekday: (d) => ((WEEKDAY_MAP[wday.format(d)] ?? 0) + 6) % 7, // Mon=0..Sun=6
    }
}

function buildTicketCode(userId, year, count) {
    let h = 2166136261
    for (const ch of `${userId}:${year}:${count}`) {
        h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    }
    h >>>= 0
    const bars = Array.from({ length: 28 }, () => {
        h = (Math.imul(h || 13579, 1664525) + 1013904223) >>> 0
        return (h % 3) + 1
    })
    return { serial: `AT-${year}-${String((h % 9000) + 1000)}`, bars }
}

function computeLongestStreak(dayKeys) {
    const sorted = [...new Set(dayKeys)].sort()
    let best = sorted.length ? 1 : 0
    let run = 1
    for (let i = 1; i < sorted.length; i++) {
        const diff = Math.round((new Date(`${sorted[i]}T12:00:00Z`) - new Date(`${sorted[i - 1]}T12:00:00Z`)) / 86_400_000)
        run = diff === 1 ? run + 1 : 1
        if (run > best) best = run
    }
    return best
}

function resolveTheme(tagSeconds, topAnimeTags) {
    const entries = [...tagSeconds.entries()].sort((a, b) => b[1] - a[1])
    const total = entries.reduce((sum, [, s]) => sum + s, 0)
    if (!entries.length || !total) return getRecapThemeById('monochrome')

    let entropy = 0
    for (const [, s] of entries) {
        const p = s / total
        if (p > 0) entropy -= p * Math.log2(p)
    }
    const normalizedEntropy = entries.length > 1 ? entropy / Math.log2(entries.length) : 0
    if (entries.length >= 5 && normalizedEntropy >= 0.88 && entries[0][1] / total < 0.2) {
        return getRecapThemeById('monochrome')
    }

    let bestId = 'monochrome'
    let bestScore = 0
    for (const theme of Object.values(RECAP_THEMES)) {
        if (!theme.tags.length) continue
        let score = theme.tags.reduce((acc, t) => acc + (tagSeconds.get(t) || 0), 0)
        for (const t of topAnimeTags || []) {
            if (theme.tags.includes(t)) score += total * 0.06
        }
        if (score > bestScore) {
            bestScore = score
            bestId = theme.id
        }
    }
    return getRecapThemeById(bestId)
}

function buildViewerProfile(ctx) {
    const {
        timeBand, totalWatchSeconds, uniqueAnimeCount, completedAnimeCount, averageProgressPercent,
        longestStreakDays, weekendSharePercent, topAnime, topGenre, topStudio, oldestClassic, peakWeekdayLabel,
    } = ctx

    const rules = [
        [longestStreakDays >= 10, '連播馬拉松王', 'BINGE CHAMPION', `最長連看 ${longestStreakDays} 天沒停過，一旦入坑就完全剎不住車。`],
        [topAnime?.sharePercent >= 38, '本命死忠粉', 'SUPER FAN', `今年有 ${topAnime?.sharePercent}% 的時間都獻給了《${topAnime?.title}》，根本住裡面了吧！`],
        [averageProgressPercent >= 85 && completedAnimeCount >= 2, '片尾守門員', 'NO-SKIP CREW', `集均進度高達 ${averageProgressPercent}%，片尾曲跟下集預告都捨不得按掉。`],
        [uniqueAnimeCount >= 18, '全季制霸玩家', 'SEASON HUNTER', `今年一口氣掃過 ${uniqueAnimeCount} 部作品，新番話題幾乎沒漏掉！`],
        [timeBand.id === 'late-night' || timeBand.id === 'midnight-owl', '深夜放映室常客', 'NIGHT OWL', timeBand.caption],
        [weekendSharePercent >= 52, '週末宅家冠軍', 'WEEKEND PRO', `超過一半的追番都在週末完成，尤其是${peakWeekdayLabel}最放鬆。`],
        [oldestClassic?.yearsAgo >= 8, '老番考古達人', 'TIME TRAVELER', `不只追新番，今年還挖出了 ${oldestClassic?.premiereYear} 年的《${oldestClassic?.title}》來回味！`],
    ]
    const [, type, code, note] = rules.find(([match]) => match) || [true, '隨興慢追派', 'CHILL VIEWER', '不趕進度、不硬吞，想看的時候才點開，追番就是要這麼自在。']

    const facts = [
        topGenre && { k: '最常看的題材', v: `${topGenre.tag} (${topGenre.percent}%)` },
        topStudio && { k: '最常相遇的製作', v: topStudio.studio },
        { k: '最常觀看的時段', v: `${timeBand.label} · ${peakWeekdayLabel}` },
        { k: '全年總時數', v: formatRecapWatchTime(totalWatchSeconds).full },
    ].filter(Boolean)

    return { type, code, note, facts }
}

function buildWatchEquivalence(totalSeconds, episodes) {
    const hours = totalSeconds / 3600
    if (hours < 2) return `一共點開了 ${episodes} 集，輕鬆無壓力的追番節奏！`
    if (hours < 24) return `大約等於連看 ${Math.max(1, Math.round(hours / 1.8))} 部動畫電影，週末直接包場！`
    if (hours < 96) return `相當於把 12 集季番從頭刷完 ${Math.max(1, Math.round(hours / 4.8))} 輪，這追番力很可以！`
    return `整整 ${(hours / 24).toFixed(1)} 天不眠不休的動畫馬拉松，太猛了！`
}

function parseMonthDay(dateKey) {
    const [, m = 1, d = 1] = String(dateKey || '').split('-').map(Number)
    return {
        month: m,
        day: d,
        short: `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`,
        label: `${m} 月 ${d} 日`,
    }
}

const maxIndex = (arr) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0)

async function fetchYearWatchHistory(client, userId, startIso, endIso) {
    const cols = 'anime_ref_id, episode_number, total_playback_time, playback_time, progress_percentage, updated_at'
    const list = []
    let pageSize
    for (let from = 0; ; from += pageSize) {
        let q = client
            .from('watch_history')
            .select(cols)
            .eq('user_id', userId)
            .gte('updated_at', startIso)
            .lte('updated_at', endIso)
            .order('updated_at', { ascending: true })
        if (pageSize) q = q.range(from, from + pageSize - 1)
        const { data, error } = await q
        if (error) throw error
        const batch = data || []
        list.push(...batch)
        if (!pageSize) pageSize = batch.length
        if (!batch.length || batch.length < pageSize) break
    }
    return list
}

export async function getYearRecap(client, user, rawTz) {
    const tz = resolveSafeTimeZone(rawTz)
    const windowStatus = getRecapWindowStatus(new Date(), tz)
    if (!windowStatus.available) return { available: false, window: windowStatus }

    const userId = user.id || user.sub
    const year = windowStatus.year
    const fmt = makeFormatters(tz)
    const displayName = user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split('@')[0] || '觀眾'
    const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || ''

    const rawHistory = await fetchYearWatchHistory(
        client,
        userId,
        `${year - 1}-12-30T00:00:00.000Z`,
        `${year + 1}-01-02T23:59:59.999Z`,
    )

    const yearRows = []
    for (const row of rawHistory) {
        const d = parseTimestamp(row.updated_at)
        if (!Number.isFinite(d.getTime())) continue
        const dk = fmt.dateKey(d)
        if (dk.startsWith(`${year}-`)) yearRows.push({ row, d, dk })
    }

    if (!yearRows.length) {
        const { count } = await client.from('favorites').select('id', { count: 'exact', head: true }).eq('user_id', userId)
        return {
            available: true,
            empty: true,
            year,
            window: windowStatus,
            user: { displayName, avatarUrl },
            theme: getRecapThemeById('monochrome'),
            overview: { favoritesTotalCount: count || 0 },
            slides: ['empty'],
        }
    }

    const refIds = [...new Set(yearRows.map(({ row }) => row.anime_ref_id).filter(Boolean))]
    const { data: metaRows } = refIds.length
        ? await client.from('anime_meta').select('source_id, title, thumbnail, premiere_date, production_company, tags').in('source_id', refIds)
        : { data: [] }
    const metaById = new Map((metaRows || []).map((m) => [m.source_id, m]))

    const byAnime = new Map()
    const monthlySeconds = new Array(12).fill(0)
    const monthlyEpisodes = new Array(12).fill(0)
    const hourTotals = new Array(24).fill(0)
    const weekdayTotals = new Array(7).fill(0)
    const dayStats = new Map()
    const tagSeconds = new Map()
    const studioStats = new Map()
    let totalWatchSeconds = 0
    let progressSum = 0

    for (const { row, d, dk } of yearRows) {
        const id = row.anime_ref_id
        const sec = Math.max(0, Number(row.total_playback_time ?? row.playback_time ?? 0) || 0)
        const progress = Math.min(100, Math.max(0, Number(row.progress_percentage) || 0))
        const meta = metaById.get(id)

        totalWatchSeconds += sec
        progressSum += progress

        if (!byAnime.has(id)) {
            byAnime.set(id, {
                anime_ref_id: id,
                title: meta?.title || `作品 #${id}`,
                image: meta?.thumbnail || '',
                studio: String(meta?.production_company || '').trim(),
                premiereYear: meta?.premiere_date ? Number(String(meta.premiere_date).slice(0, 4)) || null : null,
                tags: Array.isArray(meta?.tags) ? meta.tags.map((t) => String(t).trim()).filter(Boolean) : [],
                seconds: 0,
                episodes: 0,
                maxProgress: 0,
            })
        }
        const anime = byAnime.get(id)
        anime.seconds += sec
        anime.episodes += 1
        if (progress > anime.maxProgress) anime.maxProgress = progress

        const mIdx = Math.min(11, Math.max(0, parseMonthDay(dk).month - 1))
        monthlySeconds[mIdx] += sec
        monthlyEpisodes[mIdx] += 1
        hourTotals[fmt.hour(d)] += sec
        weekdayTotals[fmt.weekday(d)] += sec

        if (!dayStats.has(dk)) dayStats.set(dk, { date: dk, seconds: 0, episodes: 0, byRef: new Map() })
        const day = dayStats.get(dk)
        day.seconds += sec
        day.episodes += 1
        day.byRef.set(id, (day.byRef.get(id) || 0) + sec)

        if (anime.tags.length) {
            const share = (sec || 1) / anime.tags.length
            for (const tag of anime.tags) tagSeconds.set(tag, (tagSeconds.get(tag) || 0) + share)
        }
        if (anime.studio) {
            if (!studioStats.has(anime.studio)) studioStats.set(anime.studio, { studio: anime.studio, seconds: 0, ids: new Set() })
            const st = studioStats.get(anime.studio)
            st.seconds += sec
            st.ids.add(id)
        }
    }

    const rankedAnime = [...byAnime.values()]
        .sort((a, b) => b.seconds - a.seconds || b.episodes - a.episodes)
        .map((a) => ({ ...a, sharePercent: totalWatchSeconds ? Math.round((a.seconds / totalWatchSeconds) * 100) : 0 }))

    const topAnime = rankedAnime.slice(0, 5)
    const numberOne = topAnime[0] || null
    const collageCovers = rankedAnime.filter((a) => a.image).slice(0, 6).map(({ anime_ref_id: id, title, image }) => ({ id, title, image }))

    const totalTagWeight = [...tagSeconds.values()].reduce((s, v) => s + v, 0)
    const topGenres = [...tagSeconds.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([tag, sec]) => ({ tag, percent: totalTagWeight ? Math.max(1, Math.round((sec / totalTagWeight) * 100)) : 0 }))

    const tasteBreadth = tagSeconds.size >= 7 && (topGenres[0]?.percent || 0) < 24
        ? { id: 'omnivore', label: '涉獵廣泛' }
        : (topGenres[0]?.percent || 0) >= 36
            ? { id: 'specialist', label: '偏好集中' }
            : { id: 'balanced', label: '口味均衡' }

    const topStudios = [...studioStats.values()]
        .sort((a, b) => b.seconds - a.seconds || b.ids.size - a.ids.size)
        .slice(0, 3)
        .map((st) => ({ studio: st.studio, seconds: st.seconds, animeCount: st.ids.size }))

    const firstRow = yearRows[0]
    const firstMd = parseMonthDay(firstRow.dk)
    const firstMeta = metaById.get(firstRow.row.anime_ref_id)
    const firstWatch = {
        title: firstMeta?.title || `作品 #${firstRow.row.anime_ref_id}`,
        image: firstMeta?.thumbnail || '',
        episode: firstRow.row.episode_number,
        dateShort: firstMd.short,
        dateLabel: firstMd.label,
    }

    const peakMonthIdx = maxIndex(monthlySeconds)
    const peakMonth = { month: peakMonthIdx + 1, label: `${peakMonthIdx + 1} 月`, seconds: monthlySeconds[peakMonthIdx], episodes: monthlyEpisodes[peakMonthIdx] }

    const bestDay = [...dayStats.values()].sort((a, b) => b.seconds - a.seconds)[0]
    let biggestBingeDay = null
    if (bestDay?.seconds > 0) {
        const topRef = [...bestDay.byRef.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
        const md = parseMonthDay(bestDay.date)
        biggestBingeDay = { dateLabel: md.label, seconds: bestDay.seconds, episodes: bestDay.episodes, topAnimeTitle: byAnime.get(topRef)?.title || '' }
    }

    const oldestClassic = rankedAnime
        .filter((a) => a.premiereYear && a.premiereYear <= year - 5)
        .sort((a, b) => a.premiereYear - b.premiereYear)[0] || null

    const peakHour = maxIndex(hourTotals)
    const peakWeekdayIdx = maxIndex(weekdayTotals)
    const totalWd = weekdayTotals.reduce((a, b) => a + b, 0)
    const weekendSharePercent = totalWd ? Math.round(((weekdayTotals[5] + weekdayTotals[6]) / totalWd) * 100) : 0
    const longestStreakDays = computeLongestStreak([...dayStats.keys()])
    const averageProgressPercent = Math.round(progressSum / yearRows.length)
    const completedAnimeCount = rankedAnime.filter((a) => a.maxProgress >= 90).length
    const timeBand = TIME_BANDS.find((b) => peakHour <= b.max) || TIME_BANDS.at(-1)
    const theme = resolveTheme(tagSeconds, numberOne?.tags)

    const topAnimeCaption = !numberOne
        ? ''
        : numberOne.sharePercent >= 40
            ? `這部你根本住裡面了吧？獨佔了全年 ${numberOne.sharePercent}% 的追番時間！`
            : numberOne.episodes >= 20
                ? `一口氣陪你走過 ${numberOne.episodes} 集，年度最強陪伴非它莫屬！`
                : numberOne.maxProgress >= 95
                    ? '從第一集追到片尾彩蛋，今年最愛沒有之一！'
                    : '今年停留最久的心頭好，點開就停不下來！'

    const slides = ['intro', 'time']
    if (numberOne) slides.push('top-anime')
    if (topAnime.length >= 3) slides.push('top-five')
    if (topGenres.length || topStudios.length) slides.push('genres')
    slides.push('rhythm', 'clock', 'ticket', 'summary')

    return {
        available: true,
        empty: false,
        year,
        window: windowStatus,
        user: { displayName, avatarUrl },
        theme,
        ticket: buildTicketCode(userId, year, yearRows.length),
        collageCovers,
        marqueeWords: [...topAnime.map((a) => a.title), ...topGenres.map((g) => `#${g.tag}`), `${year} RECAP`].filter(Boolean),
        overview: {
            totalWatchSeconds,
            episodeRows: yearRows.length,
            uniqueAnimeCount: byAnime.size,
            averageProgressPercent,
            activeDaysCount: dayStats.size,
            longestStreakDays,
        },
        milestones: {
            firstWatch,
            peakMonth,
            biggestBingeDay,
            oldestClassic: oldestClassic ? { title: oldestClassic.title, premiereYear: oldestClassic.premiereYear, yearsAgo: year - oldestClassic.premiereYear } : null,
            watchEquivalence: buildWatchEquivalence(totalWatchSeconds, yearRows.length),
        },
        topAnime,
        topAnimeCaption,
        topGenres,
        tasteBreadth,
        topStudios,
        rhythm: {
            monthlySeconds,
            weekdayTotals,
            peakHour,
            peakHourLabel: `${String(peakHour).padStart(2, '0')}:00`,
            peakWeekdayLabel: WEEKDAY_LABELS[peakWeekdayIdx],
            timeBand,
        },
        viewerProfile: buildViewerProfile({
            timeBand,
            totalWatchSeconds,
            uniqueAnimeCount: byAnime.size,
            completedAnimeCount,
            averageProgressPercent,
            longestStreakDays,
            weekendSharePercent,
            topAnime: numberOne,
            topGenre: topGenres[0] || null,
            topStudio: topStudios[0] || null,
            oldestClassic: oldestClassic ? { title: oldestClassic.title, premiereYear: oldestClassic.premiereYear, yearsAgo: year - oldestClassic.premiereYear } : null,
            peakWeekdayLabel: WEEKDAY_LABELS[peakWeekdayIdx],
        }),
        slides,
    }
}
