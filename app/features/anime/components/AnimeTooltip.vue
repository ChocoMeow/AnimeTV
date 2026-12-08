<script setup>
import { formatNextAiring, formatTimeSpan, formatViews } from '#shared/utils/format'
import {
    resolveAnilistFormat,
    resolveAnilistStatus,
    resolveEpisodeLabel,
    youtubeTrailerEmbedUrl,
} from '../utils/anilistMedia'

const props = defineProps({
    hoveredAnime: { type: [String, Number], default: null },
    animeDetails: { type: Object, default: null },
    tooltipLoading: { type: Boolean, default: false },
    tooltipError: { type: String, default: null },
    tooltipPosition: { type: Object, default: () => ({ x: 0, y: 0, placement: 'top' }) },
    onTooltipEnter: { type: Function, default: null },
    onTooltipLeave: { type: Function, default: null },
    onFavoriteToggled: { type: Function, default: null },
})

const { isNarrow } = useMobile()
const { userSettings } = useUserSettings()
const client = useSupabaseClient()
const favoriteLoading = ref(false)

const visible = computed(() => Boolean(props.hoveredAnime && props.animeDetails && !isNarrow.value))
const al = computed(() => props.animeDetails?.anilist || null)
const loading = computed(() => props.tooltipLoading || props.animeDetails?.partial)
const coverSrc = computed(() => props.animeDetails?.image || al.value?.coverImage || null)
const bannerSrc = computed(() => al.value?.bannerImage || null)
const trailerId = computed(() => al.value?.trailerId || null)
const trailerEmbedUrl = computed(() => youtubeTrailerEmbedUrl(trailerId.value))
const trailerPoster = computed(() => al.value?.trailerThumb || coverSrc.value || bannerSrc.value || null)

/** trailer → banner → blurred cover (only after AniList settles) */
const heroMode = computed(() => {
    if (props.animeDetails?.partial !== false) return null
    if (trailerId.value) return 'trailer'
    if (bannerSrc.value) return 'banner'
    if (coverSrc.value) return 'blur'
    return null
})

const episodeLabel = computed(() => {
    const d = props.animeDetails
    if (!d) return null
    return resolveEpisodeLabel(d.episodeCount, al.value?.episodes, d.episodes)
})
const statusMeta = computed(() => resolveAnilistStatus(al.value?.status))
const nextAiringLabel = computed(() => formatNextAiring(al.value?.nextAiring))
const formatMeta = computed(() => resolveAnilistFormat(al.value?.format))
/** AniList duration is minutes */
const durationLabel = computed(() => {
    const mins = Number(al.value?.duration)
    return mins > 0 ? formatTimeSpan(mins * 60) || null : null
})
const STATUS_TEXT = {
    releasing: 'text-emerald-700 dark:text-emerald-300',
    finished: 'text-gray-900 dark:text-white',
    upcoming: 'text-blue-700 dark:text-blue-300',
    hiatus: 'text-amber-800 dark:text-amber-300',
    cancelled: 'text-red-700 dark:text-red-300',
}
const statusTextClass = computed(() => STATUS_TEXT[statusMeta.value?.tone] || STATUS_TEXT.finished)
const chipTags = computed(() => (props.animeDetails?.tags || []).slice(0, 6))
const metaRows = computed(() => {
    const d = props.animeDetails
    if (!d) return []
    return [
        d.premiereDate && { key: '首播', val: d.premiereDate },
        d.director && { key: '導演', val: d.director },
        d.productionCompany && { key: '製作', val: d.productionCompany },
    ].filter(Boolean)
})

/** Poster curtain hides YouTube chrome until playback has started */
const TRAILER_CURTAIN_MS = 2000
const showTrailer = computed(() => visible.value && heroMode.value === 'trailer' && !!trailerEmbedUrl.value)
const trailerReady = ref(false)
let curtainTimer = null

function resetCurtain() {
    clearTimeout(curtainTimer)
    trailerReady.value = false
}
function onTrailerLoad() {
    clearTimeout(curtainTimer)
    curtainTimer = setTimeout(() => { trailerReady.value = true }, TRAILER_CURTAIN_MS)
}

watch(showTrailer, resetCurtain)
onBeforeUnmount(() => clearTimeout(curtainTimer))

async function toggleFavorite(event) {
    event.preventDefault()
    event.stopPropagation()
    const d = props.animeDetails
    if (!d?.refId || !userSettings.value?.id || favoriteLoading.value) return
    favoriteLoading.value = true
    const next = !d.isFavorite
    try {
        if (next) {
            await client.from('favorites').insert({ user_id: userSettings.value.id, anime_ref_id: d.refId })
        } else {
            await client.from('favorites').delete().match({ user_id: userSettings.value.id, anime_ref_id: d.refId })
        }
        props.onFavoriteToggled?.({ refId: d.refId, isFavorite: next })
    } catch (err) {
        console.error('Failed to toggle favorite:', err)
    } finally {
        favoriteLoading.value = false
    }
}
</script>

<template>
    <Teleport to="body">
        <Transition name="tooltip-fade">
            <div
                v-if="visible"
                :class="['anime-tooltip', `tooltip-${tooltipPosition.placement}`]"
                :style="{ left: `${tooltipPosition.x}px`, top: `${tooltipPosition.y}px` }"
                @mouseenter="onTooltipEnter?.()"
                @mouseleave="onTooltipLeave?.()"
            >
                <div class="tooltip-content">
                    <button
                        type="button"
                        class="favorite-btn"
                        :class="{ 'on-hero': !!heroMode }"
                        :disabled="favoriteLoading || !userSettings?.id || animeDetails.partial"
                        :title="animeDetails.isFavorite ? '已收藏' : '收藏'"
                        aria-label="Toggle favorite"
                        @click="toggleFavorite"
                    >
                        <span
                            v-if="!favoriteLoading"
                            class="material-symbols-rounded text-xl text-center"
                            :class="animeDetails.isFavorite
                                ? 'text-red-500'
                                : (heroMode ? 'text-white' : 'text-gray-700 dark:text-gray-300')"
                        >
                            {{ animeDetails.isFavorite ? 'bookmark_added' : 'bookmark_add' }}
                        </span>
                        <LoadingSpinner v-else size="xs" />
                    </button>

                    <Transition name="hero-reveal">
                        <div v-if="heroMode" class="hero-slot">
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

                    <div class="tooltip-body" :class="{ 'has-hero': heroMode }">
                        <div class="flex items-start gap-3">
                            <AppImage
                                :src="coverSrc"
                                :alt="animeDetails.title"
                                class="tooltip-cover"
                                img-class="object-cover"
                                loading="eager"
                                icon-class="text-3xl"
                            />
                            <div class="tooltip-info" :class="heroMode ? 'pr-1' : 'pr-8'">
                                <h3 class="title-text">{{ animeDetails.title || '載入中…' }}</h3>
                                <p
                                    v-if="statusMeta || nextAiringLabel"
                                    class="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.6875em] leading-snug sm:text-xs"
                                >
                                    <span
                                        v-if="statusMeta"
                                        class="font-semibold"
                                        :class="statusTextClass"
                                    >{{ statusMeta.label }}</span>
                                    <span
                                        v-if="statusMeta && nextAiringLabel"
                                        class="text-black/25 dark:text-white/30"
                                        aria-hidden="true"
                                    >·</span>
                                    <span
                                        v-if="nextAiringLabel"
                                        class="min-w-0 truncate font-medium tabular-nums text-gray-900 dark:text-white"
                                    >{{ nextAiringLabel }}</span>
                                </p>
                                <p
                                    v-else-if="loading && animeDetails.anilistId"
                                    class="mt-0.5"
                                    aria-hidden="true"
                                >
                                    <span class="skel skel-airing inline-block" />
                                </p>
                                <div class="stat-row">
                                    <div v-if="animeDetails.userRating?.score" class="stat stat-rating">
                                        <span class="material-symbols-rounded">star</span>
                                        <span class="stat-value">{{ animeDetails.userRating.score }}</span>
                                        <span v-if="animeDetails.userRating.votes" class="stat-label">
                                            ({{ formatViews(animeDetails.userRating.votes) }})
                                        </span>
                                    </div>
                                    <div v-if="animeDetails.views != null" class="stat">
                                        <span class="material-symbols-rounded">visibility</span>
                                        <span>{{ formatViews(animeDetails.views) }}</span>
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
                                    <template v-if="loading && !animeDetails.userRating?.score && animeDetails.views == null">
                                        <span class="skel skel-stat" />
                                        <span class="skel skel-stat" />
                                        <span class="skel skel-stat" />
                                    </template>
                                </div>
                            </div>
                        </div>

                        <div v-if="animeDetails.description" class="desc">{{ animeDetails.description }}</div>
                        <div v-else-if="loading" class="space-y-1.5" aria-hidden="true">
                            <div class="skel skel-line" />
                            <div class="skel skel-line" />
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

                        <div
                            v-if="chipTags.length || loading || tooltipError"
                            class="flex flex-wrap items-center gap-1.5"
                        >
                            <NuxtLink
                                v-for="tag in chipTags"
                                :key="tag"
                                :to="{ path: '/show-all-anime', query: { tags: tag } }"
                                class="tag-link"
                                @click.stop
                            >
                                {{ tag }}
                            </NuxtLink>
                            <template v-if="loading && !chipTags.length">
                                <span class="skel skel-tag" aria-hidden="true" />
                                <span class="skel skel-tag" aria-hidden="true" />
                                <span class="skel skel-tag" aria-hidden="true" />
                            </template>
                            <LoadingSpinner v-if="loading" size="xs" class="ml-auto shrink-0" />
                            <span v-else-if="tooltipError" class="error-note ml-auto">{{ tooltipError }}</span>
                        </div>
                    </div>

                    <div class="tooltip-arrow" />
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.anime-tooltip {
    position: fixed;
    z-index: 10050;
    width: min(23.75em, calc(100vw - 2em));
}
.anime-tooltip.tooltip-top { transform: translate(-50%, -100%); margin-top: -1em; transform-origin: bottom center; }
.anime-tooltip.tooltip-bottom { transform: translate(-50%, 0); margin-top: 1em; transform-origin: top center; }
.anime-tooltip.tooltip-left { transform: translate(-100%, -50%); margin-left: -1em; transform-origin: right center; }
.anime-tooltip.tooltip-right { transform: translate(0, -50%); margin-left: 1em; transform-origin: left center; }

@media (max-width: 47.9375em) {
    .anime-tooltip {
        top: 50% !important;
        left: 50% !important;
        transform: translate(-50%, -50%) !important;
        max-width: calc(100vw - 2em);
        max-height: calc(100vh - 4em);
        overflow-y: auto;
        margin: 0 !important;
    }
    .anime-tooltip .tooltip-arrow { display: none; }
}

.tooltip-content {
    @apply relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-white/10 dark:bg-gray-950 dark:shadow-black/60;
}

/* Hero expands into the body; margin is animated with the reveal so layout doesn't jump */
.hero-slot {
    position: relative;
    display: grid;
    grid-template-rows: 1fr;
    overflow: hidden;
    margin-bottom: -3rem;
}
.hero-slot > .tooltip-hero { min-height: 0; }

/* Covers a 0.0625em seam that can escape the mask on half-pixel placements */
.hero-slot::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 0.125em;
    pointer-events: none;
    @apply bg-white dark:bg-gray-950;
}

/* Media stops short of the hero bottom (inside the faded zone) */
.hero-clip {
    position: absolute;
    inset: 0 0 6% 0;
    overflow: hidden;
}

.tooltip-hero {
    @apply relative overflow-hidden bg-gray-950;
    /* Soft dissolve — last stretch is fully transparent so no hard image edge */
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

/* Oversized embed crops YouTube letterbox / scrubber */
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

.tooltip-cover {
    /* Fixed poster size — never stretches with title/stats */
    width: 5rem;
    height: 7.5rem; /* 5rem × 3/2 */
    flex-shrink: 0;
    border-radius: 0.75rem;
    overflow: hidden;
    box-shadow: 0 0.625em 0.9375em -0.1875em rgb(0 0 0 / 0.2);
}

.title-text {
    @apply line-clamp-2 pr-1 text-base font-bold leading-snug text-gray-900 dark:text-white sm:text-[1.05rem];
}
/* Top-aligned: title starts level with the cover's top edge; rows stack naturally below */
.tooltip-info { @apply flex min-w-0 flex-1 flex-col; margin-top: -0.2rem; /* cancels the title's line-height padding so glyphs sit flush with the cover top */ }

.stat-row {
    @apply mt-2 flex flex-wrap items-center gap-1.5;
}
/* Shared chip height so icon stats and text tags read as one system. */
.stat,
.tag-link {
    @apply inline-flex h-6 items-center rounded-full bg-black/5 px-2.5 text-xs font-medium leading-none;
}
.stat {
    @apply gap-1 text-black dark:bg-white/10 dark:text-white;
}
.stat .material-symbols-rounded {
    font-size: 0.875rem; /* slightly larger than chip text; optical nudge is global */
}
.stat-rating { @apply bg-amber-400/15; }
.stat-rating .material-symbols-rounded {
    @apply text-amber-500 dark:text-amber-400;
    font-variation-settings: 'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24;
}
.stat-value { @apply font-bold text-black dark:text-white; }
.stat-label { @apply text-[0.625em] font-normal opacity-60; }

.desc { @apply line-clamp-3 text-xs text-gray-700 dark:text-gray-300 sm:text-sm; }
.meta-grid { @apply space-y-1 text-xs; }
.meta-row { @apply flex gap-2; }
.meta-key { @apply shrink-0 font-semibold text-gray-900 dark:text-white; }
.meta-val { @apply truncate text-gray-600 dark:text-gray-300; }
.tag-link {
    @apply cursor-pointer text-gray-700 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20;
}
.error-note { @apply text-[0.6875em] text-red-500; }

.favorite-btn {
    @apply absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-colors hover:bg-black/10 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/20 dark:focus:ring-gray-500 dark:focus:ring-offset-gray-950;
}
.favorite-btn.on-hero {
    @apply bg-black/45 hover:bg-black/60 dark:bg-black/45 dark:hover:bg-black/60;
}

.skel { @apply animate-pulse rounded bg-black/5 dark:bg-white/10; }
.skel-stat,
.skel-tag { @apply h-6 rounded-full; }
.skel-stat { @apply w-16; }
.skel-tag { @apply w-12; }
.skel-line { @apply h-3 w-full; }
.skel-airing { @apply h-3.5 w-36; }

.tooltip-arrow { position: absolute; width: 0; height: 0; }
.tooltip-top .tooltip-arrow {
    bottom: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-top: 0.5em solid white;
}
.tooltip-bottom .tooltip-arrow {
    top: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-bottom: 0.5em solid white;
}
.tooltip-left .tooltip-arrow {
    right: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-left: 0.5em solid white;
}
.tooltip-right .tooltip-arrow {
    left: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-right: 0.5em solid white;
}
.dark .tooltip-top .tooltip-arrow { border-top-color: #030712; }
.dark .tooltip-bottom .tooltip-arrow { border-bottom-color: #030712; }
.dark .tooltip-left .tooltip-arrow { border-left-color: #030712; }
.dark .tooltip-right .tooltip-arrow { border-right-color: #030712; }

.tooltip-fade-enter-active,
.tooltip-fade-leave-active { transition: opacity 0.25s ease, scale 0.25s cubic-bezier(0.22, 1, 0.36, 1); }
.tooltip-fade-enter-from,
.tooltip-fade-leave-to { opacity: 0; scale: 0.96; }

.line-clamp-2,
.line-clamp-3 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.line-clamp-2 { -webkit-line-clamp: 2; }
.line-clamp-3 { -webkit-line-clamp: 3; }
</style>
