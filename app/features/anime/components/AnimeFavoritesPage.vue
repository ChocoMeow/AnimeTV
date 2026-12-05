<script setup>
import { WATCH_ANIME_META, WATCH_ANIME_META_INNER, withAnimeCovers } from '#shared/utils/anime'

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

const SEASON_NAMES = ['冬季', '春季', '夏季', '秋季']
const PAGE_SIZE = 20
const CARD_GRID = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4'

const favoriteItems = ref([])
const loading = ref(true)
const loadingMore = ref(false)
const searchQuery = ref('')
const sortBy = ref('recent')
const showDeleteConfirm = ref(false)
const showDeleteAllConfirm = ref(false)
const currentPage = ref(0)
const hasMore = ref(true)

const searching = computed(() => Boolean(searchQuery.value?.trim()))

// Preserve server order when grouping so page-2 items append instead of reshuffling.
const sections = computed(() => {
    if (sortBy.value !== 'season') return [{ label: null, items: favoriteItems.value }]

    const groups = new Map()
    for (const item of favoriteItems.value) {
        const label = item.seasonLabel || '未分類季節'
        if (!groups.has(label)) groups.set(label, [])
        groups.get(label).push(item)
    }
    return [...groups].map(([label, items]) => ({ label, items }))
})

function mapFavorites(rows) {
    return withAnimeCovers(rows).map((item) => {
        const [year, month] = String(item.premiere_date || '').split('-').map(Number)
        const seasonIndex = month >= 1 && month <= 12 ? Math.floor((month - 1) / 3) : -1
        return {
            ...item,
            seasonLabel: year && seasonIndex >= 0 ? `${year} 年${SEASON_NAMES[seasonIndex]}` : '未分類季節',
        }
    })
}

function toAnimeCard(item) {
    return {
        refId: item.anime_ref_id,
        title: item.anime_title,
        image: item.anime_image,
    }
}

function buildFavoritesQuery(from, to) {
    const search = searchQuery.value?.trim()
    const byMeta = sortBy.value === 'title' || sortBy.value === 'season'
    // Parent-row order by related columns requires !inner (PostgREST / Supabase).
    let query = client
        .from('favorites')
        .select(`*, ${search || byMeta ? WATCH_ANIME_META_INNER : WATCH_ANIME_META}`)
        .eq('user_id', userSettings.value.id)
        .range(from, to)

    if (search) query = query.ilike('anime_meta.title', `%${search}%`)
    if (sortBy.value === 'title') return query.order('anime_meta(title)', { ascending: true })
    if (sortBy.value === 'season') return query.order('anime_meta(premiere_date)', { ascending: false, nullsFirst: false })
    return query.order('created_at', { ascending: false })
}

async function loadMore() {
    if (loading.value || loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
        const nextPage = currentPage.value + 1
        const { data, error } = await buildFavoritesQuery(nextPage * PAGE_SIZE, nextPage * PAGE_SIZE + PAGE_SIZE - 1)
        if (error) throw error
        if (!data?.length) {
            hasMore.value = false
            return
        }
        favoriteItems.value = [...favoriteItems.value, ...mapFavorites(data)]
        currentPage.value = nextPage
        if (data.length < PAGE_SIZE) hasMore.value = false
    } catch (err) {
        console.error('Failed to load more favorites:', err)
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
        const { error } = await client.from('favorites').delete().in('id', ids)
        if (error) throw error
        favoriteItems.value = favoriteItems.value.filter((item) => !ids.includes(item.id))
        showDeleteConfirm.value = false
        exitEditMode()
    } catch (err) {
        console.error('Failed to delete favorites:', err)
        showToast('刪除失敗，請稍後再試', 'error')
    }
}

async function confirmDeleteAll() {
    try {
        if (!userSettings.value.id) return
        const { error } = await client.from('favorites').delete().eq('user_id', userSettings.value.id)
        if (error) throw error
        favoriteItems.value = []
        showDeleteAllConfirm.value = false
        exitEditMode()
    } catch (err) {
        console.error('Failed to clear favorites:', err)
        showToast('清除失敗，請稍後再試', 'error')
    }
}

async function fetchFavorites() {
    loading.value = true
    try {
        if (!userSettings.value.id) {
            favoriteItems.value = []
            return
        }
        const { data, error } = await buildFavoritesQuery(0, PAGE_SIZE - 1)
        if (error) throw error
        favoriteItems.value = mapFavorites(data)
        currentPage.value = 0
        hasMore.value = data?.length === PAGE_SIZE
    } catch (err) {
        console.error('Failed to fetch favorites:', err)
        favoriteItems.value = []
        hasMore.value = false
    } finally {
        loading.value = false
    }
}

function resetAndFetch() {
    favoriteItems.value = []
    currentPage.value = 0
    hasMore.value = true
    fetchFavorites()
}

onMounted(() => {
    fetchFavorites()
    window.addEventListener('scroll', handleScroll)
})

onBeforeUnmount(() => {
    window.removeEventListener('scroll', handleScroll)
    cleanupTooltip()
    exitEditMode()
})

watch([sortBy, searchQuery], () => {
    exitEditMode()
    resetAndFetch()
})

watch(
    () => route.path,
    () => exitEditMode(),
)

useHead({ title: `我的收藏 | ${appConfig.siteName}` })
</script>

<template>
    <div class="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-6 sm:py-8" :class="editMode ? 'pb-28' : ''">
        <!-- Header -->
        <div class="mb-6 sm:mb-8">
            <!-- Title and Search Row -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-5">
                <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white flex-shrink-0">我的收藏</h1>

                <!-- Search -->
                <div class="relative w-full sm:max-w-xs">
                    <input v-model="searchQuery" type="text" placeholder="搜尋收藏..." class="page-search" />
                    <span class="material-symbols-rounded absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xl">search</span>
                </div>
            </div>

            <!-- Filters and Actions Row -->
            <div class="flex flex-col md:flex-row gap-3 sm:gap-4 items-start md:items-center justify-between">
                <!-- Sort Options -->
                <div class="flex gap-2 flex-wrap">
                    <AppChip :active="sortBy === 'recent'" icon="schedule" @click="sortBy = 'recent'">最近收藏</AppChip>
                    <AppChip :active="sortBy === 'title'" icon="sort_by_alpha" @click="sortBy = 'title'">名稱排序</AppChip>
                    <AppChip :active="sortBy === 'season'" icon="event" @click="sortBy = 'season'">季節排序</AppChip>
                </div>

                <!-- Action Buttons -->
                <div v-if="favoriteItems.length" class="flex items-center gap-2 sm:gap-3 flex-wrap">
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
        <div v-else-if="!favoriteItems.length && !searching" class="empty-state">
            <span class="material-symbols-rounded text-gray-400 dark:text-gray-500 text-6xl mb-4 opacity-60">bookmark_add</span>
            <h3 class="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">還沒有收藏動漫</h3>
            <p class="text-gray-500 dark:text-gray-400 mb-6">找到喜歡的動漫就收藏起來吧</p>
            <NuxtLink to="/" class="btn-primary icon-label gap-1.5">
                <span class="material-symbols-rounded">explore</span>
                探索動漫
            </NuxtLink>
        </div>

        <!-- No Search Results -->
        <div v-else-if="!favoriteItems.length" class="empty-state">
            <span class="material-symbols-rounded text-gray-400 dark:text-gray-500 text-6xl mb-4 opacity-60">search_off</span>
            <h3 class="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">找不到相關收藏</h3>
            <p class="text-gray-500 dark:text-gray-400">試試其他搜尋關鍵字</p>
        </div>

        <!-- Favorites Grid -->
        <div v-else class="space-y-8 sm:space-y-10">
            <div v-for="section in sections" :key="section.label ?? 'all'">
                <!-- Season Header -->
                <div v-if="section.label" class="flex items-center gap-3 mb-4">
                    <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{ section.label }}</h2>
                    <div class="flex-1 h-px bg-black/10 dark:bg-white/10"></div>
                </div>

                <div :class="CARD_GRID">
                    <div
                        v-for="item in section.items"
                        :key="item.id"
                        :class="cardWrapClass(item.id)"
                        @click.capture="onCardClick($event, item.id)"
                    >
                        <!-- Checkbox (edit mode) -->
                        <div
                            v-if="editMode"
                            class="absolute top-2 left-2 z-10 flex h-7 w-7 items-center justify-center rounded-md
                                   bg-white/90 shadow-md backdrop-blur-sm pointer-events-none dark:bg-gray-950/90"
                        >
                            <span
                                class="material-symbols-rounded text-lg"
                                :class="isSelected(item.id) ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400'"
                            >
                                {{ isSelected(item.id) ? 'check_box' : 'check_box_outline_blank' }}
                            </span>
                        </div>

                        <LazyAnimeCard
                            :anime="toAnimeCard(item)"
                            :to="`/anime/${item.anime_ref_id}`"
                            :on-mouse-enter="editMode ? null : handleMouseEnter"
                            :on-mouse-leave="editMode ? null : handleMouseLeave"
                        >
                            <template #badge>
                                <div class="w-7 h-7 rounded-full bg-red-500 shadow-md flex items-center justify-center">
                                    <span class="material-symbols-rounded text-white text-sm">bookmark_added</span>
                                </div>
                            </template>
                        </LazyAnimeCard>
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
        :show="editMode && favoriteItems.length > 0"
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
        <p class="text-gray-600 dark:text-gray-400 mb-6">確定要刪除 {{ selectedItems.size }} 個收藏嗎？此操作無法復原。</p>
        <template #actions>
            <button class="btn-modal-cancel" @click="showDeleteConfirm = false">取消</button>
            <button class="btn-modal-danger" @click="confirmDelete">確認刪除</button>
        </template>
    </BaseModal>

    <!-- Delete All Modal -->
    <BaseModal :show="showDeleteAllConfirm" title="清除全部紀錄" icon="delete_sweep" icon-color="text-red-500" @close="showDeleteAllConfirm = false">
        <p class="text-gray-600 dark:text-gray-400 mb-2">確定要清除所有收藏紀錄嗎？此操作無法復原。</p>
        <template #actions>
            <button class="btn-modal-cancel" @click="showDeleteAllConfirm = false">取消</button>
            <button class="btn-modal-danger" @click="confirmDeleteAll">確認清除</button>
        </template>
    </BaseModal>
</template>
