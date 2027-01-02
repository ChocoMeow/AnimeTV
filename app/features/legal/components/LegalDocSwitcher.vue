<script setup>
import { useSlidingPill } from '~/features/welcome/composables/useSlidingPill'

defineProps({
    compact: { type: Boolean, default: false },
})

const route = useRoute()
const docs = [
    { to: '/terms', label: '服務條款' },
    { to: '/privacy', label: '隱私政策' },
]

const navEl = useTemplateRef('navEl')
const activeIndex = computed(() => Math.max(0, docs.findIndex((doc) => route.path === doc.to)))
const { pill, pillStyle, setBtnRef } = useSlidingPill(navEl, activeIndex)
</script>

<template>
    <nav
        ref="navEl"
        class="relative inline-flex items-center gap-1 rounded-full bg-black/[0.05] p-1.5 ring-1 ring-black/[0.06] dark:bg-[#161618] dark:ring-white/[0.07]"
        aria-label="法律文件"
    >
        <div
            v-if="pill.ready"
            class="nav-slide-pill pointer-events-none absolute left-0 top-0 rounded-full bg-white shadow-sm dark:bg-[#0A0A0A]"
            :class="{ 'is-animated': pill.animate }"
            :style="pillStyle"
            aria-hidden="true"
        />
        <button
            v-for="(doc, idx) in docs"
            :key="doc.to"
            :ref="(el) => setBtnRef(idx, el)"
            type="button"
            class="relative z-10 whitespace-nowrap rounded-full py-2 text-sm font-medium transition-colors duration-300"
            :class="[
                compact ? 'px-4' : 'px-5',
                route.path === doc.to
                    ? ['text-gray-950 dark:text-white', !pill.ready && 'bg-white shadow-sm dark:bg-[#0A0A0A]']
                    : 'text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white',
            ]"
            @click="navigateTo(doc.to)"
        >
            {{ doc.label }}
        </button>
    </nav>
</template>

<style scoped>
.nav-slide-pill {
    will-change: transform, width;
}

.nav-slide-pill.is-animated {
    transition:
        transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
        width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
</style>
