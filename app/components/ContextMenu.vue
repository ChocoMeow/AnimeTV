<script setup>
/**
 * Shared overflow / context menu.
 * Items: `{ key, label, icon?, iconClass?, danger?, disabled?, run? }`
 */
const open = defineModel('open', { type: Boolean, default: false })

defineProps({
    items: { type: Array, default: () => [] },
    /** `right` (default) or `left` */
    align: { type: String, default: 'right' },
})

const emit = defineEmits(['select'])

const rootRef = ref(null)

function toggle() {
    open.value = !open.value
}

function close() {
    open.value = false
}

function onSelect(item) {
    if (item?.disabled) return
    close()
    item.run?.()
    emit('select', item)
}

function onDocClick(event) {
    if (!open.value) return
    if (rootRef.value?.contains(event.target)) return
    close()
}

watch(open, (isOpen) => {
    if (!import.meta.client) return
    document.removeEventListener('click', onDocClick, true)
    if (!isOpen) return
    nextTick(() => {
        setTimeout(() => {
            if (open.value) document.addEventListener('click', onDocClick, true)
        }, 0)
    })
})

onUnmounted(() => {
    if (import.meta.client) document.removeEventListener('click', onDocClick, true)
})

defineExpose({ open, toggle, close })
</script>

<template>
    <div ref="rootRef" class="relative">
        <slot name="trigger" :open="open" :toggle="toggle" :close="close" />

        <Transition name="menu-pop">
            <div
                v-show="open"
                class="absolute top-full z-10 mt-2 min-w-[11rem] origin-top-right overflow-hidden rounded-xl bg-white py-1 shadow-xl ring-1 ring-black/5 dark:bg-gray-950 dark:ring-white/10"
                :class="align === 'left' ? 'left-0 origin-top-left' : 'right-0'"
                role="menu"
                @click.stop
            >
                <button
                    v-for="item in items"
                    :key="item.key"
                    type="button"
                    class="icon-label w-full gap-2 px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    :class="item.danger
                        ? 'text-red-600 hover:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/10'
                        : 'text-gray-900 hover:bg-black/5 dark:text-white dark:hover:bg-white/10'"
                    role="menuitem"
                    :disabled="item.disabled"
                    @click="onSelect(item)"
                >
                    <span
                        v-if="item.icon"
                        class="material-symbols-rounded text-xl"
                        :class="item.iconClass"
                    >{{ item.icon }}</span>
                    <span>{{ item.label }}</span>
                </button>
            </div>
        </Transition>
    </div>
</template>
