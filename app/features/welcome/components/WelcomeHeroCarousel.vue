<script setup>
const props = defineProps({
    slides: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])
const clipId = `hero-curve-${useId()}`

const viewportEl = useTemplateRef('viewportEl')
const viewportWidth = ref(1280)

const count = computed(() => props.slides.length)

// Repeat the full slide sequence when count < 10 so the 360° cylinder has a gentle curve with zero seam duplicates
const ringPanels = computed(() => {
    const list = props.slides
    if (!list.length) return []
    if (list.length === 1) return [{ slide: list[0], realIndex: 0, slot: 0, key: `only-${list[0].refId || 0}` }]
    const repeats = list.length < 10 ? Math.ceil(10 / list.length) : 1
    const out = []
    for (let r = 0; r < repeats; r++) {
        for (let i = 0; i < list.length; i++) {
            const slot = r * list.length + i
            out.push({
                slide: list[i],
                realIndex: i,
                slot,
                key: `r${r}-i${i}-${list[i].refId || i}`,
            })
        }
    }
    return out
})

const ringCount = computed(() => ringPanels.value.length)
const stepDeg = computed(() => (ringCount.value > 1 ? 360 / ringCount.value : 0))

// Responsive card geometry + exact cylinder apothem R = (W + gap) / (2 * tan(π / N))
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

// Continuous rotation angle in degrees (increases as we advance forward to the right)
const ringAngle = ref(0)
const isDragging = ref(false)
const isPaused = ref(false)
const dragStartX = ref(0)
const dragStartAngle = ref(0)
let didDrag = false

// Which panel slot is currently front-center (slot sits at -slot * stepDeg, so center is +ringAngle / stepDeg)
const activeSlot = computed(() => {
    if (ringCount.value <= 1) return 0
    const raw = Math.round(ringAngle.value / stepDeg.value)
    return ((raw % ringCount.value) + ringCount.value) % ringCount.value
})

const activeRealIndex = computed(() => {
    if (!count.value) return 0
    return ringPanels.value[activeSlot.value]?.realIndex ?? 0
})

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
                transform: `rotateY(${-panel.slot * step}deg) translateZ(calc(var(--radius) * -1))`,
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
    isDragging.value = true
    didDrag = false
    dragStartX.value = event.clientX
    dragStartAngle.value = ringAngle.value
    event.currentTarget?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event) {
    if (!isDragging.value) return
    const dx = event.clientX - dragStartX.value
    if (Math.abs(dx) > 6) didDrag = true
    // Dragging left (dx < 0) advances right panels toward center (ringAngle increases); dragging right moves left panels in
    const degPerPx = stepDeg.value / (geometry.value.cardW + geometry.value.gap)
    ringAngle.value = dragStartAngle.value - dx * degPerPx
}

function onPointerEnd(event) {
    if (!isDragging.value) return
    isDragging.value = false
    event.currentTarget?.releasePointerCapture?.(event.pointerId)
    // Snap cleanly to the nearest slot along the cylinder
    ringAngle.value = Math.round(ringAngle.value / stepDeg.value) * stepDeg.value
    setTimeout(() => {
        didDrag = false
    }, 60)
}

function formatDurationOrEpisodes(slide) {
    if (!slide) return null
    if (slide.duration) return `${slide.duration} 分鐘`
    if (slide.episodes) return `共 ${slide.episodes} 集`
    return '繁中更新'
}

function specIconLabel(slide) {
    if (!slide) return []
    return [
        {
            icon: 'schedule',
            label: slide.duration ? '片長' : '集數',
            value: formatDurationOrEpisodes(slide),
        },
        {
            icon: 'calendar_month',
            label: '開播',
            value: slide.premiereYear || slide.year || '近期',
        },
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
    '--radius': `${geometry.value.radius}px`,
    '--perspective': `${geometry.value.perspective}px`,
    '--ring-angle': `${ringAngle.value}deg`,
}))

let resizeObserver = null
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
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        autoTimer = setInterval(() => {
            if (!isPaused.value && !isDragging.value && ringCount.value > 1) {
                stepBy(1)
            }
        }, 5500)
    }
})

onBeforeUnmount(() => {
    if (resizeObserver) resizeObserver.disconnect()
    if (autoTimer) clearInterval(autoTimer)
})
</script>

<template>
    <div
        class="hero-carousel-wrap relative w-full select-none"
        @mouseenter="isPaused = true"
        @mouseleave="isPaused = false"
    >
        <!-- Reusable G1 tangent-continuous concave-top rounded clipPath applied permanently to all panels (zero snap) -->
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

        <!-- True Inside-the-Cylinder 3D Curved Cinema Ring -->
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
            <div class="cylinder-ring" :class="{ 'is-animated': !isDragging }">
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
                                        <span class="flex size-8 items-center justify-center rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/20 sm:size-9">
                                            <span class="material-symbols-rounded text-base text-[#FEF08A] sm:text-lg" aria-hidden="true">{{ spec.icon }}</span>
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
                        ? 'w-9 bg-gray-950 dark:bg-[#FEF08A]'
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
    /* Generous vertical padding for 3D-flared outer wings, overflow hidden keeps cards strictly inside stage */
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
    /* Shift cylinder center forward by +R so the front-most panel sits cleanly at z = 0 (crisp 1:1 scale) */
    transform: translateZ(var(--radius)) rotateY(var(--ring-angle, 0deg));
}

.cylinder-ring.is-animated {
    transition: transform 720ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cylinder-panel {
    position: absolute;
    inset: 0;
    cursor: pointer;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transition: opacity 420ms ease;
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
        opacity 320ms ease,
        transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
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
