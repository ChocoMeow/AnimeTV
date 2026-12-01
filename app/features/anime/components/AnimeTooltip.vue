<script setup>
import { youtubeTrailerEmbedUrl } from '../utils/anilistMedia'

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
const trailerPoster = computed(() => al.value?.trailerThumb || coverSrc.value || null)

/** trailer → AniList banner → blurred cover */
const heroMode = computed(() => {
    if (trailerId.value) return 'trailer'
    if (bannerSrc.value) return 'banner'
    if (coverSrc.value) return 'blur'
    return null
})

const englishTitle = computed(() =>
    props.animeDetails?.englishTitle || al.value?.title?.english || al.value?.title?.romaji || null,
)
const episodeLabel = computed(() => {
    const d = props.animeDetails
    if (!d) return null
    return d.episodeCount ?? al.value?.episodes ?? (Object.keys(d.episodes || {}).length || null)
})
const chipTags = computed(() => {
    const genres = al.value?.genres || []
    const tags = props.animeDetails?.tags || []
    return [...genres, ...tags.filter((t) => !genres.includes(t))].slice(0, 6)
})

// Poster covers YouTube load chrome; iframe stays visible underneath (opacity:0 blocks autoplay)
const TRAILER_CURTAIN_MS = 3200
const trailerReady = ref(false)
let curtainTimer = null
let curtainGen = 0

function armTrailerCurtain(active) {
    clearTimeout(curtainTimer)
    curtainTimer = null
    const gen = ++curtainGen
    trailerReady.value = false
    if (!active) return
    curtainTimer = setTimeout(() => {
        if (gen === curtainGen) trailerReady.value = true
    }, TRAILER_CURTAIN_MS)
}

watch(
    [visible, trailerId, heroMode],
    ([on, id, mode]) => armTrailerCurtain(Boolean(on && mode === 'trailer' && id)),
    { immediate: true },
)
onBeforeUnmount(() => {
    curtainGen += 1
    clearTimeout(curtainTimer)
})

async function toggleFavorite(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!props.animeDetails?.refId || !userSettings.value?.id || favoriteLoading.value) return
    favoriteLoading.value = true
    const next = !props.animeDetails.isFavorite
    try {
        if (next) {
            await client.from('favorites').insert({
                user_id: userSettings.value.id,
                anime_ref_id: props.animeDetails.refId,
            })
        } else {
            await client.from('favorites').delete().match({
                user_id: userSettings.value.id,
                anime_ref_id: props.animeDetails.refId,
            })
        }
        props.onFavoriteToggled?.({ refId: props.animeDetails.refId, isFavorite: next })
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
                    <div
                        v-if="heroMode"
                        class="tooltip-hero"
                        :class="heroMode === 'trailer' ? 'is-trailer' : 'is-banner'"
                    >
                        <template v-if="heroMode === 'trailer'">
                            <div class="tooltip-trailer-host">
                                <iframe
                                    :key="trailerEmbedUrl"
                                    class="tooltip-trailer"
                                    :src="trailerEmbedUrl"
                                    title="Anime trailer"
                                    allow="autoplay; encrypted-media"
                                    referrerpolicy="strict-origin-when-cross-origin"
                                    tabindex="-1"
                                />
                            </div>
                            <div class="trailer-curtain" :class="{ 'is-hidden': trailerReady }" aria-hidden="true">
                                <AppImage
                                    v-if="trailerPoster"
                                    :src="trailerPoster"
                                    alt=""
                                    class="absolute inset-0"
                                    img-class="object-cover"
                                    loading="eager"
                                    :placeholder="false"
                                    :reveal="false"
                                />
                                <div class="absolute inset-0 bg-black/20" />
                            </div>
                        </template>
                        <template v-else>
                            <AppImage
                                :src="heroMode === 'banner' ? bannerSrc : coverSrc"
                                alt=""
                                class="absolute inset-0"
                                :img-class="heroMode === 'banner'
                                    ? 'object-cover object-center'
                                    : 'scale-110 object-cover object-[center_20%] opacity-80 blur-md'"
                                loading="eager"
                                :placeholder="false"
                                :reveal="false"
                            />
                            <div class="tooltip-banner-scrim" />
                        </template>
                        <div class="hero-to-body-fade" aria-hidden="true" />
                    </div>

                    <div class="tooltip-body" :class="{ 'has-hero': !!heroMode }">
                        <button
                            type="button"
                            class="favorite-btn"
                            :disabled="favoriteLoading || !userSettings?.id || animeDetails.partial"
                            :title="animeDetails.isFavorite ? '已收藏' : '收藏'"
                            aria-label="Toggle favorite"
                            @click="toggleFavorite"
                        >
                            <span
                                v-if="!favoriteLoading"
                                class="material-symbols-rounded text-xl text-center"
                                :class="animeDetails.isFavorite ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'"
                            >
                                {{ animeDetails.isFavorite ? 'bookmark_added' : 'bookmark_add' }}
                            </span>
                            <LoadingSpinner v-else size="xs" />
                        </button>

                        <div class="flex items-start gap-3">
                            <AppImage
                                :src="coverSrc"
                                :alt="animeDetails.title"
                                class="tooltip-cover"
                                img-class="object-cover"
                                loading="eager"
                                icon-class="text-3xl"
                            />
                            <div class="min-w-0 flex-1 pr-8 pt-0.5">
                                <h3 class="title-text">{{ animeDetails.title || '載入中…' }}</h3>
                                <p v-if="englishTitle && englishTitle !== animeDetails.title" class="english-text">
                                    {{ englishTitle }}
                                </p>
                                <div class="mt-2 space-y-1 text-xs sm:text-sm">
                                    <div v-if="animeDetails.userRating?.score" class="stat">
                                        <span class="material-symbols-rounded text-sm text-yellow-400">star</span>
                                        <span class="stat-value">{{ animeDetails.userRating.score }}</span>
                                        <span v-if="animeDetails.userRating.votes" class="stat-label">
                                            ({{ formatViews(animeDetails.userRating.votes) }})
                                        </span>
                                    </div>
                                    <div v-if="animeDetails.views != null" class="stat">
                                        <span class="material-symbols-rounded text-sm">visibility</span>
                                        <span>{{ formatViews(animeDetails.views) }}</span>
                                    </div>
                                    <div v-if="episodeLabel" class="stat">
                                        <span class="material-symbols-rounded text-sm">movie</span>
                                        <span>{{ episodeLabel }}</span>
                                    </div>
                                    <template v-if="loading && !animeDetails.userRating?.score && animeDetails.views == null">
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

                        <div
                            v-if="!loading || animeDetails.premiereDate || animeDetails.director || animeDetails.productionCompany"
                            class="meta-grid"
                        >
                            <div v-if="animeDetails.premiereDate" class="meta-row">
                                <span class="meta-key">首播</span>
                                <span class="meta-val">{{ animeDetails.premiereDate }}</span>
                            </div>
                            <div v-if="animeDetails.director" class="meta-row">
                                <span class="meta-key">導演</span>
                                <span class="meta-val">{{ animeDetails.director }}</span>
                            </div>
                            <div v-if="animeDetails.productionCompany" class="meta-row">
                                <span class="meta-key">製作</span>
                                <span class="meta-val">{{ animeDetails.productionCompany }}</span>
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
    width: min(380px, calc(100vw - 32px));
}
.anime-tooltip.tooltip-top { transform: translate(-50%, -100%); margin-top: -16px; }
.anime-tooltip.tooltip-bottom { transform: translate(-50%, 0); margin-top: 16px; }
.anime-tooltip.tooltip-left { transform: translate(-100%, -50%); margin-left: -16px; }
.anime-tooltip.tooltip-right { transform: translate(0, -50%); margin-left: 16px; }

@media (max-width: 767px) {
    .anime-tooltip {
        top: 50% !important;
        left: 50% !important;
        transform: translate(-50%, -50%) !important;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 64px);
        overflow-y: auto;
        margin: 0 !important;
    }
    .anime-tooltip .tooltip-arrow { display: none; }
}

.tooltip-content {
    @apply relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-white/10 dark:bg-gray-950 dark:shadow-black/60;
}

.tooltip-hero {
    position: relative;
    overflow: hidden;
    background: #0a0a0a;
    -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 48%, transparent 100%);
    mask-image: linear-gradient(to bottom, #000 0%, #000 48%, transparent 100%);
}
.tooltip-hero.is-trailer { aspect-ratio: 16 / 9; margin-bottom: -2.75rem; }
.tooltip-hero.is-banner { height: 7rem; margin-bottom: -2rem; }

.tooltip-banner-scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.35), transparent 65%);
}

.hero-to-body-fade {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 55%;
    z-index: 2;
    pointer-events: none;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    -webkit-mask-image: linear-gradient(to bottom, transparent, #000 55%);
    mask-image: linear-gradient(to bottom, transparent, #000 55%);
    background: linear-gradient(to bottom, transparent, rgb(255 255 255 / 0.35) 45%, rgb(255 255 255 / 0.92));
}
.dark .hero-to-body-fade {
    background: linear-gradient(to bottom, transparent, rgb(10 10 10 / 0.35) 45%, rgb(10 10 10 / 0.95));
}

.tooltip-trailer-host {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
}
.tooltip-trailer {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 220%;
    height: 220%;
    border: 0;
    transform: translate(-50%, -50%);
    pointer-events: none;
}

.trailer-curtain {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow: hidden;
    background: #0a0a0a;
    transition: opacity 0.45s ease;
    pointer-events: none;
}
.trailer-curtain.is-hidden {
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.45s ease, visibility 0s linear 0.45s;
}

.favorite-btn {
    @apply absolute top-3.5 right-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-colors hover:bg-black/10 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/20 dark:focus:ring-gray-500 dark:focus:ring-offset-gray-950;
}

.tooltip-body { @apply relative z-[3] space-y-3 p-3 sm:p-3.5; }
.tooltip-body.has-hero { padding-top: 0.35rem; }

.tooltip-cover {
    width: 5rem;
    aspect-ratio: 2 / 3;
    flex-shrink: 0;
    align-self: flex-start;
    border-radius: 0.75rem;
    overflow: hidden;
    box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.2);
}

.title-text { @apply line-clamp-2 pr-1 text-base font-bold text-gray-900 dark:text-white sm:text-[1.05rem]; }
.english-text { @apply mt-0.5 line-clamp-1 text-[11px] text-gray-500 dark:text-gray-400; }
.stat { @apply flex items-center gap-2 text-gray-600 dark:text-gray-300; }
.stat-value { @apply font-bold text-gray-900 dark:text-white; }
.stat-label { @apply text-[10px] text-gray-500 dark:text-gray-400; }
.desc { @apply line-clamp-3 text-xs text-gray-700 dark:text-gray-300 sm:text-sm; }
.meta-grid { @apply space-y-1 text-xs; }
.meta-row { @apply flex gap-2; }
.meta-key { @apply shrink-0 font-semibold text-gray-900 dark:text-white; }
.meta-val { @apply truncate text-gray-600 dark:text-gray-300; }
.tag-link {
    @apply cursor-pointer rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium text-gray-700 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20;
}
.error-note { @apply text-[11px] text-red-500; }

.skel { @apply animate-pulse rounded bg-black/5 dark:bg-white/10; }
.skel-stat { @apply h-4 w-14; }
.skel-line { @apply h-3 w-full; }
.skel-tag { @apply h-5 w-12 rounded-full; }

.tooltip-arrow { position: absolute; width: 0; height: 0; }
.tooltip-top .tooltip-arrow {
    bottom: -8px; left: 50%; transform: translateX(-50%);
    border-left: 8px solid transparent; border-right: 8px solid transparent; border-top: 8px solid white;
}
.tooltip-bottom .tooltip-arrow {
    top: -8px; left: 50%; transform: translateX(-50%);
    border-left: 8px solid transparent; border-right: 8px solid transparent; border-bottom: 8px solid white;
}
.tooltip-left .tooltip-arrow {
    right: -8px; top: 50%; transform: translateY(-50%);
    border-top: 8px solid transparent; border-bottom: 8px solid transparent; border-left: 8px solid white;
}
.tooltip-right .tooltip-arrow {
    left: -8px; top: 50%; transform: translateY(-50%);
    border-top: 8px solid transparent; border-bottom: 8px solid transparent; border-right: 8px solid white;
}
.dark .tooltip-top .tooltip-arrow { border-top-color: #0a0a0a; }
.dark .tooltip-bottom .tooltip-arrow { border-bottom-color: #0a0a0a; }
.dark .tooltip-left .tooltip-arrow { border-left-color: #0a0a0a; }
.dark .tooltip-right .tooltip-arrow { border-right-color: #0a0a0a; }

.tooltip-fade-enter-active,
.tooltip-fade-leave-active { transition: opacity 0.28s ease, transform 0.28s ease; }
.tooltip-fade-enter-from,
.tooltip-fade-leave-to { opacity: 0; }

@media (min-width: 768px) {
    .tooltip-fade-enter-from.tooltip-top,
    .tooltip-fade-leave-to.tooltip-top { transform: translate(-50%, -100%) scale(0.96); }
    .tooltip-fade-enter-from.tooltip-bottom,
    .tooltip-fade-leave-to.tooltip-bottom { transform: translate(-50%, 0) scale(0.96); }
    .tooltip-fade-enter-from.tooltip-left,
    .tooltip-fade-leave-to.tooltip-left { transform: translate(-100%, -50%) scale(0.96); }
    .tooltip-fade-enter-from.tooltip-right,
    .tooltip-fade-leave-to.tooltip-right { transform: translate(0, -50%) scale(0.96); }
}
@media (max-width: 767px) {
    .tooltip-fade-enter-from,
    .tooltip-fade-leave-to { transform: translate(-50%, -50%) scale(0.96) !important; }
}

.line-clamp-1,
.line-clamp-2,
.line-clamp-3 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.line-clamp-1 { -webkit-line-clamp: 1; }
.line-clamp-2 { -webkit-line-clamp: 2; }
.line-clamp-3 { -webkit-line-clamp: 3; }
</style>
