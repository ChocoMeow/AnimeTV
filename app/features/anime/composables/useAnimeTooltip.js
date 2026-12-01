function seedFromItem(item, refId, episodeCount) {
    return {
        refId,
        title: item.title || '',
        englishTitle: item.englishTitle || null,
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
        englishTitle: details.englishTitle || anilist?.title?.english || anilist?.title?.romaji || null,
        episodeCount: details.episodeCount ?? anilist?.episodes ?? null,
        partial: false,
    }
}

export function useAnimeTooltip() {
    const { isNarrow } = useMobile()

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
        const tooltipWidth = 380
        const tooltipHeight = 520
        const padding = 16
        const vw = window.innerWidth
        const vh = window.innerHeight

        const space = {
            top: rect.top,
            bottom: vh - rect.bottom,
            left: rect.left,
            right: vw - rect.right,
        }
        const can = {
            top: space.top >= tooltipHeight + padding,
            bottom: space.bottom >= tooltipHeight + padding,
            right: space.right >= tooltipWidth + padding,
            left: space.left >= tooltipWidth + padding,
        }

        let placement = 'top'
        if (preferredPlacement && (forcePreferred || can[preferredPlacement])) placement = preferredPlacement
        else if (can.top) placement = 'top'
        else if (can.bottom) placement = 'bottom'
        else if (can.right) placement = 'right'
        else if (can.left) placement = 'left'

        let x = rect.left + rect.width / 2
        let y = rect.top
        if (placement === 'bottom') y = rect.bottom
        if (placement === 'right') {
            x = rect.right
            y = rect.top + rect.height / 2
        }
        if (placement === 'left') {
            x = rect.left
            y = rect.top + rect.height / 2
        }

        if (placement === 'top' || placement === 'bottom') {
            const half = tooltipWidth / 2
            x = Math.min(Math.max(x, half + padding), vw - half - padding)
        } else {
            const half = tooltipHeight / 2
            y = Math.min(Math.max(y, half + padding), vh - half - padding)
        }

        return { x, y, placement }
    }

    function resolveAnchorEl(eventOrEl) {
        if (!eventOrEl) return null
        if (typeof eventOrEl.getBoundingClientRect === 'function' && !eventOrEl.currentTarget) return eventOrEl
        return eventOrEl.currentTarget || eventOrEl.target || null
    }

    function updatePositionFromAnchor() {
        if (!anchorElement.value?.getBoundingClientRect || !hoveredAnime.value) return
        tooltipPosition.value = calculatePositionFromRect(
            anchorElement.value.getBoundingClientRect(),
            lastPreferredPlacement,
            true,
        )
    }

    async function handleMouseEnter(item, eventOrEl, options = {}) {
        if (isNarrow.value) return
        const anchorEl = resolveAnchorEl(eventOrEl)
        if (!anchorEl?.getBoundingClientRect) return

        clearTimeout(leaveTimer)
        leaveTimer = null
        clearTimeout(hoverTimer)
        hoverTimer = null

        const preferredPlacement = options.preferredPlacement || null
        const forcePreferred = !!options.forcePreferred
        lastPreferredPlacement = preferredPlacement

        const refId = item.refId || item.id
        const episodeCount = item.episode ?? item.episodes ?? null
        const previousRefId = hoveredAnime.value
        hoveredAnime.value = refId
        anchorElement.value = anchorEl
        tooltipPosition.value = calculatePositionFromRect(
            anchorEl.getBoundingClientRect(),
            preferredPlacement,
            forcePreferred,
        )
        tooltipError.value = null

        const cached = animeCache.value.get(refId)
        if (cached && Array.isArray(cached.relatedAnime) && cached.partial === false) {
            animeDetails.value = { ...cached, episodeCount: cached.episodeCount ?? episodeCount ?? null }
            tooltipLoading.value = false
            return
        }

        // Seed card so loading stays in the same tooltip transition
        if (previousRefId !== refId || !animeDetails.value) {
            animeDetails.value = seedFromItem(item, refId, episodeCount)
        }
        tooltipLoading.value = true

        const delay = options.delay ?? (previousRefId !== refId ? 100 : 500)
        const generation = ++fetchGeneration
        hoverTimer = setTimeout(async () => {
            if (hoveredAnime.value !== refId || generation !== fetchGeneration) return
            tooltipError.value = null
            try {
                const details = await $fetch(`/api/anime/${refId}`)
                if (hoveredAnime.value !== refId || generation !== fetchGeneration) return
                const base = {
                    ...details,
                    episodeCount: details.episodeCount ?? episodeCount ?? null,
                    anilist: null,
                    partial: true,
                }
                animeDetails.value = base
                const enriched = await enrichWithAnilist(base)
                if (hoveredAnime.value !== refId || generation !== fetchGeneration) return
                animeDetails.value = enriched
                animeCache.value.set(refId, enriched)
            } catch (err) {
                console.error('Failed to fetch anime details:', err)
                if (hoveredAnime.value === refId && generation === fetchGeneration) {
                    tooltipError.value = '無法載入動畫詳情'
                }
            } finally {
                if (generation === fetchGeneration) tooltipLoading.value = false
            }
        }, delay)
    }

    function clearTooltip() {
        fetchGeneration += 1
        hoveredAnime.value = null
        animeDetails.value = null
        tooltipLoading.value = false
        tooltipError.value = null
        anchorElement.value = null
        tooltipHovered.value = false
        lastPreferredPlacement = null
    }

    function handleMouseLeave() {
        if (tooltipHovered.value) return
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
        clearTimeout(hoverTimer)
        clearTimeout(leaveTimer)
        hoverTimer = null
        leaveTimer = null
        fetchGeneration += 1
    }

    onMounted(() => {
        window.addEventListener('scroll', updatePositionFromAnchor, true)
        window.addEventListener('resize', updatePositionFromAnchor)
    })
    onUnmounted(() => {
        window.removeEventListener('scroll', updatePositionFromAnchor, true)
        window.removeEventListener('resize', updatePositionFromAnchor)
        cleanup()
    })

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
        setFavoriteStatus,
        clearTooltip,
        cleanup,
    }
}
