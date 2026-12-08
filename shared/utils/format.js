/**
 * Shared format / parse helpers (app + server).
 *
 * Naming: format* → display string, parse* → structured value, is* → predicate.
 */

const NUM = new Intl.NumberFormat('en-US')
const MINUTE = 60
const HOUR = 3600
const DAY = 86_400

const pad2 = (n) => String(n).padStart(2, '0')

function asNumber(value, fallback = NaN) {
    const n = Number(value)
    return Number.isFinite(n) ? n : fallback
}

function locale() {
    if (typeof navigator === 'undefined') return 'zh-TW'
    return navigator.language || navigator.languages?.[0] || 'zh-TW'
}

/** Postgres `timestamp without time zone` → treat naive strings as UTC. */
export function parseTimestamp(value) {
    if (value instanceof Date) return value
    if (typeof value === 'number') return new Date(value)
    if (!value) return new Date(NaN)
    const text = String(value).trim()
    const naive = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(text)
        && !/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(text)
    return new Date(naive ? `${text.replace(' ', 'T')}Z` : text)
}

function validDate(value) {
    const date = parseTimestamp(value)
    return Number.isFinite(date.getTime()) ? date : null
}

/** Unix seconds → ms (NaN if invalid). */
function fromUnixSeconds(sec) {
    const n = asNumber(sec, NaN)
    return Number.isFinite(n) ? n * 1000 : NaN
}

/**
 * Span of seconds → Chinese unit phrase (`5 分鐘`, `3 小時`, `2 天`).
 * @param {{ ceil?: boolean, maxDays?: number }} [opts]
 */
export function formatTimeSpan(seconds, { ceil = false, maxDays = Infinity } = {}) {
    const sec = Math.floor(asNumber(seconds, -1))
    if (sec <= 0) return ''
    const round = ceil ? Math.ceil : Math.floor
    if (sec < HOUR) return `${Math.max(1, round(sec / MINUTE))} 分鐘`
    if (sec < DAY) return `${round(sec / HOUR)} 小時`
    const days = round(sec / DAY)
    if (days <= maxDays) return `${days} 天`
    return ''
}

function formatLocaleDate(value, options) {
    const date = validDate(value)
    if (!date) return ''
    return options ? date.toLocaleString(locale(), options) : date.toLocaleDateString(locale())
}

/** Seconds → `m:ss` or `h:mm:ss`. */
export function formatDuration(seconds) {
    const sec = Math.floor(asNumber(seconds, -1))
    if (sec < 0) return '0:00'
    const h = Math.floor(sec / HOUR)
    const m = Math.floor((sec % HOUR) / MINUTE)
    const s = sec % MINUTE
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`
}

/** Date → local `HH:MM`. */
export function formatClock(value) {
    const date = validDate(value)
    return date ? `${pad2(date.getHours())}:${pad2(date.getMinutes())}` : '00:00'
}

/** Date → relative Chinese past label (`剛剛`, `5 分鐘前`, …). */
export function formatRelative(value) {
    const date = validDate(value)
    if (!date) return ''
    const sec = Math.floor((Date.now() - date.getTime()) / 1000)
    if (sec < MINUTE) return '剛剛'
    if (sec < DAY) {
        const span = formatTimeSpan(sec)
        return span ? `${span}前` : ''
    }
    const days = Math.floor(sec / DAY)
    if (days === 1) return '昨天'
    if (days < 7) return `${days} 天前`
    if (days < 30) return `${Math.floor(days / 7)} 週前`
    return `${Math.floor(days / 30)} 個月前`
}

/** Date → locale calendar date. */
export function formatDate(value) {
    return formatLocaleDate(value)
}

/** Date → locale `M/D HH:MM`. */
export function formatDateTime(value) {
    return formatLocaleDate(value, {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/** Seconds until event → Chinese future label (`5 分鐘後`, `3 天後`, …). */
export function formatCountdown(seconds) {
    const span = formatTimeSpan(seconds, { ceil: true, maxDays: 14 })
    return span ? `${span}後` : ''
}

/**
 * Next-airing payload → `第 N 集 · …`.
 * Accepts AniList-style `{ episode, airingAt (unix s), timeUntilAiring (s) }`.
 */
export function formatNextAiring(next) {
    const ep = asNumber(next?.episode, NaN)
    if (!Number.isFinite(ep) || ep <= 0) return null

    const when = formatCountdown(next.timeUntilAiring)
        || formatDateTime(fromUnixSeconds(next?.airingAt))
    return when ? `第 ${ep} 集 · ${when}` : `第 ${ep} 集即將播出`
}

/** View count → display (`8,000` / `28萬`). */
export function formatViews(views) {
    const n = asNumber(views, -1)
    if (n < 0) return '0'
    return n >= 10_000 ? `${NUM.format(Math.round(n / 10_000))}萬` : NUM.format(n)
}

/** Premiere string → `yyyy/mm`. */
export function formatYearMonth(value) {
    if (value == null || value === '') return null
    const s = String(value).trim()
    const m = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/)
    return m ? `${m[1]}/${pad2(m[2])}` : s
}

/** Scraped view text (`1.2萬`) → number. */
export function parseViews(text) {
    if (!text) return 0
    const raw = String(text).trim()
    if (raw.includes('萬')) {
        const n = asNumber(raw.replace('萬', '').replace(/[^\d.]/g, ''), NaN)
        return Number.isNaN(n) ? 0 : Math.round(n * 10_000)
    }
    return asNumber(raw.replace(/[^\d]/g, ''), 0) || 0
}

export function isNumericString(str) {
    return /^[+-]?\d+(\.\d+)?$/.test(str)
}
