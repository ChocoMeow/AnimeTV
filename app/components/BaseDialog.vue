<script setup>
const props = defineProps({
    modelValue: { type: Boolean, required: true },
    title: { type: String, default: '' },
    maxWidth: { type: String, default: 'max-w-md' },
    persistent: { type: Boolean, default: false },
    showClose: { type: Boolean, default: true },
    scrollable: { type: Boolean, default: false },
    padding: { type: Boolean, default: true },
    showHeader: { type: Boolean, default: true },
    /** Narrow only: flush sheet (no title bar; media can bleed under grabber) */
    flush: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const { isNarrow } = useMobile()
const effectiveShowClose = computed(() => props.showClose && !isNarrow.value)

function close() {
    if (!props.persistent) emit('update:modelValue', false)
}

function handleEscape(event) {
    if (event.key === 'Escape' && !props.persistent) close()
}

function setScrollLocked(locked) {
    if (import.meta.client) document.body.style.overflow = locked ? 'hidden' : ''
}

watch(() => props.modelValue, setScrollLocked, { immediate: true })

onMounted(() => document.addEventListener('keydown', handleEscape))
onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleEscape)
    setScrollLocked(false)
})
</script>

<template>
    <!-- Narrow: bottom drawer -->
    <BaseBottomDrawer
        v-if="isNarrow"
        :model-value="modelValue"
        :title="flush || !showHeader ? '' : title"
        :persistent="persistent"
        :flush="flush"
        @update:model-value="emit('update:modelValue', $event)"
    >
        <template v-if="!flush && showHeader && (title || effectiveShowClose || $slots.header)" #header>
            <div class="flex items-center justify-between w-full gap-3">
                <slot name="header">
                    <h3 v-if="title" class="text-xl font-bold text-gray-900 dark:text-white">
                        {{ title }}
                    </h3>
                </slot>

                <button
                    v-if="effectiveShowClose"
                    type="button"
                    class="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    @click.stop="close"
                >
                    <span class="material-symbols-rounded text-gray-500 dark:text-gray-400">close</span>
                </button>
            </div>
        </template>

        <div :class="flush ? '' : (padding ? '' : '-mx-4 -my-4')">
            <slot />
        </div>

        <template v-if="$slots.footer" #footer>
            <slot name="footer" />
        </template>
    </BaseBottomDrawer>

    <!-- Wide: centered dialog (shadcn-like fade + zoom) -->
    <Teleport v-else to="body">
        <Transition name="dialog" appear>
            <div
                v-if="modelValue"
                class="surface-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
                :class="{ 'overflow-y-auto': scrollable }"
                @click.self="persistent ? undefined : close()"
            >
                <div
                    class="surface-dialog w-full overflow-hidden"
                    :class="[maxWidth, scrollable ? 'my-8' : '', padding ? 'p-6' : 'p-0']"
                    @click.stop
                >
                    <div
                        v-if="showHeader && (title || effectiveShowClose || $slots.header)"
                        class="flex items-center justify-between pb-4 flex-shrink-0"
                    >
                        <slot name="header">
                            <h3 class="text-xl font-bold text-gray-900 dark:text-white">
                                {{ title }}
                            </h3>
                        </slot>

                        <button
                            v-if="effectiveShowClose"
                            type="button"
                            class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                            @click="close"
                        >
                            <span class="material-symbols-rounded text-gray-500 dark:text-gray-400">close</span>
                        </button>
                    </div>

                    <div :class="['base-dialog-content', scrollable ? 'max-h-[70vh] overflow-y-auto min-h-0' : '']">
                        <slot />
                    </div>

                    <div v-if="$slots.footer" class="mt-6">
                        <slot name="footer" />
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.base-dialog-content {
    scrollbar-gutter: stable;
}

.base-dialog-content::-webkit-scrollbar {
    width: 0.375em;
}

.base-dialog-content::-webkit-scrollbar-track {
    background: transparent;
}

.base-dialog-content::-webkit-scrollbar-thumb {
    background: rgb(156 163 175 / 0.5);
    border-radius: 0.1875em;
}

.base-dialog-content::-webkit-scrollbar-thumb:hover {
    background: rgb(156 163 175 / 0.7);
}

/* shadcn Dialog: 200ms fade overlay + zoom-in-95 panel (transform/opacity only) */
.dialog-enter-active,
.dialog-leave-active {
    transition: opacity 200ms ease-out;
}

.dialog-enter-active > div,
.dialog-leave-active > div {
    transition:
        transform 200ms ease-out,
        opacity 200ms ease-out;
}

.dialog-enter-from,
.dialog-leave-to {
    opacity: 0;
}

.dialog-enter-from > div,
.dialog-leave-to > div {
    opacity: 0;
    transform: scale(0.95);
}

@media (prefers-reduced-motion: reduce) {
    .dialog-enter-active,
    .dialog-leave-active,
    .dialog-enter-active > div,
    .dialog-leave-active > div {
        transition-duration: 1ms;
    }
}
</style>
