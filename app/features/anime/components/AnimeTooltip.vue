<script setup>
import { formatNextAiring, formatTimeSpan, formatViews } from '#shared/utils/format'
import {
    resolveAnilistFormat,
    resolveAnilistStatus,
    resolveEpisodeLabel,
    youtubeTrailerEmbedUrl,
} from '../utils/anilistMedia'

const STATUS_TEXT = {
    releasing: 'text-emerald-600 dark:text-emerald-400',
    finished: 'text-gray-900 dark:text-white',
    upcoming: 'text-blue-600 dark:text-blue-400',
    hiatus: 'text-amber-700 dark:text-amber-400',
    cancelled: 'text-red-600 dark:text-red-400',
}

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

const { isMobilePwa } = useMobile()
const { userSettings } = useUserSettings()
const client = useSupabaseClient()
const favoriteLoading = ref(false)

const visible = computed(() => Boolean(props.hoveredAnime && props.animeDetails))
const useDrawer = computed(() => isMobilePwa.value)
const drawerOpen = computed({
    get: () => useDrawer.value && visible.value,
    set: (open) => { if (!open) props.onTooltipLeave?.() },
})
const floatVisible = computed(() => visible.value && !useDrawer.value)

const al = computed(() => props.animeDetails?.anilist || null)
const loading = computed(() => props.tooltipLoading || props.animeDetails?.partial)
const coverSrc = computed(() => props.animeDetails?.image || al.value?.coverImage || null)
const bannerSrc = computed(() => al.value?.bannerImage || null)
const trailerId = computed(() => al.value?.trailerId || null)
const trailerEmbedUrl = computed(() => youtubeTrailerEmbedUrl(trailerId.value))
const trailerPoster = computed(() => al.value?.trailerThumb || coverSrc.value || bannerSrc.value || null)

const heroMode = computed(() => {
    if (props.animeDetails?.partial !== false) return null
    if (trailerId.value) return 'trailer'
    if (bannerSrc.value) return 'banner'
    if (coverSrc.value) return 'blur'
    return null
})

const statusMeta = computed(() => resolveAnilistStatus(al.value?.status))
const nextAiringLabel = computed(() => formatNextAiring(al.value?.nextAiring))
const statusTextClass = computed(() => STATUS_TEXT[statusMeta.value?.tone] || STATUS_TEXT.finished)

const statsCells = computed(() => {
    const d = props.animeDetails
    if (!d) return []
    const cells = []
    if (d.userRating?.score) {
        cells.push({
            key: 'rating',
            label: '評分',
            score: d.userRating.score,
            votes: d.userRating.votes || null,
        })
    }
    if (d.views != null) {
        cells.push({ key: 'views', label: '熱度', value: `${formatViews(d.views)}次` })
    }
    const spec = [
        resolveEpisodeLabel(d.episodeCount, al.value?.episodes, d.episodes),
        resolveAnilistFormat(al.value?.format)?.label,
    ].filter(Boolean).join(' · ')
    if (spec) cells.push({ key: 'spec', label: '規格', value: spec })
    const mins = Number(al.value?.duration)
    const duration = mins > 0 ? formatTimeSpan(mins * 60) : ''
    if (duration) cells.push({ key: 'duration', label: '時長', value: duration })
    return cells
})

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

const canFavorite = computed(() => Boolean(userSettings.value?.id && props.animeDetails && !props.animeDetails.partial))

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

provide('animeTooltip', {
    details: computed(() => props.animeDetails),
    loading,
    error: computed(() => props.tooltipError),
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
})
</script>

<template>
    <BaseBottomDrawer
        v-if="useDrawer"
        v-model="drawerOpen"
        flush
        max-height="max-h-[90vh]"
        z-class="z-[10050]"
    >
        <AnimeTooltipPanel sheet />
    </BaseBottomDrawer>

    <Teleport v-else to="body">
        <Transition name="tooltip-fade">
            <div
                v-if="floatVisible"
                :class="['anime-tooltip', `tooltip-${tooltipPosition.placement}`]"
                :style="{ left: `${tooltipPosition.x}px`, top: `${tooltipPosition.y}px` }"
                @mouseenter="onTooltipEnter?.()"
                @mouseleave="onTooltipLeave?.()"
            >
                <AnimeTooltipPanel />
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

/* Arrow styles here so placement class on this wrapper can target them */
.anime-tooltip :deep(.tooltip-arrow) {
    position: absolute;
    width: 0;
    height: 0;
}
.anime-tooltip.tooltip-top :deep(.tooltip-arrow) {
    bottom: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-top: 0.5em solid white;
}
.anime-tooltip.tooltip-bottom :deep(.tooltip-arrow) {
    top: -0.5em; left: 50%; transform: translateX(-50%);
    border-left: 0.5em solid transparent; border-right: 0.5em solid transparent; border-bottom: 0.5em solid white;
}
.anime-tooltip.tooltip-left :deep(.tooltip-arrow) {
    right: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-left: 0.5em solid white;
}
.anime-tooltip.tooltip-right :deep(.tooltip-arrow) {
    left: -0.5em; top: 50%; transform: translateY(-50%);
    border-top: 0.5em solid transparent; border-bottom: 0.5em solid transparent; border-right: 0.5em solid white;
}
:global(.dark) .anime-tooltip.tooltip-top :deep(.tooltip-arrow) { border-top-color: #030712; }
:global(.dark) .anime-tooltip.tooltip-bottom :deep(.tooltip-arrow) { border-bottom-color: #030712; }
:global(.dark) .anime-tooltip.tooltip-left :deep(.tooltip-arrow) { border-left-color: #030712; }
:global(.dark) .anime-tooltip.tooltip-right :deep(.tooltip-arrow) { border-right-color: #030712; }

.tooltip-fade-enter-active,
.tooltip-fade-leave-active { transition: opacity 0.25s ease, scale 0.25s cubic-bezier(0.22, 1, 0.36, 1); }
.tooltip-fade-enter-from,
.tooltip-fade-leave-to { opacity: 0; scale: 0.96; }
</style>
