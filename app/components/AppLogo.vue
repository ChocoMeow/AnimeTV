<script setup>
defineProps({
    alt: { type: String, default: '' },
    lightSrc: { type: String, default: '/icons/logo_dark.webp' },
    darkSrc: { type: String, default: '/icons/logo.webp' },
    loading: { type: String, default: 'lazy' },
    fetchpriority: { type: String, default: undefined },
    /** Fuses the sculpted "A" logo with the rest of siteName ("nimeTV"). */
    wordmark: { type: Boolean, default: false },
})

const appConfig = useAppConfig()
</script>

<template>
    <div :class="wordmark ? 'inline-flex shrink-0 items-center select-none' : 'relative shrink-0'">
        <span v-if="wordmark" class="sr-only">{{ appConfig.siteName }}</span>
        <span
            class="relative block shrink-0"
            :class="wordmark ? 'h-[1.45em] w-[1.45em] -translate-y-[0.06em]' : 'h-full w-full'"
            :aria-hidden="wordmark || undefined"
        >
            <img
                :src="lightSrc"
                :alt="wordmark ? '' : alt"
                :loading="loading"
                :fetchpriority="fetchpriority"
                decoding="async"
                draggable="false"
                class="block h-full w-full object-contain dark:hidden"
            >
            <img
                :src="darkSrc"
                :alt="wordmark ? '' : alt"
                :loading="loading"
                :fetchpriority="fetchpriority"
                decoding="async"
                draggable="false"
                class="hidden h-full w-full object-contain dark:block"
            >
        </span>
        <span
            v-if="wordmark"
            aria-hidden="true"
            class="-ml-[0.06em] translate-y-[0.06em] font-bold leading-none tracking-tight text-gray-950 dark:text-white"
        >{{ appConfig.siteName.slice(1) }}</span>
    </div>
</template>
