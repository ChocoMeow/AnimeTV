<script setup>
import { WATCH_ANIME_META, WATCH_ANIME_META_INNER, withAnimeCovers } from '#shared/utils/anime'
import { formatYearMonth } from '#shared/utils/format'

const { userSettings } = useUserSettings()
const { showToast } = useToast()
const {
    editMode,
    selectedItems,
    enterEditMode,
    exitEditMode,
    onCardClick,
    isSelected,
    cardWrapClass,
} = useBulkEditSelection()
const appConfig = useAppConfig()
const route = useRoute()
const client = useSupabaseClient()
const {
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
    cleanup: cleanupTooltip,
} = useAnimeTooltip()

const PAGE_SIZE = 20
const CARD_GRID = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4'

const historyItems = ref([])
const loading = ref(true)
const loadingMore = ref(false)
const selectedFilter = ref('all')
const searchQuery = ref('')
const showDeleteConfirm = ref(false)
const showDeleteAllConfirm = ref(false)
const currentPage = ref(0)
const hasMore = ref(true)

const filterOptions = [
    { value: 'all', label: '全部' },
    { value: 'today', label: '今天' },
    { value: 'week', label: '本週' },
    { value: 'month', label: '本月' },
]

const filteredHistory = computed(() => {
    if (!searchQuery.value) return historyItems.value
    const query = searchQuery.value.toLowerCase()
    return historyItems.value.filter((item) => item.anime_title?.toLowerCase().includes(query))
})

const groupedHistory = computed(() => {
    const groups = {}

    filteredHistory.value.forEach((item) => {
        const date = parseTimestamp(item.updated_at)
        const today = new Date()
        const yesterday = new Date(today)
        yesterday.setDate(yesterday.getDate() - 1)

        let dateKey
        if (isSameDay(date, today)) dateKey = '今天'
        else if (isSameDay(date, yesterday)) dateKey = '昨天'
        else dateKey = formatZhDate(date)

        ;(groups[dateKey] ||= []).push(item)
    })

    return groups
})

function toAnimeCard(item) {
    return {
        refId: item.anime_ref_id,
        title: item.anime_title,
        image: item.anime_image,
        year: formatYearMonth(item.premiere_date),
        episodes: item.episode_number != null ? `第 ${item.episode_number} 集` : null,
        progress_percentage: item.progress_percentage > 0 ? item.progress_percentage : null,
    }
}

function historyLink(item) {
    return `/anime/${item.anime_ref_id}?e=${item.episode_number}&t=${item.playback_time}`
}

function isSameDay(date1, date2) {
    return date1.getDate() === date2.getDate() && date1.getMonth() === date2.getMonth() && date1.getFullYear() === date2.getFullYear()
}

function formatZhDate(date) {
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

function applyTimeFilter(query) {
    if (selectedFilter.value === 'all') return query

    const now = new Date()
    let filterDate
    if (selectedFilter.value === 'today') {
        filterDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    } else if (selectedFilter.value === 'week') {
        filterDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    } else if (selectedFilter.value === 'month') {
        filterDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    }

    return query.gte('updated_at', filterDate.toISOString())
}

function historySelect(search) {
    return search ? `*, ${WATCH_ANIME_META_INNER}` : `*, ${WATCH_ANIME_META}`
}

function buildHistoryQuery(from, to) {
    const search = searchQuery.value?.trim()
    let query = client
        .from('watch_history_latest_updates')
        .select(historySelect(search))
        .eq('user_id', userSettings.value.id)

    query = applyTimeFilter(query)
    if (search) query = query.ilike('anime_meta.title', `%${search}%`)
    return query.order('updated_at', { ascending: false }).range(from, to)
}

async function loadMore() {
    if (loading.value || loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
        const nextPage = currentPage.value + 1
        const { data, error } = await buildHistoryQuery(nextPage * PAGE_SIZE, nextPage * PAGE_SIZE + PAGE_SIZE - 1)
        if (error) throw error
        if (!data?.length) {
            hasMore.value = false
            return
        }
        historyItems.value = [...historyItems.value, ...withAnimeCovers(data)]
        currentPage.value = nextPage
        if (data.length < PAGE_SIZE) hasMore.value = false
    } catch (err) {
        console.error('Failed to load more history:', err)
    } finally {
        loadingMore.value = false
    }
}

function handleScroll() {
    if (window.pageYOffset + window.innerHeight >= document.documentElement.scrollHeight - 200) loadMore()
}

async function confirmDelete() {
    try {
        const ids = [...selectedItems.value]
        const { error } = await client
            .from('watch_history')
            .delete()
            .in('anime_ref_id', ids)
            .eq('user_id', userSettings.value.id)
        if (error) throw error

        historyItems.value = historyItems.value.filter((item) => !ids.includes(item.anime_ref_id))
        showDeleteConfirm.value = false
        exitEditMode()
        showToast('已刪除所選動漫的觀看紀錄', 'success')
    } catch (err) {
        console.error('Failed to delete history:', err)
        showToast('刪除失敗，請稍後再試', 'error')
    }
}

async function confirmDeleteAll() {
    try {
        if (!userSettings.value.id) return
        const { error } = await client.from('watch_history').delete().eq('user_id', userSettings.value.id)
        if (error) throw error

        historyItems.value = []
        showDeleteAllConfirm.value = false
        exitEditMode()
        showToast('已清除所有觀看紀錄', 'success')
    } catch (err) {
        console.error('Failed to clear history:', err)
        showToast('清除失敗，請稍後再試', 'error')
    }
}

async function fetchHistory() {
    if (!userSettings.value?.id) return
    loading.value = true
    try {
        const { data, error } = await buildHistoryQuery(0, PAGE_SIZE - 1)
        if (error) throw error
        historyItems.value = withAnimeCovers(data)
        currentPage.value = 0
        hasMore.value = data?.length === PAGE_SIZE
    } catch (err) {
        console.error('Failed to fetch history:', err)
        historyItems.value = []
        hasMore.value = false
    } finally {
        loading.value = false
    }
}

function resetAndFetch() {
    historyItems.value = []
    currentPage.value = 0
    hasMore.value = true
    fetchHistory()
}

onActivated(resetAndFetch)

onMounted(() => {
    window.addEventListener('scroll', handleScroll)
})

onBeforeUnmount(() => {
    window.removeEventListener('scroll', handleScroll)
    cleanupTooltip()
    exitEditMode()
})

watch(
    () => userSettings.value?.id,
    (id) => {
        if (id) fetchHistory()
    },
    { immediate: true },
)

watch([selectedFilter, searchQuery], () => {
    exitEditMode()
    resetAndFetch()
})

watch(
    () => route.path,
    (newPath) => {
        if (newPath === '/history' || newPath.includes('/history')) resetAndFetch()
        else exitEditMode()
    },
)

useHead({
    title: `觀看紀錄 | ${appConfig.siteName}`,
})
</script>

<template>
    <div class="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-6 sm:py-8" :class="editMode ? 'pb-28' : ''">
        <!-- Header -->
        <div class="mb-6 sm:mb-8">
            <!-- Title and Search Row -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-5">
                <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white flex-shrink-0">觀看紀錄</h1>

                <!-- Search -->
                <div class="relative w-full sm:max-w-xs">
                    <input v-model="searchQuery" type="text" placeholder="搜尋動漫..." class="page-search" />
                    <span class="material-symbols-rounded absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xl">search</span>
                </div>
            </div>

            <!-- Filters and Actions Row -->
            <div class="flex flex-col md:flex-row gap-3 sm:gap-4 items-start md:items-center justify-between">
                <!-- Time Filters -->
                <div class="flex gap-2 flex-wrap">
                    <AppChip
                        v-for="filter in filterOptions"
                        :key="filter.value"
                        :active="selectedFilter === filter.value"
                        @click="selectedFilter = filter.value"
                    >
                        {{ filter.label }}
                    </AppChip>
                </div>

                <!-- Action Buttons -->
                <div v-if="historyItems.length" class="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <AppChip
                        :active="editMode"
                        :icon="editMode ? 'check' : 'edit'"
                        @click="editMode ? exitEditMode() : enterEditMode()"
                    >
                        {{ editMode ? '完成' : '編輯' }}
                    </AppChip>
                    <AppChip
                        v-if="editMode"
                        variant="danger-ghost"
                        icon="delete_sweep"
                        @click="showDeleteAllConfirm = true"
                    >
                        清除全部
                    </AppChip>
                </div>
            </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" :class="CARD_GRID">
            <SkeletonAnimeCard v-for="n in 12" :key="n" />
        </div>

        <!-- Empty State -->
        <div v-else-if="historyItems.length === 0" class="empty-state">
            <span class="material-symbols-rounded text-gray-400 dark:text-gray-500 text-6xl mb-4 opacity-60">history</span>
            <h3 class="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">還沒有觀看紀錄</h3>
            <p class="text-gray-500 dark:text-gray-400 mb-6">開始觀看動漫，這裡會記錄你的觀看歷史</p>
            <NuxtLink to="/" class="btn-primary">探索動漫</NuxtLink>
        </div>

        <!-- No Search Results -->
        <div v-else-if="filteredHistory.length === 0" class="empty-state">
            <span class="material-symbols-rounded text-gray-400 dark:text-gray-500 text-6xl mb-4 opacity-60">search_off</span>
            <h3 class="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">找不到相關紀錄</h3>
            <p class="text-gray-500 dark:text-gray-400">試試其他搜尋關鍵字或篩選條件</p>
        </div>

        <!-- History Grid -->
        <div v-else class="space-y-8 sm:space-y-10">
            <div v-for="(items, dateLabel) in groupedHistory" :key="dateLabel">
                <!-- Date Header -->
                <div class="flex items-center gap-3 mb-4">
                    <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{ dateLabel }}</h2>
                    <div class="flex-1 h-px bg-black/10 dark:bg-white/10"></div>
                </div>

                <div :class="CARD_GRID">
                    <div
                        v-for="item in items"
                        :key="item.id"
                        :class="cardWrapClass(item.anime_ref_id)"
                        @click.capture="onCardClick($event, item.anime_ref_id)"
                    >
                        <!-- Checkbox (edit mode) -->
                        <div
                            v-if="editMode"
                            class="absolute top-2 left-2 z-10 flex h-7 w-7 items-center justify-center rounded-md
                                   bg-white/90 shadow-md backdrop-blur-sm pointer-events-none dark:bg-gray-950/90"
                        >
                            <span
                                class="material-symbols-rounded text-lg"
                                :class="isSelected(item.anime_ref_id) ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400'"
                            >
                                {{ isSelected(item.anime_ref_id) ? 'check_box' : 'check_box_outline_blank' }}
                            </span>
                        </div>

                        <LazyAnimeCard
                            :anime="toAnimeCard(item)"
                            :to="historyLink(item)"
                            :on-mouse-enter="editMode ? null : handleMouseEnter"
                            :on-mouse-leave="editMode ? null : handleMouseLeave"
                        />
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Loading More Spinner -->
    <div v-if="loadingMore" class="flex justify-center py-6">
        <LoadingSpinner size="md" />
    </div>

    <!-- Bulk Select Action Bar -->
    <BulkSelectActionBar
        :show="editMode && historyItems.length > 0"
        :count="selectedItems.size"
        @delete="showDeleteConfirm = true"
        @cancel="exitEditMode"
    />

    <!-- Anime Tooltip -->
    <LazyAnimeTooltip
        v-if="!editMode"
        :hovered-anime="hoveredAnime"
        :anime-details="animeDetails"
        :tooltip-loading="tooltipLoading"
        :tooltip-error="tooltipError"
        :tooltip-position="tooltipPosition"
        :on-tooltip-enter="handleTooltipEnter"
        :on-tooltip-leave="handleTooltipLeave"
        :on-favorite-toggled="({ refId, isFavorite }) => setFavoriteStatus(refId, isFavorite)"
    />

    <!-- Delete Confirmation Modal -->
    <BaseModal :show="showDeleteConfirm" title="確認刪除" icon="warning" icon-color="text-red-500" @close="showDeleteConfirm = false">
        <p class="text-gray-600 dark:text-gray-400">確定要刪除 {{ selectedItems.size }} 部動漫的所有觀看紀錄嗎？此操作無法復原。</p>
        <template #actions>
            <button class="btn-modal-cancel" @click="showDeleteConfirm = false">取消</button>
            <button class="btn-modal-danger" @click="confirmDelete">確認刪除</button>
        </template>
    </BaseModal>

    <!-- Delete All Modal -->
    <BaseModal :show="showDeleteAllConfirm" title="清除全部紀錄" icon="delete_sweep" icon-color="text-red-500" @close="showDeleteAllConfirm = false">
        <p class="text-gray-600 dark:text-gray-400 mb-2">確定要清除所有觀看紀錄嗎？此操作無法復原。</p>
        <template #actions>
            <button class="btn-modal-cancel" @click="showDeleteAllConfirm = false">取消</button>
            <button class="btn-modal-danger" @click="confirmDeleteAll">確認清除</button>
        </template>
    </BaseModal>
</template>
