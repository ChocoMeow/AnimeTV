import { serverSupabaseClient } from '#supabase/server'
import { getHeader } from 'h3'

/**
 * Official SSR session handoff: refresh once, then let later readers on this
 * request see the new cookies. Without this, @nuxtjs/supabase can refresh the
 * same single-use token twice and revoke the login.
 */
const SKIP = ['/_nuxt', '/icons', '/__nuxt', '/_ipx']
const STATIC = /\.(ico|png|jpe?g|gif|svg|webp|css|js|mjs|map|woff2?|ttf|eot|txt|xml)$/i

export default defineEventHandler(async (event) => {
    const path = (event.path || '').split('?')[0]
    if (!path || SKIP.some((prefix) => path.startsWith(prefix)) || STATIC.test(path)) return

    const prefix = useRuntimeConfig(event).public.supabase?.cookiePrefix
    const cookie = getHeader(event, 'cookie') || ''
    if (!prefix || !cookie.split(';').some((part) => {
        const name = part.trim().split('=')[0]
        return name === prefix || name.startsWith(`${prefix}.`)
    })) return

    try {
        await (await serverSupabaseClient(event)).auth.getClaims()
    } catch {
        // Auth failures stay with the route handlers.
    }

    const setCookie = event.node.res.getHeader('set-cookie')
    if (!setCookie) return

    const jar = new Map()
    for (const part of cookie.split(';')) {
        const idx = part.indexOf('=')
        if (idx !== -1) jar.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim())
    }
    for (const line of [].concat(setCookie)) {
        const [pair, ...attrs] = String(line).split(';')
        const idx = pair.indexOf('=')
        if (idx === -1) continue
        const name = pair.slice(0, idx).trim()
        const value = pair.slice(idx + 1).trim()
        const removed = !value || /max-age=0/i.test(attrs.join(';'))
        if (removed) jar.delete(name)
        else jar.set(name, value)
    }
    event.node.req.headers.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
})
