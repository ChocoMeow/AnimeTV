/** Demo shell state for the welcome marketing preview. */
export function useWelcomeAppPreview(options = {}) {
    const interactive = Boolean(options.interactive)
    const appConfig = useAppConfig()

    const views = [
        { id: 'home', label: '每日新番', icon: 'home' },
        { id: 'player', label: '播放器', icon: 'play_circle' },
        { id: 'history', label: '觀看紀錄', icon: 'history' },
        { id: 'social', label: '好友狀態', icon: 'group' },
    ]

    const requestURL = useRequestURL()
    const previewDomain = computed(() => requestURL.hostname)

    const activeView = ref('home')
    const loading = ref(true)
    const byDay = ref({})
    const browse = ref([])
    const spotlight = ref([])
    const todayCode = String(new Date().getDay() || 7)
    const selectedDay = ref(todayCode)
    const spotlightIndex = ref(0)

    const weekRail = computed(() => {
        const days = [...'一二三四五六日'].map((label, index) => ({
            code: String(index + 1),
            label,
            zh: `週${label}`,
            items: byDay.value[String(index + 1)] ?? [],
        }))
        const start = Number(todayCode) - 1
        return [...days.slice(start), ...days.slice(0, start)]
    })

    const displayedItems = computed(() => (byDay.value[selectedDay.value] || []).slice(0, 6))

    const activeSpotlight = computed(() => {
        if (!spotlight.value.length) return null
        return spotlight.value[spotlightIndex.value % spotlight.value.length]
    })

    const sideSpotlight = computed(() => {
        if (spotlight.value.length < 2) return []
        const start = (spotlightIndex.value + 1) % spotlight.value.length
        return Array.from({ length: Math.min(3, spotlight.value.length - 1) }, (_, i) =>
            spotlight.value[(start + i) % spotlight.value.length],
        )
    })

    const padIndex = (index) => String(index).padStart(2, '0')

    const playerProgress = ref(38)
    const playerBuffered = ref(62)
    const isPlaying = ref(true)
    const isEnded = ref(false)
    const isMuted = ref(false)
    const volume = ref(0.85)
    const showVolumeSlider = ref(false)
    const showControls = ref(true)
    const isDraggingProgress = ref(false)
    const isHoveringProgress = ref(false)
    const hoverPreviewTime = ref(0)
    const hoverPreviewPosition = ref(0)
    const selectedEpisode = ref('5')
    const showRemainingTime = ref(false)
    const showSettings = ref(false)
    const settingsPage = ref('main')
    const playbackRate = ref(1.25)
    const autoplayEnabled = ref(true)
    const autoFullscreenEnabled = ref(false)
    const isFullscreen = ref(false)
    const theaterMode = ref(false)
    const selectedQuality = ref(-1)
    const relatedTab = ref('related')

    const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
    const PLAYER_DURATION_SEC = 24 * 60

    const qualityLevels = [
        { index: -1, label: '自動' },
        { index: 0, label: '1080p' },
        { index: 1, label: '720p' },
        { index: 2, label: '480p' },
    ]

    const PLAYER_TOOLTIPS = {
        playPause: '播放/暫停',
        replay: '重新播放',
        skipOP: '跳過片頭',
        mute: '靜音',
        fullscreen: '全螢幕',
        theaterMode: '劇院模式',
        nextEpisode: '下一集',
    }

    const demoEpisodesMap = computed(() => {
        const map = {}
        for (let i = 1; i <= 12; i++) {
            map[String(i)] = { title: `第 ${i} 集` }
        }
        return map
    })

    const demoWatchProgress = computed(() => ({
        '1': { progress_percentage: 100, playback_time: 1440, video_duration: 1440 },
        '2': { progress_percentage: 100, playback_time: 1380, video_duration: 1380 },
        '3': { progress_percentage: 68, playback_time: 980, video_duration: 1440 },
        '4': { progress_percentage: 34, playback_time: 490, video_duration: 1440 },
        '5': { progress_percentage: 38, playback_time: 552, video_duration: 1440 },
        '6': { progress_percentage: 12, playback_time: 172, video_duration: 1440 },
    }))

    const selectedPlayerRefId = ref(null)
    const demoFavorite = ref(false)
    const demoDownloaded = ref(false)

    const demoRelatedItems = computed(() => {
        const pool = browse.value.length ? browse.value : spotlight.value
        const list = relatedTab.value === 'recommended' ? [...pool].reverse() : pool
        return list
            .filter((item) => item?.refId !== selectedPlayerRefId.value)
            .slice(0, 4)
            .map((item) => enrichPreviewStats(item))
    })

    function selectDemoPlayerAnime(item) {
        if (!item?.refId) return
        selectedPlayerRefId.value = item.refId
        selectedEpisode.value = '1'
        playerProgress.value = 18
        isPlaying.value = true
        isEnded.value = false
    }

    function seedFromRefId(refId) {
        const str = String(refId)
        let hash = 0
        for (let i = 0; i < str.length; i++) {
            hash = (hash * 31 + str.charCodeAt(i)) >>> 0
        }
        return hash
    }

    function enrichPreviewStats(item) {
        if (!item?.refId) return item
        const seed = seedFromRefId(item.refId)
        const existingScore = Number(item.score)
        const score = Number.isFinite(existingScore) && existingScore > 0
            ? existingScore.toFixed(1)
            : ((38 + (seed % 12)) / 10).toFixed(1)
        const baseViews = Number(item.views) || 0
        const views = baseViews > 0 ? baseViews : 12000 + (seed % 480000)
        const likes = Math.round(views * (0.06 + (seed % 40) / 1000))

        return {
            ...item,
            score,
            views,
            likes,
        }
    }

    const demoPlayer = computed(() => {
        const pool = [...spotlight.value, ...browse.value]
        const item = (selectedPlayerRefId.value && pool.find((a) => a.refId === selectedPlayerRefId.value))
            || spotlight.value[0]
            || browse.value[0]
        if (!item) return null
        const stats = enrichPreviewStats(item)
        return {
            refId: stats.refId,
            title: stats.title,
            englishTitle: stats.englishTitle || null,
            image: stats.image,
            banner: stats.banner || null,
            episode: selectedEpisode.value,
            year: stats.year,
            score: stats.score,
            views: stats.views,
            likes: stats.likes,
            tags: stats.tags?.length ? stats.tags : ['動作', '奇幻', '冒險'],
            studio: stats.studio || '精選動畫製作',
            duration: stats.duration || 24,
            episodes: stats.episodes || 12,
        }
    })

    const progress = computed(() => playerProgress.value)

    const positionLabel = computed(() => {
        const total = formatClock(PLAYER_DURATION_SEC)
        const current = formatClock(Math.round((playerProgress.value / 100) * PLAYER_DURATION_SEC))
        if (!showRemainingTime.value) return `${current} / ${total}`
        const remaining = Math.max(0, PLAYER_DURATION_SEC - (playerProgress.value / 100) * PLAYER_DURATION_SEC)
        return `-${formatClock(Math.round(remaining))} / ${total}`
    })

    const qualityLabel = computed(() => {
        if (selectedQuality.value === -1) return '自動'
        return qualityLevels.find((l) => l.index === selectedQuality.value)?.label || '自動'
    })

    function formatClock(totalSec) {
        const sec = Math.max(0, Math.floor(Number(totalSec) || 0))
        const h = Math.floor(sec / 3600)
        const m = Math.floor((sec % 3600) / 60)
        const s = sec % 60
        if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
        return `${m}:${String(s).padStart(2, '0')}`
    }

    function clamp(n, min, max) {
        return Math.min(max, Math.max(min, n))
    }

    function togglePlay() {
        if (isEnded.value) {
            isEnded.value = false
            playerProgress.value = 0
        }
        isPlaying.value = !isPlaying.value
        showControls.value = true
    }

    function toggleMute() {
        isMuted.value = !isMuted.value
        if (!isMuted.value && volume.value === 0) volume.value = 0.85
    }

    function skipOp() {
        playerProgress.value = Math.min(playerProgress.value + 18, 96)
    }

    function selectEpisode(ep) {
        selectedEpisode.value = String(ep)
        playerProgress.value = Number(ep) === 5 ? 38 : 8 + (Number(ep) % 5) * 11
        isPlaying.value = true
        isEnded.value = false
    }

    function updateProgressFromPointer(event) {
        const bar = event.currentTarget
        const rect = bar.getBoundingClientRect()
        const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1)
        playerProgress.value = pct * 100
        hoverPreviewPosition.value = pct * 100
        hoverPreviewTime.value = pct * PLAYER_DURATION_SEC
        if (playerProgress.value >= 99.5) {
            isEnded.value = true
            isPlaying.value = false
        } else {
            isEnded.value = false
        }
    }

    function handleProgressPointerDown(event) {
        isDraggingProgress.value = true
        updateProgressFromPointer(event)
    }

    function handleProgressPointerMove(event) {
        const bar = event.currentTarget
        const rect = bar.getBoundingClientRect()
        const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1)
        hoverPreviewPosition.value = pct * 100
        hoverPreviewTime.value = pct * PLAYER_DURATION_SEC
        if (isDraggingProgress.value) updateProgressFromPointer(event)
    }

    function handleProgressPointerUp() {
        isDraggingProgress.value = false
    }

    function handleProgressPointerEnter() {
        isHoveringProgress.value = true
    }

    function handleProgressPointerLeave() {
        isHoveringProgress.value = false
        if (!isDraggingProgress.value) hoverPreviewPosition.value = 0
    }

    function handleVolumeChange(event) {
        volume.value = Number(event.target.value)
        isMuted.value = volume.value === 0
    }

    function handleVolumeEnter() {
        showVolumeSlider.value = true
    }

    function handleVolumeLeave() {
        showVolumeSlider.value = false
    }

    function setPlaybackSpeed(speed) {
        playbackRate.value = speed
        showSettings.value = false
    }

    function setQuality(index) {
        selectedQuality.value = index
        showSettings.value = false
    }

    function onPlayerStageMove() {
        showControls.value = true
    }

    const historyFilter = ref('all')
    const historySearch = ref('')
    const historyEditMode = ref(false)
    const historySelectedIds = ref(new Set())

    const historyFilterOptions = [
        { value: 'all', label: '全部' },
        { value: 'today', label: '今天' },
        { value: 'week', label: '本週' },
        { value: 'month', label: '本月' },
    ]

    const demoHistoryItems = computed(() => {
        const pool = []
        const seen = new Set()
        for (const item of [...spotlight.value, ...browse.value]) {
            if (!item?.refId || seen.has(item.refId)) continue
            seen.add(item.refId)
            pool.push(item)
        }
        if (!pool.length) return []
        const meta = [
            { episode: 8, progress: 72, group: '今天' },
            { episode: 3, progress: 41, group: '今天' },
            { episode: 11, progress: 88, group: '今天' },
            { episode: 5, progress: 24, group: '今天' },
            { episode: 12, progress: 18, group: '昨天' },
            { episode: 6, progress: 65, group: '昨天' },
            { episode: 2, progress: 53, group: '昨天' },
            { episode: 9, progress: 91, group: '昨天' },
        ]
        return pool.slice(0, meta.length).map((item, i) => ({
            ...item,
            ...meta[i],
            episodes: `第 ${meta[i].episode} 集`,
            progress_percentage: meta[i].progress,
        }))
    })

    const filteredDemoHistory = computed(() => {
        const q = historySearch.value.trim().toLowerCase()
        return demoHistoryItems.value.filter((item) => {
            if (historyFilter.value === 'today' && item.group !== '今天') return false
            if (q && !String(item.title || '').toLowerCase().includes(q)) return false
            return true
        })
    })

    const groupedDemoHistory = computed(() => {
        const groups = {}
        for (const item of filteredDemoHistory.value) {
            ;(groups[item.group] ||= []).push(item)
        }
        return groups
    })

    function toggleHistoryEdit() {
        historyEditMode.value = !historyEditMode.value
        if (!historyEditMode.value) historySelectedIds.value = new Set()
    }

    function toggleHistorySelect(refId) {
        if (!historyEditMode.value) return
        const next = new Set(historySelectedIds.value)
        if (next.has(refId)) next.delete(refId)
        else next.add(refId)
        historySelectedIds.value = next
    }

    const socialTab = ref('all')
    const demoRequests = ref([
        { id: 'req-1', name: '動漫推坑王', mutual: 3, tint: 't5' },
    ])
    const acceptedDemoFriends = ref([])

    const demoFriends = computed(() => {
        const anime = spotlight.value
        if (!anime.length) return []
        return [
            { id: 1, name: '夜貓子小林', status: 'watching', anime: anime[0], episode: 5, tint: 't1' },
            { id: 2, name: '週末追番人', status: 'watching', anime: anime[1] || anime[0], episode: 2, tint: 't2' },
            { id: 3, name: '動畫收藏家', status: 'online', note: '線上 · 可一起追番', tint: 't3' },
            { id: 4, name: '新番雷達', status: 'idle', note: '閒置中 · 15 分鐘前活躍', tint: 't4' },
            { id: 5, name: '深夜補番員', status: 'offline', note: '上次上線 2 小時前', tint: 't5' },
            ...acceptedDemoFriends.value,
        ]
    })

    const filteredDemoFriends = computed(() => {
        if (socialTab.value === 'watching') return demoFriends.value.filter((f) => f.status === 'watching')
        if (socialTab.value === 'online') return demoFriends.value.filter((f) => f.status === 'watching' || f.status === 'online')
        return demoFriends.value
    })

    const demoWatchingFriends = computed(() => filteredDemoFriends.value.filter((f) => f.status === 'watching' && f.anime))
    const demoOtherFriends = computed(() => filteredDemoFriends.value.filter((f) => f.status !== 'watching' || !f.anime))

    const socialStats = computed(() => ({
        total: demoFriends.value.length,
        online: demoFriends.value.filter((f) => f.status === 'online' || f.status === 'watching').length,
        watching: demoFriends.value.filter((f) => f.status === 'watching').length,
        requests: demoRequests.value.length,
    }))

    function acceptDemoRequest(req) {
        demoRequests.value = demoRequests.value.filter((r) => r.id !== req.id)
        acceptedDemoFriends.value = [
            ...acceptedDemoFriends.value,
            { id: Date.now(), name: req.name, status: 'online', note: '剛剛成為好友 · 線上', tint: req.tint || 't3' },
        ]
    }

    function rejectDemoRequest(reqId) {
        demoRequests.value = demoRequests.value.filter((r) => r.id !== reqId)
    }

    let dayTimer = null
    let spotlightTimer = null
    let playerTimer = null
    let viewTimer = null

    const VIEW_CYCLE_MS = 15000

    function cycleToNextView() {
        const ids = views.map((v) => v.id)
        const idx = ids.indexOf(activeView.value)
        activeView.value = ids[(idx + 1) % ids.length]
    }

    function startViewTimer() {
        if (viewTimer) clearInterval(viewTimer)
        if (interactive) return
        if (import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        viewTimer = setInterval(cycleToNextView, VIEW_CYCLE_MS)
    }

    function selectView(id) {
        activeView.value = id
        startViewTimer()
    }

    function selectDay(code) {
        selectedDay.value = code
    }

    async function loadPreviewData() {
        loading.value = true
        try {
            const data = await $fetch('/api/public/welcome-preview')
            byDay.value = data?.byDay || {}
            browse.value = data?.browse || []
            spotlight.value = data?.spotlight || []
        } catch (err) {
            console.error('Welcome preview failed to load:', err)
            byDay.value = {}
            browse.value = []
            spotlight.value = []
        } finally {
            loading.value = false
        }
    }

    function startTimers() {
        if (!interactive) {
            dayTimer = setInterval(() => {
                if (activeView.value !== 'home') return
                const keys = weekRail.value.map((d) => d.code)
                const idx = keys.indexOf(selectedDay.value)
                selectedDay.value = keys[(idx + 1) % keys.length]
            }, 4000)
        }

        spotlightTimer = setInterval(() => {
            if (spotlight.value.length > 1) {
                spotlightIndex.value = (spotlightIndex.value + 1) % spotlight.value.length
            }
        }, 5000)

        playerTimer = setInterval(() => {
            if (activeView.value !== 'player' || !isPlaying.value) return
            playerProgress.value = playerProgress.value >= 96 ? 8 : playerProgress.value + 1.2
            playerBuffered.value = Math.min(100, playerBuffered.value + 0.3)
        }, 800)

        startViewTimer()
    }

    onMounted(() => {
        loadPreviewData().then(() => {
            if (!import.meta.client) return
            startTimers()
        })
    })

    onBeforeUnmount(() => {
        if (dayTimer) clearInterval(dayTimer)
        if (spotlightTimer) clearInterval(spotlightTimer)
        if (playerTimer) clearInterval(playerTimer)
        if (viewTimer) clearInterval(viewTimer)
    })

    return {
        appConfig,
        views,
        previewDomain,
        activeView,
        loading,
        selectedDay,
        weekRail,
        displayedItems,
        activeSpotlight,
        sideSpotlight,
        padIndex,
        playerBuffered,
        isPlaying,
        isEnded,
        isMuted,
        volume,
        showVolumeSlider,
        showControls,
        isDraggingProgress,
        isHoveringProgress,
        hoverPreviewTime,
        hoverPreviewPosition,
        selectedEpisode,
        showRemainingTime,
        showSettings,
        settingsPage,
        playbackRate,
        autoplayEnabled,
        autoFullscreenEnabled,
        isFullscreen,
        theaterMode,
        selectedQuality,
        relatedTab,
        PLAYBACK_SPEEDS,
        PLAYER_DURATION_SEC,
        qualityLevels,
        PLAYER_TOOLTIPS,
        demoEpisodesMap,
        demoWatchProgress,
        demoRelatedItems,
        demoPlayer,
        demoFavorite,
        demoDownloaded,
        selectDemoPlayerAnime,
        progress,
        positionLabel,
        qualityLabel,
        togglePlay,
        toggleMute,
        skipOp,
        selectEpisode,
        handleProgressPointerDown,
        handleProgressPointerMove,
        handleProgressPointerUp,
        handleProgressPointerEnter,
        handleProgressPointerLeave,
        handleVolumeChange,
        handleVolumeEnter,
        handleVolumeLeave,
        setPlaybackSpeed,
        setQuality,
        onPlayerStageMove,
        demoHistoryItems,
        historyFilter,
        historySearch,
        historyEditMode,
        historySelectedIds,
        historyFilterOptions,
        filteredDemoHistory,
        groupedDemoHistory,
        toggleHistoryEdit,
        toggleHistorySelect,
        demoFriends,
        socialTab,
        demoRequests,
        demoWatchingFriends,
        demoOtherFriends,
        socialStats,
        acceptDemoRequest,
        rejectDemoRequest,
        selectView,
        selectDay,
    }
}
