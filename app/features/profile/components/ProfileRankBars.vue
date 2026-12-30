<script setup>
defineProps({
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    items: { type: Array, default: () => [] },
    numbered: { type: Boolean, default: false },
    emptyText: { type: String, default: '尚無資料' },
})
</script>

<template>
    <div>
        <div class="mb-3.5 flex items-baseline justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">{{ title }}</h3>
            <span v-if="subtitle" class="text-[0.6875rem] text-gray-400 dark:text-gray-500">{{ subtitle }}</span>
        </div>

        <div v-if="items.length" class="space-y-3">
            <div v-for="(item, idx) in items" :key="item.label" class="space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs" :class="numbered && 'sm:text-sm'">
                    <span class="flex min-w-0 items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
                        <span v-if="numbered" class="w-4 text-[0.6875rem] font-bold tabular-nums text-gray-400">{{ idx + 1 }}</span>
                        <span class="truncate" :title="item.label">{{ item.label }}</span>
                    </span>
                    <span class="shrink-0 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                        {{ item.valueText }}
                        <span v-if="item.metaText" class="ml-1 text-gray-400 dark:text-gray-500">· {{ item.metaText }}</span>
                    </span>
                </div>
                <div class="h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                    <div
                        class="h-full rounded-full transition-all duration-500"
                        :class="idx === 0 ? 'bg-gray-950 dark:bg-white' : 'bg-gray-900/35 dark:bg-white/30'"
                        :style="{ width: `${Math.max(4, Math.min(100, item.ratio * 100))}%` }"
                    />
                </div>
            </div>
        </div>

        <p v-else class="text-sm text-gray-500 dark:text-gray-400">{{ emptyText }}</p>
    </div>
</template>
