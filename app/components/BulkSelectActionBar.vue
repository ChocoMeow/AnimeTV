<script setup>
defineProps({
    show: {
        type: Boolean,
        default: false,
    },
    count: {
        type: Number,
        default: 0,
    },
})

defineEmits(['delete', 'cancel'])
</script>

<template>
    <Transition name="bottom-chrome">
        <div
            v-if="show"
            class="mobile-nav-safe-area fixed inset-x-0 bottom-0 z-[45] flex justify-center pointer-events-none px-3 sm:px-4"
            role="toolbar"
            aria-label="多選操作"
        >
            <div
                class="pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-full py-2 pl-5 pr-2
                       border border-white/10 bg-[rgba(28,28,30,0.92)]
                       shadow-[0_0.75em_2.5em_rgba(0,0,0,0.45)]
                       backdrop-blur-[1.25em] backdrop-saturate-[180%]"
            >
                <!-- Selection count -->
                <p class="min-w-0 flex-1 truncate text-sm font-medium leading-none text-white/90">
                    {{ count > 0 ? `已選 ${count} 項` : '選擇要刪除的項目' }}
                </p>

                <!-- Actions — same AppChip sizing as favorites filters -->
                <div class="flex shrink-0 items-center gap-2">
                    <AppChip variant="ghost" class="min-w-[4.75rem]" @click="$emit('cancel')">取消</AppChip>
                    <AppChip
                        variant="danger"
                        class="min-w-[4.75rem]"
                        :disabled="count === 0"
                        @click="$emit('delete')"
                    >
                        刪除
                    </AppChip>
                </div>
            </div>
        </div>
    </Transition>
</template>
