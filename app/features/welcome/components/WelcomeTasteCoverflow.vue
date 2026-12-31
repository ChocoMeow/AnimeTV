<script setup>
const props = defineProps({
    items: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    revealed: { type: Boolean, default: true },
    armed: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
})

const emit = defineEmits(['select'])

const isWaitingReveal = computed(() => props.armed && !props.revealed)
const trackEl = useTemplateRef('trackEl')

const activeIndex = ref(0)
const isPaused = ref(false)
const isDragging = ref(false)

// Imperative drag state: axis-locked + rAF-batched so vertical Safari scroll and horizontal swipes never stutter
let dragAxis = null // null | 'x' | 'y'
let dragStartX = 0
let dragStartY = 0
let dragOffset = 0
let lastX = 0
let lastTime = 0
let velocityPxPerMs = 0
let dragRaf = 0
let didDrag = false

const count = computed(() => props.items.length)

function wrapIndex(idx) {
    if (!count.value) return 0
    return ((idx % count.value) + count.value) % count.value
}

function circularOffset(index, active, total) {
    if (total <= 1) return 0
    let diff = index - active
    const half = total / 2
    if (diff > half) diff -= total
    if (diff < -half) diff += total
    return diff
}

// Track previous offsets so the single item teleporting around the hidden back (-3 <-> +3) never flies across
const prevOffsets = ref([])
const instantSet = ref(new Set())

watch(
    [activeIndex, count],
    ([nextActive, total]) => {
        if (!total) {
            prevOffsets.value = []
            instantSet.value = new Set()
            return
        }
        const nextOffsets = Array.from({ length: total }, (_, idx) => circularOffset(idx, nextActive, total))
        const teleporting = new Set()
        if (prevOffsets.value.length === total) {
            const wrapThreshold = Math.floor(total / 2)
            for (let i = 0; i < total; i++) {
                if (Math.abs(nextOffsets[i] - prevOffsets.value[i]) > wrapThreshold) {
                    teleporting.add(i)
                }
            }
        }
        instantSet.value = teleporting
        prevOffsets.value = nextOffsets
    },
    { immediate: true },
)

const cards = computed(() => {
    const total = count.value
    return props.items.map((item, index) => {
        const offset = circularOffset(index, activeIndex.value, total)
        let slotClass = 'slot-hidden-right'
        if (offset === 0) slotClass = 'slot-0'
        else if (offset === -1) slotClass = 'slot-m1'
        else if (offset === 1) slotClass = 'slot-1'
        else if (offset === -2) slotClass = 'slot-m2'
        else if (offset === 2) slotClass = 'slot-2'
        else if (offset < -2) slotClass = 'slot-hidden-left'

        return {
            item,
            index,
            offset,
            slotClass,
            isInstant: instantSet.value.has(index),
            key: item.refId || `taste-${index}`,
        }
    })
})

function step(delta) {
    if (count.value <= 1) return
    activeIndex.value = wrapIndex(activeIndex.value + delta)
}

function handleCardClick(card) {
    if (didDrag) return
    if (card.offset === 0) {
        emit('select', card.item)
    } else {
        activeIndex.value = card.index
    }
}

function onPointerDown(event) {
    if (count.value <= 1) return
    if (event.button !== 0 && event.pointerType === 'mouse') return
    dragAxis = null
    dragStartX = event.clientX
    dragStartY = event.clientY
    dragOffset = 0
    lastX = event.clientX
    lastTime = performance.now()
    velocityPxPerMs = 0
    didDrag = false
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
    const dt = Math.max(1, now - lastTime)
    velocityPxPerMs = 0.7 * velocityPxPerMs + 0.3 * ((event.clientX - lastX) / dt)
    lastX = event.clientX
    lastTime = now

    dragOffset = Math.max(-130, Math.min(130, dx * 0.65))
    if (!dragRaf) {
        dragRaf = requestAnimationFrame(() => {
            dragRaf = 0
            if (trackEl.value && isDragging.value) {
                trackEl.value.style.transform = `translate3d(${dragOffset}px, 0, 0)`
            }
        })
    }
}

function finishDrag(event) {
    const wasHorizontal = dragAxis === 'x'
    dragAxis = null
    dragStartX = 0
    dragStartY = 0
    if (!wasHorizontal) return

    if (dragRaf) {
        cancelAnimationFrame(dragRaf)
        dragRaf = 0
    }
    const dx = dragOffset
    const vx = velocityPxPerMs
    dragOffset = 0
    isDragging.value = false
    event?.currentTarget?.releasePointerCapture?.(event.pointerId)
    if (trackEl.value) trackEl.value.style.transform = ''

    if (Math.abs(dx) > 34 || Math.abs(vx) > 0.35) {
        step((dx !== 0 ? dx : vx) < 0 ? 1 : -1)
    }
    setTimeout(() => {
        didDrag = false
    }, 50)
}

let autoTimer = null
onMounted(() => {
    if (!import.meta.client) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    autoTimer = setInterval(() => {
        if (props.active && !isPaused.value && !isDragging.value && count.value > 1) step(1)
    }, 6000)
})

onBeforeUnmount(() => {
    if (dragRaf) cancelAnimationFrame(dragRaf)
    if (autoTimer) clearInterval(autoTimer)
})
</script>

<template>
    <div
        class="taste-carousel select-none"
        @mouseenter="isPaused = true"
        @mouseleave="isPaused = false; finishDrag()"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="finishDrag"
        @pointercancel="finishDrag"
    >
        <!-- Skeleton -->
        <div v-if="loading && !count" class="mx-auto flex max-w-6xl items-center justify-center gap-6 px-4 py-8">
            <div class="hidden h-[20rem] w-[14rem] animate-pulse rounded-3xl bg-black/10 dark:bg-white/5 md:block" />
            <div class="h-[24rem] w-[16.5rem] animate-pulse rounded-3xl bg-black/10 dark:bg-white/10" />
            <div class="hidden h-[20rem] w-[14rem] animate-pulse rounded-3xl bg-black/10 dark:bg-white/5 md:block" />
        </div>

        <!-- 5-Card 3D Perspective Sliding Coverflow Fan (blooms outward from center on reveal) -->
        <div v-else-if="cards.length" class="coverflow-stage relative mx-auto w-full overflow-x-clip">
            <div
                ref="trackEl"
                class="coverflow-track"
                :class="{
                    'is-dragging': isDragging,
                    'is-collapsed': isWaitingReveal,
                }"
            >
                <button
                    v-for="card in cards"
                    :key="card.key"
                    type="button"
                    class="coverflow-card group"
                    :class="[card.slotClass, { 'is-instant': card.isInstant }]"
                    :tabindex="Math.abs(card.offset) <= 2 ? 0 : -1"
                    :aria-hidden="Math.abs(card.offset) > 2 || undefined"
                    :aria-label="card.offset === 0 ? `查看《${card.item.title}》` : `切換至《${card.item.title}》`"
                    @click="handleCardClick(card)"
                >
                    <div class="coverflow-inner">
                        <AppImage
                            :src="card.item.image"
                            :alt="card.item.title"
                            class="absolute inset-0 pointer-events-none"
                            img-class="object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        />
                        <!-- Dim side cards, clean bottom scrim on center -->
                        <div
                            class="absolute inset-0 transition-opacity duration-500"
                            :class="card.offset === 0 ? 'coverflow-scrim-center' : 'coverflow-scrim-side group-hover:opacity-60'"
                        />

                        <!-- Center card metadata with smooth reveal -->
                        <div
                            class="coverflow-meta absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-5 text-left"
                            :class="card.offset === 0 ? 'is-visible' : ''"
                        >
                            <div class="min-w-0 flex-1">
                                <h3 class="line-clamp-2 text-lg font-extrabold leading-tight tracking-tight text-white drop-shadow sm:text-xl">
                                    {{ card.item.title }}
                                </h3>
                                <p class="mt-1 truncate text-xs font-medium text-white/75 sm:text-sm">
                                    {{ card.item.tags?.slice(0, 2).join(' · ') || card.item.year || '人氣推薦' }}
                                </p>
                            </div>
                            <span
                                v-if="card.item.score"
                                class="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold tabular-nums text-white ring-1 ring-white/15 sm:text-sm"
                            >
                                <span class="material-symbols-rounded text-sm text-yellow-400" aria-hidden="true">star</span>
                                {{ card.item.score }}
                            </span>
                        </div>
                    </div>
                </button>
            </div>
        </div>

        <!-- Pill/dot pagination -->
        <div
            v-if="count > 1"
            class="coverflow-dots mt-6 flex items-center justify-center gap-2 sm:mt-8"
            :class="{ 'is-collapsed': isWaitingReveal }"
            role="tablist"
            aria-label="推薦頁碼"
        >
            <button
                v-for="(item, idx) in items"
                :key="item.refId || idx"
                type="button"
                role="tab"
                :aria-selected="idx === activeIndex"
                :aria-label="item.title"
                class="h-2 rounded-full transition-all duration-300"
                :class="
                    idx === activeIndex
                        ? 'w-11 bg-gray-950 dark:bg-white'
                        : 'w-2 bg-black/20 hover:bg-black/40 dark:bg-white/25 dark:hover:bg-white/45'
                "
                @click.stop="activeIndex = idx"
            />
        </div>
    </div>
</template>

<style scoped>
.taste-carousel {
    touch-action: pan-y;
}

.coverflow-stage {
    padding-block: 1.75rem;
    contain: layout style paint;
}

.coverflow-track {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: clamp(21rem, 48vw, 29rem);
    perspective: 1300px;
    will-change: transform;
}

.coverflow-card {
    position: absolute;
    width: clamp(13.5rem, 48vw, 19.5rem);
    aspect-ratio: 2 / 3;
    border-radius: 1.5rem;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    transform-style: preserve-3d;
    backface-visibility: hidden;
    will-change: transform, opacity;
    transition:
        transform 640ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.coverflow-track.is-dragging .coverflow-card,
.coverflow-card.is-instant {
    transition: none !important;
}

.coverflow-card:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.85);
    outline-offset: 4px;
}

.coverflow-inner {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 1.5rem;
    background: #141416;
    box-shadow: 0 22px 50px -20px rgba(0, 0, 0, 0.65);
    box-sizing: border-box;
    border: 1px solid rgba(255, 255, 255, 0.12);
}

.coverflow-scrim-center {
    background: linear-gradient(180deg, rgba(0, 0, 0, 0.02) 45%, rgba(0, 0, 0, 0.55) 75%, rgba(0, 0, 0, 0.92) 100%);
}

.coverflow-scrim-side {
    background: linear-gradient(180deg, rgba(10, 10, 10, 0.18) 0%, rgba(10, 10, 10, 0.55) 100%);
}

.coverflow-meta {
    opacity: 0;
    transform: translateY(0.5rem);
    pointer-events: none;
    transition:
        opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.coverflow-meta.is-visible {
    opacity: 1;
    transform: translateY(0);
}

/* 5-card symmetric 3D fan (drag offset applied to parent trackEl — zero CSS var cascade on cards) */
.slot-0 {
    z-index: 30;
    transform: translateZ(0) rotateY(0deg) scale(1);
    opacity: 1;
}

.slot-m1 {
    z-index: 20;
    transform: translateX(-86%) translateZ(-90px) rotateY(22deg) scale(0.92);
    opacity: 0.92;
}

.slot-1 {
    z-index: 20;
    transform: translateX(86%) translateZ(-90px) rotateY(-22deg) scale(0.92);
    opacity: 0.92;
}

.slot-m2 {
    z-index: 10;
    transform: translateX(-164%) translateZ(-190px) rotateY(32deg) scale(0.84);
    opacity: 0.72;
}

.slot-2 {
    z-index: 10;
    transform: translateX(164%) translateZ(-190px) rotateY(-32deg) scale(0.84);
    opacity: 0.72;
}

.slot-hidden-left {
    z-index: 0;
    transform: translateX(-230%) translateZ(-280px) rotateY(38deg) scale(0.74);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
}

.slot-hidden-right {
    z-index: 0;
    transform: translateX(230%) translateZ(-280px) rotateY(-38deg) scale(0.74);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
}

@media (min-width: 48em) {
    .slot-m1 {
        transform: translateX(-102%) translateZ(-80px) rotateY(20deg) scale(0.93);
    }
    .slot-1 {
        transform: translateX(102%) translateZ(-80px) rotateY(-20deg) scale(0.93);
    }
    .slot-m2 {
        transform: translateX(-194%) translateZ(-170px) rotateY(30deg) scale(0.86);
        opacity: 0.85;
    }
    .slot-2 {
        transform: translateX(194%) translateZ(-170px) rotateY(-30deg) scale(0.86);
        opacity: 0.85;
    }
    .slot-hidden-left {
        transform: translateX(-270%) translateZ(-260px) rotateY(38deg) scale(0.76);
    }
    .slot-hidden-right {
        transform: translateX(270%) translateZ(-260px) rotateY(-38deg) scale(0.76);
    }
}

/* Scroll-reveal fan-out entrance (matches video 00:12.0 -> 00:13.3: cards stack behind center then bloom outward) */
.coverflow-track.is-collapsed .coverflow-card {
    transform: translateX(0) translateZ(-120px) rotateY(0deg) scale(0.84) !important;
    opacity: 0 !important;
}

.coverflow-track.is-collapsed .coverflow-card.slot-0 {
    transform: translateX(0) translateZ(-40px) rotateY(0deg) scale(0.92) !important;
}

.coverflow-dots {
    transition:
        opacity 520ms cubic-bezier(0.22, 1, 0.36, 1) 260ms,
        transform 520ms cubic-bezier(0.22, 1, 0.36, 1) 260ms;
}

.coverflow-dots.is-collapsed {
    opacity: 0;
    transform: translateY(10px) scale(0.85);
}

@media (prefers-reduced-motion: reduce) {
    .coverflow-card,
    .coverflow-meta,
    .coverflow-dots {
        transition: none;
    }
}
</style>
