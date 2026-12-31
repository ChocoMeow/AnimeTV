<script setup>
import { useWelcomeReveal } from '~/features/welcome/composables/useWelcomeReveal'

const emit = defineEmits(['open-preview'])

const contentEl = useTemplateRef('contentEl')
const { isArmed, isRevealed, revealClass } = useWelcomeReveal(contentEl, {
    threshold: 0.2,
    rootMargin: '0px 0px -12% 0px',
})
</script>

<template>
    <section
        id="faq"
        class="spotlight-section relative mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:py-28"
        :class="revealClass"
    >
        <div ref="contentEl" class="relative grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <!-- Left column: Q&A heading + interactive preview button + clickable cozy artwork -->
            <div class="relative z-10 lg:sticky lg:top-28 lg:col-span-5">
                <!-- Faint rounded-capsule grid behind heading -->
                <svg
                    class="spotlight-grid pointer-events-none absolute -left-8 -top-14 -z-10 h-60 w-72 text-black/[0.055] dark:text-white/[0.055]"
                    viewBox="0 0 280 240"
                    fill="none"
                    aria-hidden="true"
                >
                    <defs>
                        <pattern id="spotlight-capsules" width="52" height="72" patternUnits="userSpaceOnUse">
                            <rect x="3" y="3" width="46" height="66" rx="23" stroke="currentColor" stroke-width="1" />
                        </pattern>
                        <radialGradient id="spotlight-fade" cx="45%" cy="48%" r="55%">
                            <stop offset="0%" stop-color="white" stop-opacity="1" />
                            <stop offset="100%" stop-color="white" stop-opacity="0" />
                        </radialGradient>
                        <mask id="spotlight-mask">
                            <rect width="280" height="240" fill="url(#spotlight-fade)" />
                        </mask>
                    </defs>
                    <rect width="280" height="240" fill="url(#spotlight-capsules)" mask="url(#spotlight-mask)" />
                </svg>

                <h2 class="text-4xl font-extrabold leading-[1.2] tracking-tight text-gray-950 dark:text-white sm:text-5xl sm:leading-[1.18]">
                    <span class="spotlight-line-1 block">常見問題</span>
                    <span class="spotlight-line-2 mt-1 block text-2xl font-bold text-gray-500 dark:text-gray-400 sm:text-3xl">使用前你可能想問</span>
                </h2>

                <p class="spotlight-desc mt-5 max-w-sm text-sm leading-relaxed text-gray-600 dark:text-gray-400 sm:text-base">
                    關於片源畫質、離線播放、跨裝置續播、無痕隱私與 AI 助手的實用說明。也可以直接打開介面先體驗看看。
                </p>

                <div class="mt-7 flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        class="spotlight-cta-pill inline-flex h-12 items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap rounded-full bg-gray-950 px-7 text-sm font-semibold text-white shadow-lg shadow-black/15 hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2 dark:bg-white dark:text-[#0A0A0A] dark:focus-visible:ring-white dark:focus-visible:ring-offset-gray-950"
                        @click="emit('open-preview')"
                    >
                        <span class="material-symbols-rounded text-lg" aria-hidden="true">desktop_windows</span>
                        <span>預覽介面</span>
                        <span class="material-symbols-rounded text-lg" aria-hidden="true">arrow_forward</span>
                    </button>
                </div>

                <!-- Self-drawing wavy double-line accent -->
                <svg
                    class="spotlight-waves mt-10 hidden h-12 w-36 text-black/20 dark:text-white/20 lg:block"
                    viewBox="0 0 160 56"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        class="wave-path wave-1"
                        d="M18 14 C 28 4, 42 4, 52 14 C 62 24, 76 24, 86 14 C 96 4, 110 4, 120 14 C 130 24, 144 24, 148 16"
                        stroke="currentColor"
                        stroke-width="1.2"
                        stroke-linecap="round"
                    />
                    <path
                        class="wave-path wave-2"
                        d="M18 32 C 28 42, 42 42, 52 32 C 62 22, 76 22, 86 32 C 96 42, 110 42, 120 32 C 130 22, 144 22, 148 30"
                        stroke="currentColor"
                        stroke-width="1.2"
                        stroke-linecap="round"
                    />
                    <path
                        class="wave-path wave-3"
                        d="M18 22 C 28 12, 42 12, 52 22 C 62 32, 76 32, 86 22 C 96 12, 110 12, 120 22 C 130 32, 144 32, 148 24"
                        stroke="currentColor"
                        stroke-width="1.2"
                        stroke-opacity="0.55"
                        stroke-linecap="round"
                    />
                </svg>
            </div>

            <!-- Right column: Interactive Q&A Accordion -->
            <div class="relative z-10 lg:col-span-7">
                <WelcomeFaq :armed="isArmed" :revealed="isRevealed" />
            </div>
        </div>
    </section>
</template>

<style scoped>
/* ── Scroll Reveal Choreography ── */
.spotlight-line-1,
.spotlight-line-2 {
    clip-path: inset(0 0% 0 0);
    transition:
        clip-path 720ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 520ms ease,
        transform 720ms cubic-bezier(0.22, 1, 0.36, 1);
}

.spotlight-line-2 {
    transition-delay: 110ms;
}

.spotlight-desc {
    transition:
        opacity 600ms ease 200ms,
        transform 640ms cubic-bezier(0.22, 1, 0.36, 1) 200ms;
}

.spotlight-cta-pill {
    max-width: 16rem;
    transition:
        max-width 680ms cubic-bezier(0.22, 1, 0.36, 1) 280ms,
        padding-inline 680ms cubic-bezier(0.22, 1, 0.36, 1) 280ms,
        opacity 420ms ease 260ms,
        transform 200ms ease;
}

.spotlight-grid {
    transition: opacity 800ms ease 180ms;
}

.wave-path {
    stroke-dasharray: 220;
    stroke-dashoffset: 0;
    transition: stroke-dashoffset 1000ms cubic-bezier(0.22, 1, 0.36, 1) 360ms;
}

.wave-2 { transition-delay: 460ms; }
.wave-3 { transition-delay: 540ms; }

.reveal-armed .spotlight-line-1,
.reveal-armed .spotlight-line-2 {
    clip-path: inset(0 100% 0 0);
    opacity: 0;
    transform: translateX(-14px);
}

.reveal-armed .spotlight-desc {
    opacity: 0;
    transform: translateY(14px);
}

.reveal-armed .spotlight-cta-pill {
    max-width: 3rem;
    padding-inline: 0.5rem;
    opacity: 0;
}

.reveal-armed .spotlight-grid {
    opacity: 0;
}

.reveal-armed .wave-path {
    stroke-dashoffset: 220;
}

@media (prefers-reduced-motion: reduce) {
    .spotlight-line-1,
    .spotlight-line-2,
    .spotlight-desc,
    .spotlight-cta-pill,
    .spotlight-grid,
    .wave-path {
        transition: none !important;
        clip-path: none !important;
        stroke-dashoffset: 0 !important;
    }
}
</style>
