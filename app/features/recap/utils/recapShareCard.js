import { RECAP_WINDOW_LABEL, formatRecapWatchTime } from '#shared/utils/recap'

const FONT = "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', ui-sans-serif, system-ui, sans-serif"

function truncate(ctx, text, maxW) {
    const s = String(text || '')
    if (ctx.measureText(s).width <= maxW) return s
    let n = s.length
    while (n > 1 && ctx.measureText(`${s.slice(0, n)}…`).width > maxW) n--
    return `${s.slice(0, n)}…`
}

function getFinishColors(theme, finish) {
    if (finish === 'ink') {
        return { bg: theme.ink || '#0C0C0E', fg: '#F5F4F0', muted: 'rgba(245,244,240,0.56)', rule: 'rgba(245,244,240,0.16)', accent: theme.accentDark || '#F05242', onAccent: '#0B0B0C' }
    }
    if (finish === 'accent') {
        const darkText = theme.onAccent === '#0E100C'
        return {
            bg: theme.accent || '#D93829',
            fg: theme.onAccent || '#FAF6F0',
            muted: theme.onAccentMuted || 'rgba(255,255,255,0.72)',
            rule: darkText ? 'rgba(14,16,12,0.22)' : 'rgba(255,255,255,0.24)',
            accent: theme.onAccent || '#FAF6F0',
            onAccent: theme.accent || '#D93829',
        }
    }
    return {
        bg: theme.paper || '#F4EFE6',
        fg: theme.paperInk || '#111111',
        muted: theme.paperMuted || '#635C56',
        rule: 'rgba(17,17,17,0.16)',
        accent: theme.accent || '#D93829',
        onAccent: theme.onAccent || '#FAF6F0',
    }
}

/**
 * Generates a print-style PNG Blob of the user's Year Recap card.
 * Finishes: 'paper' | 'ink' | 'accent'. Formats: 'story' (9:16) | 'card' (4:5).
 */
export async function renderRecapPosterBlob(recap, { finish = 'paper', format = 'story' } = {}) {
    const isStory = format === 'story'
    const W = 1080
    const H = isStory ? 1920 : 1350
    const padX = 84
    const innerW = W - padX * 2

    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')

    const theme = recap.theme || {}
    const c = getFinishColors(theme, finish)
    const rule = (y) => { ctx.fillStyle = c.rule; ctx.fillRect(padX, y, innerW, 2) }
    const textRight = (str, y, color, font) => {
        ctx.font = font
        ctx.fillStyle = color
        ctx.fillText(str, W - padX - ctx.measureText(str).width, y)
    }

    // Background + subtle corner glow
    ctx.fillStyle = c.bg
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.globalAlpha = finish === 'paper' ? 0.1 : finish === 'accent' ? 0.9 : 0.24
    const leak = ctx.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, W * 0.72)
    leak.addColorStop(0, finish === 'accent' ? 'rgba(255,255,255,0.22)' : (theme.accentDark || theme.accent || '#F05242'))
    leak.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = leak
    ctx.fillRect(0, 0, W, H)
    ctx.restore()

    // Masthead
    let y = isStory ? 116 : 92
    ctx.font = `800 26px ${FONT}`
    ctx.fillStyle = c.fg
    ctx.fillText('ANIMETV', padX, y)
    textRight(`${theme.issueCode || 'NO.01'}  ·  ${recap.ticket?.serial || recap.year}`, y, c.muted, `700 24px ${FONT}`)
    y += 28
    rule(y)

    // Year + Viewer Type stamp + User name
    y += isStory ? 128 : 104
    ctx.font = `900 ${isStory ? 136 : 108}px ${FONT}`
    ctx.fillStyle = c.fg
    ctx.fillText(String(recap.year), padX, y)

    const badge = recap.viewerProfile?.type || '年度觀眾'
    ctx.font = `800 28px ${FONT}`
    const bw = ctx.measureText(badge).width + 48
    const bx = W - padX - bw
    const by = y - (isStory ? 92 : 76)
    ctx.fillStyle = c.accent
    ctx.fillRect(bx, by, bw, 54)
    ctx.fillStyle = c.onAccent
    ctx.fillText(badge, bx + 24, by + 38)

    y += isStory ? 54 : 44
    ctx.font = `600 32px ${FONT}`
    ctx.fillStyle = c.muted
    ctx.fillText(truncate(ctx, `${recap.user?.displayName || '觀眾'} 的年度觀看紀錄`, innerW), padX, y)
    y += isStory ? 44 : 34
    rule(y)

    // 3-Column KPI Ledger
    const watch = formatRecapWatchTime(recap.overview?.totalWatchSeconds || 0)
    const kpis = [
        ['累積觀看', `${watch.primary}${watch.unit}`, watch.sub || `${recap.overview?.activeDaysCount || 0} 天活躍`],
        ['觀看集數', `${recap.overview?.episodeRows || 0} 集`, `集均進度 ${recap.overview?.averageProgressPercent || 0}%`],
        ['追番作品', `${recap.overview?.uniqueAnimeCount || 0} 部`, `最長連追 ${recap.overview?.longestStreakDays || 0} 天`],
    ]
    y += isStory ? 56 : 46
    kpis.forEach(([k, v, sub], i) => {
        const cx = padX + i * (innerW / 3)
        ctx.font = `700 22px ${FONT}`; ctx.fillStyle = c.muted; ctx.fillText(k, cx, y)
        ctx.font = `900 ${isStory ? 54 : 46}px ${FONT}`; ctx.fillStyle = c.fg; ctx.fillText(v, cx, y + (isStory ? 70 : 58))
        ctx.font = `500 22px ${FONT}`; ctx.fillStyle = c.muted; ctx.fillText(sub, cx, y + (isStory ? 108 : 92))
    })
    y += isStory ? 148 : 122
    rule(y)

    // Top Anime List
    const topList = (recap.topAnime || []).slice(0, isStory ? 5 : 4)
    y += isStory ? 56 : 46
    ctx.font = `700 22px ${FONT}`; ctx.fillStyle = c.muted; ctx.fillText(`MOST WATCHED  ·  TOP 0${topList.length}`, padX, y)
    y += isStory ? 30 : 22
    const maxSec = Math.max(1, ...topList.map((a) => a.seconds || 0))
    const rowStep = isStory ? 114 : 88

    topList.forEach((a, idx) => {
        const ry = y + idx * rowStep
        ctx.font = `900 34px ${FONT}`; ctx.fillStyle = idx === 0 ? c.accent : c.muted; ctx.fillText(`0${idx + 1}`, padX, ry + 48)
        ctx.font = `${idx === 0 ? 900 : 700} ${isStory ? 34 : 30}px ${FONT}`; ctx.fillStyle = c.fg
        ctx.fillText(truncate(ctx, a.title, innerW - 222), padX + 74, ry + 46)
        textRight(formatRecapWatchTime(a.seconds).compact, ry + 46, c.muted, `700 26px ${FONT}`)

        const barY = ry + (isStory ? 74 : 64)
        const barW = innerW - 74
        ctx.fillStyle = c.rule; ctx.fillRect(padX + 74, barY, barW, 4)
        ctx.fillStyle = idx === 0 ? c.accent : c.fg
        ctx.fillRect(padX + 74, barY, Math.max(32, barW * ((a.seconds || 0) / maxSec)), 4)
    })
    y += topList.length * rowStep + (isStory ? 34 : 22)
    rule(y)

    // 2×2 Facts
    const facts = [
        recap.topGenres?.[0] && ['最常看題材', `${recap.topGenres[0].tag} · ${recap.topGenres[0].percent}%`],
        recap.topStudios?.[0] && ['最常看製作', recap.topStudios[0].studio],
        recap.milestones?.peakMonth && ['最活躍月份', recap.milestones.peakMonth.label],
        recap.rhythm?.peakHourLabel && ['最常觀看時段', `${recap.rhythm.peakHourLabel} · ${recap.rhythm.peakWeekdayLabel}`],
    ].filter(Boolean)

    const factY = y + (isStory ? 56 : 44)
    facts.slice(0, 4).forEach(([k, v], idx) => {
        const fx = padX + (idx % 2) * (innerW / 2)
        const fy = factY + Math.floor(idx / 2) * (isStory ? 112 : 84)
        ctx.font = `700 22px ${FONT}`; ctx.fillStyle = c.muted; ctx.fillText(k, fx, fy)
        ctx.font = `800 ${isStory ? 34 : 28}px ${FONT}`; ctx.fillStyle = c.fg; ctx.fillText(truncate(ctx, v, innerW / 2 - 32), fx, fy + (isStory ? 46 : 38))
    })

    // Footer Barcode
    const footY = H - (isStory ? 168 : 132)
    rule(footY)
    const barY = footY + (isStory ? 40 : 28)
    ctx.fillStyle = c.fg
    let bxCur = padX
    for (const w of recap.ticket?.bars || [2, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1]) {
        ctx.fillRect(bxCur, barY, w * 3, isStory ? 52 : 42)
        bxCur += w * 3 + 5
    }
    textRight(`${RECAP_WINDOW_LABEL}  ·  ANIMETV`, barY + (isStory ? 34 : 28), c.muted, `700 22px ${FONT}`)

    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Failed to export poster'))), 'image/png', 0.96),
    )
}
