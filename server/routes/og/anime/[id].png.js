import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { serverSupabaseServiceRole } from '#supabase/server'
import { getPublicAnimeSeo } from '~~/server/services/animeMeta.service.js'
import { renderAnimeOgImage } from '~~/server/lib/og/animeOgImage.js'

const CACHE_DIR = process.env.NUXT_OG_CACHE_DIR || join(process.cwd(), '.cache', 'og')
const TTL_MS = 24 * 60 * 60 * 1000
const MAX_FILES = 1000

const inFlight = new Map()
let writes = 0
let pruning = false

function setPngHeaders(event, maxAge = 3600, cdnMaxAge = 604800, size) {
    setHeader(event, 'Content-Type', 'image/png')
    setHeader(event, 'Cache-Control', `public, max-age=${maxAge}, s-maxage=${cdnMaxAge}, stale-while-revalidate=86400`)
    setHeader(event, 'CDN-Cache-Control', `public, max-age=${cdnMaxAge}, stale-while-revalidate=86400`)
    if (size) setHeader(event, 'Content-Length', String(size))
}

function sendFile(event, path, size) {
    setPngHeaders(event, 3600, 604800, size)
    const stream = typeof globalThis.Bun?.file === 'function' ? globalThis.Bun.file(path).stream() : createReadStream(path)
    return sendStream(event, stream)
}

async function readCache(refId) {
    const path = join(CACHE_DIR, `${refId}.png`)
    try {
        const info = await stat(path)
        return info.size > 0 && Date.now() - info.mtimeMs < TTL_MS ? { path, size: info.size } : null
    } catch {
        return null
    }
}

async function writeCache(refId, png) {
    const path = join(CACHE_DIR, `${refId}.png`)
    const tmp = `${path}.${Date.now()}_${Math.random().toString(36).slice(2)}.tmp`
    try {
        await mkdir(CACHE_DIR, { recursive: true })
        await writeFile(tmp, png)
        await rename(tmp, path)
        if (++writes % 50 === 0 && !pruning) void pruneCache()
        return { path, size: png.byteLength }
    } catch {
        await unlink(tmp).catch(() => {})
        return null
    }
}

async function pruneCache() {
    pruning = true
    try {
        const now = Date.now()
        const entries = []
        for (const name of await readdir(CACHE_DIR)) {
            const path = join(CACHE_DIR, name)
            const info = await stat(path).catch(() => null)
            if (!info?.isFile()) continue
            if ((name.endsWith('.tmp') && now - info.mtimeMs > 60_000) || (name.endsWith('.png') && now - info.mtimeMs > TTL_MS + 60_000)) {
                await unlink(path).catch(() => {})
            } else if (name.endsWith('.png')) {
                entries.push({ path, mtimeMs: info.mtimeMs })
            }
        }
        if (entries.length > MAX_FILES) {
            entries.sort((a, b) => a.mtimeMs - b.mtimeMs)
            for (const { path } of entries.slice(0, entries.length - Math.floor(MAX_FILES * 0.85))) {
                await unlink(path).catch(() => {})
            }
        }
    } catch {
        /* ignore */
    } finally {
        pruning = false
    }
}

export default defineEventHandler(async (event) => {
    const refId = String(event.path || '').match(/\/og\/anime\/(\d{1,10})(?:\.png)?/)?.[1]
    if (!refId) throw createError({ statusCode: 400, statusMessage: 'Invalid anime id' })

    const hit = await readCache(refId)
    if (hit) return sendFile(event, hit.path, hit.size)

    let pending = inFlight.get(refId)
    if (!pending) {
        pending = (async () => {
            const seo = await getPublicAnimeSeo(event, await serverSupabaseServiceRole(event), refId)
            const png = await renderAnimeOgImage(seo)
            return (await writeCache(refId, png)) || { png }
        })().finally(() => inFlight.delete(refId))
        inFlight.set(refId, pending)
    }

    try {
        const result = await pending
        if (result.path) return sendFile(event, result.path, result.size)
        setPngHeaders(event, 3600, 604800, result.png.byteLength)
        return result.png
    } catch (err) {
        if (err?.statusCode !== 404) throw err
        setPngHeaders(event, 300, 300)
        return readFile(join(process.cwd(), 'public/og.png'))
    }
})
