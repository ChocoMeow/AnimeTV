<script setup>
defineProps({
    sections: { type: Array, required: true },
    /** Compact = desktop sidebar; roomy = mobile drawer */
    dense: { type: Boolean, default: false },
})

const emit = defineEmits(['profile'])

function statusLabel(section, friend) {
    if (section.isWatching) return friend.currentAnime || '未知動畫'
    if (section.isOffline) return `上次上線 ${formatRelative(friend.lastSeen) || '未知'}`
    return section.text
}
</script>

<template>
    <div :class="dense ? 'space-y-3' : 'space-y-4 pb-4'">
        <section
            v-for="section in sections"
            :key="section.status"
            :class="dense ? 'space-y-2' : 'space-y-3'"
        >
            <h3
                :class="[
                    'font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400',
                    dense ? 'mb-2 px-1 text-xs' : 'text-sm',
                ]"
            >
                {{ section.title }} — {{ section.friends.length }}
            </h3>

            <button
                v-for="friend in section.friends"
                :key="friend.id"
                type="button"
                class="relative flex w-full items-center gap-3 overflow-hidden bg-black/[0.02] text-left ring-1 ring-black/5 [-webkit-tap-highlight-color:transparent] dark:bg-white/5 dark:ring-white/10"
                :class="[
                    dense ? 'rounded-xl p-3 hover:bg-black/5 dark:hover:bg-white/10' : 'rounded-2xl p-4',
                    section.isOffline && 'opacity-70',
                ]"
                @click="emit('profile', friend)"
            >
                <template v-if="section.isWatching && friend.animeBackground">
                    <div
                        class="anime-bg absolute inset-0 bg-cover bg-center"
                        :style="{ backgroundImage: `url(${friend.animeBackground})` }"
                    />
                    <div
                        class="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/60 dark:from-gray-950 dark:via-gray-950/90 dark:to-gray-950/60"
                        aria-hidden="true"
                    />
                </template>

                <div :class="['relative shrink-0', dense ? 'size-10' : 'size-12']">
                    <UserAvatar
                        :src="friend.avatar"
                        :name="friend.name"
                        class="size-full"
                        :img-class="section.isWatching
                            ? 'border-2 border-white shadow-lg dark:border-gray-200'
                            : 'border-2 border-black/10 dark:border-white/10'"
                        :grayscale="section.isOffline"
                    />
                    <span
                        :class="[
                            'absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white dark:border-gray-950',
                            dense ? 'size-3.5' : 'size-4',
                            section.dotColorClass,
                        ]"
                        :title="friend.status"
                    />
                </div>

                <div class="relative min-w-0 flex-1">
                    <h4
                        :class="[
                            'truncate text-gray-900 dark:text-white',
                            section.isWatching && 'drop-shadow-lg',
                            dense ? 'text-sm font-medium' : 'text-base font-semibold',
                        ]"
                    >
                        {{ friend.name }}
                    </h4>
                    <p
                        :class="[
                            'flex items-center gap-1',
                            section.isWatching
                                ? 'font-medium text-gray-800 drop-shadow-md dark:text-white'
                                : 'text-gray-500 dark:text-gray-400',
                            dense ? 'text-xs' : 'text-sm',
                        ]"
                    >
                        <span
                            v-if="section.icon"
                            class="material-symbols-rounded shrink-0"
                            :class="dense ? 'text-xs' : 'text-sm'"
                            aria-hidden="true"
                        >{{ section.icon }}</span>
                        <span class="truncate">{{ statusLabel(section, friend) }}</span>
                    </p>
                </div>
            </button>
        </section>
    </div>
</template>

<style scoped>
.anime-bg {
    opacity: 0;
    animation: anime-bg-in 0.5s ease-out forwards;
}

@keyframes anime-bg-in {
    to { opacity: 0.45; }
}

@media (prefers-reduced-motion: reduce) {
    .anime-bg {
        animation: none;
        opacity: 0.45;
    }
}
</style>
