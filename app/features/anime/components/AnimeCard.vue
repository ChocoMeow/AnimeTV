<script setup>
const props = defineProps({
    anime: {
        type: Object,
        required: true,
    },
    to: {
        type: [String, Object],
        required: true,
    },
    showHoverTitleColor: {
        type: Boolean,
        default: false,
    },
    onMouseEnter: {
        type: Function,
        default: null,
    },
    onMouseLeave: {
        type: Function,
        default: null,
    },
})

const { isMobilePwa } = useMobile()
const { pressBind } = useAnimeTooltipPress(
    (item, el, options) => props.onMouseEnter?.(item, el, options),
    () => isMobilePwa.value && !!props.onMouseEnter,
)
const press = computed(() => pressBind(props.anime))
</script>

<template>
    <NuxtLink
        :to="to"
        class="anime-card-item group"
        v-bind="press"
        @mouseenter="onMouseEnter?.(anime, $event)"
        @mouseleave="onMouseLeave?.()"
    >
        <!-- Image Container -->
        <AppImage
            :src="anime.image"
            :alt="anime.title"
            class="rounded-t-xl aspect-[2/3]"
            img-class="w-full h-full object-cover"
        >
            <!-- Subtle hover dim (keeps artwork clearly visible) -->
            <div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300"></div>

            <!-- Corner badge (slot replaces default year) -->
            <div class="absolute top-2 right-2 badge-slot">
                <slot name="badge">
                    <div v-if="anime.year" class="badge-year">
                        {{ anime.year }}
                    </div>
                </slot>
            </div>

            <!-- Progress bar (continue watching) -->
            <div v-if="anime.progress_percentage != null" class="absolute bottom-0 inset-x-0 h-1 bg-black/40">
                <div class="h-full bg-white" :style="{ width: `${Math.min(100, anime.progress_percentage)}%` }" />
            </div>

            <!-- Hover Play Button (corner, non-obstructive) -->
            <div
                class="absolute bottom-2 right-2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
            >
                <div class="w-9 h-9 rounded-full bg-white/95 dark:bg-gray-950/95 flex items-center justify-center shadow-lg ring-1 ring-black/5 dark:ring-white/10">
                    <span class="material-symbols-rounded text-lg text-gray-900 dark:text-gray-100">play_arrow</span>
                </div>
            </div>
        </AppImage>

        <!-- Info Container -->
        <div class="p-3 space-y-1.5">
            <h3
                :class="[
                    'font-semibold text-sm text-gray-900 dark:text-gray-100 line-clamp-1 leading-snug transition-colors',
                    showHoverTitleColor && 'group-hover:text-gray-600 dark:group-hover:text-gray-300',
                ]"
            >
                {{ anime.title }}
            </h3>

            <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <div v-if="anime.episodes" class="icon-label gap-1">
                    <span class="material-symbols-rounded text-sm">movie</span>
                    <span>{{ anime.episodes }}</span>
                </div>
                <div v-if="anime.views != null" class="icon-label gap-1 ml-auto">
                    <span class="material-symbols-rounded text-sm">visibility</span>
                    <span>{{ formatViews(anime.views) }}</span>
                </div>
            </div>
        </div>
    </NuxtLink>
</template>

<style scoped>
.anime-card-item {
    @apply block bg-black/[0.02] dark:bg-white/5 rounded-xl overflow-hidden
           cursor-pointer transition-shadow duration-300
           ring-1 ring-black/5 dark:ring-white/10
           hover:ring-black/10 dark:hover:ring-white/20
           hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/60;
    animation: fadeInUp 0.5s ease-out;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
}

.badge-slot > * {
    @apply transform transition-transform duration-300;
}

.group:hover .badge-slot > * {
    @apply scale-110;
}

.badge-year {
    @apply bg-black/70 text-white
           text-xs font-bold px-2.5 py-1 rounded-full shadow-lg
           border border-white/10;
}

@media (hover: hover) and (pointer: fine) {
    .badge-year {
        -webkit-backdrop-filter: blur(0.25em);
        backdrop-filter: blur(0.25em);
    }
}

@keyframes fadeInUp {
    from {
        opacity: 0;
        transform: translateY(1em);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}
</style>
