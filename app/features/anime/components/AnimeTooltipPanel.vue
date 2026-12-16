<script setup>
import { formatViews } from '#shared/utils/format'

defineProps({
    sheet: { type: Boolean, default: false },
})

const {
    details,
    loading,
    error,
    heroMode,
    coverSrc,
    bannerSrc,
    showTrailer,
    trailerEmbedUrl,
    trailerPoster,
    trailerReady,
    onTrailerLoad,
    statusMeta,
    nextAiringLabel,
    statusTextClass,
    statsCells,
    chipTags,
    metaRows,
    favoriteLoading,
    canFavorite,
    toggleFavorite,
} = inject('animeTooltip')
</script>

<template>
    <!-- Arrow sits outside overflow-hidden card so it is not clipped into a thin bar -->
    <div class="tooltip-root">
        <div class="tooltip-content" :class="{ 'is-sheet': sheet }">
            <button
                type="button"
                class="favorite-btn"
                :class="{ 'on-hero': !!heroMode }"
                :disabled="favoriteLoading || !canFavorite"
                :title="details?.isFavorite ? '已收藏' : '收藏'"
                aria-label="Toggle favorite"
                @click="toggleFavorite"
            >
                <span
                    v-if="!favoriteLoading"
                    class="material-symbols-rounded text-center text-xl"
                    :class="details?.isFavorite
                        ? 'text-red-500'
                        : (heroMode ? 'text-white' : 'text-gray-700 dark:text-gray-300')"
                >
                    {{ details?.isFavorite ? 'bookmark_added' : 'bookmark_add' }}
                </span>
                <LoadingSpinner v-else size="xs" />
            </button>

            <Transition name="hero-reveal">
                <div v-if="heroMode" class="hero-slot" :class="{ 'is-flush': sheet }">
                    <div class="tooltip-hero" :class="heroMode === 'trailer' ? 'is-trailer' : 'is-banner'">
                        <div class="hero-clip">
                            <template v-if="heroMode === 'trailer'">
                                <iframe
                                    v-if="showTrailer"
                                    :key="trailerEmbedUrl"
                                    class="tooltip-trailer"
                                    :src="trailerEmbedUrl"
                                    title="Anime trailer"
                                    allow="autoplay; encrypted-media"
                                    referrerpolicy="strict-origin-when-cross-origin"
                                    tabindex="-1"
                                    @load="onTrailerLoad"
                                />
                                <div class="trailer-curtain" :class="{ 'is-hidden': trailerReady }" aria-hidden="true">
                                    <AppImage
                                        v-if="trailerPoster"
                                        :src="trailerPoster"
                                        alt=""
                                        class="absolute inset-0"
                                        img-class="hero-media object-cover object-center"
                                        loading="eager"
                                        :placeholder="false"
                                        :reveal="false"
                                    />
                                </div>
                            </template>
                            <AppImage
                                v-else
                                :src="heroMode === 'banner' ? bannerSrc : coverSrc"
                                alt=""
                                class="absolute inset-0"
                                :img-class="['hero-media object-cover object-center', { 'is-blur': heroMode === 'blur' }]"
                                loading="eager"
                                :placeholder="false"
                                :reveal="false"
                            />
                        </div>
                    </div>
                </div>
            </Transition>

            <div class="tooltip-body" :class="{ 'has-hero': heroMode, 'is-sheet-body': sheet }">
                <div class="tooltip-info" :class="heroMode ? 'pr-1' : 'pr-8'">
                    <h3 class="title-text">{{ details?.title || '載入中…' }}</h3>
                    <p v-if="statusMeta || nextAiringLabel" class="status-line">
                        <span v-if="statusMeta" class="font-medium" :class="statusTextClass">{{ statusMeta.label }}</span>
                        <template v-if="nextAiringLabel">
                            <span class="text-black/25 dark:text-white/30" aria-hidden="true">·</span>
                            <span class="tabular-nums text-gray-500 dark:text-gray-400">{{ nextAiringLabel }}</span>
                        </template>
                    </p>
                    <p v-else-if="loading && details?.anilistId" class="mt-0.5" aria-hidden="true">
                        <span class="skel skel-airing inline-block" />
                    </p>
                </div>

                <div v-if="statsCells.length" class="stats-card">
                    <div v-for="cell in statsCells" :key="cell.key" class="stats-cell">
                        <span class="stats-label">{{ cell.label }}</span>
                        <div v-if="cell.score != null" class="stats-value is-rating">
                            <span class="stats-score">{{ cell.score }}</span>
                            <span class="material-symbols-rounded stats-star">star</span>
                            <span v-if="cell.votes" class="stats-votes">({{ formatViews(cell.votes) }})</span>
                        </div>
                        <span v-else class="stats-value">{{ cell.value }}</span>
                    </div>
                </div>
                <div v-else-if="loading" class="stats-card is-loading" aria-hidden="true">
                    <div v-for="n in 4" :key="n" class="stats-cell">
                        <span class="skel skel-stats-label" />
                        <span class="skel skel-stats-value" />
                    </div>
                </div>

                <div v-if="details?.description" class="desc">{{ details.description }}</div>
                <div v-else-if="loading" class="space-y-1.5" aria-hidden="true">
                    <div class="skel skel-line" />
                    <div class="skel skel-line" />
                    <div v-if="sheet" class="skel skel-line" />
                    <div v-if="sheet" class="skel skel-line" />
                    <div class="skel skel-line w-3/4" />
                </div>

                <div v-if="!loading || metaRows.length" class="meta-grid">
                    <div v-for="row in metaRows" :key="row.key" class="meta-row">
                        <span class="meta-key">{{ row.key }}</span>
                        <span class="meta-val">{{ row.val }}</span>
                    </div>
                </div>
                <div v-else class="space-y-1.5" aria-hidden="true">
                    <div class="skel skel-line w-2/3" />
                    <div class="skel skel-line w-1/2" />
                </div>

                <div v-if="chipTags.length || loading || error" class="flex flex-wrap items-center gap-1.5">
                    <NuxtLink
                        v-for="tag in chipTags"
                        :key="tag"
                        :to="{ path: '/show-all-anime', query: { tags: tag } }"
                        class="tag-link"
                        @click.stop
                    >{{ tag }}</NuxtLink>
                    <template v-if="loading && !chipTags.length">
                        <span v-for="n in 3" :key="n" class="skel skel-tag" aria-hidden="true" />
                    </template>
                    <LoadingSpinner v-if="loading" size="xs" class="ml-auto shrink-0" />
                    <span v-else-if="error" class="error-note ml-auto">{{ error }}</span>
                </div>
            </div>
        </div>

        <div v-if="!sheet" class="tooltip-arrow" />
    </div>
</template>

<style scoped>
.tooltip-root { @apply relative w-full; }
.tooltip-content {
    @apply relative w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-white/10 dark:bg-gray-950 dark:shadow-black/60;
    clip-path: inset(0 round 1rem); /* keep trailer iframe inside rounded card */
}
.tooltip-content.is-sheet {
    @apply rounded-none border-0 bg-transparent shadow-none dark:bg-transparent;
    clip-path: none;
}

.hero-slot {
    position: relative;
    display: grid;
    grid-template-rows: 1fr;
    overflow: hidden;
    margin-bottom: -3rem;
}
.hero-slot.is-flush { border-radius: 2.375rem 2.375rem 0 0; }
.hero-slot > .tooltip-hero { min-height: 0; }
.hero-slot::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 0.125em;
    pointer-events: none;
    @apply bg-white dark:bg-gray-950;
}

.hero-clip {
    position: absolute;
    inset: 0 0 6% 0;
    overflow: hidden;
}

.tooltip-hero {
    @apply relative overflow-hidden bg-gray-950;
    -webkit-mask-image: linear-gradient(to bottom, #000 35%, transparent 90%);
    mask-image: linear-gradient(to bottom, #000 35%, transparent 90%);
}
.tooltip-hero.is-trailer { aspect-ratio: 16 / 9; }
.tooltip-hero.is-banner { aspect-ratio: 3 / 1; }

:deep(.hero-media) {
    width: 100%;
    height: 100%;
    transform-origin: center 35%;
    animation: hero-drift 20s ease-in-out infinite alternate;
}
:deep(.hero-media.is-blur) { filter: blur(0.875em); opacity: 0.85; }
@keyframes hero-drift {
    from { transform: scale(1.12); }
    to { transform: scale(1.24) translate3d(-1.5%, -1%, 0); }
}

.tooltip-trailer {
    position: absolute;
    top: 42%;
    left: 50%;
    width: 260%;
    height: 260%;
    border: 0;
    transform: translate(-50%, -50%);
    pointer-events: none;
}
.trailer-curtain {
    @apply absolute inset-0 overflow-hidden bg-gray-950;
    transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
}
.trailer-curtain.is-hidden { opacity: 0; }

.hero-reveal-enter-active,
.hero-reveal-leave-active {
    transition:
        grid-template-rows 0.5s cubic-bezier(0.22, 1, 0.36, 1),
        margin-bottom 0.5s cubic-bezier(0.22, 1, 0.36, 1),
        opacity 0.4s ease;
}
.hero-reveal-enter-from,
.hero-reveal-leave-to { grid-template-rows: 0fr; margin-bottom: 0; opacity: 0; }

@media (prefers-reduced-motion: reduce) {
    :deep(.hero-media) { animation: none; transform: scale(1.12); }
    .hero-reveal-enter-active,
    .hero-reveal-leave-active { transition: opacity 0.2s ease; }
}

.tooltip-body { @apply relative z-[3] space-y-3 p-3 sm:p-3.5; }
.tooltip-body.has-hero { padding-top: 0.35rem; }
.tooltip-body.is-sheet-body { @apply space-y-4 px-4 pb-5; }
.tooltip-body.is-sheet-body:not(.has-hero) { padding-top: 2.75rem; }

.title-text {
    @apply line-clamp-2 pr-1 text-base font-bold leading-snug text-gray-900 dark:text-white sm:text-[1.05rem];
}
.is-sheet .title-text { @apply text-2xl leading-tight sm:text-3xl; }
.tooltip-info { @apply min-w-0; margin-top: -0.2rem; }

.status-line {
    @apply mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.6875em] leading-snug sm:text-xs;
}
.is-sheet .status-line { @apply mt-1.5 text-sm; }

.stats-card {
    @apply flex w-full items-stretch overflow-hidden rounded-xl bg-black/[0.04] dark:bg-white/[0.06];
}
.is-sheet .stats-card { @apply rounded-2xl; }
.stats-cell {
    @apply relative flex flex-col items-start justify-center gap-1 px-2.5 py-2.5 text-left;
    flex: 1 1 auto;
    width: max-content;
}
.stats-cell + .stats-cell::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0.5rem;
    bottom: 0.5rem;
    width: 1px;
    @apply bg-black/10 dark:bg-white/10;
}
.is-sheet .stats-cell { @apply gap-1.5 px-3.5 py-3.5; }
.is-sheet .stats-cell + .stats-cell::before { top: 0.75rem; bottom: 0.75rem; }
.stats-label { @apply text-[0.625rem] leading-none text-gray-500 dark:text-gray-400; }
.is-sheet .stats-label { @apply text-xs; }
.stats-value { @apply whitespace-nowrap text-xs font-medium leading-snug text-gray-900 dark:text-white; }
.is-sheet .stats-value { @apply text-sm; }
.stats-value.is-rating { @apply inline-flex items-center gap-0.5; }
.stats-score,
.stats-star { @apply shrink-0 text-amber-500 dark:text-amber-400; }
.stats-score { @apply tabular-nums; }
.stats-star {
    font-size: 0.8125rem;
    font-variation-settings: 'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24;
}
.is-sheet .stats-star { font-size: 1rem; }
.stats-votes { @apply text-[0.625rem] font-normal text-gray-500 dark:text-gray-400; }
.is-sheet .stats-votes { @apply text-xs; }
.stats-card.is-loading .stats-cell { @apply gap-1.5; }

.desc { @apply line-clamp-3 text-xs text-gray-700 dark:text-gray-300 sm:text-sm; }
.is-sheet .desc {
    @apply text-base leading-relaxed text-gray-700 dark:text-gray-200;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
    -webkit-line-clamp: 8;
}
.meta-grid { @apply space-y-1 text-xs; }
.is-sheet .meta-grid { @apply space-y-2 text-sm; }
.meta-row { @apply flex gap-2; }
.meta-key { @apply shrink-0 font-semibold text-gray-900 dark:text-white; }
.meta-val { @apply truncate text-gray-600 dark:text-gray-300; }
.tag-link {
    @apply inline-flex h-6 cursor-pointer items-center rounded-full bg-black/5 px-2.5 text-xs font-medium leading-none text-gray-700 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20;
}
.is-sheet .tag-link { @apply h-8 px-3 text-sm; }
.error-note { @apply text-[0.6875em] text-red-500; }
.is-sheet .error-note { @apply text-sm; }

.favorite-btn {
    @apply absolute top-3 right-3 z-40 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-colors hover:bg-black/10 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/20 dark:focus:ring-gray-500 dark:focus:ring-offset-gray-950;
}
.favorite-btn.on-hero {
    @apply bg-black/45 hover:bg-black/60 dark:bg-black/45 dark:hover:bg-black/60;
}

.skel { @apply animate-pulse rounded bg-black/5 dark:bg-white/10; }
.skel-tag { @apply h-6 w-12 rounded-full; }
.is-sheet .skel-tag { @apply h-8; }
.skel-stats-label { @apply h-2.5 w-8; }
.skel-stats-value { @apply h-3.5 w-12; }
.is-sheet .skel-stats-label { @apply h-3 w-10; }
.is-sheet .skel-stats-value { @apply h-4 w-14; }
.skel-line { @apply h-3 w-full; }
.is-sheet .skel-line { @apply h-4; }
.skel-airing { @apply h-3.5 w-36; }
.is-sheet .skel-airing { @apply h-4 w-44; }

.line-clamp-2,
.line-clamp-3 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.line-clamp-2 { -webkit-line-clamp: 2; }
.line-clamp-3 { -webkit-line-clamp: 3; }
</style>
