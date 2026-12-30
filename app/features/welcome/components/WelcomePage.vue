<script setup>
import { useSlidingPill } from '~/features/welcome/composables/useSlidingPill'
import { useWelcomeReveal } from '~/features/welcome/composables/useWelcomeReveal'

const appConfig = useAppConfig()
const user = useSupabaseUser()
const { theme, setTheme } = useTheme()

const { data: previewData, pending } = await useFetch('/api/public/welcome-preview', {
    default: () => ({
        spotlight: [],
        byDay: {},
        browse: [],
        posters: [],
        heroSlides: [],
        tastePicks: [],
        popularTabs: [],
    }),
})

const heroSlides = computed(() => {
    const slides = previewData.value?.heroSlides
    if (slides?.length) return slides
    return previewData.value?.spotlight || []
})

const tastePicks = computed(() => {
    const picks = previewData.value?.tastePicks
    if (picks?.length) return picks
    return previewData.value?.browse?.slice(0, 7) || []
})

const popularTabs = computed(() => previewData.value?.popularTabs || [])

const navItems = [
    { id: 'hero', label: '首頁' },
    { id: 'different', label: '核心特色' },
    { id: 'taste', label: '為你精選' },
    { id: 'faq', label: '常見問題' },
    { id: 'popular', label: '熱門動畫' },
]

const stormDrops = '追番動畫觀看紀錄收藏離線下載好友播放新番搜尋劇場模式'.split('').map((ch, i) => ({
    key: `${ch}-${i}`,
    ch,
    style: {
        left: `${(i * 17 + 3) % 94}%`,
        animationDelay: `-${((i * 1.25) % 16).toFixed(2)}s`,
        animationDuration: `${14 + (i % 5) * 2}s`,
        fontSize: `${2.5 + (i % 4) * 0.6}rem`,
    },
}))

const stormGlowEl = useTemplateRef('stormGlowEl')
const cursorGlowActive = ref(false)

const activeNav = ref('hero')
const navEl = useTemplateRef('navEl')
const activeNavIndex = computed(() => Math.max(0, navItems.findIndex((item) => item.id === activeNav.value)))
const { pill: navPill, pillStyle: navPillStyle, setBtnRef: setNavBtnRef } = useSlidingPill(navEl, activeNavIndex)

const showPreviewModal = ref(false)
const deferredInstall = ref(null)
const installReady = ref(false)

const differentEl = useTemplateRef('differentEl')
const tasteEl = useTemplateRef('tasteEl')
const ctaEl = useTemplateRef('ctaEl')

const differentReveal = useWelcomeReveal(differentEl, { threshold: 0.12 })
const tasteReveal = useWelcomeReveal(tasteEl, { threshold: 0.14 })
const ctaReveal = useWelcomeReveal(ctaEl, { threshold: 0.18 })

const isDarkVisual = computed(() => {
    if (theme.value === 'dark') return true
    if (theme.value === 'light') return false
    if (import.meta.client) return window.matchMedia('(prefers-color-scheme: dark)').matches
    return true
})

function toggleTheme() {
    setTheme(isDarkVisual.value ? 'light' : 'dark')
}

function scrollToSection(id) {
    activeNav.value = id
    if (!import.meta.client) return
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function goAuth() {
    navigateTo(user.value ? '/' : '/login')
}

function openAnime(item) {
    if (!item?.refId) {
        goAuth()
        return
    }
    navigateTo(`/anime/${item.refId}`)
}

function onBeforeInstall(e) {
    e.preventDefault()
    deferredInstall.value = e
    installReady.value = true
}

async function promptInstall() {
    const prompt = deferredInstall.value
    if (!prompt) return
    await prompt.prompt()
    const { outcome } = await prompt.userChoice
    if (outcome === 'accepted') {
        installReady.value = false
        deferredInstall.value = null
    }
}

function onPreviewKeydown(e) {
    if (e.key === 'Escape' && showPreviewModal.value) {
        showPreviewModal.value = false
    }
}

watch(showPreviewModal, (open) => {
    if (!import.meta.client) return
    document.body.style.overflow = open ? 'hidden' : ''
})

let observer = null
let glowRaf = null
let pendingX = -999
let pendingY = -999
let onGlowPointerMove = null
let onGlowPointerLeave = null

onMounted(() => {
    if (!import.meta.client) return
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('keydown', onPreviewKeydown)

    const canHoverGlow =
        window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (canHoverGlow) {
        onGlowPointerMove = (e) => {
            pendingX = e.clientX
            pendingY = e.clientY
            if (!cursorGlowActive.value) cursorGlowActive.value = true
            if (glowRaf !== null) return
            glowRaf = requestAnimationFrame(() => {
                glowRaf = null
                const el = stormGlowEl.value
                if (!el) return
                el.style.setProperty('--mx', `${pendingX}px`)
                el.style.setProperty('--my', `${pendingY}px`)
            })
        }
        onGlowPointerLeave = () => {
            cursorGlowActive.value = false
        }
        window.addEventListener('pointermove', onGlowPointerMove, { passive: true })
        document.documentElement.addEventListener('mouseleave', onGlowPointerLeave, { passive: true })
    }

    if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((e) => e.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
                if (visible[0]?.target?.id) {
                    activeNav.value = visible[0].target.id
                }
            },
            { rootMargin: '-30% 0px -50% 0px', threshold: [0.1, 0.4] },
        )
        for (const item of navItems) {
            const el = document.getElementById(item.id)
            if (el) observer.observe(el)
        }
    }
})

onBeforeUnmount(() => {
    if (!import.meta.client) return
    window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    window.removeEventListener('keydown', onPreviewKeydown)
    document.body.style.overflow = ''
    if (onGlowPointerMove) window.removeEventListener('pointermove', onGlowPointerMove)
    if (onGlowPointerLeave) document.documentElement.removeEventListener('mouseleave', onGlowPointerLeave)
    if (glowRaf !== null) cancelAnimationFrame(glowRaf)
    if (observer) observer.disconnect()
})

useHead({
    title: `${appConfig.siteName} — 繁中追番，從排程到播放`,
    link: [
        {
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=ZCOOL+KuHei&display=swap',
        },
    ],
})
</script>

<template>
    <div class="welcome-root relative overflow-x-clip">
        <!-- Falling CJK word-rain ambient backdrop (base + cursor radial spotlight glow layer) -->
        <div class="storm-field pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
            <span
                v-for="drop in stormDrops"
                :key="drop.key"
                class="storm-char text-[#0D0D0D]/[0.065] dark:text-[#F5F5F0]/[0.07]"
                :style="drop.style"
            >{{ drop.ch }}</span>
        </div>

        <div
            ref="stormGlowEl"
            class="storm-field-glow pointer-events-none fixed inset-0 z-0 overflow-hidden"
            :class="{ 'is-active': cursorGlowActive }"
            aria-hidden="true"
        >
            <span
                v-for="drop in stormDrops"
                :key="`glow-${drop.key}`"
                class="storm-char storm-char-glow text-amber-500/70 dark:text-[#FEF08A]/75"
                :style="drop.style"
            >{{ drop.ch }}</span>
        </div>

        <!-- Section 1 Top Bar: Brand left · Floating Pill Nav center · Theme Orb + Login Pill right (Screenshot 1) -->
        <header class="sticky top-0 z-40 w-full bg-[#FAFAF8]/85 backdrop-blur-xl transition-colors dark:bg-gray-950/85">
            <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 md:grid md:grid-cols-[1fr_auto_1fr]">
                <!-- Brand -->
                <NuxtLink :to="user ? '/' : '/welcome'" class="hero-nav-brand group inline-flex items-center gap-2 justify-self-start">
                    <AppImage
                        src="/icons/icon.svg"
                        :alt="appConfig.siteName"
                        class="size-6 sm:size-7"
                        img-class="object-contain"
                        loading="eager"
                        fetchpriority="high"
                        :placeholder="false"
                        :reveal="false"
                    />
                    <span class="text-lg font-bold leading-none tracking-tight text-gray-950 dark:text-[#FEF08A] sm:text-xl">
                        {{ appConfig.siteName }}
                    </span>
                </NuxtLink>

                <!-- Center Floating Pill Nav (sliding indicator matching SearchIntentSwitcher) -->
                <nav
                    ref="navEl"
                    class="hero-nav-pill relative hidden items-center gap-1 rounded-full bg-black/[0.05] p-1.5 ring-1 ring-black/[0.06] dark:bg-[#161618] dark:ring-white/[0.07] md:inline-flex"
                    aria-label="頁面導覽"
                >
                    <div
                        v-if="navPill.ready"
                        class="nav-slide-pill pointer-events-none absolute left-0 top-0 rounded-full bg-white shadow-sm dark:bg-[#0A0A0A]"
                        :class="{ 'is-animated': navPill.animate }"
                        :style="navPillStyle"
                        aria-hidden="true"
                    />
                    <button
                        v-for="(item, idx) in navItems"
                        :key="item.id"
                        :ref="(el) => setNavBtnRef(idx, el)"
                        type="button"
                        class="relative z-10 whitespace-nowrap rounded-full px-5 py-2 text-sm font-medium transition-colors duration-300"
                        :class="
                            activeNav === item.id
                                ? ['text-gray-950 dark:text-white', !navPill.ready && 'bg-white shadow-sm dark:bg-[#0A0A0A]']
                                : 'text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white'
                        "
                        @click="scrollToSection(item.id)"
                    >
                        {{ item.label }}
                    </button>
                </nav>

                <!-- Right Controls: Circular Accent Orb + Pill Login Button -->
                <div class="flex items-center gap-2.5 justify-self-end">
                    <button
                        type="button"
                        class="hero-nav-orb flex size-10 items-center justify-center rounded-full bg-[#FEF08A] text-[#0A0A0A] shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95 sm:size-11"
                        aria-label="切換深淺色主題"
                        title="切換深淺色主題"
                        @click="toggleTheme"
                    >
                        <span class="material-symbols-rounded hidden text-xl dark:inline-block" aria-hidden="true">light_mode</span>
                        <span class="material-symbols-rounded inline-block text-xl dark:hidden" aria-hidden="true">dark_mode</span>
                    </button>

                    <button
                        type="button"
                        class="hero-nav-login inline-flex h-10 items-center justify-center overflow-hidden whitespace-nowrap rounded-full bg-gray-950 px-6 text-sm font-semibold text-white transition-colors hover:bg-gray-800 dark:bg-[#1A1A1E] dark:text-white dark:ring-1 dark:ring-white/10 dark:hover:bg-[#26262C] sm:h-11 sm:px-7"
                        @click="goAuth"
                    >
                        {{ user ? '進入 App' : '登入' }}
                    </button>
                </div>
            </div>
        </header>

        <main class="relative z-10">
            <!-- SECTION 1: Hero Header + Curved 3-Card Widescreen Showcase (Screenshot 1) -->
            <section id="hero" class="relative scroll-mt-24 pt-16 sm:pt-24 lg:pt-28">
                <!-- Subtle radial-masked geometric capsule-grid backdrop (matches Screenshot 1) -->
                <div class="hero-grid-bg pointer-events-none absolute inset-x-0 top-6 -z-10 flex justify-center overflow-hidden" aria-hidden="true">
                    <svg
                        class="h-[28rem] w-full max-w-6xl text-black/[0.055] dark:text-white/[0.055]"
                        viewBox="0 0 1120 440"
                        fill="none"
                    >
                        <defs>
                            <pattern id="hero-capsules" width="64" height="92" patternUnits="userSpaceOnUse">
                                <rect x="4" y="4" width="56" height="84" rx="28" stroke="currentColor" stroke-width="1" />
                            </pattern>
                            <radialGradient id="hero-grid-fade" cx="50%" cy="55%" r="52%">
                                <stop offset="0%" stop-color="white" stop-opacity="1" />
                                <stop offset="68%" stop-color="white" stop-opacity="0.45" />
                                <stop offset="100%" stop-color="white" stop-opacity="0" />
                            </radialGradient>
                            <mask id="hero-grid-mask">
                                <rect width="1120" height="440" fill="url(#hero-grid-fade)" />
                            </mask>
                        </defs>
                        <rect width="1120" height="440" fill="url(#hero-capsules)" mask="url(#hero-grid-mask)" />
                    </svg>
                </div>

                <!-- Centered Hero Copy & CTAs -->
                <div class="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
                    <h1 class="text-4xl font-light leading-[1.28] tracking-tight text-gray-950 dark:text-white sm:text-5xl sm:leading-[1.24] md:text-[3.5rem] md:leading-[1.22] lg:text-[4rem] lg:leading-[1.2]">
                        <span class="hero-title-line-1 block">探索流暢的繁中追番體驗</span>
                        <span class="hero-title-line-2 mt-1 block">
                            盡在 <strong class="font-extrabold text-gray-950 dark:text-white">{{ appConfig.siteName }}</strong>
                        </span>
                    </h1>

                    <p class="hero-sub-rise mx-auto mt-5 max-w-xl text-sm italic leading-relaxed text-gray-500 dark:text-gray-400 sm:mt-6 sm:text-base">
                        整合每日新番排程、跨裝置續播與 MP4 離線下載，<br class="hidden sm:inline" />
                        專為台港觀眾打造的免費開源個人追番工具。
                    </p>

                    <div class="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:mt-9">
                        <button
                            type="button"
                            class="hero-btn-unfurl-1 inline-flex h-12 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full bg-[#FEF08A] px-8 text-sm font-bold text-[#0A0A0A] shadow-lg shadow-amber-400/20 ring-1 ring-amber-400/40 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#FDE047] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 dark:ring-transparent dark:focus-visible:ring-offset-gray-950"
                            @click="goAuth"
                        >
                            {{ user ? '開始追番' : '立即開始' }}
                        </button>

                        <button
                            v-if="installReady"
                            type="button"
                            class="hero-btn-unfurl-2 inline-flex h-12 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full border border-black/25 bg-transparent px-7 text-sm font-semibold text-gray-900 transition-colors hover:bg-black/5 dark:border-white/35 dark:text-white dark:hover:bg-white/10"
                            @click="promptInstall"
                        >
                            <span class="material-symbols-rounded text-lg" aria-hidden="true">install_mobile</span>
                            安裝 PWA
                        </button>
                        <button
                            v-else
                            type="button"
                            class="hero-btn-unfurl-2 inline-flex h-12 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full border border-black/25 bg-transparent px-7 text-sm font-semibold text-gray-900 transition-colors hover:bg-black/5 dark:border-white/35 dark:text-white dark:hover:bg-white/10"
                            @click="scrollToSection('popular')"
                        >
                            探索熱門
                        </button>
                    </div>
                </div>

                <!-- Curved 3-Card Widescreen Showcase Carousel -->
                <div class="hero-carousel-rise mt-6 sm:mt-8">
                    <WelcomeHeroCarousel
                        :slides="heroSlides"
                        :loading="pending"
                        @select="openAnime"
                    />
                </div>
            </section>

            <!-- SECTION 2: "有何不同？" — Animated Core Feature Showcase -->
            <section
                ref="differentEl"
                id="different"
                class="reveal-section mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28"
                :class="differentReveal.revealClass.value"
            >
                <div class="mx-auto max-w-2xl text-center">
                    <h2 class="reveal-wipe text-3xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-5xl">
                        有何不同？
                    </h2>
                    <p class="reveal-fade mt-4 text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
                        不是授權串流平台，而是專為個人觀賞打造的繁中開源追番聚合工具，<br class="hidden sm:inline" />
                        把每日排程、播放、續播與下載收進同一個介面。
                    </p>
                </div>

                <div class="mt-12 sm:mt-16">
                    <WelcomeFeatureShowcase
                        :armed="differentReveal.isArmed.value"
                        :revealed="differentReveal.isRevealed.value"
                    />
                </div>
            </section>

            <!-- SECTION 3: "為你精選" — 5-Card 3D Perspective Coverflow (Screenshot 3) -->
            <section
                ref="tasteEl"
                id="taste"
                class="reveal-section scroll-mt-24 py-16 sm:py-24"
                :class="tasteReveal.revealClass.value"
            >
                <div class="mx-auto max-w-3xl px-4 text-center sm:px-6">
                    <h2 class="reveal-wipe text-3xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-5xl">
                        為你精選
                    </h2>
                    <p class="reveal-fade mt-3 text-sm text-gray-500 dark:text-gray-400 sm:text-base">
                        從本季話題到高分佳作，挑一部今晚就開追
                    </p>
                </div>

                <div class="mt-8 sm:mt-12">
                    <WelcomeTasteCoverflow
                        :items="tastePicks"
                        :loading="pending"
                        :armed="tasteReveal.isArmed.value"
                        :revealed="tasteReveal.isRevealed.value"
                        @select="openAnime"
                    />
                </div>
            </section>

            <!-- SECTION 4: Q&A + Interactive Preview -->
            <WelcomeSpotlightSection @open-preview="showPreviewModal = true" />

            <!-- SECTION 5: "熱門動畫" — Category Pill Tabs + 2-Row Staggered Grid (Screenshot 5) -->
            <WelcomePopularGrid
                :tabs="popularTabs"
                :loading="pending"
                @select="openAnime"
            />

            <!-- SECTION 6: Curved Golden CTA Banner + 4-Column Minimal Footer (Screenshot 6) -->
            <section
                ref="ctaEl"
                class="cta-section mx-auto max-w-6xl px-4 pb-8 pt-12 sm:px-6 sm:pt-20"
                :class="ctaReveal.revealClass.value"
            >
                <div class="cta-banner relative px-6 pb-10 pt-12 text-[#0A0A0A] sm:px-12 sm:pb-12 sm:pt-16 lg:px-16 lg:pb-14 lg:pt-20">
                    <!-- Mobile clean rounded surface -->
                    <div class="pointer-events-none absolute inset-0 rounded-[2rem] bg-[#FEF08A] shadow-xl shadow-amber-500/10 sm:hidden" aria-hidden="true" />

                    <!-- Desktop/Tablet sculpted concave-top rounded banner (G1 tangent-continuous corners, zero sharp cuts) -->
                    <svg
                        class="pointer-events-none absolute inset-0 hidden h-full w-full drop-shadow-[0_22px_48px_rgba(234,179,8,0.12)] sm:block"
                        viewBox="0 0 1200 360"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M 44,6 Q 600,44 1156,6 C 1186,4 1200,18 1200,52 L 1200,312 C 1200,342 1182,360 1152,360 L 48,360 C 18,360 0,342 0,312 L 0,52 C 0,18 14,4 44,6 Z"
                            fill="#FEF08A"
                        />
                    </svg>

                    <div class="relative z-10">
                        <h2 class="cta-heading max-w-3xl text-[1.75rem] font-extrabold leading-[1.32] tracking-tight text-[#0A0A0A] sm:text-4xl sm:leading-[1.3] lg:text-[2.95rem] lg:leading-[1.28]">
                            <span class="cta-line-1 block">準備好開始追番了嗎？</span>
                            <span class="cta-line-2 mt-1.5 block">登入 {{ appConfig.siteName }} 同步你的片單。</span>
                        </h2>

                        <div class="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between lg:mt-10">
                            <p class="cta-sub max-w-sm text-sm italic leading-relaxed text-[#0A0A0A]/75 sm:text-base">
                                支援 Google 與 Discord 登入，免費開源且支援 PWA 安裝，個人非商業觀賞用途。
                            </p>

                            <!-- Signature Black Pill + Circular Yellow ↗ Button (unfurls right-to-left around the orb, video 00:25.3) -->
                            <div class="flex w-full justify-end md:w-auto">
                                <button
                                    type="button"
                                    class="cta-action-pill group inline-flex w-full max-w-md items-center justify-between gap-4 overflow-hidden whitespace-nowrap rounded-full bg-[#0A0A0A] py-2 pl-6 pr-2 text-left text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FEF08A] md:w-auto md:min-w-[21rem]"
                                    @click="goAuth"
                                >
                                    <span class="cta-pill-label truncate text-sm font-medium text-white/90">
                                        {{ user ? '前往每日新番，繼續上次進度' : '使用 Google / Discord 立即登入' }}
                                    </span>
                                    <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FEF08A] text-[#0A0A0A] transition-transform duration-200 group-hover:rotate-12">
                                        <span class="material-symbols-rounded text-xl" aria-hidden="true">north_east</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </main>

        <!-- Shared 4-Column Minimal Footer -->
        <SiteFooter :bordered="false" reveal container-class="max-w-6xl" />

        <!-- Frameless Website Screen Preview Lightbox (no outer wrapper, no floating X, hidden scrollbar) -->
        <Teleport to="body">
            <Transition name="preview-lightbox">
                <div
                    v-if="showPreviewModal"
                    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6 lg:p-10"
                    role="dialog"
                    aria-modal="true"
                    :aria-label="`${appConfig.siteName} 互動介面預覽`"
                    @click.self="showPreviewModal = false"
                >
                    <div class="preview-lightbox-stage w-full max-w-6xl" @click.stop>
                        <WelcomeAppPreviewGrid closable @close="showPreviewModal = false" />
                    </div>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<style scoped>
/* ── Ambient Word-Rain Backdrop + Cursor Spotlight Glow ── */
.storm-char {
    position: absolute;
    top: -10%;
    font-family: 'ZCOOL KuHei', 'PingFang TC', 'Noto Sans TC', sans-serif;
    font-weight: 400;
    animation: char-fall linear infinite;
    will-change: transform;
}

.storm-field-glow {
    opacity: 0;
    transition: opacity 280ms ease;
    mask-image: radial-gradient(
        230px circle at var(--mx, -999px) var(--my, -999px),
        black 0%,
        rgba(0, 0, 0, 0.55) 45%,
        transparent 100%
    );
    -webkit-mask-image: radial-gradient(
        230px circle at var(--mx, -999px) var(--my, -999px),
        black 0%,
        rgba(0, 0, 0, 0.55) 45%,
        transparent 100%
    );
}

.storm-field-glow.is-active {
    opacity: 1;
}

.storm-char-glow {
    text-shadow:
        0 0 18px rgba(250, 204, 21, 0.55),
        0 0 38px rgba(254, 240, 138, 0.3);
}

@media (hover: none), (pointer: coarse) {
    .storm-field-glow {
        display: none;
    }
}

@keyframes char-fall {
    0% {
        transform: translateY(-10vh) translateX(0) rotate(0deg);
        opacity: 0;
    }
    8% { opacity: 1; }
    92% { opacity: 0.7; }
    100% {
        transform: translateY(110vh) translateX(1.5rem) rotate(12deg);
        opacity: 0;
    }
}

/* ── Section 1: Hero & Navbar Entrance Choreography (matches video 00:01.3 -> 00:04.0) ── */
.hero-nav-brand {
    animation: nav-slide-in 620ms cubic-bezier(0.22, 1, 0.36, 1) 60ms both;
}

.hero-nav-pill {
    transform-origin: center;
    animation: pill-expand-x 720ms cubic-bezier(0.22, 1, 0.36, 1) 120ms both;
}

.nav-slide-pill {
    will-change: transform, width;
}

.nav-slide-pill.is-animated {
    transition:
        transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
        width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.hero-nav-orb {
    animation: orb-pop 540ms cubic-bezier(0.22, 1, 0.36, 1) 200ms both;
}

.hero-nav-login {
    transform-origin: right center;
    animation: pill-expand-x 640ms cubic-bezier(0.22, 1, 0.36, 1) 260ms both;
}

.hero-grid-bg {
    animation: soft-fade-in 1100ms ease 220ms both;
}

.hero-title-line-1 {
    animation: text-wipe-right 820ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both;
}

.hero-title-line-2 {
    animation: text-wipe-right 840ms cubic-bezier(0.22, 1, 0.36, 1) 340ms both;
}

.hero-sub-rise {
    animation: rise-fade 680ms cubic-bezier(0.22, 1, 0.36, 1) 500ms both;
}

/* Signature circle-to-pill horizontal unfurl (matches video 00:03.3 -> 00:04.0) */
.hero-btn-unfurl-1 {
    animation: pill-unfurl 720ms cubic-bezier(0.22, 1, 0.36, 1) 620ms both;
}

.hero-btn-unfurl-2 {
    animation: pill-unfurl 720ms cubic-bezier(0.22, 1, 0.36, 1) 720ms both;
}

.hero-carousel-rise {
    animation: carousel-rise 900ms cubic-bezier(0.22, 1, 0.36, 1) 240ms both;
}

@keyframes nav-slide-in {
    from {
        opacity: 0;
        transform: translateX(-14px);
    }
    to {
        opacity: 1;
        transform: translateX(0);
    }
}

@keyframes pill-expand-x {
    from {
        opacity: 0;
        transform: scaleX(0.38);
    }
    to {
        opacity: 1;
        transform: scaleX(1);
    }
}

@keyframes orb-pop {
    from {
        opacity: 0;
        transform: scale(0.45);
    }
    to {
        opacity: 1;
        transform: scale(1);
    }
}

@keyframes soft-fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
}

@keyframes text-wipe-right {
    from {
        opacity: 0;
        clip-path: inset(0 100% 0 0);
        transform: translateX(-10px);
    }
    to {
        opacity: 1;
        clip-path: inset(0 0% 0 0);
        transform: translateX(0);
    }
}

@keyframes rise-fade {
    from {
        opacity: 0;
        transform: translateY(14px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes pill-unfurl {
    0% {
        opacity: 0;
        max-width: 3rem;
        padding-inline: 0.5rem;
        transform: scale(0.84);
    }
    30% {
        opacity: 1;
    }
    100% {
        opacity: 1;
        max-width: 16rem;
        transform: scale(1);
    }
}

@keyframes carousel-rise {
    from {
        opacity: 0;
        transform: translateY(34px) scale(0.985);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

/* ── Shared Section Scroll Reveals (Sections 2 & 3) ── */
.reveal-wipe {
    transition:
        clip-path 740ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 520ms ease,
        transform 740ms cubic-bezier(0.22, 1, 0.36, 1);
}

.reveal-fade {
    transition:
        opacity 600ms ease 160ms,
        transform 640ms cubic-bezier(0.22, 1, 0.36, 1) 160ms;
}

.reveal-armed .reveal-wipe {
    clip-path: inset(0 100% 0 0);
    opacity: 0;
    transform: translateX(-12px);
}

.reveal-armed .reveal-fade {
    opacity: 0;
    transform: translateY(12px);
}

/* ── Section 6: Golden CTA Banner + Right-to-Left Dark Pill Unfurl (video 00:24.6 -> 00:26.0) ── */
.cta-banner {
    transition:
        transform 820ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 600ms ease;
}

.cta-line-1,
.cta-line-2 {
    transition:
        clip-path 760ms cubic-bezier(0.22, 1, 0.36, 1) 140ms,
        opacity 520ms ease 140ms;
}

.cta-line-2 {
    transition-delay: 240ms;
}

.cta-sub {
    transition:
        opacity 580ms ease 320ms,
        transform 620ms cubic-bezier(0.22, 1, 0.36, 1) 320ms;
}

.cta-action-pill {
    max-width: 28rem;
    transition:
        max-width 820ms cubic-bezier(0.22, 1, 0.36, 1) 360ms,
        min-width 820ms cubic-bezier(0.22, 1, 0.36, 1) 360ms,
        padding-left 820ms cubic-bezier(0.22, 1, 0.36, 1) 360ms,
        opacity 480ms ease 300ms,
        transform 200ms ease;
}

.cta-pill-label {
    transition: opacity 480ms ease 540ms;
}

.reveal-armed .cta-banner {
    opacity: 0;
    transform: translateY(32px) scale(0.975);
}

.reveal-armed .cta-line-1,
.reveal-armed .cta-line-2 {
    clip-path: inset(0 100% 0 0);
    opacity: 0;
}

.reveal-armed .cta-sub {
    opacity: 0;
    transform: translateY(12px);
}

.reveal-armed .cta-action-pill {
    max-width: 3.5rem;
    min-width: 3.5rem;
    padding-left: 0.5rem;
    opacity: 0;
}

.reveal-armed .cta-pill-label {
    opacity: 0;
}

/* ── Frameless Website Screen Lightbox Transition ── */
.preview-lightbox-enter-active,
.preview-lightbox-leave-active {
    transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.preview-lightbox-enter-active .preview-lightbox-stage,
.preview-lightbox-leave-active .preview-lightbox-stage {
    transition:
        transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 220ms ease;
}

.preview-lightbox-enter-from,
.preview-lightbox-leave-to {
    opacity: 0;
}

.preview-lightbox-enter-from .preview-lightbox-stage,
.preview-lightbox-leave-to .preview-lightbox-stage {
    opacity: 0;
    transform: scale(0.96) translateY(10px);
}

@media (prefers-reduced-motion: reduce) {
    .storm-char,
    .hero-nav-brand,
    .hero-nav-pill,
    .hero-nav-orb,
    .hero-nav-login,
    .hero-grid-bg,
    .hero-title-line-1,
    .hero-title-line-2,
    .hero-sub-rise,
    .hero-btn-unfurl-1,
    .hero-btn-unfurl-2,
    .hero-carousel-rise {
        animation: none !important;
    }

    .reveal-wipe,
    .reveal-fade,
    .cta-banner,
    .cta-line-1,
    .cta-line-2,
    .cta-sub,
    .cta-action-pill,
    .cta-pill-label {
        transition: none !important;
        clip-path: none !important;
        transform: none !important;
        opacity: 1 !important;
    }
}
</style>
