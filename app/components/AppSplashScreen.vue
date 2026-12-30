<script setup>
/**
 * App open splash: Rive animated WebP logo -> pass-through vector portal dive
 * (anticipation shrink + cutout zoom synced with #__nuxt scaling 0.92 -> 1.0).
 */
const SPLASH_VISIBLE_MS = 620
const SHRINK_MS = 135
const DIVE_MS = 480
const REDUCED_EXIT_MS = 220

// Matches public/icons/icon.svg (144x144 viewBox -> 128x128 inside 160x160 Rive WebP)
const LOGO_PATH = 'M134.37 67.85 L134.89 68.17 L134.89 68.52 L132.38 69.94 L39.01 121.41 L34.86 122.89 L31.78 123.47 L9.56 123.47 L9.04 123.19 L56.62 27.65 L57.87 25.8 L60.4 23.27 L63.37 21.46 L66.39 20.55 L68.63 20.25 L93.27 20.36 L101.64 50.24 Z M74.16 44.28 L68.15 56.06 L59.15 74.62 L52.7 88.1 L52.88 88.28 L58.97 85.13 L81.74 72.46 L79.29 62.46 L74.79 45.86 Z M121.29 123.54 L118.13 123.47 L117.28 123.71 L116.44 123.47 L115.52 123.64 L109.69 123.47 L108.28 123.75 L107.16 123.47 L95.45 123.36 L89.24 100.78 L111.59 88.42 L111.92 88.89 L113.04 92.83 L119.51 116.17 L121.2 122.36 Z'
const BASE_SCALE = 128 / 144

const splashDone = useState('app-splash-done', () => false)
const show = ref(false)
const phase = ref('intro') // 'intro' | 'portal' | 'fade'
const iosBottomPad = ref(0)

const rootEl = useTemplateRef('rootEl')
const canvasEl = useTemplateRef('canvasEl')
const logoEl = useTemplateRef('logoEl')

let rafId = 0

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smoothstep = (t) => t * t * (3 - 2 * t)

function clearAppTransform() {
    const app = document.getElementById('__nuxt')
    if (!app) return
    app.style.transform = ''
    app.style.transformOrigin = ''
    app.style.willChange = ''
}

function sampleExit(elapsed) {
    if (elapsed <= SHRINK_MS) {
        const ease = 1 - Math.pow(1 - clamp01(elapsed / SHRINK_MS), 3)
        return { scale: 1 - 0.18 * ease, logoOpacity: 1, backdropAlpha: 1, rimAlpha: 0, appScale: 0.92 }
    }
    const u = clamp01((elapsed - SHRINK_MS) / DIVE_MS)
    const rimIn = clamp01(u / 0.22)
    const rimOut = u <= 0.45 ? 1 : 1 - clamp01((u - 0.45) / 0.45)
    return {
        scale: 0.82 * Math.pow(42, Math.pow(u, 2.3)),
        logoOpacity: 1 - smoothstep(clamp01(u / 0.34)),
        backdropAlpha: u > 0.56 ? 1 - smoothstep(clamp01((u - 0.56) / 0.44)) : 1,
        rimAlpha: 0.48 * rimIn * rimOut,
        appScale: 0.92 + 0.08 * (1 - Math.pow(1 - u, 3.2)),
    }
}

function runPortalExit() {
    return new Promise((resolve) => {
        const canvas = canvasEl.value
        const ctx = canvas && typeof Path2D !== 'undefined' ? canvas.getContext('2d') : null
        if (!ctx) return resolve()

        const path = new Path2D(LOGO_PATH)
        const totalMs = SHRINK_MS + DIVE_MS
        const isDark = document.documentElement.classList.contains('dark')
        const logoNode = logoEl.value?.$el ?? logoEl.value
        const app = document.getElementById('__nuxt')
        if (app) {
            app.style.transformOrigin = '50% 42vh'
            app.style.willChange = 'transform'
        }

        // Measure once up front (excludes Windows scrollbar so canvas matches flexbox 1:1 with zero per-frame reflow)
        const rect = (rootEl.value || canvas).getBoundingClientRect()
        const vw = rect.width || document.documentElement.clientWidth
        const vh = rect.height || document.documentElement.clientHeight
        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        canvas.width = Math.round(vw * dpr)
        canvas.height = Math.round(vh * dpr)

        const lRect = logoNode?.getBoundingClientRect()
        const cx = lRect?.width ? lRect.left - rect.left + lRect.width / 2 : vw / 2
        const cy = lRect?.height ? lRect.top - rect.top + lRect.height / 2 : vh / 2

        let start = 0
        function frame(now) {
            if (!start) start = now
            const elapsed = now - start
            const { scale, logoOpacity, backdropAlpha, rimAlpha, appScale } = sampleExit(elapsed)

            if (logoNode) {
                logoNode.style.transform = `scale(${scale})`
                logoNode.style.opacity = String(logoOpacity)
            }
            if (app) app.style.transform = `scale(${appScale.toFixed(5)})`

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, vw, vh)

            if (backdropAlpha > 0) {
                ctx.globalCompositeOperation = 'source-over'
                ctx.globalAlpha = backdropAlpha
                ctx.fillStyle = isDark ? '#0a0a0a' : '#ffffff'
                ctx.fillRect(0, 0, vw, vh)

                const s = BASE_SCALE * scale
                ctx.save()
                ctx.translate(cx, cy)
                ctx.scale(s, s)
                ctx.translate(-72, -72)

                ctx.globalCompositeOperation = 'destination-out'
                ctx.globalAlpha = 1
                ctx.fill(path, 'evenodd')

                if (rimAlpha > 0.01) {
                    ctx.globalCompositeOperation = 'source-over'
                    ctx.globalAlpha = rimAlpha * backdropAlpha
                    ctx.strokeStyle = isDark ? '#ffffff' : '#18181b'
                    ctx.lineWidth = 1.8 / s
                    ctx.lineJoin = 'round'
                    ctx.lineCap = 'round'
                    ctx.stroke(path)
                }
                ctx.restore()
            }

            if (elapsed < totalMs) {
                rafId = requestAnimationFrame(frame)
            } else {
                ctx.clearRect(0, 0, vw, vh)
                clearAppTransform()
                resolve()
            }
        }

        frame(performance.now())
    })
}

onMounted(async () => {
    document.documentElement.classList.remove('app-splash-pending')
    document.getElementById('app-splash-inline')?.remove()
    if (splashDone.value) return

    show.value = true
    // iOS standalone PWA (status-bar-style: default) starts the WebView below the status bar;
    // balance with matching bottom padding so the logo sits at the physical screen center.
    iosBottomPad.value = navigator.standalone && innerHeight > innerWidth
        ? Math.max(0, Math.min(80, screen.height - innerHeight))
        : 0
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    await sleep(reduced ? 240 : SPLASH_VISIBLE_MS)
    await nextTick()

    if (reduced) {
        phase.value = 'fade'
        await sleep(REDUCED_EXIT_MS)
    } else {
        const done = runPortalExit()
        phase.value = 'portal'
        await done
    }

    show.value = false
    splashDone.value = true
})

onUnmounted(() => {
    if (rafId) cancelAnimationFrame(rafId)
    clearAppTransform()
})
</script>

<template>
    <Teleport to="body">
        <div
            v-if="show"
            ref="rootEl"
            class="fixed inset-0 z-[2147483647] flex items-center justify-center overflow-hidden"
            :style="iosBottomPad ? { paddingBottom: `${iosBottomPad}px` } : undefined"
            :class="{ 'pointer-events-none': phase !== 'intro', 'opacity-0 transition-opacity duration-200 ease-out': phase === 'fade' }"
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div v-if="phase !== 'portal'" class="absolute inset-0 bg-white dark:bg-gray-950" />
            <canvas v-show="phase === 'portal'" ref="canvasEl" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
            <AppLogo
                ref="logoEl"
                light-src="/icons/splash_logo_dark.webp"
                dark-src="/icons/splash_logo.webp"
                class="h-40 w-40 origin-center will-change-[transform,opacity]"
                loading="eager"
                fetchpriority="high"
            />
        </div>
    </Teleport>
</template>
