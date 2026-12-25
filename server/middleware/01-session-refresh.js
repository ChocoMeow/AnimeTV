import { createHash } from 'node:crypto'
import { serverSupabaseClient } from '#supabase/server'
import { getHeader } from 'h3'

/**
 * Single-flight SSR session handoff:
 * - Skips static, public, and media capability-token routes.
 * - Coalesces concurrent requests sharing the same auth cookie onto one
 *   `@nuxtjs/supabase` refresh so single-use refresh tokens aren't spent twice.
 * - Never forwards `Max-Age=0` deletions on `refresh_token_already_used` so a
 *   stale request cannot wipe a newer cookie already rotated by the browser.
 */
const SKIP = ['/_nuxt', '/icons', '/__nuxt', '/_ipx', '/api/media/', '/api/public/', '/api/presence/ws']
const STATIC = /\.(ico|png|jpe?g|gif|svg|webp|css|js|mjs|map|woff2?|ttf|eot|txt|xml|webmanifest)$/i
const RECENT_TTL_MS = 15_000

const inflight = new Map()
const recent = new Map()

const isAuthName = (name, prefix) => name === prefix || name.startsWith(`${prefix}.`)

function mergeIntoReqCookie(event, rawCookie, setCookieLines) {
    const jar = new Map()
    for (const part of rawCookie.split(';')) {
        const idx = part.indexOf('=')
        if (idx !== -1) jar.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim())
    }
    for (const line of setCookieLines) {
        const [pair, ...attrs] = String(line).split(';')
        const idx = pair.indexOf('=')
        if (idx === -1) continue
        const name = pair.slice(0, idx).trim()
        const value = pair.slice(idx + 1).trim()
        if (!value || /max-age=0/i.test(attrs.join(';'))) jar.delete(name)
        else jar.set(name, value)
    }
    event.node.req.headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
}

function stripAuthFromReqCookie(event, rawCookie, prefix) {
    event.node.req.headers.cookie = rawCookie
        .split(';')
        .map((p) => p.trim())
        .filter((p) => {
            const idx = p.indexOf('=')
            return idx !== -1 && !isAuthName(p.slice(0, idx).trim(), prefix)
        })
        .join('; ')
}

function appendResSetCookies(event, lines) {
    const res = event.node.res
    if (!lines.length || res.headersSent || res.writableEnded) return
    const existing = res.getHeader('set-cookie')
    const merged = existing ? [...[].concat(existing), ...lines] : lines
    res.setHeader('set-cookie', merged.length === 1 ? merged[0] : merged)
}

function dropAuthResSetCookies(event, prefix) {
    const res = event.node.res
    if (res.headersSent || res.writableEnded) return
    const existing = res.getHeader('set-cookie')
    if (!existing) return
    const kept = [].concat(existing).filter((line) => {
        const name = String(line).split(';')[0]?.split('=')[0]?.trim() || ''
        return !isAuthName(name, prefix)
    })
    if (kept.length) res.setHeader('set-cookie', kept.length === 1 ? kept[0] : kept)
    else res.removeHeader('set-cookie')
}

export default defineEventHandler(async (event) => {
    const path = (event.path || '').split('?')[0]
    if (!path || path === '/offline' || path === '/offline/' || SKIP.some((p) => path.startsWith(p)) || STATIC.test(path)) {
        return
    }

    const prefix = useRuntimeConfig(event).public.supabase?.cookiePrefix
    const rawCookie = getHeader(event, 'cookie') || ''
    if (!prefix || !rawCookie) return

    const authParts = rawCookie
        .split(';')
        .map((p) => p.trim())
        .filter((p) => {
            const idx = p.indexOf('=')
            return idx !== -1 && isAuthName(p.slice(0, idx).trim(), prefix)
        })
    if (!authParts.length) return

    const key = createHash('sha256').update(authParts.sort().join(';')).digest('hex')
    const now = Date.now()

    const cached = recent.get(key)
    if (cached && cached.expiresAt > now) {
        if (cached.alreadyUsed) {
            stripAuthFromReqCookie(event, rawCookie, prefix)
        } else if (cached.setCookies.length) {
            appendResSetCookies(event, cached.setCookies)
            mergeIntoReqCookie(event, rawCookie, cached.setCookies)
        }
        return
    }

    const pending = inflight.get(key)
    if (pending) {
        const outcome = await pending
        if (outcome.alreadyUsed) {
            stripAuthFromReqCookie(event, rawCookie, prefix)
        } else if (outcome.setCookies.length) {
            appendResSetCookies(event, outcome.setCookies)
            mergeIntoReqCookie(event, rawCookie, outcome.setCookies)
        }
        return
    }

    const run = (async () => {
        let error = null
        try {
            const res = await (await serverSupabaseClient(event)).auth.getClaims()
            error = res?.error ?? null
        } catch (err) {
            error = err
        }

        if (error?.code === 'refresh_token_already_used') {
            dropAuthResSetCookies(event, prefix)
            stripAuthFromReqCookie(event, rawCookie, prefix)
            return { setCookies: [], alreadyUsed: true }
        }

        const setCookie = event.node.res.getHeader('set-cookie')
        const setCookies = setCookie
            ? [].concat(setCookie).filter((line) => {
                const name = String(line).split(';')[0]?.split('=')[0]?.trim() || ''
                return isAuthName(name, prefix)
            })
            : []

        if (setCookies.length) {
            mergeIntoReqCookie(event, rawCookie, setCookies)
        }

        return { setCookies, alreadyUsed: false }
    })()

    inflight.set(key, run)
    try {
        const outcome = await run
        if (outcome.setCookies.length || outcome.alreadyUsed) {
            const settledAt = Date.now()
            for (const [k, v] of recent) {
                if (v.expiresAt <= settledAt) recent.delete(k)
            }
            recent.set(key, { ...outcome, expiresAt: settledAt + RECENT_TTL_MS })
        }
    } finally {
        if (inflight.get(key) === run) inflight.delete(key)
    }
})
