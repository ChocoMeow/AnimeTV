<script setup>
/**
 * App open splash: pure 60/120fps SVG intro (stroke draw -> 3D SVG fade-in ->
 * clipped specular sweep) followed by a unified pass-through vector portal dive
 * synced with #__nuxt scaling (0.92 -> 1.0).
 */
const INTRO_MS = 920
const SHRINK_MS = 135
const DIVE_MS = 480
const FADE_MS = 200

// Matches public/icons/logo.svg & icon.svg (144x144 viewBox rendered at 128x128)
const CONTOURS = [
    'M9.04 123.19 L56.62 27.65 C59.1 22.8 63.4 20.25 68.63 20.25 L93.27 20.36 L101.64 50.24 L134.89 68.35 L39.01 121.41 C36.2 122.9 33.8 123.47 31.78 123.47 L9.56 123.47 Z',
    'M74.4 44.5 L52.7 88.1 L81.74 72.46 Z',
    'M95.45 123.4 L89.24 100.78 L111.7 88.42 L121.29 123.5 Z',
]
const LOGO_PATH = CONTOURS.join(' ')
const BASE_SCALE = 128 / 144

const splashDone = useState('app-splash-done', () => false)
const show = ref(false)
const phase = ref('intro') // 'intro' | 'portal' | 'fade'
const iosBottomPad = ref(0)

const rootEl = useTemplateRef('rootEl')
const canvasEl = useTemplateRef('canvasEl')
const stageEl = useTemplateRef('stageEl')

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
        const stage = stageEl.value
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

        const sRect = stage?.getBoundingClientRect()
        const cx = sRect?.width ? sRect.left - rect.left + sRect.width / 2 : vw / 2
        const cy = sRect?.height ? sRect.top - rect.top + sRect.height / 2 : vh / 2

        let start = 0
        function frame(now) {
            if (!start) start = now
            const elapsed = now - start
            const { scale, logoOpacity, backdropAlpha, rimAlpha, appScale } = sampleExit(elapsed)

            if (stage) {
                stage.style.transform = `scale(${scale})`
                stage.style.opacity = String(logoOpacity)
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
    // iOS standalone PWA (status-bar-style: default) starts below the status bar;
    // balance with matching bottom padding so the logo sits at physical screen center.
    iosBottomPad.value = navigator.standalone && innerHeight > innerWidth
        ? Math.max(0, Math.min(80, screen.height - innerHeight))
        : 0

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    await sleep(reduced ? 240 : INTRO_MS)
    await nextTick()

    if (reduced) {
        phase.value = 'fade'
        await sleep(FADE_MS)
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
            :class="{
                'pointer-events-none': phase !== 'intro',
                'opacity-0 transition-opacity duration-200 ease-out': phase === 'fade',
            }"
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div v-if="phase !== 'portal'" class="absolute inset-0 bg-white dark:bg-gray-950" />
            <canvas v-show="phase === 'portal'" ref="canvasEl" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />

            <!-- 128x128 pure vector splash logo stage (matches 144x144 canvas BASE_SCALE 1:1) -->
            <div
                ref="stageEl"
                class="relative h-32 w-32 shrink-0 origin-center will-change-[transform,opacity]"
                :class="{ 'splash-rig': phase === 'intro' }"
            >
                <!-- 1. Glowing vector outline draw-in -->
                <svg
                    v-if="phase === 'intro'"
                    viewBox="0 0 144 144"
                    fill="none"
                    aria-hidden="true"
                    class="splash-outline pointer-events-none absolute inset-0 h-full w-full overflow-visible text-[#27272A] dark:text-white"
                >
                    <path
                        v-for="(d, i) in CONTOURS"
                        :key="i"
                        :d="d"
                        pathLength="1"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="splash-stroke"
                    />
                </svg>

                <!-- 2. 3D vector logo SVG -->
                <AppLogo
                    class="h-full w-full"
                    :class="{ 'splash-logo-in': phase === 'intro' }"
                    loading="eager"
                    fetchpriority="high"
                />

                <!-- 3. Clipped diagonal specular sheen sweep -->
                <svg
                    v-if="phase === 'intro'"
                    viewBox="0 0 144 144"
                    fill="none"
                    aria-hidden="true"
                    class="pointer-events-none absolute inset-0 h-full w-full"
                >
                    <defs>
                        <clipPath id="splash-a-clip" clipPathUnits="userSpaceOnUse">
                            <path :d="LOGO_PATH" clip-rule="evenodd" />
                        </clipPath>
                        <linearGradient id="splash-sheen" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0" stop-color="#fff" stop-opacity="0" />
                            <stop offset="0.3" stop-color="#fff" stop-opacity="0.35" />
                            <stop offset="0.5" stop-color="#fff" stop-opacity="0.9" />
                            <stop offset="0.7" stop-color="#fff" stop-opacity="0.35" />
                            <stop offset="1" stop-color="#fff" stop-opacity="0" />
                        </linearGradient>
                    </defs>
                    <g clip-path="url(#splash-a-clip)">
                        <rect x="44" y="-36" width="56" height="216" fill="url(#splash-sheen)" class="splash-shimmer" />
                    </g>
                </svg>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.splash-rig { animation: splash-rig 720ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.splash-outline { animation: splash-outline-fade 640ms cubic-bezier(0.4, 0, 0.2, 1) both; }
.dark .splash-outline { filter: drop-shadow(0 0 8px rgba(255, 255, 255, 0.7)); }
.splash-logo-in { animation: splash-logo-in 520ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.splash-stroke {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: splash-draw 430ms cubic-bezier(0.16, 1, 0.3, 1) both;
}
.splash-shimmer {
    transform-box: fill-box;
    transform-origin: center;
    animation: splash-shimmer 500ms cubic-bezier(0.35, 0, 0.2, 1) 420ms both;
}

@keyframes splash-rig {
    0% { transform: translateY(6px) scale(0.9); }
    62% { transform: translateY(0) scale(1.03); }
    100% { transform: translateY(0) scale(1); }
}
@keyframes splash-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes splash-outline-fade { 0%, 58% { opacity: 1; } 100% { opacity: 0; } }
@keyframes splash-logo-in { 0%, 35% { opacity: 0; } 100% { opacity: 1; } }
@keyframes splash-shimmer {
    0% { transform: translateX(-120px) rotate(25deg); opacity: 0; }
    20%, 80% { opacity: 0.95; }
    100% { transform: translateX(120px) rotate(25deg); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
    .splash-rig, .splash-logo-in { animation: none !important; }
    .splash-outline, .splash-shimmer { display: none; }
}
</style>
