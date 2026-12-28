import { getHeader, setResponseHeader } from 'h3'

/**
 * Browser-owned refresh guard:
 * Supabase refresh tokens are single-use. If the incoming session cookie is
 * expired or within 95s of expiry (above GoTrue's 90s `EXPIRY_MARGIN_MS`),
 * strip it in-memory for this request only (never emitting `Max-Age=0`) so the
 * server never calls `/token?grant_type=refresh_token`. SSR hands off to the
 * browser; `/api/*` returns 401 + `X-Auth-Refresh: 1` for a single client retry.
 */
const SKIP = ['/_nuxt', '/icons', '/__nuxt', '/_ipx', '/api/media/', '/api/public/', '/api/presence/ws']
const STATIC = /\.(ico|png|jpe?g|gif|svg|webp|css|js|mjs|map|woff2?|ttf|eot|txt|xml|webmanifest)$/i
const SERVER_REFRESH_GUARD_MS = 95_000
const CHUNK_RE = /^(0|[1-9]\d*)$/

const isSessionCookie = (name, prefix) =>
    name === prefix || (name.startsWith(`${prefix}.`) && CHUNK_RE.test(name.slice(prefix.length + 1)))

const decodeBase64UrlJson = (str) => JSON.parse(Buffer.from(str, 'base64url').toString('utf8'))

function readSessionExpiryMs(rawCookie, prefix) {
    const cookies = new Map()
    for (const part of rawCookie.split(';')) {
        const idx = part.indexOf('=')
        if (idx === -1) continue
        const name = part.slice(0, idx).trim()
        if (!isSessionCookie(name, prefix) || cookies.has(name)) continue
        const raw = part.slice(idx + 1).trim()
        try { cookies.set(name, decodeURIComponent(raw)) } catch { cookies.set(name, raw) }
    }
    if (!cookies.size) return null

    let combined = cookies.get(prefix) || ''
    if (!combined) {
        for (let i = 0; cookies.has(`${prefix}.${i}`); i += 1) combined += cookies.get(`${prefix}.${i}`)
    }
    if (!combined) return 0

    try {
        const session = combined.startsWith('base64-')
            ? decodeBase64UrlJson(combined.slice(7))
            : JSON.parse(combined)
        if (typeof session?.expires_at === 'number') return session.expires_at * 1000
        const jwtPayload = decodeBase64UrlJson(String(session?.access_token || '').split('.')[1] || '')
        return typeof jwtPayload?.exp === 'number' ? jwtPayload.exp * 1000 : 0
    } catch {
        return 0
    }
}

export default defineEventHandler((event) => {
    const path = (event.path || '').split('?')[0]
    if (!path || path === '/offline' || path === '/offline/' || SKIP.some((p) => path.startsWith(p)) || STATIC.test(path)) {
        return
    }

    const prefix = useRuntimeConfig(event).public.supabase?.cookiePrefix
    const rawCookie = getHeader(event, 'cookie') || ''
    if (!prefix || !rawCookie) return

    const expiresAtMs = readSessionExpiryMs(rawCookie, prefix)
    if (expiresAtMs === null || expiresAtMs - Date.now() >= SERVER_REFRESH_GUARD_MS) return

    event.node.req.headers.cookie = rawCookie
        .split(';')
        .map((p) => p.trim())
        .filter((p) => {
            const idx = p.indexOf('=')
            return idx !== -1 && !isSessionCookie(p.slice(0, idx).trim(), prefix)
        })
        .join('; ')
    event.context._authNeedsClientRefresh = true

    if (!path.startsWith('/api/')) {
        setResponseHeader(event, 'Cache-Control', 'private, no-store, no-cache, must-revalidate')
    }
})
