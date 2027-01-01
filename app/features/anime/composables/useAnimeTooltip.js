function seedFromItem(item, refId, episodeCount) {
    return {
        refId,
        title: item.title || '',
        image: item.image || null,
        views: item.views ?? null,
        episodeCount: episodeCount ?? null,
        userRating: item.score != null && Number(item.score) > 0
            ? { score: Number(item.score), votes: null }
            : null,
        tags: Array.isArray(item.tags) ? item.tags : [],
        anilistId: item.anilistId ?? null,
        anilist: null,
        partial: true,
    }
}

async function enrichWithAnilist(details) {
    if (!details?.anilistId) return { ...details, anilist: null, partial: false }
    const anilist = await fetchAnilistMedia(details.anilistId)
    return {
        ...details,
        anilist,
        episodeCount: details.episodeCount ?? anilist?.episodes ?? null,
        partial: false,
    }
}

export function useAnimeTooltip() {
    const { isNarrow, isMobilePwa, canHover } = useMobile()

    const hoveredAnime = ref(null)
    const animeDetails = ref(null)
    const tooltipLoading = ref(false)
    const tooltipError = ref(null)
    const tooltipPosition = ref({ x: 0, y: 0, placement: 'top' })
    const tooltipHovered = ref(false)
    const anchorElement = ref(null)
    const animeCache = ref(new Map())

    let hoverTimer = null
    let leaveTimer = null
    let lastPreferredPlacement = null
    let fetchGeneration = 0

    function calculatePositionFromRect(rect, preferredPlacement = null, forcePreferred = false) {
        const w = 380
        const h = 520
        const pad = 16
        const vw = window.innerWidth
        const vh = window.innerHeight
        const space = {
            top: rect.top,
            bottom: vh - rect.bottom,
            left: rect.left,
            right: vw - rect.right,
        }
        const fits = (side) => space[side] >= (side === 'left' || side === 'right' ? w : h) + pad

        let placement = 'top'
        if (preferredPlacement && (forcePreferred || fits(preferredPlacement))) placement = preferredPlacement
        else if (fits('top')) placement = 'top'
        else if (fits('bottom')) placement = 'bottom'
        else if (fits('right')) placement = 'right'
        else if (fits('left')) placement = 'left'

        let x = rect.left + rect.width / 2
        let y = rect.top
        if (placement === 'bottom') y = rect.bottom
        if (placement === 'right') { x = rect.right; y = rect.top + rect.height / 2 }
        if (placement === 'left') { x = rect.left; y = rect.top + rect.height / 2 }

        if (placement === 'top' || placement === 'bottom') {
            x = Math.min(Math.max(x, w / 2 + pad), vw - w / 2 - pad)
        } else {
            y = Math.min(Math.max(y, h / 2 + pad), vh - h / 2 - pad)
        }

        return { x: Math.round(x), y: Math.round(y), placement }
    }

    function resolveAnchorEl(eventOrEl) {
        if (!eventOrEl) return null
        if (typeof eventOrEl.getBoundingClientRect === 'function' && !eventOrEl.currentTarget) return eventOrEl
        return eventOrEl.currentTarget || eventOrEl.target || null
    }

    function updatePositionFromAnchor() {
        if (!anchorElement.value?.getBoundingClientRect || !hoveredAnime.value || isMobilePwa.value) return
        tooltipPosition.value = calculatePositionFromRect(
            anchorElement.value.getBoundingClientRect(),
            lastPreferredPlacement,
            true,
        )
    }

    let positionListenersBound = false
    function bindPositionListeners(on) {
        if (typeof window === 'undefined' || positionListenersBound === on) return
        positionListenersBound = on
        if (on) {
            window.addEventListener('scroll', updatePositionFromAnchor, { capture: true, passive: true })
            window.addEventListener('resize', updatePositionFromAnchor, { passive: true })
        } else {
            window.removeEventListener('scroll', updatePositionFromAnchor, true)
            window.removeEventListener('resize', updatePositionFromAnchor)
        }
    }

    function clearTimers() {
        clearTimeout(hoverTimer)
        clearTimeout(leaveTimer)
        hoverTimer = null
        leaveTimer = null
    }

    async function handleMouseEnter(item, eventOrEl, options = {}) {
        // PWA mobile: long-press drawer only. Desktop: hover float only (block synthetic touch mouseenter).
        if (options.fromLongPress ? !isMobilePwa.value : (isNarrow.value || (eventOrEl?.type === 'mouseenter' && !canHover.value))) return

        const anchorEl = resolveAnchorEl(eventOrEl)
        if (!anchorEl?.getBoundingClientRect) return

        clearTimers()

        const preferredPlacement = options.preferredPlacement || null
        const forcePreferred = !!options.forcePreferred
        lastPreferredPlacement = preferredPlacement

        const refId = item.refId || item.id
        const episodeCount = item.episodeCount ?? null
        const previousRefId = hoveredAnime.value
        hoveredAnime.value = refId
        anchorElement.value = anchorEl
        if (!isMobilePwa.value) {
            tooltipPosition.value = calculatePositionFromRect(
                anchorEl.getBoundingClientRect(),
                preferredPlacement,
                forcePreferred,
            )
            bindPositionListeners(true)
        }
        tooltipError.value = null

        const cached = animeCache.value.get(refId)
        if (cached?.partial === false && Array.isArray(cached.relatedAnime)) {
            animeDetails.value = { ...cached, episodeCount: cached.episodeCount ?? episodeCount ?? null }
            tooltipLoading.value = false
            return
        }

        if (previousRefId !== refId || !animeDetails.value) {
            animeDetails.value = seedFromItem(item, refId, episodeCount)
        }
        tooltipLoading.value = true

        const anilistId = animeDetails.value?.anilistId || item.anilistId
        if (anilistId) fetchAnilistMedia(anilistId)

        const delay = options.delay ?? (previousRefId !== refId ? 100 : 500)
        const generation = ++fetchGeneration
        const stale = () => hoveredAnime.value !== refId || generation !== fetchGeneration

        hoverTimer = setTimeout(async () => {
            if (stale()) return
            tooltipError.value = null
            try {
                const details = await $fetch(`/api/anime/${refId}`)
                if (stale()) return
                const enriched = await enrichWithAnilist({
                    ...details,
                    episodeCount: details.episodeCount ?? episodeCount ?? null,
                    anilist: null,
                    partial: true,
                })
                if (stale()) return
                animeDetails.value = enriched
                animeCache.value.set(refId, enriched)
            } catch (err) {
                console.error('Failed to fetch anime details:', err)
                if (!stale()) tooltipError.value = '無法載入動畫詳情'
            } finally {
                if (generation === fetchGeneration) tooltipLoading.value = false
            }
        }, delay)
    }

    const { pressBind } = useAnimeTooltipPress(handleMouseEnter, () => isMobilePwa.value)

    function clearTooltip() {
        fetchGeneration += 1
        hoveredAnime.value = null
        animeDetails.value = null
        tooltipLoading.value = false
        tooltipError.value = null
        anchorElement.value = null
        tooltipHovered.value = false
        lastPreferredPlacement = null
        bindPositionListeners(false)
    }

    function handleMouseLeave() {
        // PWA drawer closes via sheet dismiss, not hover leave
        if (isMobilePwa.value || tooltipHovered.value) return
        clearTimeout(leaveTimer)
        leaveTimer = setTimeout(() => {
            leaveTimer = null
            clearTimeout(hoverTimer)
            hoverTimer = null
            clearTooltip()
        }, 200)
    }

    function handleTooltipEnter() {
        clearTimeout(leaveTimer)
        leaveTimer = null
        tooltipHovered.value = true
    }

    function handleTooltipLeave() {
        tooltipHovered.value = false
        clearTimeout(hoverTimer)
        hoverTimer = null
        clearTooltip()
    }

    function setFavoriteStatus(refId, isFavorite) {
        if (animeDetails.value?.refId === refId) {
            animeDetails.value = { ...animeDetails.value, isFavorite }
        }
        const cached = animeCache.value.get(refId)
        if (cached) animeCache.value.set(refId, { ...cached, isFavorite })
    }

    function cleanup() {
        clearTimers()
        bindPositionListeners(false)
        fetchGeneration += 1
    }

    onUnmounted(cleanup)

    return {
        hoveredAnime,
        animeDetails,
        tooltipLoading,
        tooltipError,
        tooltipPosition,
        handleMouseEnter,
        handleMouseLeave,
        handleTooltipEnter,
        handleTooltipLeave,
        pressBind,
        setFavoriteStatus,
        clearTooltip,
        cleanup,
    }
}
