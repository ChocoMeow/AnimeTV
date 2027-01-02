import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import satori from 'satori'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { formatViews, formatYearMonth } from '#shared/utils/format'

const WIDTH = 1200
const HEIGHT = 630
const IDLE_UNLOAD_MS = 60 * 1000

let wasmReady
let assetsPromise
let idleTimer
let activeRenders = 0
let renderChain = Promise.resolve()

function asset(key) {
    return useStorage('assets:server').getItemRaw(key)
        .then((raw) => {
            if (!raw) throw new Error(`Missing server asset: ${key}`)
            return Buffer.from(raw)
        })
}

function ensureWasm() {
    if (!wasmReady) {
        wasmReady = asset('og/resvg.wasm')
            .then((wasm) => initWasm(wasm))
            .catch((err) => { wasmReady = null; throw err })
    }
    return wasmReady
}

function loadAssets() {
    clearTimeout(idleTimer)
    if (!assetsPromise) {
        assetsPromise = Promise.all([
            asset('fonts/NotoSansTC-Regular.otf'),
            asset('fonts/NotoSansTC-Bold.otf'),
            readFile(join(process.cwd(), 'public/icons/logo.svg')),
        ])
            .then(([regular, bold, logo]) => ({ regular, bold, logoUri: dataUri(logo, 'image/svg+xml') }))
            .catch((err) => { assetsPromise = null; throw err })
    }
    return assetsPromise
}

function enqueueRender(task) {
    const next = renderChain.then(task, task)
    renderChain = next.catch(() => {})
    return next
}

function clip(value, max) {
    const text = String(value || '').replace(/\s+/g, ' ').trim()
    return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

function dataUri(buffer, mime) {
    return `data:${mime};base64,${Buffer.from(buffer).toString('base64')}`
}

async function fetchPoster(url) {
    if (!url) return null
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
        if (!response.ok) return null
        const buffer = Buffer.from(await response.arrayBuffer())
        if (!buffer.length || buffer.length > 5 * 1024 * 1024) return null
        const mime = response.headers.get('content-type')?.split(';')[0] || 'image/jpeg'
        return dataUri(buffer, mime.startsWith('image/') ? mime : 'image/jpeg')
    } catch {
        return null
    }
}

function statsLine(seo) {
    return [
        seo.score > 0 && `★ ${seo.score}`,
        seo.views > 0 && `${formatViews(seo.views)} 觀看`,
        formatYearMonth(seo.premiereDate),
    ].filter(Boolean).join(' · ')
}

function tagLine(seo) {
    return (seo.tags || []).slice(0, 3).join(' · ')
}

const box = (style, children) => ({ type: 'div', props: { style, children } })
const img = (src, size, style = {}) => ({
    type: 'img',
    props: { src, width: size, height: size, style: { width: `${size}px`, height: `${size}px`, ...style } },
})

function cardTree({ seo, logoUri, posterUri }) {
    const title = clip(seo.title || 'AnimeTV', 28)
    const stats = statsLine(seo)
    const tags = tagLine(seo)
    const description = clip(seo.description, 52)
    const wordmark = 30
    const mark = wordmark * 1.45

    return box({
        width: WIDTH,
        height: HEIGHT,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        background: '#08080a',
        color: '#f4f4f5',
        fontFamily: 'Noto Sans TC',
    }, [
        box({
            position: 'absolute',
            inset: 26,
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 30,
        }),
        box({
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 48,
        }, [
            box({
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                width: 640,
            }, [
                box({ display: 'flex', alignItems: 'center', marginBottom: 28 }, [
                    img(logoUri, mark, { transform: `translateY(${-wordmark * 0.041}px)` }),
                    box({
                        marginLeft: -wordmark * 0.06,
                        transform: `translateY(${wordmark * 0.041}px)`,
                        fontSize: wordmark,
                        fontWeight: 700,
                        letterSpacing: '-0.025em',
                        color: '#fafafa',
                        lineHeight: 1,
                    }, 'nimeTV'),
                ]),
                box({
                    fontSize: title.length > 16 ? 46 : 56,
                    fontWeight: 700,
                    lineHeight: 1.16,
                    color: '#fafafa',
                }, title),
                stats && box({ marginTop: 22, fontSize: 24, color: '#d4d4d8' }, stats),
                tags && box({ marginTop: 12, fontSize: 22, color: '#a1a1aa' }, tags),
                box({ marginTop: 28, width: 64, height: 2, background: '#eceef2' }),
                description && box({ marginTop: 22, fontSize: 22, lineHeight: 1.45, color: '#a1a1aa' }, description),
            ].filter(Boolean)),
            posterUri
                ? {
                    type: 'img',
                    props: {
                        src: posterUri,
                        width: 280,
                        height: 392,
                        style: { width: 280, height: 392, borderRadius: 18, objectFit: 'cover' },
                    },
                }
                : img(logoUri, 280),
        ]),
    ])
}

export async function renderAnimeOgImage(seo) {
    const posterUri = await fetchPoster(seo?.image)

    return enqueueRender(async () => {
        activeRenders += 1
        try {
            const [, assets] = await Promise.all([ensureWasm(), loadAssets()])
            const svg = await satori(cardTree({ seo: seo || {}, logoUri: assets.logoUri, posterUri }), {
                width: WIDTH,
                height: HEIGHT,
                fonts: [
                    { name: 'Noto Sans TC', data: assets.regular, weight: 400, style: 'normal' },
                    { name: 'Noto Sans TC', data: assets.bold, weight: 700, style: 'normal' },
                ],
            })

            let resvg
            let rendered
            try {
                resvg = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } })
                rendered = resvg.render()
                return Buffer.from(rendered.asPng())
            } finally {
                rendered?.free?.()
                resvg?.free?.()
            }
        } finally {
            if (--activeRenders === 0) {
                idleTimer = setTimeout(() => { if (activeRenders === 0) assetsPromise = null }, IDLE_UNLOAD_MS)
                idleTimer.unref?.()
            }
        }
    })
}
