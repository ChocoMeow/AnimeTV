<script setup>
import { BUNNY_MP4_HEIGHTS, bunnyQualityOptions } from '#shared/utils/offline'

const props = defineProps({
    modelValue: { type: Boolean, required: true },
    episodeKeys: { type: Array, default: () => [] },
    episodes: { type: Object, default: () => ({}) },
    downloadedKeys: { type: Array, default: () => [] },
    isDownloading: { type: Boolean, default: false },
    downloadProgress: { type: Number, default: 0 },
    downloadLabel: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'download', 'download-all', 'remove', 'refresh'])

const { isNarrow } = useMobile()
const selected = ref(new Set())
const qualityHeight = ref(BUNNY_MP4_HEIGHTS[1])
const qualityOptions = bunnyQualityOptions()

const downloaded = computed(() => new Set(props.downloadedKeys.map(String)))
const isDownloaded = (ep) => downloaded.value.has(String(ep))
const hasSource = (ep) => !!props.episodes[ep]?.token
const isReady = (ep) => hasSource(ep) && !isDownloaded(ep)
const pendingKeys = computed(() => props.episodeKeys.filter(isReady))
const selectedReady = computed(() => [...selected.value].filter(isReady))
const progress = computed(() => Math.min(100, Math.max(0, props.downloadProgress)))
const showQualityPicker = computed(() =>
    Object.values(props.episodes || {}).some((ep) => ep?.offlineQuality),
)
const statusText = computed(() => {
    if (props.isDownloading) return props.downloadLabel || '下載中…'
    return pendingKeys.value.length ? `還有 ${pendingKeys.value.length} 集可下載` : '全部集數都已就緒'
})

watch(() => props.modelValue, (open) => {
    if (!open) return
    selected.value = new Set()
    emit('refresh')
})

watch(() => props.downloadedKeys, (keys) => {
    const done = new Set(keys.map(String))
    const next = new Set([...selected.value].filter((k) => !done.has(String(k))))
    if (next.size !== selected.value.size) selected.value = next
}, { deep: true })

function rowIcon(ep) {
    return isDownloaded(ep) || selected.value.has(ep) ? 'check_circle' : 'radio_button_unchecked'
}

function rowIconClass(ep) {
    if (isDownloaded(ep)) return 'text-emerald-600 dark:text-emerald-400'
    if (selected.value.has(ep)) return 'text-gray-900 dark:text-white'
    return 'text-black/20 dark:text-white/20'
}

function toggle(ep) {
    if (props.isDownloading || !isReady(ep)) return
    const next = new Set(selected.value)
    next.has(ep) ? next.delete(ep) : next.add(ep)
    selected.value = next
}

function emitPending(event, keys) {
    if (!keys.length) return
    emit(event, keys, showQualityPicker.value ? qualityHeight.value : null)
}
</script>

<template>
    <BaseDialog
        :model-value="modelValue"
        title="離線下載"
        max-width="max-w-lg"
        @update:model-value="emit('update:modelValue', $event)"
    >
        <template #header>
            <div class="min-w-0">
                <h3 class="text-lg font-semibold text-gray-900 dark:text-white sm:text-xl">離線下載</h3>
                <p class="mt-0.5 text-sm font-normal text-gray-500 dark:text-gray-400">
                    已下載 {{ downloadedKeys.length }} / {{ episodeKeys.length }} 集
                </p>
            </div>
        </template>

        <div class="space-y-4">
            <div class="status-banner" :class="{ 'is-active': isDownloading }">
                <span
                    class="material-symbols-rounded shrink-0 text-xl"
                    :class="{ 'animate-pulse': isDownloading }"
                >{{ isDownloading ? 'downloading' : 'download_for_offline' }}</span>
                <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">{{ statusText }}</p>
                    <div v-if="isDownloading" class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20 dark:bg-black/15">
                        <div
                            class="h-full rounded-full bg-white transition-[width] duration-300 ease-out dark:bg-gray-950"
                            :style="{ width: `${progress}%` }"
                        />
                    </div>
                </div>
                <span v-if="isDownloading" class="shrink-0 text-sm font-medium tabular-nums">{{ Math.round(progress) }}%</span>
                <NuxtLink
                    v-else
                    to="/offline-downloads"
                    class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                    @click="emit('update:modelValue', false)"
                >
                    管理頁
                    <span class="material-symbols-rounded text-base">arrow_forward</span>
                </NuxtLink>
            </div>

            <div v-if="showQualityPicker" class="space-y-2">
                <p class="section-label">下載畫質</p>
                <Dropdown
                    boxed
                    :model-value="qualityHeight"
                    :options="qualityOptions"
                    :class="{ 'pointer-events-none opacity-60': isDownloading }"
                    placeholder="選擇畫質"
                    @update:model-value="qualityHeight = $event"
                />
            </div>

            <div class="space-y-2">
                <div class="flex items-center justify-between gap-3">
                    <p class="section-label">選擇集數</p>
                    <div class="flex gap-1">
                        <button type="button" class="chip-btn" :disabled="isDownloading || !pendingKeys.length" @click="selected = new Set(pendingKeys)">全選</button>
                        <button type="button" class="chip-btn" :disabled="isDownloading || !selected.size" @click="selected = new Set()">清除</button>
                    </div>
                </div>

                <!-- Mobile: list scrolls with drawer (pull-down dismiss works). Desktop: cap height so footer stays visible. -->
                <div
                    v-if="episodeKeys.length"
                    class="overflow-hidden rounded-2xl ring-1 ring-black/5 dark:ring-white/10"
                    :class="isNarrow ? '' : 'max-h-80 overflow-y-auto overscroll-contain'"
                >
                    <div class="divide-y divide-black/5 dark:divide-white/10">
                        <div
                            v-for="ep in episodeKeys"
                            :key="ep"
                            class="ep-row"
                            :class="{
                                'is-selected': selected.has(ep),
                                'is-disabled': !hasSource(ep) && !isDownloaded(ep),
                                'is-interactive': isReady(ep) && !isDownloading,
                            }"
                            @click="toggle(ep)"
                        >
                            <span class="material-symbols-rounded text-xl" :class="rowIconClass(ep)" aria-hidden="true">{{ rowIcon(ep) }}</span>
                            <span class="min-w-0 flex-1 text-sm font-medium text-gray-900 dark:text-white">第 {{ ep }} 集</span>
                            <span v-if="!hasSource(ep) && !isDownloaded(ep)" class="text-xs text-gray-400 dark:text-gray-500">無來源</span>
                            <button
                                v-else-if="isDownloaded(ep)"
                                type="button"
                                class="icon-btn-danger"
                                :disabled="isDownloading"
                                :aria-label="`刪除第 ${ep} 集`"
                                @click.stop="emit('remove', ep)"
                            >
                                <span class="material-symbols-rounded text-lg">delete</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div v-else class="flex flex-col items-center justify-center gap-2 rounded-2xl py-10 ring-1 ring-black/5 dark:ring-white/10">
                    <span class="material-symbols-rounded text-3xl text-gray-400 dark:text-gray-500">playlist_remove</span>
                    <p class="text-sm text-gray-500 dark:text-gray-400">目前沒有可下載的集數</p>
                </div>
            </div>
        </div>

        <template #footer>
            <div class="flex gap-2">
                <button
                    type="button"
                    class="btn-primary flex-1"
                    :disabled="isDownloading || !selectedReady.length"
                    @click="emitPending('download', selectedReady)"
                >
                    <span class="material-symbols-rounded">download</span>
                    {{ selectedReady.length ? `下載選取 (${selectedReady.length})` : '下載選取' }}
                </button>
                <button
                    type="button"
                    class="btn-modal-cancel flex-1"
                    :disabled="isDownloading || !pendingKeys.length"
                    @click="emitPending('download-all', pendingKeys)"
                >
                    <span class="material-symbols-rounded">download_for_offline</span>
                    全部下載
                </button>
            </div>
        </template>
    </BaseDialog>
</template>

<style scoped>
.section-label {
    @apply text-sm font-medium text-gray-700 dark:text-gray-300;
}

.status-banner {
    @apply flex items-center gap-3 rounded-2xl bg-black/[0.04] px-4 py-3 text-gray-900 dark:bg-white/[0.06] dark:text-gray-100;
}

.status-banner.is-active {
    @apply bg-gray-900 text-white dark:bg-white dark:text-gray-950;
}

.chip-btn {
    @apply rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-black/60 transition-colors
           hover:bg-black/10 disabled:opacity-40 dark:bg-white/10 dark:text-white/60 dark:hover:bg-white/20;
}

.ep-row {
    @apply flex w-full items-center gap-3 bg-black/[0.02] px-4 py-3.5 transition-colors dark:bg-white/[0.03];
}

.ep-row.is-interactive {
    @apply cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.07];
}

.ep-row.is-selected {
    @apply bg-black/[0.06] dark:bg-white/[0.08];
}

.ep-row.is-disabled {
    @apply opacity-60;
}

.icon-btn-danger {
    @apply inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-black/40 transition-colors
           hover:bg-red-500/10 hover:text-red-600 disabled:opacity-40 dark:text-white/40 dark:hover:text-red-400;
}
</style>
