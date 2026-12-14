<script setup>
defineOptions({ inheritAttrs: false })

const props = defineProps({
    src: { type: String, default: '' },
    name: { type: String, default: '' },
    imgClass: { type: String, default: '' },
    grayscale: { type: Boolean, default: false },
    rounded: { type: String, default: 'rounded-full' },
    maxInitials: { type: Number, default: 1 },
    /** Top-right notice dot (same offset as friend status dots). */
    dot: { type: Boolean, default: false },
})

const attrs = useAttrs()
const initial = computed(() => {
    const n = props.name?.trim() || ''
    return n ? n.slice(0, props.maxInitials).toUpperCase() : '?'
})
</script>

<template>
    <span class="relative inline-flex shrink-0" :class="attrs.class">
        <AppImage
            :src="src"
            :alt="name"
            class="size-full overflow-hidden"
            :class="[rounded, imgClass]"
            :img-class="['object-cover', rounded, grayscale && 'grayscale']"
            error-icon=""
        >
            <template #error>
                <span
                    class="flex size-full items-center justify-center bg-gray-200 font-semibold leading-none text-gray-500 dark:bg-white/10 dark:text-gray-400"
                    :class="rounded"
                >
                    {{ initial }}
                </span>
            </template>
        </AppImage>
        <span v-if="dot" class="notice-dot notice-dot--corner" />
    </span>
</template>
