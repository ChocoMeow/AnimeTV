<script setup>
/**
 * Horizontal chip scroller: fade edges + chevron buttons.
 * Put AppChip (or similar) in the default slot; call rebind() when chip count changes.
 */
defineProps({
    /** Larger chevrons (related tabs); smaller for episode ranges */
    large: { type: Boolean, default: false },
    gapClass: { type: String, default: 'gap-2' },
})

const scrollEl = ref(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
let resizeObserver = null

function update() {
    const el = scrollEl.value
    if (!el) {
        canScrollLeft.value = false
        canScrollRight.value = false
        return
    }
    const max = el.scrollWidth - el.clientWidth
    // Small epsilon so sub-pixel leftovers don't leave a useless extra click
    canScrollLeft.value = el.scrollLeft > 4
    canScrollRight.value = el.scrollLeft < max - 4
}

/** -1 = left, 1 = right. Snaps to the edge when near the end. */
function scrollByDir(direction) {
    const el = scrollEl.value
    if (!el) return
    const max = Math.max(0, el.scrollWidth - el.clientWidth)
    const step = Math.max(el.clientWidth * 0.75, 120)
    const remaining = direction > 0 ? max - el.scrollLeft : el.scrollLeft
    const delta = remaining <= step * 1.2 ? remaining : step
    el.scrollTo({ left: el.scrollLeft + direction * delta, behavior: 'smooth' })
}

function rebind() {
    nextTick(() => {
        resizeObserver?.disconnect()
        resizeObserver = null
        const el = scrollEl.value
        update()
        if (!el) return
        resizeObserver = new ResizeObserver(update)
        resizeObserver.observe(el)
    })
}

defineExpose({ rebind, update })

onMounted(rebind)
onUnmounted(() => resizeObserver?.disconnect())
</script>

<template>
    <div class="chip-scroll relative min-w-0 w-full">
        <div
            class="chip-scroll-viewport"
            :class="{
                'chip-scroll-viewport--wide': large,
                'is-fade-left': canScrollLeft,
                'is-fade-right': canScrollRight,
            }"
        >
            <div
                ref="scrollEl"
                class="flex overflow-x-auto overflow-y-visible scrollbar-none scroll-smooth py-px"
                :class="gapClass"
                @scroll="update"
            >
                <slot />
            </div>
        </div>

        <div
            class="chip-scroll-edge chip-scroll-edge--left"
            :class="canScrollLeft ? 'opacity-100' : 'opacity-0 pointer-events-none'"
        >
            <button type="button" class="chip-scroll-btn" :class="{ 'chip-scroll-btn--lg': large }" aria-label="向左捲動" @click="scrollByDir(-1)">
                <span class="material-symbols-rounded" :class="large ? 'text-2xl' : 'text-lg'">chevron_left</span>
            </button>
        </div>
        <div
            class="chip-scroll-edge chip-scroll-edge--right"
            :class="canScrollRight ? 'opacity-100' : 'opacity-0 pointer-events-none'"
        >
            <button type="button" class="chip-scroll-btn" :class="{ 'chip-scroll-btn--lg': large }" aria-label="向右捲動" @click="scrollByDir(1)">
                <span class="material-symbols-rounded" :class="large ? 'text-2xl' : 'text-lg'">chevron_right</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.scrollbar-none {
    -ms-overflow-style: none;
    scrollbar-width: none;
}
.scrollbar-none::-webkit-scrollbar {
    display: none;
}

.chip-scroll-viewport {
    --chip-fade: 2.75rem;
}
.chip-scroll-viewport--wide {
    --chip-fade: 4.5rem;
}
.chip-scroll-viewport.is-fade-left {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--chip-fade));
    mask-image: linear-gradient(to right, transparent, #000 var(--chip-fade));
}
.chip-scroll-viewport.is-fade-right {
    -webkit-mask-image: linear-gradient(to left, transparent, #000 var(--chip-fade));
    mask-image: linear-gradient(to left, transparent, #000 var(--chip-fade));
}
.chip-scroll-viewport.is-fade-left.is-fade-right {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--chip-fade), #000 calc(100% - var(--chip-fade)), transparent);
    mask-image: linear-gradient(to right, transparent, #000 var(--chip-fade), #000 calc(100% - var(--chip-fade)), transparent);
}

.chip-scroll-edge {
    @apply pointer-events-none absolute inset-y-0 z-10 flex items-center transition-opacity duration-200;
}
.chip-scroll-edge--left {
    @apply left-0 justify-start;
}
.chip-scroll-edge--right {
    @apply right-0 justify-end;
}

.chip-scroll-btn {
    @apply pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full
           bg-white/80 text-gray-900 ring-1 ring-black/10 backdrop-blur-sm
           transition-colors hover:bg-white
           dark:bg-gray-950/80 dark:text-white dark:ring-white/15 dark:hover:bg-gray-950;
}
.chip-scroll-btn--lg {
    @apply h-10 w-10;
}
</style>
