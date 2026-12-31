<script setup>
const { showToast } = useToast()
const { searchHistory, userSettings, updateSetting, getDefaultShortcuts, getShortcuts, resetShortcuts, formatShortcutKey } = useUserSettings()
const { theme, setTheme } = useTheme()
const { speechLang, setSpeechLang, options: speechLangOptions } = useSpeechLang()
const { isIncognito, toggleIncognito } = useIncognitoMode()
const { isNarrow } = useMobile()
const appConfig = useAppConfig()
const client = useSupabaseClient()

const themeOptions = [
    { value: 'light', label: '淺色', icon: 'light_mode' },
    { value: 'dark', label: '深色', icon: 'dark_mode' },
    { value: 'system', label: '跟隨系統', icon: 'settings_brightness' },
]

const dataClearRows = [
    { key: 'history', title: '觀看紀錄', desc: '清除所有觀看紀錄', countKey: 'watchHistory', actionLabel: '清除' },
    { key: 'favorites', title: '收藏列表', desc: '清除所有收藏的動漫', countKey: 'favorites', actionLabel: '清除' },
    { key: 'search', title: '搜尋紀錄', desc: '清除所有搜尋歷史', countKey: 'searchHistory', actionLabel: '清除' },
    { key: 'all', title: '所有資料', desc: '清除所有個人資料', countKey: null, actionLabel: '全部清除' },
]

function onSpeechLangChange(value) {
    if (value === speechLang.value) return
    setSpeechLang(value)
    showToast('語音語言已更新', 'success')
}

const loading = ref(false)
const showClearDataModal = ref(false)
const clearDataType = ref('') // 'history', 'favorites', 'search', 'all'
const showShortcutsModal = ref(false)
const editingShortcut = ref(null)
const shortcuts = computed(() => getShortcuts())
const defaultShortcuts = getDefaultShortcuts()
const shortcutEntries = computed(() =>
    Object.entries(shortcuts.value).map(([action, shortcut]) => ({
        action,
        label: shortcut?.label || action,
        key: shortcut?.key ?? shortcut,
        defaultKey: defaultShortcuts[action]?.key ?? defaultShortcuts[action],
    })),
)

function cancelEditShortcut() {
    editingShortcut.value = null
}

function toggleEditShortcut(action) {
    editingShortcut.value = editingShortcut.value === action ? null : action
}

// Check if a shortcut key is already in use
function checkDuplicateShortcut(action, key) {
    for (const [other, value] of Object.entries(shortcuts.value)) {
        if (other === action) continue
        const shortcutKey = typeof value === 'string' ? value : value?.key
        if (shortcutKey === key) return other // conflicting action name
    }
    return null // No duplicate
}

function handleKeyPress(e) {
    if (!editingShortcut.value) return

    e.preventDefault()
    e.stopImmediatePropagation()

    if (e.key === 'Escape') return cancelEditShortcut()
    if (['Control', 'Alt', 'Meta', 'OS', 'Shift'].includes(e.key)) return

    const keyValue = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const conflict = checkDuplicateShortcut(editingShortcut.value, keyValue)
    if (conflict) {
        const label = shortcuts.value[conflict]?.label || conflict
        showToast(`此快捷鍵已被「${label}」使用，請先更改該功能的快捷鍵`, 'error')
        return
    }

    saveShortcut(editingShortcut.value, keyValue)
}

// Save a shortcut
async function saveShortcut(action, key) {
    const custom = { ...(userSettings.value?.custom_shortcuts || {}), [action]: key }
    if (!(await updateSetting('custom_shortcuts', custom))) return
    cancelEditShortcut()
    if (import.meta.client && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
    }
}


// Stats (used for Data Management buttons)
const stats = ref({
    watchHistory: 0,
    favorites: 0,
    searchHistory: 0,
})

// Fetch user stats (counts for clear buttons)
async function fetchStats() {
    try {
        const [historyRes, favoritesRes, searchRes] = await Promise.all([
            client.from("watch_history").select("id", { count: "exact", head: true }).eq("user_id", userSettings.value.id),
            client.from("favorites").select("id", { count: "exact", head: true }).eq("user_id", userSettings.value.id),
            client.from("search_history").select("id", { count: "exact", head: true }).eq("user_id", userSettings.value.id)
        ])
        stats.value.watchHistory = historyRes.count || 0
        stats.value.favorites = favoritesRes.count || 0
        stats.value.searchHistory = searchRes.count || 0
    } catch (err) {
        console.error("Failed to fetch stats:", err)
    }
}

// Open clear data modal
function openClearDataModal(type) {
    clearDataType.value = type
    showClearDataModal.value = true
}

// Clear user data
async function clearData() {
    try {
        const type = clearDataType.value

        if (type === "history") {
            const { error } = await client.from("watch_history").delete().eq("user_id", userSettings.value.id)
            if (error) throw error
            stats.value.watchHistory = 0
            showToast("觀看紀錄已清除", "success")
        } else if (type === "favorites") {
            const { error } = await client.from("favorites").delete().eq("user_id", userSettings.value.id)
            if (error) throw error
            stats.value.favorites = 0
            showToast("收藏已清除", "success")
        } else if (type === "search") {
            const { error } = await client.from("search_history").delete().eq("user_id", userSettings.value.id)
            if (error) throw error
            stats.value.searchHistory = 0
            searchHistory.value = []
            showToast("搜尋紀錄已清除", "success")
        } else if (type === "all") {
            await Promise.all([
                client.from("watch_history").delete().eq("user_id", userSettings.value.id),
                client.from("favorites").delete().eq("user_id", userSettings.value.id),
                client.from("search_history").delete().eq("user_id", userSettings.value.id)
            ])
            stats.value = { watchHistory: 0, favorites: 0, searchHistory: 0 }
            showToast("所有資料已清除", "success")
        }

        showClearDataModal.value = false
    } catch (err) {
        console.error("Failed to clear data:", err)
        showToast("清除失敗，請稍後再試", "error")
    }
}

// Disable account
// async function disableAccount() {
//     try {
//         // In a real app, you would call an API to disable the account
//         // For now, we'll just sign out the user
//         showToast("帳號停用功能開發中", "info")
//         showDisableAccountModal.value = false

//         // Optionally sign out
//         // await client.auth.signOut()
//         // navigateTo('/login')
//     } catch (err) {
//         console.error("Failed to disable account:", err)
//         showToast("停用失敗，請稍後再試", "error")
//     }
// }

onMounted(async () => {
    loading.value = true
    try {
        await fetchStats()
    } finally {
        loading.value = false
    }
})

onUnmounted(() => {
    window.removeEventListener('keydown', handleKeyPress, true)
})

watch(showShortcutsModal, (isOpen) => {
    if (isOpen) {
        window.addEventListener('keydown', handleKeyPress, true)
    } else {
        window.removeEventListener('keydown', handleKeyPress, true)
        cancelEditShortcut()
    }
})

useHead({
    title: `帳號設定 | ${appConfig.siteName}`,
})
</script>

<template>
    <div class="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-6 sm:py-8">
        <!-- Header -->
        <div class="mb-6 sm:mb-8">
            <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-2">帳號設定</h1>
            <p class="text-gray-600 dark:text-gray-400">管理你的帳號偏好、隱私與資料</p>
        </div>

        <div v-if="loading" class="flex items-center justify-center py-20">
            <LoadingSpinner size="xl" />
        </div>

        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
            <!-- contents on mobile so order matches desktop zigzag; columns on lg keep independent heights -->
            <div class="contents gap-4 sm:gap-5 lg:flex lg:flex-col">
                <!-- Appearance (Theme) -->
                <div class="settings-panel order-1">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div class="icon-label gap-3 mb-1">
                                <span class="material-symbols-rounded icon-md text-gray-500 dark:text-gray-400">palette</span>
                                <h3 class="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">外觀</h3>
                            </div>
                            <p class="text-sm text-gray-600 dark:text-gray-400">選擇淺色、深色或跟隨系統主題</p>
                        </div>
                        <div class="flex flex-wrap gap-2 sm:justify-end">
                            <AppChip
                                v-for="opt in themeOptions"
                                :key="opt.value"
                                :active="theme === opt.value"
                                :icon="opt.icon"
                                @click="setTheme(opt.value)"
                            >
                                {{ opt.label }}
                            </AppChip>
                        </div>
                    </div>
                </div>

                <!-- Keyboard Shortcuts -->
                <div class="settings-panel order-3">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div class="icon-label gap-3 mb-1">
                                <span class="material-symbols-rounded icon-md text-gray-500 dark:text-gray-400">keyboard</span>
                                <h3 class="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">鍵盤快捷鍵</h3>
                            </div>
                            <p class="text-sm text-gray-600 dark:text-gray-400">調整影片播放器的鍵盤快捷鍵</p>
                        </div>
                        <AppChip icon="edit" @click="showShortcutsModal = true">自訂</AppChip>
                    </div>
                </div>

                <!-- Data Management -->
                <div class="settings-panel order-5">
                    <div class="icon-label gap-3 mb-5 sm:mb-6">
                        <span class="material-symbols-rounded icon-md text-gray-500 dark:text-gray-400">storage</span>
                        <h3 class="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">資料管理</h3>
                    </div>

                    <div class="divide-y divide-black/5 dark:divide-white/10">
                        <div
                            v-for="row in dataClearRows"
                            :key="row.key"
                            class="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                        >
                            <div>
                                <h4 class="font-medium text-gray-900 dark:text-gray-100">{{ row.title }}</h4>
                                <p class="text-sm text-gray-600 dark:text-gray-400">{{ row.desc }}</p>
                            </div>
                            <AppChip
                                variant="danger-outline"
                                :disabled="row.countKey ? stats[row.countKey] === 0 : false"
                                @click="openClearDataModal(row.key)"
                            >
                                {{ row.actionLabel }}
                            </AppChip>
                        </div>
                    </div>
                </div>
            </div>

            <div class="contents gap-4 sm:gap-5 lg:flex lg:flex-col">
                <!-- Speech recognition language -->
                <div class="settings-panel order-2">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div class="icon-label gap-3 mb-1">
                                <span class="material-symbols-rounded icon-md text-gray-500 dark:text-gray-400">mic</span>
                                <h3 class="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">語音輸入語言</h3>
                            </div>
                            <p class="text-sm text-gray-600 dark:text-gray-400">搜尋列與 AI 助手語音辨識使用的語言</p>
                        </div>
                        <div class="w-full sm:w-56 shrink-0">
                            <Dropdown
                                :model-value="speechLang"
                                :options="speechLangOptions"
                                @update:model-value="onSpeechLangChange"
                            />
                        </div>
                    </div>
                </div>

                <!-- Privacy Settings -->
                <div class="settings-panel order-4">
                    <div class="icon-label gap-3 mb-5 sm:mb-6">
                        <span class="material-symbols-rounded icon-md text-gray-500 dark:text-gray-400">privacy_tip</span>
                        <h3 class="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">隱私設定</h3>
                    </div>

                    <div class="divide-y divide-black/5 dark:divide-white/10">
                        <div class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                            <div class="flex-1 pr-4">
                                <h4 class="font-medium text-gray-900 dark:text-gray-100 mb-1 icon-label gap-2">
                                    無痕模式
                                    <span
                                        v-if="isIncognito"
                                        class="icon-label gap-1 px-2 py-0.5 rounded-full text-[0.625em] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30"
                                    >
                                        <span class="material-symbols-rounded text-xs">eyeglasses_3</span>
                                        進行中
                                    </span>
                                </h4>
                                <p class="text-sm text-gray-600 dark:text-gray-400">
                                    開啟後不儲存觀看／搜尋紀錄，也不對外顯示線上或觀看狀態（關閉分頁後自動結束）
                                </p>
                            </div>
                            <AppSwitch
                                :model-value="isIncognito"
                                label="無痕模式"
                                on-tone="amber"
                                @update:model-value="toggleIncognito"
                            />
                        </div>

                        <div class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                            <div class="flex-1 pr-4">
                                <h4 class="font-medium text-gray-900 dark:text-gray-100 mb-1">觀看紀錄</h4>
                                <p class="text-sm text-gray-600 dark:text-gray-400">記錄你觀看的動漫和播放進度</p>
                            </div>
                            <AppSwitch
                                :model-value="userSettings.watch_history_enabled"
                                label="觀看紀錄"
                                @update:model-value="updateSetting('watch_history_enabled', $event)"
                            />
                        </div>

                        <div class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                            <div class="flex-1 pr-4">
                                <h4 class="font-medium text-gray-900 dark:text-gray-100 mb-1">搜尋記錄</h4>
                                <p class="text-sm text-gray-600 dark:text-gray-400">記錄你查詢的內容與探索足跡</p>
                            </div>
                            <AppSwitch
                                :model-value="userSettings.search_history_enabled"
                                label="搜尋記錄"
                                @update:model-value="updateSetting('search_history_enabled', $event)"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Clear Data Confirmation Modal -->
    <BaseModal :show="showClearDataModal" title="確認清除" icon="warning" icon-color="text-red-500" @close="showClearDataModal = false">
        <p class="text-gray-600 dark:text-gray-400 mb-6">
            <span v-if="clearDataType === 'history'">確定要清除所有觀看紀錄嗎？</span>
            <span v-else-if="clearDataType === 'favorites'">確定要清除所有收藏嗎？</span>
            <span v-else-if="clearDataType === 'search'">確定要清除所有搜尋紀錄嗎？</span>
            <span v-else>確定要清除所有個人資料嗎？包括觀看紀錄、收藏和搜尋紀錄。</span>
            此操作無法復原。
        </p>

        <template #actions>
            <button @click="showClearDataModal = false" class="btn-modal-cancel">取消</button>
            <button @click="clearData" class="btn-modal-danger">確認清除</button>
        </template>
    </BaseModal>

    <!-- Shortcuts Customization Dialog -->
    <BaseDialog v-model="showShortcutsModal" title="自訂快捷鍵" max-width="max-w-2xl">
        <template #header>
            <div class="min-w-0">
                <h3 class="text-lg font-semibold text-gray-900 dark:text-white sm:text-xl">自訂快捷鍵</h3>
                <p class="mt-0.5 text-sm font-normal text-gray-500 dark:text-gray-400">點一下列項目，再按下新按鍵</p>
            </div>
        </template>

        <div class="space-y-3">
            <div v-if="editingShortcut" class="shortcut-listen">
                <span class="material-symbols-rounded shrink-0 animate-pulse text-xl">keyboard</span>
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium">等待按鍵…</p>
                    <p class="truncate text-xs opacity-70">{{ shortcuts[editingShortcut]?.label || editingShortcut }}</p>
                </div>
                <button type="button" class="shortcut-listen-cancel" @click="cancelEditShortcut">取消</button>
            </div>

            <!-- Mobile: no nested scroll so drawer can dismiss at top/bottom. Desktop: capped list.
                 Desktop dividers = 1px gap over a shared bg (even lines, no empty cell when last spans 2). -->
            <div
                class="shortcut-list overflow-hidden rounded-2xl ring-1 ring-black/5 dark:ring-white/10"
                :class="isNarrow ? '' : 'max-h-[min(60vh,30rem)] overflow-y-auto overscroll-contain'"
            >
                <div class="divide-y divide-black/5 dark:divide-white/10 md:grid md:grid-cols-2 md:gap-px md:divide-y-0 md:bg-black/5 dark:md:bg-white/10">
                    <button
                        v-for="entry in shortcutEntries"
                        :key="entry.action"
                        type="button"
                        class="shortcut-row"
                        :class="{ 'is-editing': editingShortcut === entry.action }"
                        @click="toggleEditShortcut(entry.action)"
                    >
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{{ entry.label }}</p>
                            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                                預設 {{ formatShortcutKey(entry.defaultKey) }}
                            </p>
                        </div>
                        <kbd class="shortcut-kbd">
                            {{ editingShortcut === entry.action ? '…' : formatShortcutKey(entry.key) }}
                        </kbd>
                    </button>
                </div>
            </div>

            <div class="flex justify-end pt-1">
                <button type="button" class="shortcut-reset" @click="resetShortcuts">重置為預設值</button>
            </div>
        </div>
    </BaseDialog>
</template>

<style scoped>
.settings-panel {
    @apply bg-black/[0.02] dark:bg-white/5 rounded-2xl ring-1 ring-black/5 dark:ring-white/10 p-5 sm:p-6;
}

.shortcut-listen {
    @apply flex items-center gap-3 rounded-2xl bg-gray-900 px-4 py-3 text-white dark:bg-white dark:text-gray-950;
}

.shortcut-listen-cancel {
    @apply shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium transition-colors
           hover:bg-white/25 dark:bg-black/10 dark:hover:bg-black/15;
}

.shortcut-row {
    @apply flex w-full items-center gap-3 bg-black/[0.02] px-4 py-3.5 text-left outline-none transition-colors
           hover:bg-black/[0.05] active:bg-black/[0.07] focus-visible:bg-black/[0.05]
           dark:bg-white/[0.03] dark:hover:bg-white/[0.07] dark:active:bg-white/[0.1] dark:focus-visible:bg-white/[0.07]
           md:bg-white dark:md:bg-gray-950 md:last:odd:col-span-2;
}

.shortcut-row.is-editing {
    @apply !bg-black/[0.07] dark:!bg-white/[0.1];
}

.shortcut-kbd {
    @apply inline-flex min-w-[2.25rem] shrink-0 items-center justify-center rounded-lg px-2.5 py-1.5
           text-xs font-semibold tabular-nums ring-1 bg-white text-gray-800 ring-black/10
           dark:bg-white/10 dark:text-gray-200 dark:ring-white/15;
}

.shortcut-row.is-editing .shortcut-kbd {
    @apply bg-gray-900 text-white ring-gray-900 dark:bg-white dark:text-gray-950 dark:ring-white;
}

.shortcut-reset {
    @apply text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white;
}
</style>

