<script setup>
const props = defineProps({
    title: { type: String, required: true },
    updated: { type: String, required: true },
    summary: { type: String, required: true },
    sections: { type: Array, required: true },
    relatedTo: { type: String, required: true },
    relatedTitle: { type: String, required: true },
    relatedDesc: { type: String, required: true },
})

const route = useRoute()
const activeId = ref(props.sections[0]?.id || '')
const mobileTocEl = useTemplateRef('mobileTocEl')
let scrollRaf = 0

function tocLinkClass(id, mobile = false) {
    const active = activeId.value === id
    if (mobile) {
        return active
            ? 'border-gray-950 bg-gray-950 text-white dark:border-white dark:bg-white dark:text-gray-950'
            : 'border-black/[0.08] bg-white text-gray-600 dark:border-white/[0.08] dark:bg-[#141416] dark:text-gray-300'
    }
    return active
        ? 'bg-black/[0.05] font-semibold text-gray-950 dark:bg-white/[0.08] dark:text-white'
        : 'text-gray-500 hover:bg-black/[0.03] hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
}

function syncActiveSection() {
    const offset = window.innerWidth >= 1024 ? 120 : window.innerWidth >= 640 ? 172 : 160
    let current = props.sections[0]?.id || ''
    for (const section of props.sections) {
        const el = document.getElementById(section.id)
        if (el && el.getBoundingClientRect().top <= offset) current = section.id
    }
    activeId.value = current
}

function revealActiveChip() {
    const nav = mobileTocEl.value
    const chip = nav?.querySelector(`[data-section="${activeId.value}"]`)
    if (!nav || !chip) return
    nav.scrollTo({
        left: Math.max(0, chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2),
        behavior: 'smooth',
    })
}

function onScroll() {
    if (scrollRaf) return
    scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0
        syncActiveSection()
    })
}

function scrollToSection(id) {
    activeId.value = id
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    history.replaceState(history.state, '', `#${id}`)
}

watch(activeId, () => nextTick(revealActiveChip))

onMounted(() => {
    const hash = route.hash.slice(1)
    if (props.sections.some((section) => section.id === hash)) activeId.value = hash
    syncActiveSection()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
})

onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
    if (scrollRaf) cancelAnimationFrame(scrollRaf)
})
</script>

<template>
    <main class="relative z-10">
        <a
            href="#legal-article"
            class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-gray-950 focus:px-4 focus:py-2 focus:text-sm focus:text-white dark:focus:bg-white dark:focus:text-gray-950"
        >
            跳到本文
        </a>

        <section class="mx-auto max-w-6xl px-4 pb-5 pt-5 sm:px-6 sm:pb-8 sm:pt-16">
            <p class="text-xs font-bold uppercase tracking-[0.22em] text-gray-400 dark:text-gray-500">法律文件</p>
            <div class="mt-3 flex flex-wrap items-end justify-between gap-3">
                <h1 class="text-4xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-5xl">
                    {{ title }}
                </h1>
                <p class="text-xs font-medium text-gray-500 dark:text-gray-400">最後更新：{{ updated }}</p>
            </div>
            <p class="mt-4 max-w-2xl text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
                {{ summary }}
            </p>
        </section>

        <nav
            class="sticky top-[72px] z-30 border-y border-black/[0.06] bg-[#FAFAF8]/95 py-2 backdrop-blur-md dark:border-white/[0.08] dark:bg-gray-950/95 sm:top-[88px] lg:hidden"
            aria-label="本頁目錄"
        >
            <div ref="mobileTocEl" class="flex items-center gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
                <a
                    v-for="section in sections"
                    :key="section.id"
                    :href="`#${section.id}`"
                    :data-section="section.id"
                    class="shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-medium no-underline transition-colors"
                    :class="tocLinkClass(section.id, true)"
                    @click.prevent="scrollToSection(section.id)"
                >
                    {{ section.label }}
                </a>
            </div>
        </nav>

        <div class="mx-auto grid max-w-6xl gap-8 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-12 lg:pb-24 lg:pt-0">
            <aside class="hidden lg:sticky lg:top-28 lg:block lg:self-start">
                <nav aria-label="本頁目錄">
                    <p class="text-xs font-bold uppercase tracking-[0.18em] text-gray-400 dark:text-gray-500">本頁目錄</p>
                    <ol class="mt-4 space-y-1">
                        <li v-for="(section, index) in sections" :key="section.id">
                            <a
                                :href="`#${section.id}`"
                                class="flex items-start gap-3 rounded-2xl px-3 py-2.5 text-sm no-underline transition-colors"
                                :class="tocLinkClass(section.id)"
                                @click.prevent="scrollToSection(section.id)"
                            >
                                <span class="mt-0.5 w-5 shrink-0 font-mono text-[0.7rem] text-gray-400 dark:text-gray-500">
                                    {{ String(index + 1).padStart(2, '0') }}
                                </span>
                                <span>{{ section.label }}</span>
                            </a>
                        </li>
                    </ol>
                </nav>
            </aside>

            <div class="min-w-0">
                <article id="legal-article" class="legal-article">
                    <slot />
                </article>

                <NuxtLink :to="relatedTo" class="legal-related group mt-10 flex items-center justify-between gap-4 rounded-[1.5rem] px-5 py-5 no-underline transition-transform duration-200 hover:-translate-y-0.5 sm:px-6">
                    <span>
                        <span class="block text-xs font-medium opacity-60">相關文件</span>
                        <span class="mt-1 block text-lg font-semibold">{{ relatedTitle }}</span>
                        <span class="mt-1 block text-sm opacity-70">{{ relatedDesc }}</span>
                    </span>
                    <span class="legal-related-icon flex size-10 shrink-0 items-center justify-center rounded-full no-underline transition-transform duration-200 group-hover:rotate-12">
                        <span class="material-symbols-rounded text-xl no-underline" aria-hidden="true">north_east</span>
                    </span>
                </NuxtLink>
            </div>
        </div>
    </main>
</template>

<style scoped>
.legal-related,
.legal-related * {
    text-decoration: none;
}

.legal-related {
    background: #0a0a0a;
    color: #fff;
}

.legal-related-icon {
    background: #fff;
    color: #0a0a0a;
}

.dark .legal-related {
    background: #f4f4f5;
    color: #0a0a0a;
}

.dark .legal-related-icon {
    background: #0a0a0a;
    color: #fff;
}

.legal-article :deep(section) {
    scroll-margin-top: 10rem;
    border-top: 1px solid rgb(0 0 0 / 0.08);
    padding: 1.75rem 0;
}

.legal-article :deep(section:first-child) {
    border-top: 0;
    padding-top: 0;
}

.legal-article :deep(h2) {
    margin-bottom: 0.85rem;
    font-size: 1.2rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #0a0a0a;
}

.legal-article :deep(p),
.legal-article :deep(li) {
    font-size: 0.95rem;
    line-height: 1.85;
    color: rgb(75 85 99);
}

.legal-article :deep(ul) {
    margin-top: 0.75rem;
    display: grid;
    gap: 0.55rem;
}

.legal-article :deep(li) {
    position: relative;
    padding-left: 1.15rem;
}

.legal-article :deep(li)::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0.78em;
    width: 0.38rem;
    height: 0.38rem;
    border-radius: 999px;
    background: rgb(10 10 10 / 0.35);
}

.legal-article :deep(a) {
    color: #0a0a0a;
    text-decoration: underline;
    text-underline-offset: 0.2em;
}

.legal-article :deep(strong) {
    font-weight: 650;
    color: #0a0a0a;
}

.legal-article :deep(p + p),
.legal-article :deep(ul + p),
.legal-article :deep(p + ul) {
    margin-top: 0.85rem;
}

.dark .legal-article :deep(section) {
    border-top-color: rgb(255 255 255 / 0.08);
}

.dark .legal-article :deep(h2),
.dark .legal-article :deep(a),
.dark .legal-article :deep(strong) {
    color: #fff;
}

.dark .legal-article :deep(p),
.dark .legal-article :deep(li) {
    color: rgb(209 213 219);
}

.dark .legal-article :deep(li)::before {
    background: rgb(255 255 255 / 0.4);
}

@media (min-width: 640px) {
    .legal-article :deep(section) {
        scroll-margin-top: 10.75rem;
    }

    .legal-article :deep(h2) {
        font-size: 1.35rem;
    }

    .legal-article :deep(p),
    .legal-article :deep(li) {
        font-size: 1rem;
    }
}

@media (min-width: 1024px) {
    .legal-article :deep(section) {
        scroll-margin-top: 6.5rem;
    }
}
</style>
