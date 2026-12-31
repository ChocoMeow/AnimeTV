<script setup>
import { useSlidingPill } from '~/features/welcome/composables/useSlidingPill'
import { useWelcomeReveal } from '~/features/welcome/composables/useWelcomeReveal'

const props = defineProps({
    tabs: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])

const sectionEl = useTemplateRef('sectionEl')
const tabListEl = useTemplateRef('tabListEl')
const { isVisible, revealClass } = useWelcomeReveal(sectionEl, { threshold: 0.14, trackVisibility: true })

const activeTabId = ref('')
const activeTabIndex = computed(() => Math.max(0, props.tabs.findIndex((t) => t.id === activeTabId.value)))
const { pill: tabPill, pillStyle: tabPillStyle, setBtnRef: setTabBtnRef, sync: syncTabPill } = useSlidingPill(tabListEl, activeTabIndex)

watch(
    () => props.tabs,
    (next) => {
        if (!next?.length) return
        if (!next.some((t) => t.id === activeTabId.value)) activeTabId.value = next[0].id
        nextTick(() => syncTabPill(false))
    },
    { immediate: true },
)

const activeTab = computed(() => props.tabs[activeTabIndex.value] || null)
const activeItems = computed(() => activeTab.value?.items || [])

function padRow(items, minCards = 6) {
    if (!items.length) return []
    const out = []
    while (out.length < minCards) out.push(...items)
    return out
}

const marqueeRows = computed(() => {
    const items = activeItems.value
    if (!items.length) return []
    const split = Math.ceil(items.length / 2)
    const rows = [
        { id: 'r1', direction: 'left', featuredParity: 0, items: padRow(items.slice(0, split)) },
    ]
    if (items.length >= 2) {
        const rest = items.slice(split)
        rows.push({ id: 'r2', direction: 'right', featuredParity: 1, items: padRow(rest.length ? rest : [...items].reverse()) })
    }
    return rows
})
</script>

<template>
    <section ref="sectionEl" id="popular" class="popular-section scroll-mt-24 py-16 sm:py-24" :class="revealClass">
        <div class="mx-auto max-w-6xl px-4 text-center sm:px-6">
            <h2 class="popular-heading text-3xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-5xl">
                熱門動畫
            </h2>
            <p class="popular-sub mt-2.5 text-sm font-medium tracking-wide text-gray-500 dark:text-gray-400 sm:text-base">
                每日新番與精選片單
            </p>

            <!-- Segmented Pill Tab Bar with sliding indicator -->
            <div
                v-if="tabs.length"
                ref="tabListEl"
                class="popular-tabs relative mt-8 inline-flex max-w-full flex-wrap items-center justify-center gap-1 overflow-hidden rounded-full bg-black/[0.05] p-1.5 ring-1 ring-black/[0.06] dark:bg-[#171719] dark:ring-white/[0.08] sm:mt-10 sm:flex-nowrap"
                role="tablist"
                aria-label="動畫分類"
            >
                <div
                    v-if="tabPill.ready"
                    class="popular-tab-pill pointer-events-none absolute left-0 top-0 rounded-full bg-gray-950 shadow-sm dark:bg-white"
                    :class="{ 'is-animated': tabPill.animate }"
                    :style="tabPillStyle"
                    aria-hidden="true"
                />
                <button
                    v-for="(tab, idx) in tabs"
                    :key="tab.id"
                    :ref="(el) => setTabBtnRef(idx, el)"
                    type="button"
                    role="tab"
                    :aria-selected="tab.id === activeTab?.id"
                    class="relative z-10 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-semibold transition-colors duration-300 sm:px-8 sm:py-3 sm:text-sm"
                    :class="
                        tab.id === activeTab?.id
                            ? ['text-white dark:text-[#0A0A0A]', !tabPill.ready && 'bg-gray-950 shadow-sm dark:bg-white']
                            : 'text-gray-600 hover:text-gray-950 dark:text-gray-300 dark:hover:text-white'
                    "
                    @click="activeTabId = tab.id"
                >
                    {{ tab.label }}
                </button>
            </div>
        </div>

        <!-- Loading skeleton -->
        <div v-if="loading && !activeItems.length" class="mt-10 space-y-5 overflow-hidden px-4 sm:mt-14">
            <div class="flex justify-center gap-5">
                <div v-for="n in 4" :key="`s1-${n}`" class="h-44 w-72 shrink-0 animate-pulse rounded-[1.75rem] bg-black/10 dark:bg-white/5 sm:h-56 sm:w-80" />
            </div>
            <div class="flex translate-x-16 justify-center gap-5">
                <div v-for="n in 4" :key="`s2-${n}`" class="h-44 w-72 shrink-0 animate-pulse rounded-[1.75rem] bg-black/10 dark:bg-white/5 sm:h-56 sm:w-80" />
            </div>
        </div>

        <!-- 2-Row Opposite-Direction Continuous Marquee -->
        <Transition v-else name="grid-fade" mode="out-in">
            <div :key="activeTab?.id" class="popular-marquee-stage mt-10 space-y-4 sm:mt-14 sm:space-y-6" :class="{ 'is-offscreen': !isVisible }">
                <div
                    v-for="row in marqueeRows"
                    :key="row.id"
                    class="popular-marquee-row"
                    :class="row.direction === 'left' ? 'popular-row-enter-left' : 'popular-row-enter-right'"
                >
                    <div
                        class="popular-marquee-track"
                        :class="row.direction === 'left' ? 'track-left' : 'track-right'"
                    >
                        <div
                            v-for="copy in 2"
                            :key="`${row.id}-copy-${copy}`"
                            class="popular-marquee-set"
                            :aria-hidden="copy === 2 || undefined"
                        >
                            <button
                                v-for="(item, idx) in row.items"
                                :key="`${row.id}-${copy}-${idx}-${item.refId}`"
                                type="button"
                                class="popular-card group"
                                :class="{ 'is-featured-tile': idx % 2 === row.featuredParity }"
                                :tabindex="copy === 2 ? -1 : 0"
                                @click="emit('select', item)"
                            >
                                <AppImage
                                    :src="item.banner || item.image"
                                    :alt="item.title"
                                    class="absolute inset-0"
                                    :img-class="item.banner ? 'object-cover object-center transition-transform duration-700 group-hover:scale-105' : 'object-cover object-top transition-transform duration-700 group-hover:scale-105'"
                                />
                                <div class="popular-card-veil absolute inset-0 transition-opacity duration-300" />
                                <div class="absolute inset-x-0 bottom-0 z-10 p-4 text-left sm:p-5">
                                    <p class="line-clamp-1 text-sm font-bold text-white drop-shadow sm:text-base">
                                        {{ item.title }}
                                    </p>
                                    <div class="mt-1 flex items-center gap-2 text-xs text-white/75">
                                        <span v-if="item.score" class="inline-flex items-center gap-0.5 font-semibold text-white">
                                            <span class="material-symbols-rounded text-xs text-yellow-400" aria-hidden="true">star</span>
                                            {{ item.score }}
                                        </span>
                                        <span v-if="item.premiereYear">{{ item.premiereYear }}</span>
                                        <span v-if="item.tags?.[0]" class="truncate">{{ item.tags[0] }}</span>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Transition>
    </section>
</template>

<style scoped>
.popular-marquee-stage {
    --row-gap: 1rem;
    position: relative;
    overflow: hidden;
    contain: layout style paint;
    padding-block: 0.5rem;
}

.popular-marquee-stage.is-offscreen .popular-marquee-track {
    animation-play-state: paused;
}

@media (min-width: 64em) {
    .popular-marquee-stage {
        --row-gap: 1.35rem;
        mask-image: linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%);
        -webkit-mask-image: linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%);
    }
}

.popular-marquee-row {
    width: 100%;
    overflow: visible;
}

.popular-marquee-track {
    display: flex;
    width: max-content;
    will-change: transform;
}

.popular-marquee-set {
    display: flex;
    flex-shrink: 0;
    gap: var(--row-gap);
    padding-right: var(--row-gap);
}

.track-left { animation: marquee-left 44s linear infinite; }
.track-right { animation: marquee-right 48s linear infinite; }

.popular-marquee-row:hover .popular-marquee-track,
.popular-marquee-row:focus-within .popular-marquee-track {
    animation-play-state: paused;
}

@keyframes marquee-left {
    0% { transform: translate3d(0, 0, 0); }
    100% { transform: translate3d(-50%, 0, 0); }
}

@keyframes marquee-right {
    0% { transform: translate3d(-50%, 0, 0); }
    100% { transform: translate3d(0, 0, 0); }
}

.popular-card {
    position: relative;
    flex: 0 0 auto;
    width: 17.5rem;
    aspect-ratio: 16 / 11;
    overflow: hidden;
    border-radius: 1.5rem;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: #141416;
    cursor: pointer;
    transition:
        transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
        box-shadow 320ms ease;
}

.popular-card:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.85);
    outline-offset: 3px;
}

.popular-card-veil {
    background: linear-gradient(180deg, rgba(10, 10, 10, 0.38) 0%, rgba(10, 10, 10, 0.32) 52%, rgba(10, 10, 10, 0.9) 100%);
}

.popular-card.is-featured-tile .popular-card-veil {
    background: linear-gradient(180deg, rgba(10, 10, 10, 0.04) 0%, rgba(10, 10, 10, 0.14) 55%, rgba(10, 10, 10, 0.85) 100%);
}

.popular-card:hover .popular-card-veil {
    background: linear-gradient(180deg, rgba(10, 10, 10, 0.02) 0%, rgba(10, 10, 10, 0.12) 55%, rgba(10, 10, 10, 0.86) 100%);
}

@media (min-width: 64em) {
    .popular-card {
        width: clamp(19rem, 23vw, 24rem);
        border-radius: 1.85rem;
    }

    .popular-card:hover {
        transform: translateY(-4px);
        box-shadow: 0 24px 48px -20px rgba(0, 0, 0, 0.65);
    }
}

.grid-fade-enter-active,
.grid-fade-leave-active {
    transition: opacity 240ms ease;
}

.grid-fade-enter-from,
.grid-fade-leave-to {
    opacity: 0;
}

/* ── Scroll Reveal & Sliding Pill ── */
.popular-heading {
    clip-path: inset(0 0% 0 0);
    transition:
        clip-path 680ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 480ms ease;
}

.popular-sub {
    transition:
        opacity 520ms ease 140ms,
        transform 560ms cubic-bezier(0.22, 1, 0.36, 1) 140ms;
}

.popular-tabs {
    transform-origin: center;
    transition:
        transform 720ms cubic-bezier(0.22, 1, 0.36, 1) 200ms,
        opacity 460ms ease 180ms;
}

.popular-tab-pill {
    will-change: transform, width;
}

.popular-tab-pill.is-animated {
    transition:
        transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
        width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.popular-row-enter-left,
.popular-row-enter-right {
    transition:
        transform 900ms cubic-bezier(0.22, 1, 0.36, 1) 300ms,
        opacity 640ms ease 280ms;
}

.popular-row-enter-right {
    transition-delay: 380ms;
}

.reveal-armed .popular-heading {
    clip-path: inset(0 100% 0 0);
    opacity: 0;
}

.reveal-armed .popular-sub {
    opacity: 0;
    transform: translateY(10px);
}

.reveal-armed .popular-tabs {
    transform: scaleX(0.32) scaleY(0.92);
    opacity: 0;
}

.reveal-armed .popular-row-enter-left {
    transform: translateX(-110px);
    opacity: 0;
}

.reveal-armed .popular-row-enter-right {
    transform: translateX(110px);
    opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
    .track-left,
    .track-right {
        animation: none;
    }

    .popular-heading,
    .popular-sub,
    .popular-tabs,
    .popular-tab-pill,
    .popular-row-enter-left,
    .popular-row-enter-right,
    .popular-card,
    .grid-fade-enter-active,
    .grid-fade-leave-active {
        transition: none !important;
        clip-path: none !important;
        transform: none !important;
        opacity: 1 !important;
    }

    .popular-marquee-row {
        overflow-x: auto;
        scrollbar-width: none;
        padding-inline: 1rem;
    }

    .popular-marquee-row::-webkit-scrollbar {
        display: none;
    }
}
</style>
