<script setup>
const props = defineProps({
    labels: { type: Array, default: () => [] },
    values: { type: Array, default: () => [] },
    formatValue: { type: Function, required: true },
    formatLabel: { type: Function, default: (label) => label },
    formatAxis: { type: Function, default: (label) => label },
    height: { type: Number, default: 148 },
    fill: { type: Boolean, default: false },
    highlightPeak: { type: Boolean, default: true },
    sparseAxis: { type: Boolean, default: false },
    emptyText: { type: String, default: '尚無資料' },
    ariaLabel: { type: String, default: '統計長條圖' },
})

const activeIndex = ref(null)

const hasData = computed(() => props.values.some((v) => Number(v) > 0))

const maxValue = computed(() => Math.max(1, ...props.values.map((v) => Math.max(0, Number(v) || 0))))

const peakIndex = computed(() => {
    if (!props.highlightPeak || !hasData.value) return -1
    let best = 0
    for (let i = 1; i < props.values.length; i++) {
        if ((props.values[i] || 0) > (props.values[best] || 0)) best = i
    }
    return props.values[best] > 0 ? best : -1
})

const activeReadout = computed(() => {
    const idx = activeIndex.value
    if (idx === null || idx < 0 || idx >= props.values.length) return null
    return {
        label: props.formatLabel(props.labels[idx] ?? '', idx),
        value: props.formatValue(props.values[idx] || 0),
    }
})

const sparseTicks = computed(() => {
    const len = props.labels.length
    if (!len) return []
    const mid = Math.floor((len - 1) / 2)
    return [
        props.formatAxis(props.labels[0], 0),
        props.formatAxis(props.labels[mid], mid),
        props.formatAxis(props.labels[len - 1], len - 1),
    ]
})

const barGapClass = computed(() => {
    if (props.values.length >= 24) return 'gap-0.5 sm:gap-1'
    if (props.values.length >= 12) return 'gap-1 sm:gap-1.5'
    return 'gap-1.5 sm:gap-2.5'
})

function barHeightStyle(val) {
    const num = Math.max(0, Number(val) || 0)
    if (num <= 0) return { height: '3px' }
    return { height: `${Math.max(4, (num / maxValue.value) * 100)}%` }
}

function barToneClass(val, idx) {
    const isActive = activeIndex.value === idx
    const isDimmed = activeIndex.value !== null && !isActive
    const isPeak = idx === peakIndex.value

    if ((val || 0) <= 0) {
        return 'bg-black/[0.06] dark:bg-white/[0.07]'
    }
    if (isActive || isPeak) {
        return [
            'bg-gray-950 dark:bg-white',
            isActive ? 'shadow-sm dark:shadow-[0_0_16px_rgba(255,255,255,0.22)]' : '',
            isDimmed ? 'opacity-45' : '',
        ]
    }
    return [
        'bg-gray-900/30 hover:bg-gray-900/60 dark:bg-white/25 dark:hover:bg-white/50',
        isDimmed ? 'opacity-45' : '',
    ]
}

watch(() => props.values, () => {
    activeIndex.value = null
})
</script>

<template>
    <div v-if="hasData" class="select-none" :class="fill && 'flex flex-1 flex-col'" @mouseleave="activeIndex = null">
        <!-- Fixed-height interactive readout slot (zero layout jump) -->
        <div class="mb-2.5 flex min-h-[1.375rem] items-center justify-between gap-2 text-xs">
            <template v-if="activeReadout">
                <span class="inline-flex items-center gap-1.5 font-medium text-gray-900 dark:text-white">
                    <span class="size-1.5 rounded-full bg-gray-950 dark:bg-white" aria-hidden="true" />
                    {{ activeReadout.label }}
                </span>
                <span class="font-semibold tabular-nums text-gray-950 dark:text-white">
                    {{ activeReadout.value }}
                </span>
            </template>
            <template v-else>
                <slot name="hint">
                    <span class="text-gray-400 dark:text-gray-500">懸停或點擊長條查看明細</span>
                </slot>
            </template>
        </div>

        <!-- Bar canvas with subtle reference lines -->
        <div
            class="relative"
            :class="fill && 'flex-1'"
            :style="fill ? { minHeight: `${height + 6}px` } : { height: `${height + 6}px` }"
        >
            <div class="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
                <div class="border-t border-dashed border-black/[0.06] dark:border-white/[0.06]" />
                <div class="border-t border-dashed border-black/[0.06] dark:border-white/[0.06]" />
                <div class="border-t border-dashed border-black/[0.08] dark:border-white/[0.08]" />
            </div>

            <div
                class="absolute inset-0 z-10 flex items-stretch"
                :class="barGapClass"
                role="img"
                :aria-label="ariaLabel"
            >
                <button
                    v-for="(val, i) in values"
                    :key="i"
                    type="button"
                    class="group flex h-full min-w-0 flex-1 flex-col items-center justify-end focus:outline-none"
                    :title="`${formatLabel(labels[i] ?? '', i)}：${formatValue(val || 0)}`"
                    @mouseenter="activeIndex = i"
                    @focus="activeIndex = i"
                    @blur="activeIndex = null"
                    @click="activeIndex = activeIndex === i ? null : i"
                >
                    <span
                        class="w-full rounded-t-md transition-all duration-200"
                        :class="barToneClass(val, i)"
                        :style="barHeightStyle(val)"
                    />
                </button>
            </div>
        </div>

        <!-- Axis labels -->
        <div v-if="sparseAxis || labels.length > 14" class="mt-2 flex items-center justify-between text-[0.6875rem] tabular-nums text-gray-400 dark:text-gray-500">
            <span v-for="(tick, idx) in sparseTicks" :key="idx">{{ tick }}</span>
        </div>
        <div v-else class="mt-2 flex" :class="barGapClass">
            <span
                v-for="(label, i) in labels"
                :key="i"
                class="min-w-0 flex-1 truncate text-center text-[0.625rem] tabular-nums transition-colors sm:text-[0.6875rem]"
                :class="
                    activeIndex === i || (activeIndex === null && i === peakIndex)
                        ? 'font-semibold text-gray-950 dark:text-white'
                        : 'text-gray-400 dark:text-gray-500'
                "
            >
                {{ formatAxis(label, i) }}
            </span>
        </div>
    </div>

    <div v-else class="flex flex-col items-center justify-center rounded-2xl bg-black/[0.02] py-10 text-center dark:bg-white/[0.02]">
        <span class="material-symbols-rounded mb-1.5 text-2xl text-gray-400 dark:text-gray-600" aria-hidden="true">bar_chart_off</span>
        <p class="text-xs text-gray-500 dark:text-gray-400">{{ emptyText }}</p>
    </div>
</template>
