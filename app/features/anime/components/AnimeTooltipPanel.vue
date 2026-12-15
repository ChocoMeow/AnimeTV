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
    episodeLabel,
    formatMeta,
    durationLabel,
    chipTags,
    metaRows,
    favoriteLoading,
    canFavorite,
    toggleFavorite,
} = inject('animeTooltip')
</script>

<template>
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
            <div class="flex items-start gap-3">
                <AppImage
                    :src="coverSrc"
                    :alt="details?.title"
                    class="tooltip-cover"
                    img-class="object-cover"
                    loading="eager"
                    icon-class="text-3xl"
                />
                <div class="tooltip-info" :class="heroMode ? 'pr-1' : 'pr-8'">
                    <h3 class="title-text">{{ details?.title || '載入中…' }}</h3>
                    <p
                        v-if="statusMeta || nextAiringLabel"
                        class="status-line mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug"
                    >
                        <span v-if="statusMeta" class="font-semibold" :class="statusTextClass">{{ statusMeta.label }}</span>
                        <span v-if="statusMeta && nextAiringLabel" class="text-black/25 dark:text-white/30" aria-hidden="true">·</span>
                        <span v-if="nextAiringLabel" class="min-w-0 truncate font-medium tabular-nums text-gray-900 dark:text-white">{{ nextAiringLabel }}</span>
                    </p>
                    <p v-else-if="loading && details?.anilistId" class="mt-0.5" aria-hidden="true">
                        <span class="skel skel-airing inline-block" />
                    </p>
                    <div class="stat-row">
                        <div v-if="details?.userRating?.score" class="stat stat-rating">
                            <span class="material-symbols-rounded">star</span>
                            <span class="stat-value">{{ details.userRating.score }}</span>
                            <span v-if="details.userRating.votes" class="stat-label">({{ formatViews(details.userRating.votes) }})</span>
                        </div>
                        <div v-if="details?.views != null" class="stat">
                            <span class="material-symbols-rounded">visibility</span>
                            <span>{{ formatViews(details.views) }}</span>
                        </div>
                        <div v-if="episodeLabel" class="stat">
                            <span class="material-symbols-rounded">movie</span>
                            <span>{{ episodeLabel }}</span>
                        </div>
                        <div v-if="formatMeta" class="stat">
                            <span class="material-symbols-rounded">{{ formatMeta.icon }}</span>
                            <span>{{ formatMeta.label }}</span>
                        </div>
                        <div v-if="durationLabel" class="stat">
                            <span class="material-symbols-rounded">schedule</span>
                            <span>{{ durationLabel }}</span>
                        </div>
                        <template v-if="loading && !details?.userRating?.score && details?.views == null">
                            <span class="skel skel-stat" />
                            <span class="skel skel-stat" />
                            <span class="skel skel-stat" />
                        </template>
                    </div>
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
                    <span class="skel skel-tag" aria-hidden="true" />
                    <span class="skel skel-tag" aria-hidden="true" />
                    <span class="skel skel-tag" aria-hidden="true" />
                </template>
                <LoadingSpinner v-if="loading" size="xs" class="ml-auto shrink-0" />
                <span v-else-if="error" class="error-note ml-auto">{{ error }}</span>
            </div>
        </div>

        <div v-if="!sheet" class="tooltip-arrow" />
    </div>
</template>

<style scoped>
.tooltip-content {
    @apply relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-white/10 dark:bg-gray-950 dark:shadow-black/60;
}
.tooltip-content.is-sheet {
    @apply rounded-none border-0 bg-transparent shadow-none dark:bg-transparent;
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

.tooltip-cover {
    width: 5rem;
    height: 7.5rem;
    flex-shrink: 0;
    border-radius: 0.75rem;
    overflow: hidden;
    box-shadow: 0 0.625em 0.9375em -0.1875em rgb(0 0 0 / 0.2);
}
.is-sheet .tooltip-cover {
    width: 6rem;
    height: 9rem;
    border-radius: 0.875rem;
}

.title-text {
    @apply line-clamp-2 pr-1 text-base font-bold leading-snug text-gray-900 dark:text-white sm:text-[1.05rem];
}
.is-sheet .title-text {
    @apply text-2xl leading-tight sm:text-3xl;
}
.tooltip-info { @apply flex min-w-0 flex-1 flex-col; margin-top: -0.2rem; }

.status-line { @apply text-[0.6875em] sm:text-xs; }
.is-sheet .status-line { @apply text-sm; }

.stat-row { @apply mt-2 flex flex-wrap items-center gap-1.5; }
.is-sheet .stat-row { @apply mt-3 gap-2; }
.stat,
.tag-link {
    @apply inline-flex h-6 items-center rounded-full bg-black/5 px-2.5 text-xs font-medium leading-none;
}
.is-sheet .stat,
.is-sheet .tag-link {
    @apply h-8 px-3 text-sm;
}
.stat { @apply gap-1 text-black dark:bg-white/10 dark:text-white; }
.stat .material-symbols-rounded { font-size: 0.875rem; }
.is-sheet .stat .material-symbols-rounded { font-size: 1rem; }
.stat-rating { @apply bg-amber-400/15; }
.stat-rating .material-symbols-rounded {
    @apply text-amber-500 dark:text-amber-400;
    font-variation-settings: 'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24;
}
.stat-value { @apply font-bold text-black dark:text-white; }
.stat-label { @apply text-[0.625em] font-normal opacity-60; }
.is-sheet .stat-label { @apply text-xs; }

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
    @apply cursor-pointer text-gray-700 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20;
}
.error-note { @apply text-[0.6875em] text-red-500; }
.is-sheet .error-note { @apply text-sm; }

.favorite-btn {
    @apply absolute top-3 right-3 z-40 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-colors hover:bg-black/10 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/20 dark:focus:ring-gray-500 dark:focus:ring-offset-gray-950;
}
.favorite-btn.on-hero {
    @apply bg-black/45 hover:bg-black/60 dark:bg-black/45 dark:hover:bg-black/60;
}

.skel { @apply animate-pulse rounded bg-black/5 dark:bg-white/10; }
.skel-stat,
.skel-tag { @apply h-6 rounded-full; }
.is-sheet .skel-stat,
.is-sheet .skel-tag { @apply h-8; }
.skel-stat { @apply w-16; }
.skel-tag { @apply w-12; }
.skel-line { @apply h-3 w-full; }
.is-sheet .skel-line { @apply h-4; }
.skel-airing { @apply h-3.5 w-36; }
.is-sheet .skel-airing { @apply h-4 w-44; }

.tooltip-arrow { position: absolute; width: 0; height: 0; }
:global(.tooltip-top) .tooltip-arrow {
    bottom: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-top: 0.5em solid white;
}
:global(.tooltip-bottom) .tooltip-arrow {
    top: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-bottom: 0.5em solid white;
}
:global(.tooltip-left) .tooltip-arrow {
    right: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-left: 0.5em solid white;
}
:global(.tooltip-right) .tooltip-arrow {
    left: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-right: 0.5em solid white;
}
:global(.dark .tooltip-top) .tooltip-arrow { border-top-color: #030712; }
:global(.dark .tooltip-bottom) .tooltip-arrow { border-bottom-color: #030712; }
:global(.dark .tooltip-left) .tooltip-arrow { border-left-color: #030712; }
:global(.dark .tooltip-right) .tooltip-arrow { border-right-color: #030712; }

.line-clamp-2,
.line-clamp-3 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.line-clamp-2 { -webkit-line-clamp: 2; }
.line-clamp-3 { -webkit-line-clamp: 3; }
</style>
