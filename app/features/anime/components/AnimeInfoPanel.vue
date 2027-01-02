<script setup>
/**
 * Watch-page info: description, tags, facts, characters, staff.
 * Below lg it collapses to a short description preview; from lg up it is always open.
 */
const props = defineProps({
    description: { type: String, default: '' },
    tags: { type: Array, default: () => [] },
    /** `{ key, label, value, note?, live? }[]` */
    details: { type: Array, default: () => [] },
    anilist: { type: Object, default: null },
    director: { type: String, default: '' },
})

/** Scraped text has stray indents (U+3000) and runs of blank lines: blank line = paragraph, single break = line */
const paragraphs = computed(() => {
    const text = props.description.split(/\r\n?|\n/).map((line) => line.trim()).join('\n').trim()
    return text ? text.split(/\n{2,}/) : ['暫無簡介']
})

const detailsOpen = ref(false)
const detailPanel = ref(null)
const anilistInfo = ref(null)
let panelTimer = 0

function clearPanelStyle() {
    document.documentElement.style.overflowAnchor = ''
    const el = detailPanel.value
    if (!el) return
    el.style.height = ''
    el.style.overflow = ''
    el.style.transition = ''
}

/** After collapsing from the bottom, bring the description back below the fixed site header. */
function scrollToDescription(behavior) {
    const el = detailPanel.value
    if (!el) return
    const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    if (el.getBoundingClientRect().top < offset) el.scrollIntoView({ behavior, block: 'start' })
}

async function toggleDetails() {
    if (window.matchMedia('(min-width: 1024px)').matches) return
    const el = detailPanel.value
    if (!el || el.style.height) return

    const start = el.offsetHeight
    const opening = !detailsOpen.value
    // Scroll anchoring would yank the page while the panel changes height
    document.documentElement.style.overflowAnchor = 'none'
    detailsOpen.value = opening

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await nextTick()
        if (opening) anilistInfo.value?.rebind?.()
        else scrollToDescription('instant')
        clearPanelStyle()
        return
    }

    el.style.transition = 'none'
    el.style.height = `${start}px`
    el.style.overflow = 'hidden'
    await nextTick()

    el.style.height = 'auto'
    const end = el.offsetHeight
    el.style.height = `${start}px`
    el.offsetHeight
    requestAnimationFrame(() => {
        el.style.transition = 'height 0.56s cubic-bezier(0.32, 0.72, 0, 1)'
        el.style.height = `${end}px`
        if (!opening) scrollToDescription('smooth')
    })

    clearTimeout(panelTimer)
    panelTimer = window.setTimeout(() => {
        clearPanelStyle()
        if (opening) anilistInfo.value?.rebind?.()
    }, 600)
}

onBeforeUnmount(() => {
    clearTimeout(panelTimer)
    clearPanelStyle()
})
</script>

<template>
    <div ref="detailPanel" class="detail-shell scroll-mt-20" :class="{ 'is-open': detailsOpen }">
        <button
            type="button"
            class="detail-preview w-full text-left lg:hidden"
            :aria-expanded="detailsOpen"
            aria-controls="anime-detail-panel"
            aria-label="展開作品資訊"
            @click="toggleDetails"
        >
            <span class="detail-preview-text text-gray-700 dark:text-gray-200">{{ paragraphs.join(' ') }}</span>
            <span class="detail-preview-arrow material-symbols-rounded text-gray-900 dark:text-white" aria-hidden="true">expand_more</span>
        </button>

        <div id="anime-detail-panel" class="detail-full">
            <div class="space-y-7">
                <div class="min-w-0 space-y-5">
                    <div class="space-y-3 leading-[1.8] text-gray-700 dark:text-gray-200">
                        <p v-for="(paragraph, i) in paragraphs" :key="i" class="whitespace-pre-line">{{ paragraph }}</p>
                    </div>

                    <ul
                        v-if="tags.length"
                        class="detail-extra flex flex-wrap gap-2"
                        :class="{ 'is-visible': detailsOpen }"
                        aria-label="標籤"
                    >
                        <li v-for="tag in tags" :key="tag">
                            <NuxtLink
                                :to="`/show-all-anime?tags=${encodeURIComponent(tag)}`"
                                class="inline-flex h-8 items-center rounded-full bg-black/5 px-3.5 text-sm leading-none text-gray-800 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-gray-100 dark:hover:bg-white/20"
                            >{{ tag }}</NuxtLink>
                        </li>
                    </ul>
                </div>

                <section
                    v-if="details.length"
                    class="detail-extra pt-3"
                    :class="{ 'is-visible': detailsOpen }"
                    aria-labelledby="anime-facts-heading"
                >
                    <h2 id="anime-facts-heading" class="mb-4 text-lg font-bold text-gray-900 dark:text-white">詳細資訊</h2>
                    <dl class="facts">
                        <div v-for="detail in details" :key="detail.key" class="min-w-0 border-t border-black/10 pt-3 dark:border-white/15">
                            <dt class="text-sm text-gray-600 dark:text-gray-400">{{ detail.label }}</dt>
                            <dd class="fact-value mt-1 text-base font-semibold leading-snug text-gray-900 dark:text-white sm:text-lg sm:leading-snug">
                                <span v-if="detail.live" class="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500 align-middle" aria-hidden="true" />{{ detail.value }}
                                <span v-if="detail.note" class="block text-sm font-normal text-gray-600 dark:text-gray-400">{{ detail.note }}</span>
                            </dd>
                        </div>
                    </dl>
                </section>
            </div>

            <AnimeAnilistInfo
                v-if="anilist"
                ref="anilistInfo"
                class="detail-extra mt-10"
                :class="{ 'is-visible': detailsOpen }"
                :anilist="anilist"
                :director="director"
            />

            <button
                type="button"
                class="detail-extra mt-6 inline-flex h-10 items-center text-sm font-semibold text-gray-900 dark:text-white lg:hidden"
                :class="{ 'is-visible': detailsOpen }"
                @click="toggleDetails"
            >顯示較少</button>
        </div>
    </div>
</template>

<style scoped>
.detail-shell {
    position: relative;
    container-type: inline-size;
}

/* Few, wide columns: long values wrap inside their own cell and the row grows with them */
.facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem 1rem;
}
.fact-value {
    overflow-wrap: anywhere;
    text-wrap: pretty;
}
@container (min-width: 36rem) {
    .facts {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 1.75rem 2rem;
    }
}

.detail-preview {
    display: none;
    position: relative;
    padding-bottom: 1.25rem; /* room for the arrow */
}
.detail-preview-text {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 5;
    line-height: 1.625;
    /* Fixed lengths (5 lines = 8.125em) so short text isn't faded */
    -webkit-mask-image: linear-gradient(to bottom, #000 5.5em, rgb(0 0 0 / 0.5) 7em, transparent 8.125em);
    mask-image: linear-gradient(to bottom, #000 5.5em, rgb(0 0 0 / 0.5) 7em, transparent 8.125em);
}
.detail-preview-arrow {
    position: absolute;
    left: 50%;
    bottom: 0;
    transform: translateX(-50%);
    font-size: 1.5rem;
    line-height: 1;
    font-variation-settings: 'FILL' 0, 'wght' 700, 'GRAD' 0, 'opsz' 24;
}

/* Exact complement of lg: fractional widths (zoom) fall between max-width: 1023px and min-width: 1024px */
@media not all and (min-width: 1024px) {
    .detail-preview {
        display: block;
    }
    .detail-full {
        display: none;
    }
    .detail-shell.is-open .detail-preview {
        display: none;
    }
    .detail-shell.is-open .detail-full {
        display: block;
    }
    .detail-extra {
        opacity: 0;
        transition: opacity 0.5s cubic-bezier(0.32, 0.72, 0, 1);
    }
    .detail-extra.is-visible {
        opacity: 1;
    }
}

@media (prefers-reduced-motion: reduce) {
    .detail-extra {
        transition: none;
    }
}

a:focus-visible,
button:focus-visible {
    @apply outline-none ring-2 ring-gray-900 dark:ring-white ring-offset-2 dark:ring-offset-gray-950;
}
</style>
