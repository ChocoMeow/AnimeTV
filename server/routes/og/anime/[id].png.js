import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { serverSupabaseServiceRole } from '#supabase/server'
import { getPublicAnimeSeo } from '~~/server/services/animeMeta.service.js'
import { renderAnimeOgImage } from '~~/server/lib/og/animeOgImage.js'

const cache = new Map()
const TTL_MS = 60 * 60 * 1000

function sendPng(event, png, maxAge = 3600) {
    setHeader(event, 'Content-Type', 'image/png')
    setHeader(event, 'Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=86400`)
    return png
}

export default defineEventHandler(async (event) => {
    const refId = String(event.path || '').match(/\/og\/anime\/(\d{1,10})(?:\.png)?/)?.[1]
    if (!refId) throw createError({ statusCode: 400, statusMessage: 'Invalid anime id' })

    const hit = cache.get(refId)
    if (hit && Date.now() - hit.at < TTL_MS) return sendPng(event, hit.png)

    try {
        const seo = await getPublicAnimeSeo(event, await serverSupabaseServiceRole(event), refId)
        const png = await renderAnimeOgImage(seo)
        cache.set(refId, { at: Date.now(), png })
        return sendPng(event, png)
    } catch (err) {
        if (err?.statusCode !== 404) throw err
        return sendPng(event, await readFile(join(process.cwd(), 'public/og.png')), 300)
    }
})
