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

const loading = ref(true)
const historyPreview = ref([])
const favoritesPreview = ref([])

const PREVIEW_LIMIT = 16

const displayName = computed(
    () => user.value?.user_metadata?.name || user.value?.user_metadata?.full_name || '使用者',
)
const email = computed(() => user.value?.email || '')
const avatarUrl = computed(
    () => user.value?.user_metadata?.avatar_url || user.value?.user_metadata?.picture || '',
)

const NAV_LINK_CLASS =
    'icon-label w-full gap-3 px-4 py-3.5 text-gray-900 dark:text-gray-100 transition-colors hover:bg-black/5 dark:hover:bg-white/10 active:bg-black/5 dark:active:bg-white/10'

const NAV_ITEMS = [
    { to: '/profile', icon: 'person', label: '個人資料' },
    { to: '/settings', icon: 'settings', label: '帳號設定' },
    { to: '/friends', icon: 'group', label: '我的好友', notify: true },
    { to: '/offline-downloads', icon: 'download_for_offline', label: '下載管理' },
    { to: '/admin', icon: 'admin_panel_settings', label: '管理後台', adminOnly: true },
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

const showLogoutConfirm = ref(false)

function requestSignOut() {
    showLogoutConfirm.value = true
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
    <div class="max-w-7xl mx-auto px-4 py-6 md:hidden">
        <div v-if="loading" class="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
        </div>

        <div v-else class="space-y-7">
            <!-- Account -->
            <section>
                <div class="flex items-center gap-4">
                    <UserAvatar
                        :src="avatarUrl"
                        :name="displayName"
                        :max-initials="2"
                        :dot="hasIncomingRequests"
                        class="h-16 w-16 text-xl"
                        img-class="ring-2 ring-black/5 dark:ring-white/10"
                    />
                    <div class="min-w-0 flex-1">
                        <p class="truncate text-lg font-semibold text-gray-900 dark:text-white">{{ displayName }}</p>
                        <p v-if="email" class="truncate text-sm text-gray-500 dark:text-gray-400">{{ email }}</p>
                    </div>
                </div>
            </section>

            <!-- History -->
            <section>
                <div class="mb-3 flex items-center justify-between gap-3">
                    <h2 class="text-base font-semibold text-gray-900 dark:text-white">觀看紀錄</h2>
                    <NuxtLink
                        to="/history"
                        class="shrink-0 text-sm font-medium text-gray-500 dark:text-gray-400 active:opacity-80"
                    >
                        查看全部
                    </NuxtLink>
                </div>

                <div
                    v-if="historyPreview.length"
                    class="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    <NuxtLink
                        v-for="item in historyPreview"
                        :key="item.id"
                        :to="`/anime/${item.anime_ref_id}?e=${item.episode_number}&t=${item.playback_time}`"
                        class="w-24 shrink-0"
                    >
                        <AppImage
                            :src="item.anime_image"
                            :alt="item.anime_title"
                            class="aspect-[2/3] rounded-lg"
                            icon-class="text-3xl"
                        >
                            <div
                                v-if="item.progress_percentage > 0"
                                class="absolute bottom-0 left-0 right-0 h-1 bg-black/40"
                            >
                                <div
                                    class="h-full bg-white"
                                    :style="{ width: `${item.progress_percentage}%` }"
                                />
                            </div>
                        </AppImage>
                        <p class="mt-1.5 line-clamp-2 text-xs text-gray-700 dark:text-gray-300">
                            {{ item.anime_title }}
                        </p>
                    </NuxtLink>
                </div>
                <p v-else class="empty-hint">還沒有觀看紀錄</p>
            </section>

            <!-- Favorites -->
            <section>
                <div class="mb-3 flex items-center justify-between gap-3">
                    <h2 class="text-base font-semibold text-gray-900 dark:text-white">我的收藏</h2>
                    <NuxtLink
                        to="/favorites"
                        class="shrink-0 text-sm font-medium text-gray-500 dark:text-gray-400 active:opacity-80"
                    >
                        查看全部
                    </NuxtLink>
                </div>

                <div
                    v-if="favoritesPreview.length"
                    class="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    <NuxtLink
                        v-for="item in favoritesPreview"
                        :key="item.id"
                        :to="`/anime/${item.anime_ref_id}`"
                        class="w-24 shrink-0"
                    >
                        <AppImage
                            :src="item.anime_image"
                            :alt="item.anime_title"
                            class="aspect-[2/3] rounded-lg"
                            icon-class="text-3xl"
                        />
                        <p class="mt-1.5 line-clamp-2 text-xs text-gray-700 dark:text-gray-300">
                            {{ item.anime_title }}
                        </p>
                    </NuxtLink>
                </div>
                <p v-else class="empty-hint">還沒有收藏作品</p>
            </section>

            <!-- Navigation links -->
            <section class="overflow-hidden rounded-2xl bg-black/[0.02] dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 divide-y divide-black/5 dark:divide-white/10">
                <NuxtLink v-for="item in navItems" :key="item.to" :to="item.to" :class="NAV_LINK_CLASS">
                    <span class="material-symbols-rounded text-xl text-gray-500 dark:text-gray-400">{{ item.icon }}</span>
                    <span class="flex-1 text-sm font-medium">{{ item.label }}</span>
                    <span v-if="item.notify && hasIncomingRequests" class="notice-dot" />
                    <span class="material-symbols-rounded text-xl text-gray-400">chevron_right</span>
                </NuxtLink>
            </section>

            <button type="button" :class="[NAV_LINK_CLASS, 'w-full rounded-2xl bg-red-500/10 text-red-600 hover:bg-red-500/20 active:bg-red-500/20 dark:text-red-400']" @click="requestSignOut">
                <span class="material-symbols-rounded text-xl">logout</span>
                <span class="flex-1 text-sm font-medium text-left">登出</span>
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

<style scoped>
.empty-hint {
    @apply rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-dashed border-black/10 dark:border-white/10 px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400;
}
</style>
