<script setup>
import { buildInfo } from '#shared/buildInfo'
import { useWelcomeReveal } from '~/features/welcome/composables/useWelcomeReveal'

const props = defineProps({
    bordered: { type: Boolean, default: true },
    reveal: { type: Boolean, default: false },
    containerClass: { type: String, default: 'max-w-7xl' },
})

const appConfig = useAppConfig()
const user = useSupabaseUser()

const footerEl = useTemplateRef('footerEl')
const footerReveal = props.reveal ? useWelcomeReveal(footerEl, { threshold: 0.12 }) : null

const footerColumns = computed(() => [
    {
        title: '探索',
        links: [
            { label: '每日新番', to: '/' },
            { label: '全部作品', to: '/show-all-anime' },
            ...(user.value
                ? [
                    { label: '個人資料', to: '/profile' },
                    { label: '帳號設定', to: '/settings' },
                ]
                : [
                    { label: '登入帳號', to: '/login' },
                    { label: '個人資料', to: '/profile' },
                ]),
        ],
    },
    {
        title: '功能',
        links: [
            { label: '觀看紀錄', to: '/history' },
            { label: '我的收藏', to: '/favorites' },
            { label: '好友動態', to: '/friends' },
            { label: '離線下載', to: '/offline-downloads' },
        ],
    },
    {
        title: '關於',
        links: [
            { label: '服務條款', to: '/terms' },
            { label: '隱私政策', to: '/privacy' },
            ...(appConfig.social?.github ? [{ label: 'GitHub 原始碼', href: appConfig.social.github, external: true }] : []),
            ...(appConfig.social?.kofi ? [{ label: 'Ko-fi 贊助', href: appConfig.social.kofi, external: true }] : []),
        ],
    },
])

const socialLinks = computed(() => [
    {
        name: 'GitHub',
        url: appConfig.social?.github,
        icon: 'M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z',
    },
    {
        name: 'Ko-fi',
        url: appConfig.social?.kofi,
        icon: 'M23.881 8.948c-.773-4.085-4.859-4.593-4.859-4.593H.723c-.604 0-.679.798-.679.798s-.082 7.324-.022 11.822c.164 2.424 2.586 2.672 2.586 2.672s8.267-.023 11.966-.049c2.438-.426 2.683-2.566 2.658-3.734 4.352.24 7.422-2.831 6.649-6.916zm-11.062 3.511c-1.246 1.453-4.011 3.976-4.011 3.976s-.121.119-.31.023c-.076-.057-.108-.09-.108-.09-.443-.441-3.368-3.049-4.034-3.954-.709-.965-1.041-2.7-.091-3.71.951-1.01 3.005-1.086 4.363.407 0 0 1.565-1.782 3.468-.963 1.904.82 1.832 3.011.723 4.311zm6.173.478c-.928.116-1.682.028-1.682.028V7.284h1.77s1.971.551 1.971 2.638c0 1.913-.985 2.667-2.059 3.015z',
    },
].filter((s) => s.url))

const commitUrl = computed(() => {
    const sha = buildInfo.gitSha
    const repo = appConfig.social?.github
    if (!repo || !sha || sha === 'local') return null
    return `${repo.replace(/\/$/, '')}/commit/${sha}`
})

const year = new Date().getFullYear()
</script>

<template>
    <footer
        ref="footerEl"
        class="site-footer relative z-10 mt-auto"
        :class="[
            bordered && 'border-t border-black/10 dark:border-white/10',
            footerReveal?.revealClass.value,
        ]"
    >
        <div
            class="mx-auto px-4 pb-8 pt-8 sm:px-6 sm:pb-16 sm:pt-20"
            :class="containerClass"
        >
            <div class="grid grid-cols-1 gap-7 sm:gap-10 lg:grid-cols-12 lg:gap-8">
                <!-- Left Brand & Social Column -->
                <div class="footer-brand grid grid-cols-[1fr_auto] items-center gap-x-4 lg:col-span-5 lg:block">
                    <NuxtLink :to="user ? '/' : '/welcome'" class="inline-flex items-center gap-2 justify-self-start">
                        <AppImage
                            src="/icons/icon.svg"
                            :alt="appConfig.siteName"
                            class="size-6"
                            img-class="object-contain"
                            :placeholder="false"
                            :reveal="false"
                        />
                        <span class="text-lg font-bold leading-none tracking-tight text-gray-950 dark:text-white">
                            {{ appConfig.siteName }}
                        </span>
                    </NuxtLink>

                    <p class="col-span-2 mt-2.5 max-w-xs text-xs leading-relaxed text-gray-500 dark:text-gray-400 sm:mt-4 sm:text-sm lg:col-span-1">
                        專為台港觀眾打造的繁中開源追番工具，整合動畫排程、自訂播放器與離線下載。
                    </p>

                    <div class="footer-divider my-6 hidden max-w-xs border-t border-black/15 dark:border-white/15 lg:block" />

                    <div v-if="socialLinks.length" class="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto">
                        <p class="hidden text-sm font-medium text-gray-700 dark:text-gray-300 lg:block">追蹤我們</p>
                        <div class="flex items-center gap-2 lg:mt-3.5 lg:gap-3">
                            <a
                                v-for="social in socialLinks"
                                :key="social.name"
                                :href="social.url"
                                target="_blank"
                                rel="noopener noreferrer"
                                :aria-label="social.name"
                                class="inline-flex size-8 items-center justify-center rounded-lg bg-black/[0.05] text-gray-700 transition-all hover:scale-105 hover:bg-black/10 hover:text-gray-950 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20 dark:hover:text-white lg:size-9 lg:rounded-xl"
                            >
                                <svg class="size-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path :d="social.icon" />
                                </svg>
                            </a>
                        </div>
                    </div>
                </div>

                <!-- Right 3 Link Columns -->
                <div class="grid grid-cols-3 gap-x-4 gap-y-6 sm:gap-8 lg:col-span-7">
                    <div
                        v-for="(col, colIdx) in footerColumns"
                        :key="col.title"
                        class="footer-col"
                        :style="{ '--col-delay': `${120 + colIdx * 90}ms` }"
                    >
                        <h3 class="text-xs font-bold uppercase tracking-widest text-gray-950 dark:text-white">
                            {{ col.title }}
                        </h3>
                        <ul class="mt-2.5 space-y-2 sm:mt-4 sm:space-y-3">
                            <li v-for="link in col.links" :key="link.label">
                                <a
                                    v-if="link.external"
                                    :href="link.href"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="text-xs text-gray-500 transition-colors hover:text-gray-950 dark:text-gray-400 dark:hover:text-white sm:text-sm"
                                >
                                    {{ link.label }}
                                </a>
                                <NuxtLink
                                    v-else
                                    :to="link.to"
                                    class="text-xs text-gray-500 transition-colors hover:text-gray-950 dark:text-gray-400 dark:hover:text-white sm:text-sm"
                                >
                                    {{ link.label }}
                                </NuxtLink>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>

            <!-- Subtle bottom legal & version line -->
            <div class="footer-legal mt-8 flex flex-col gap-1.5 border-t border-black/10 pt-4 text-xs text-gray-400 dark:border-white/10 dark:text-gray-500 sm:mt-14 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:pt-6">
                <p>© {{ year }} {{ appConfig.siteName }} · GPL-3.0 開源授權 · 個人非商業觀賞用途，請支持正版平台。</p>
                <p class="flex flex-wrap items-center gap-x-1.5 font-mono">
                    <span>v{{ buildInfo.version }} ({{ buildInfo.channel }})</span>
                    <template v-if="buildInfo.gitSha && buildInfo.gitSha !== 'local'">
                        <span aria-hidden="true">·</span>
                        <a
                            v-if="commitUrl"
                            :href="commitUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="transition-colors hover:text-gray-950 dark:hover:text-white"
                            :title="`View commit ${buildInfo.gitSha}`"
                        >{{ buildInfo.gitSha }}</a>
                        <span v-else>{{ buildInfo.gitSha }}</span>
                    </template>
                </p>
            </div>
        </div>
    </footer>
</template>

<style scoped>
.footer-brand,
.footer-col,
.footer-legal {
    transition:
        opacity 620ms ease var(--col-delay, 0ms),
        transform 680ms cubic-bezier(0.22, 1, 0.36, 1) var(--col-delay, 0ms);
}

.footer-divider {
    transform-origin: left center;
    transition: transform 820ms cubic-bezier(0.22, 1, 0.36, 1) 200ms;
}

.footer-legal {
    transition-delay: 360ms;
}

.reveal-armed .footer-brand,
.reveal-armed .footer-col,
.reveal-armed .footer-legal {
    opacity: 0;
    transform: translateY(16px);
}

.reveal-armed .footer-divider {
    transform: scaleX(0);
}

@media (prefers-reduced-motion: reduce) {
    .footer-brand,
    .footer-col,
    .footer-divider,
    .footer-legal {
        transition: none !important;
        transform: none !important;
        opacity: 1 !important;
    }
}
</style>
