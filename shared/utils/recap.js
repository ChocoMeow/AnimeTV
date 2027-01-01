/**
 * Shared Year Recap helpers: Dec 16–Jan 15 availability window, print color themes,
 * and watch-time formatting (usable on server & client).
 */

export const RECAP_START_MONTH = 12
export const RECAP_START_DAY = 16
export const RECAP_END_MONTH = 1
export const RECAP_END_DAY = 15
export const RECAP_WINDOW_LABEL = `${String(RECAP_START_MONTH).padStart(2, '0')}.${String(RECAP_START_DAY).padStart(2, '0')} — ${String(RECAP_END_MONTH).padStart(2, '0')}.${String(RECAP_END_DAY).padStart(2, '0')}`

export function resolveSafeTimeZone(rawTz) {
    for (const tz of [rawTz, Intl.DateTimeFormat().resolvedOptions().timeZone]) {
        if (!tz || typeof tz !== 'string') continue
        try {
            Intl.DateTimeFormat(undefined, { timeZone: tz })
            return tz
        } catch {}
    }
    return 'UTC'
}

/** Year Recap is available from December 16 through January 15 (for the year ending Dec 31) in the viewer's timezone. */
export function getRecapWindowStatus(now = new Date(), rawTimeZone) {
    const timeZone = resolveSafeTimeZone(rawTimeZone)
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
            .formatToParts(now)
            .filter((p) => p.type !== 'literal')
            .map((p) => [p.type, Number.parseInt(p.value, 10)]),
    )
    const calYear = parts.year || now.getUTCFullYear()
    const month = parts.month || now.getUTCMonth() + 1
    const day = parts.day || now.getUTCDate()

    const inDecWindow = month === RECAP_START_MONTH && day >= RECAP_START_DAY
    const inJanWindow = month === RECAP_END_MONTH && day <= RECAP_END_DAY
    const available = inDecWindow || inJanWindow
    const year = inJanWindow ? calYear - 1 : calYear

    const todayUtc = Date.UTC(calYear, month - 1, day)
    const closeUtc = Date.UTC(year + 1, RECAP_END_MONTH - 1, RECAP_END_DAY)
    const openUtc = Date.UTC(calYear, RECAP_START_MONTH - 1, RECAP_START_DAY)

    const daysRemaining = available ? Math.max(1, Math.round((closeUtc - todayUtc) / 86_400_000) + 1) : 0
    const daysUntilOpen = available ? 0 : Math.max(1, Math.round((openUtc - todayUtc) / 86_400_000))

    return {
        available,
        year,
        timeZone,
        daysUntilOpen,
        daysRemaining,
        openDateLabel: `${year} 年 ${RECAP_START_MONTH} 月 ${RECAP_START_DAY} 日`,
    }
}

const makeTheme = (id, name, issueCode, tags, [ink, paper, paperInk, paperMuted, accent, accentDark, onAccent, onAccentMuted]) =>
    Object.freeze({ id, name, issueCode, tags, ink, paper, paperInk, paperMuted, accent, accentDark, onAccent, onAccentMuted })

export const RECAP_THEMES = Object.freeze({
    vermilion: makeTheme('vermilion', '朱紅號', 'NO.01', ['動作', '冒險', '運動', '競技', '戰爭', '血腥暴力', '特攝'], [
        '#0D0C0C', '#F4EFE6', '#121010', '#635C56', '#D93829', '#F05242', '#FAF6F0', 'rgba(250,246,240,0.72)',
    ]),
    cobalt: makeTheme('cobalt', '群青號', 'NO.02', ['奇幻', '異世界', '魔法', '超能力', '靈異神怪'], [
        '#0A0D16', '#EEF1F6', '#0E1320', '#586278', '#1D4ED8', '#5B8DEF', '#F5F7FC', 'rgba(245,247,252,0.72)',
    ]),
    'acid-slate': makeTheme('acid-slate', '螢石號', 'NO.03', ['科幻', '機甲', '時間穿越'], [
        '#0A0C0B', '#ECEEE8', '#10120E', '#5B6157', '#C4EC36', '#C4EC36', '#0E100C', 'rgba(14,16,12,0.66)',
    ]),
    carmine: makeTheme('carmine', '薔薇號', 'NO.04', ['戀愛', '校園', '青春', '偶像', 'BL', 'GL'], [
        '#120C0E', '#F7EFEF', '#1B1114', '#6D5B60', '#D94668', '#F26B8A', '#FFF8F9', 'rgba(255,248,249,0.74)',
    ]),
    persimmon: makeTheme('persimmon', '柿橘號', 'NO.05', ['溫馨', '悠閒', '料理', '親情', '喜劇', '職場', '勵志'], [
        '#120E0B', '#F6F0E6', '#1A140E', '#6B5F52', '#D45D1E', '#EF8443', '#FDF8F2', 'rgba(253,248,242,0.74)',
    ]),
    forest: makeTheme('forest', '深松號', 'NO.06', ['懸疑', '推理', '黑暗', '歷史'], [
        '#0A0E0C', '#ECEFE9', '#101714', '#58645E', '#184D3D', '#47B894', '#F3F6F1', 'rgba(243,246,241,0.72)',
    ]),
    plum: makeTheme('plum', '梅紫號', 'NO.07', ['音樂', '感人'], [
        '#100B0F', '#F3EDF1', '#181016', '#685A64', '#7A2E66', '#D27AB9', '#FAF4F8', 'rgba(250,244,248,0.74)',
    ]),
    monochrome: makeTheme('monochrome', '純墨號', 'NO.08', [], [
        '#0A0A0A', '#F3F0EA', '#111111', '#615E58', '#232326', '#E4E4E7', '#F7F5F0', 'rgba(247,245,240,0.68)',
    ]),
})

export const getRecapThemeById = (id) => RECAP_THEMES[id] || RECAP_THEMES.monochrome

export function formatRecapWatchTime(seconds) {
    const safe = Math.max(0, Math.round(Number(seconds) || 0))
    const totalMinutes = Math.floor(safe / 60)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60

    if (safe < 60) {
        return { hours: 0, minutes: 0, primary: String(safe), unit: '秒', sub: '', compact: `${safe}秒`, full: `${safe} 秒` }
    }
    if (hours === 0) {
        return { hours: 0, minutes, primary: String(minutes), unit: '分鐘', sub: '', compact: `${minutes}m`, full: `${minutes} 分鐘` }
    }
    return {
        hours,
        minutes,
        primary: hours.toLocaleString(),
        unit: '小時',
        sub: minutes > 0 ? `${minutes} 分` : '',
        compact: minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`,
        full: minutes > 0 ? `${hours.toLocaleString()} 小時 ${minutes} 分` : `${hours.toLocaleString()} 小時`,
    }
}
