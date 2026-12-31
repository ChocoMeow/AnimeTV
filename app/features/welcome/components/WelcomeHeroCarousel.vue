<script setup>
const props = defineProps({
    slides: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])
const clipId = `hero-curve-${useId()}`

const viewportEl = useTemplateRef('viewportEl')
const ringEl = useTemplateRef('ringEl')
const viewportWidth = ref(1280)

const count = computed(() => props.slides.length)

// Repeat the full slide sequence when count < 10 so the 360° cylinder has a gentle curve
const ringPanels = computed(() => {
    const list = props.slides
    if (!list.length) return []
    if (list.length === 1) return [{ slide: list[0], realIndex: 0, slot: 0, key: `only-${list[0].refId || 0}` }]
    const repeats = list.length < 10 ? Math.ceil(10 / list.length) : 1
    const out = []
    for (let r = 0; r < repeats; r++) {
        for (let i = 0; i < list.length; i++) {
            const slot = r * list.length + i
            out.push({ slide: list[i], realIndex: i, slot, key: `r${r}-i${i}-${list[i].refId || i}` })
        }
    }
    return out
})

const ringCount = computed(() => ringPanels.value.length)
const stepDeg = computed(() => (ringCount.value > 1 ? 360 / ringCount.value : 0))

const geometry = computed(() => {
    const vw = Math.max(320, viewportWidth.value)
    const isDesktop = vw >= 1024
    const isTablet = vw >= 768
    const cardW = isDesktop
        ? Math.min(Math.round(vw * 0.54), 780)
        : isTablet
            ? Math.min(Math.round(vw * 0.68), 620)
            : Math.max(260, vw - 56)
    const cardH = isDesktop
        ? Math.round(cardW * 0.54)
        : isTablet
            ? Math.round(cardW * 0.58)
            : Math.round(cardW * 0.66)
    const gap = isDesktop ? 26 : isTablet ? 20 : 14
    const n = Math.max(ringCount.value, 10)
    const radius = Math.round((cardW + gap) / (2 * Math.tan(Math.PI / n)))
    const perspective = Math.round(radius * (isDesktop ? 0.56 : isTablet ? 0.66 : 0.82))
    return { cardW, cardH, gap, radius, perspective }
})

const ringAngle = ref(0)
const isDragging = ref(false)
const isPaused = ref(false)
const isInView = ref(true)

// Imperative drag state — updates ringEl.style.transform in rAF without CSS var / Vue re-render cascades
let dragAxis = null // null | 'x' | 'y'
let dragStartX = 0
let dragStartY = 0
let dragStartAngle = 0
let liveAngle = 0
let lastPointerX = 0
let lastPointerTime = 0
let velocityPxPerMs = 0
let dragRaf = 0
let didDrag = false

const activeSlot = computed(() => {
    if (ringCount.value <= 1) return 0
    const raw = Math.round(ringAngle.value / stepDeg.value)
    return ((raw % ringCount.value) + ringCount.value) % ringCount.value
})

const activeRealIndex = computed(() => (count.value ? ringPanels.value[activeSlot.value]?.realIndex ?? 0 : 0))

function normalizeAngle180(deg) {
    let a = deg % 360
    if (a > 180) a -= 360
    if (a < -180) a += 360
    return a
}

const renderedPanels = computed(() => {
    const step = stepDeg.value || 36
    const rearThreshold = Math.max(82, step * 2.6)
    return ringPanels.value.map((panel) => {
        const rel = normalizeAngle180(panel.slot * step - ringAngle.value)
        const abs = Math.abs(rel)
        const isCenter = abs < step * 0.45
        const hidden = abs > rearThreshold
        const opacity = abs > step * 1.65 ? 0 : abs > step * 0.5 ? 0.84 : 1
        return {
            ...panel,
            rel,
            abs,
            isCenter,
            hidden,
            eager: abs <= step * 1.5,
            panelStyle: {
                transform: `rotateY(${-panel.slot * step}deg) translateZ(${-geometry.value.radius}px)`,
                opacity,
            },
        }
    })
})

function stepBy(deltaSlots) {
    if (ringCount.value <= 1) return
    const snapped = Math.round(ringAngle.value / stepDeg.value) * stepDeg.value
    ringAngle.value = snapped + deltaSlots * stepDeg.value
}

function goToRealIndex(targetRealIndex) {
    if (count.value <= 1) return
    const current = activeRealIndex.value
    if (targetRealIndex === current) return
    let diff = targetRealIndex - current
    if (diff > count.value / 2) diff -= count.value
    if (diff < -count.value / 2) diff += count.value
    stepBy(diff)
}

function onPanelClick(panel) {
    if (didDrag) return
    if (panel.isCenter) {
        emit('select', panel.slide)
    } else {
        const deltaSlots = Math.round(panel.rel / stepDeg.value)
        if (deltaSlots !== 0) stepBy(deltaSlots)
    }
}

function onPointerDown(event) {
    if (ringCount.value <= 1) return
    if (event.button !== 0 && event.pointerType === 'mouse') return
    dragAxis = null
    didDrag = false
    dragStartX = event.clientX
    dragStartY = event.clientY
    dragStartAngle = ringAngle.value
    liveAngle = ringAngle.value
    lastPointerX = event.clientX
    lastPointerTime = performance.now()
    velocityPxPerMs = 0
}

function onPointerMove(event) {
    if (dragStartX === 0 && dragStartY === 0 && !isDragging.value) return
    const dx = event.clientX - dragStartX
    const dy = event.clientY - dragStartY

    if (!dragAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        if (Math.abs(dy) > Math.abs(dx)) {
            dragAxis = 'y'
            return
        }
        dragAxis = 'x'
        isDragging.value = true
        didDrag = true
        event.currentTarget?.setPointerCapture?.(event.pointerId)
    }
    if (dragAxis !== 'x') return

    const now = performance.now()
    const dt = Math.max(1, now - lastPointerTime)
    velocityPxPerMs = 0.7 * velocityPxPerMs + 0.3 * ((event.clientX - lastPointerX) / dt)
    lastPointerX = event.clientX
    lastPointerTime = now

    const degPerPx = stepDeg.value / (geometry.value.cardW + geometry.value.gap)
    liveAngle = dragStartAngle - dx * degPerPx

    if (!dragRaf) {
        dragRaf = requestAnimationFrame(() => {
            dragRaf = 0
            if (ringEl.value && isDragging.value) {
                ringEl.value.style.transform = `translateZ(${geometry.value.radius}px) rotateY(${liveAngle}deg)`
            }
        })
    }
}

function onPointerEnd(event) {
    const wasHorizontal = dragAxis === 'x'
    dragAxis = null
    dragStartX = 0
    dragStartY = 0

    if (!wasHorizontal) return
    if (dragRaf) {
        cancelAnimationFrame(dragRaf)
        dragRaf = 0
    }
    isDragging.value = false
    event.currentTarget?.releasePointerCapture?.(event.pointerId)

    // Apply subtle flick momentum so quick swipes feel crisp on Safari touch & trackpad
    const degPerPx = stepDeg.value / (geometry.value.cardW + geometry.value.gap)
    const projected = liveAngle - velocityPxPerMs * 140 * degPerPx
    const snapped = Math.round(projected / stepDeg.value) * stepDeg.value
    if (ringEl.value) ringEl.value.style.transform = ''
    ringAngle.value = snapped

    setTimeout(() => {
        didDrag = false
    }, 60)
}

function specIconLabel(slide) {
    if (!slide) return []
    const epValue = slide.duration ? `${slide.duration} 分鐘` : slide.episodes ? `共 ${slide.episodes} 集` : '繁中更新'
    return [
        { icon: 'schedule', label: slide.duration ? '片長' : '集數', value: epValue },
        { icon: 'calendar_month', label: '開播', value: slide.premiereYear || slide.year || '近期' },
        {
            icon: slide.score ? 'star' : 'sell',
            label: slide.score ? '評分' : '分類',
            value: slide.score ? `${slide.score} / 5` : (slide.tags?.[0] || '動畫'),
        },
    ]
}

const stageStyle = computed(() => ({
    '--card-w': `${geometry.value.cardW}px`,
    '--card-h': `${geometry.value.cardH}px`,
    '--perspective': `${geometry.value.perspective}px`,
}))

const ringStyle = computed(() => ({
    transform: `translateZ(${geometry.value.radius}px) rotateY(${ringAngle.value}deg)`,
}))

let resizeObserver = null
let visObserver = null
let autoTimer = null

onMounted(() => {
    if (!import.meta.client) return
    if (viewportEl.value) {
        viewportWidth.value = viewportEl.value.clientWidth || window.innerWidth
        if ('ResizeObserver' in window) {
            resizeObserver = new ResizeObserver((entries) => {
                const w = entries[0]?.contentRect?.width
                if (w) viewportWidth.value = w
            })
            resizeObserver.observe(viewportEl.value)
        }
        if ('IntersectionObserver' in window) {
            visObserver = new IntersectionObserver(
                (entries) => { isInView.value = entries.some((e) => e.isIntersecting) },
                { threshold: 0 },
            )
            visObserver.observe(viewportEl.value)
        }
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        autoTimer = setInterval(() => {
            if (isInView.value && !isPaused.value && !isDragging.value && ringCount.value > 1) {
                stepBy(1)
            }
        }, 5500)
    }
})

onBeforeUnmount(() => {
    if (dragRaf) cancelAnimationFrame(dragRaf)
    resizeObserver?.disconnect()
    visObserver?.disconnect()
    if (autoTimer) clearInterval(autoTimer)
})
</script>

<template>
    <div
        class="hero-carousel-wrap relative w-full select-none"
        @mouseenter="isPaused = true"
        @mouseleave="isPaused = false"
    >
        <!-- Concave-top rounded clipPath for the 3D curved cinema panels -->
        <svg class="pointer-events-none absolute h-0 w-0" aria-hidden="true">
            <defs>
                <clipPath :id="clipId" clipPathUnits="objectBoundingBox">
                    <path
                        d="M 0.037,0.008 Q 0.500,0.066 0.963,0.008 C 0.985,0.005 1,0.028 1,0.086 L 1,0.926 C 1,0.967 0.984,1 0.963,1 L 0.037,1 C 0.016,1 0,0.967 0,0.926 L 0,0.086 C 0,0.028 0.015,0.005 0.037,0.008 Z"
                    />
                </clipPath>
            </defs>
        </svg>
        <!-- Loading skeleton -->
        <div v-if="loading && !count" class="flex items-center justify-center gap-5 overflow-hidden px-4 py-12">
            <div class="hidden h-[20rem] w-[18rem] shrink-0 animate-pulse rounded-[1.75rem] bg-black/10 dark:bg-white/5 lg:block" />
            <div class="h-[22rem] w-full max-w-[46rem] shrink-0 animate-pulse rounded-[1.75rem] bg-black/10 dark:bg-white/10" />
            <div class="hidden h-[20rem] w-[18rem] shrink-0 animate-pulse rounded-[1.75rem] bg-black/10 dark:bg-white/5 lg:block" />
        </div>

        <!-- Inside-the-Cylinder 3D Curved Cinema Ring -->
        <div
            v-else-if="ringPanels.length"
            ref="viewportEl"
            class="cylinder-stage"
            :class="{ 'is-dragging': isDragging }"
            :style="stageStyle"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerEnd"
            @pointercancel="onPointerEnd"
        >
            <div
                ref="ringEl"
                class="cylinder-ring"
                :class="{ 'is-animated': !isDragging }"
                :style="ringStyle"
            >
                <article
                    v-for="panel in renderedPanels"
                    :key="panel.key"
                    class="cylinder-panel group"
                    :class="{ 'is-center': panel.isCenter, 'is-rear': panel.hidden }"
                    :style="panel.panelStyle"
                    :aria-hidden="(!panel.isCenter && panel.abs > stepDeg * 1.3) || undefined"
                    @click="onPanelClick(panel)"
                >
                    <div
                        class="panel-surface relative h-full w-full overflow-hidden bg-gray-900"
                        :style="{ clipPath: `url(#${clipId})` }"
                    >
                        <AppImage
                            :src="panel.slide.banner || panel.slide.image"
                            :alt="panel.slide.title"
                            class="pointer-events-none absolute inset-0"
                            :img-class="panel.slide.banner ? 'object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]' : 'object-cover object-[center_20%] transition-transform duration-700 group-hover:scale-[1.03]'"
                            :loading="panel.eager ? 'eager' : 'lazy'"
                            :fetchpriority="panel.isCenter ? 'high' : undefined"
                        />

                        <div
                            class="absolute inset-0 transition-opacity duration-500"
                            :class="panel.isCenter ? 'panel-scrim-center' : 'panel-scrim-side group-hover:opacity-75'"
                        />

                        <div
                            v-if="!panel.hidden"
                            class="panel-meta-full absolute inset-x-0 bottom-0 z-10 flex flex-col gap-4 p-5 sm:p-7 md:flex-row md:items-end md:justify-between lg:p-8"
                            :class="{ 'is-visible': panel.isCenter }"
                        >
                            <div class="min-w-0 max-w-md">
                                <h2 class="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-white drop-shadow-md sm:text-3xl lg:text-4xl">
                                    {{ panel.slide.title }}
                                </h2>
                                <p v-if="panel.slide.englishTitle" class="mt-1.5 hidden truncate text-xs font-medium tracking-wide text-white/75 sm:block">
                                    {{ panel.slide.englishTitle }}
                                </p>
                            </div>

                            <div class="flex flex-wrap items-center gap-3 sm:gap-5">
                                <template v-for="(spec, sIdx) in specIconLabel(panel.slide)" :key="spec.label">
                                    <div v-if="sIdx > 0" class="hidden h-7 w-px bg-white/20 sm:block" aria-hidden="true" />
                                    <div class="flex items-center gap-2.5 text-white">
                                        <span class="flex size-8 items-center justify-center rounded-full bg-black/45 ring-1 ring-white/20 sm:size-9">
                                            <span class="material-symbols-rounded text-base text-white sm:text-lg" aria-hidden="true">{{ spec.icon }}</span>
                                        </span>
                                        <div class="leading-tight">
                                            <p class="text-[0.65rem] font-medium text-white/65">{{ spec.label }}</p>
                                            <p class="text-xs font-semibold tabular-nums text-white sm:text-sm">{{ spec.value }}</p>
                                        </div>
                                    </div>
                                </template>
                            </div>
                        </div>

                        <div
                            v-if="!panel.hidden"
                            class="panel-meta-side absolute inset-x-0 bottom-0 z-10 p-5 text-left sm:p-7"
                            :class="{ 'is-visible': !panel.isCenter }"
                        >
                            <p class="line-clamp-2 text-base font-semibold leading-snug text-white/90 drop-shadow sm:text-lg">
                                {{ panel.slide.title }}
                            </p>
                        </div>
                    </div>
                </article>
            </div>
        </div>

        <!-- Subtle pagination pills -->
        <div v-if="count > 1" class="mt-2 flex items-center justify-center gap-2">
            <button
                v-for="(slide, idx) in slides"
                :key="slide.refId || idx"
                type="button"
                class="h-1.5 rounded-full transition-all duration-300"
                :class="
                    idx === activeRealIndex
                        ? 'w-9 bg-gray-950 dark:bg-white'
                        : 'w-1.5 bg-black/20 hover:bg-black/40 dark:bg-white/25 dark:hover:bg-white/50'
                "
                :aria-label="`切換至 ${slide.title}`"
                @click="goToRealIndex(idx)"
            />
        </div>
    </div>
</template>

<style scoped>
.cylinder-stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    padding-block: 3.25rem 2.75rem;
    overflow: hidden;
    perspective: var(--perspective, 950px);
    perspective-origin: 50% 78%;
    cursor: grab;
    touch-action: pan-y;
    isolation: isolate;
}

@media (min-width: 64em) {
    .cylinder-stage {
        padding-block: 5rem 3.5rem;
    }
}

.cylinder-stage.is-dragging {
    cursor: grabbing;
}

.cylinder-ring {
    position: relative;
    width: var(--card-w);
    height: var(--card-h);
    transform-style: preserve-3d;
    will-change: transform;
}

.cylinder-ring.is-animated {
    transition: transform 680ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cylinder-panel {
    position: absolute;
    inset: 0;
    cursor: pointer;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transition: opacity 380ms ease;
}

.cylinder-panel.is-rear {
    visibility: hidden;
    pointer-events: none;
}

.panel-scrim-center {
    background: linear-gradient(
        180deg,
        rgba(10, 10, 10, 0.06) 0%,
        rgba(10, 10, 10, 0.04) 44%,
        rgba(10, 10, 10, 0.56) 74%,
        rgba(10, 10, 10, 0.92) 100%
    );
}

.panel-scrim-side {
    background: linear-gradient(
        180deg,
        rgba(10, 10, 10, 0.28) 0%,
        rgba(10, 10, 10, 0.4) 55%,
        rgba(10, 10, 10, 0.88) 100%
    );
}

.panel-meta-full,
.panel-meta-side {
    opacity: 0;
    pointer-events: none;
    transition:
        opacity 300ms ease,
        transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-meta-full {
    transform: translateY(0.5rem);
}

.panel-meta-full.is-visible,
.panel-meta-side.is-visible {
    opacity: 1;
    transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
    .cylinder-ring.is-animated,
    .cylinder-panel,
    .panel-meta-full,
    .panel-meta-side {
        transition: none;
    }
}
</style>
