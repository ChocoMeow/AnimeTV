<script setup>
import { WATCH_ANIME_META, withAnimeCovers } from '#shared/utils/anime'

const appConfig = useAppConfig()
const user = useSupabaseUser()
const client = useSupabaseClient()
const { clear: clearOfflineAuthFlag } = useOfflineAuthCache()
const { resetSettings } = useUserSettings()
const { userId, whenUserReady, onReturnActivate } = useAuthUserId()
const { isAdmin, clearAdmin } = useAdmin()
const { isNarrow } = useMobile()
const { hasIncomingRequests } = useFriends()

const PREVIEW_LIMIT = 16

const loading = ref(true)
const historyPreview = ref([])
const favoritesPreview = ref([])
const showLogoutConfirm = ref(false)

const displayName = computed(
    () => user.value?.user_metadata?.name || user.value?.user_metadata?.full_name || '使用者',
)
const email = computed(() => user.value?.email || '')
const avatarUrl = computed(
    () => user.value?.user_metadata?.avatar_url || user.value?.user_metadata?.picture || '',
)

const shelves = computed(() => [
    {
        id: 'history',
        title: '繼續觀看',
        to: '/history',
        emptyText: '還沒有觀看紀錄',
        emptyIcon: 'history',
        items: historyPreview.value.map((item) => ({
            key: item.id,
            to: `/anime/${item.anime_ref_id}?e=${item.episode_number}&t=${item.playback_time}`,
            image: item.anime_image,
            title: item.anime_title,
            badge: item.episode_number ? `第 ${item.episode_number} 集` : '',
            progress: Number(item.progress_percentage) || 0,
        })),
    },
    {
        id: 'favorites',
        title: '我的收藏',
        to: '/favorites',
        emptyText: '還沒有收藏作品',
        emptyIcon: 'bookmark_border',
        items: favoritesPreview.value.map((item) => ({
            key: item.id,
            to: `/anime/${item.anime_ref_id}`,
            image: item.anime_image,
            title: item.anime_title,
            badge: '',
            progress: 0,
        })),
    },
])

const NAV_ITEMS = [
    { to: '/profile', icon: 'insights', label: '個人資料', subtitle: '觀看統計、熱圖與追番趨勢' },
    { to: '/friends', icon: 'group', label: '我的好友', subtitle: '查看好友狀態與請求', notify: true },
    { to: '/offline-downloads', icon: 'download_for_offline', label: '下載管理', subtitle: '管理離線緩存集數' },
    { to: '/settings', icon: 'settings', label: '帳號設定', subtitle: '主題外觀與播放偏好' },
    { to: '/admin', icon: 'admin_panel_settings', label: '管理後台', subtitle: '系統管理與維護', adminOnly: true },
]

const navItems = computed(() => NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin.value))

async function fetchPreviews() {
    if (!userId.value) {
        historyPreview.value = []
        favoritesPreview.value = []
        return
    }

    const [historyRes, favoritesRes] = await Promise.all([
        client
            .from('watch_history_latest_updates')
            .select(`*, ${WATCH_ANIME_META}`)
            .eq('user_id', userId.value)
            .order('updated_at', { ascending: false })
            .range(0, PREVIEW_LIMIT - 1),
        client
            .from('favorites')
            .select(`id, anime_ref_id, created_at, ${WATCH_ANIME_META}`)
            .eq('user_id', userId.value)
            .order('created_at', { ascending: false })
            .range(0, PREVIEW_LIMIT - 1),
    ])

    if (historyRes.error) console.error('Failed to fetch history preview:', historyRes.error)
    if (favoritesRes.error) console.error('Failed to fetch favorites preview:', favoritesRes.error)

    historyPreview.value = withAnimeCovers(historyRes.data)
    favoritesPreview.value = withAnimeCovers(favoritesRes.data)
}

async function signOut() {
    showLogoutConfirm.value = false
    clearAdmin()
    clearOfflineAuthFlag()
    resetSettings()
    await client.auth.signOut({ scope: 'local' })
    navigateTo('/login')
}

function redirectIfWide() {
    if (!isNarrow.value) navigateTo('/profile', { replace: true })
}

async function loadPreviews() {
    if (!isNarrow.value) return
    loading.value = true
    try {
        await fetchPreviews()
    } finally {
        loading.value = false
    }
}

onMounted(redirectIfWide)

// Auth ready after hard reload — fetch when user id is available.
whenUserReady(loadPreviews)
onReturnActivate(() => {
    if (isNarrow.value && userId.value) fetchPreviews()
})

watch(isNarrow, (narrow) => {
    if (!narrow) redirectIfWide()
})

useHead({ title: `帳戶 | ${appConfig.siteName}` })
</script>

<template>
    <div class="mx-auto max-w-7xl px-4 py-5 md:hidden">
        <!-- Loading Skeleton -->
        <div v-if="loading" class="space-y-6 animate-pulse">
            <div class="flex items-center gap-3.5 py-1">
                <div class="size-16 shrink-0 rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
                <div class="flex-1 space-y-2">
                    <div class="h-5 w-32 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]" />
                    <div class="h-3.5 w-44 rounded-lg bg-black/[0.04] dark:bg-white/[0.05]" />
                </div>
            </div>
            <div v-for="n in 2" :key="n" class="space-y-3">
                <div class="h-5 w-24 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]" />
                <div class="flex gap-3 overflow-hidden">
                    <div v-for="c in 4" :key="c" class="aspect-[2/3] w-28 shrink-0 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]" />
                </div>
            </div>
            <div class="h-56 rounded-3xl bg-black/[0.04] dark:bg-white/[0.05]" />
        </div>

        <div v-else class="space-y-6">
            <!-- Account Header -->
            <NuxtLink
                to="/profile"
                class="flex items-center gap-3.5 py-1 transition-opacity active:opacity-75"
            >
                <UserAvatar
                    :src="avatarUrl"
                    :name="displayName"
                    :max-initials="2"
                    :dot="hasIncomingRequests"
                    rounded="rounded-2xl"
                    class="size-16 shrink-0 text-xl"
                    img-class="object-cover"
                />
                <div class="min-w-0 flex-1">
                    <p class="truncate text-lg font-extrabold tracking-tight text-gray-950 dark:text-white">
                        {{ displayName }}
                    </p>
                    <p v-if="email" class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                        {{ email }}
                    </p>
                </div>
                <span class="material-symbols-rounded shrink-0 text-xl text-gray-400 dark:text-gray-500" aria-hidden="true">chevron_right</span>
            </NuxtLink>

            <RecapPromoBanner variant="mobile" />

            <!-- History & Favorites Poster Shelves -->
            <section v-for="shelf in shelves" :key="shelf.id">
                <div class="mb-3 flex items-center justify-between gap-3">
                    <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-white">{{ shelf.title }}</h2>
                    <NuxtLink
                        :to="shelf.to"
                        class="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-gray-500 transition-opacity active:opacity-70 dark:text-gray-400"
                    >
                        查看全部
                        <span class="material-symbols-rounded text-base" aria-hidden="true">chevron_right</span>
                    </NuxtLink>
                </div>

                <div
                    v-if="shelf.items.length"
                    class="-mx-4 flex items-start gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    <NuxtLink
                        v-for="item in shelf.items"
                        :key="item.key"
                        :to="item.to"
                        class="group block w-28 shrink-0"
                    >
                        <AppImage
                            :src="item.image"
                            :alt="item.title"
                            class="aspect-[2/3] w-full rounded-xl ring-1 ring-black/[0.07] dark:ring-white/10"
                            img-class="h-full w-full object-cover"
                            icon-class="text-2xl"
                        >
                            <div v-if="item.progress > 0" class="absolute inset-x-0 bottom-0 h-1 bg-black/45">
                                <div class="h-full bg-white" :style="{ width: `${Math.min(100, item.progress)}%` }" />
                            </div>
                        </AppImage>
                        <p class="mt-1.5 line-clamp-1 text-xs font-medium text-gray-800 dark:text-gray-200">
                            {{ item.title }}
                        </p>
                        <p v-if="item.badge" class="mt-0.5 text-[0.6875rem] text-gray-500 dark:text-gray-400">
                            {{ item.badge }}
                        </p>
                    </NuxtLink>
                </div>

                <div
                    v-else
                    class="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-black/10 bg-black/[0.02] px-4 py-7 text-xs text-gray-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-gray-400"
                >
                    <span class="material-symbols-rounded text-lg opacity-60" aria-hidden="true">{{ shelf.emptyIcon }}</span>
                    <span>{{ shelf.emptyText }}</span>
                </div>
            </section>

            <!-- Navigation List -->
            <section class="overflow-hidden rounded-3xl bg-white/80 ring-1 ring-black/[0.07] divide-y divide-black/[0.06] dark:bg-[#141416] dark:ring-white/[0.08] dark:divide-white/[0.06]">
                <NuxtLink
                    v-for="item in navItems"
                    :key="item.to"
                    :to="item.to"
                    class="flex items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-black/[0.04] dark:active:bg-white/[0.06]"
                >
                    <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-black/[0.045] text-gray-700 dark:bg-white/[0.07] dark:text-gray-200">
                        <span class="material-symbols-rounded text-xl" aria-hidden="true">{{ item.icon }}</span>
                    </span>
                    <span class="min-w-0 flex-1">
                        <span class="block text-sm font-semibold text-gray-950 dark:text-white">{{ item.label }}</span>
                        <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ item.subtitle }}</span>
                    </span>
                    <span v-if="item.notify && hasIncomingRequests" class="notice-dot shrink-0" />
                    <span class="material-symbols-rounded text-xl text-gray-400 dark:text-gray-500" aria-hidden="true">chevron_right</span>
                </NuxtLink>
            </section>

            <!-- Sign Out -->
            <button
                type="button"
                class="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500/[0.08] px-4 py-3.5 text-sm font-semibold text-red-600 ring-1 ring-red-500/15 transition-colors active:bg-red-500/15 dark:text-red-400"
                @click="showLogoutConfirm = true"
            >
                <span class="material-symbols-rounded text-lg" aria-hidden="true">logout</span>
                登出帳號
            </button>
        </div>

        <BaseModal
            :show="showLogoutConfirm"
            title="確認登出"
            icon="logout"
            icon-color="text-red-500"
            @close="showLogoutConfirm = false"
        >
            <p class="text-gray-600 dark:text-gray-400">確定要登出帳號嗎？</p>
            <template #actions>
                <button type="button" class="btn-modal-cancel" @click="showLogoutConfirm = false">取消</button>
                <button type="button" class="btn-modal-danger" @click="signOut">確認登出</button>
            </template>
        </BaseModal>
    </div>
</template>
