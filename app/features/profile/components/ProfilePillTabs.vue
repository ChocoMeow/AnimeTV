<script setup>
import { useSlidingPill } from '~/features/welcome/composables/useSlidingPill'

const props = defineProps({
    modelValue: { type: String, required: true },
    options: { type: Array, required: true },
    ariaLabel: { type: String, default: '切換檢視' },
})

const emit = defineEmits(['update:modelValue'])

const containerEl = useTemplateRef('containerEl')
const activeIndex = computed(() => Math.max(0, props.options.findIndex((o) => o.value === props.modelValue)))
const { pill, pillStyle, setBtnRef } = useSlidingPill(containerEl, activeIndex)
</script>

<template>
    <div
        ref="containerEl"
        class="relative inline-flex items-center rounded-full bg-black/[0.05] p-1 ring-1 ring-black/[0.06] dark:bg-white/[0.06] dark:ring-white/[0.08]"
        role="tablist"
        :aria-label="ariaLabel"
    >
        <div
            v-if="pill.ready"
            class="slide-pill pointer-events-none absolute left-0 top-0 rounded-full bg-white shadow-sm dark:bg-[#0A0A0A]"
            :class="{ 'is-animated': pill.animate }"
            :style="pillStyle"
            aria-hidden="true"
        />
        <button
            v-for="(opt, idx) in options"
            :key="opt.value"
            :ref="(el) => setBtnRef(idx, el)"
            type="button"
            role="tab"
            :aria-selected="modelValue === opt.value"
            class="relative z-10 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
            :class="
                modelValue === opt.value
                    ? ['text-gray-950 dark:text-white', !pill.ready && 'bg-white shadow-sm dark:bg-[#0A0A0A]']
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
            "
            @click="emit('update:modelValue', opt.value)"
        >
            {{ opt.label }}
        </button>
    </div>
</template>

<style scoped>
.slide-pill {
    will-change: transform, width;
}

.slide-pill.is-animated {
    transition:
        transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
        width 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}
</style>
