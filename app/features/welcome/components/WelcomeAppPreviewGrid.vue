<script setup>
const props = defineProps({
    closable: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])

const {
    appConfig,
    views,
    previewDomain,
    activeView,
    loading,
    selectedDay,
    weekRail,
    displayedItems,
    activeSpotlight,
    sideSpotlight,
    padIndex,
    playerBuffered,
    isPlaying,
    isEnded,
    isMuted,
    volume,
    showVolumeSlider,
    showControls,
    isDraggingProgress,
    isHoveringProgress,
    hoverPreviewTime,
    hoverPreviewPosition,
    selectedEpisode,
    showRemainingTime,
    showSettings,
    settingsPage,
    playbackRate,
    autoplayEnabled,
    autoFullscreenEnabled,
    isFullscreen,
    theaterMode,
    selectedQuality,
    relatedTab,
    PLAYBACK_SPEEDS,
    PLAYER_DURATION_SEC,
    qualityLevels,
    PLAYER_TOOLTIPS,
    demoEpisodesMap,
    demoWatchProgress,
    demoRelatedItems,
    demoPlayer,
    demoFavorite,
    demoDownloaded,
    selectDemoPlayerAnime,
    progress,
    positionLabel,
    qualityLabel,
    togglePlay,
    toggleMute,
    skipOp,
    selectEpisode,
    handleProgressPointerDown,
    handleProgressPointerMove,
    handleProgressPointerUp,
    handleProgressPointerEnter,
    handleProgressPointerLeave,
    handleVolumeChange,
    handleVolumeEnter,
    handleVolumeLeave,
    setPlaybackSpeed,
    setQuality,
    onPlayerStageMove,
    demoHistoryItems,
    historyFilter,
    historySearch,
    historyEditMode,
    historySelectedIds,
    historyFilterOptions,
    filteredDemoHistory,
    groupedDemoHistory,
    toggleHistoryEdit,
    toggleHistorySelect,
    demoFriends,
    socialTab,
    demoRequests,
    demoWatchingFriends,
    demoOtherFriends,
    socialStats,
    acceptDemoRequest,
    rejectDemoRequest,
    selectView,
    selectDay,
} = useWelcomeAppPreview({ interactive: props.closable })
</script>

<template>
    <div class="preview-shell" :class="{ 'preview-shell--frameless': closable }" :aria-label="`${appConfig.siteName} 實際介面預覽`">
        <!-- Browser chrome -->
        <div class="preview-chrome">
            <div class="preview-dots" :aria-hidden="!closable || undefined">
                <button
                    v-if="closable"
                    type="button"
                    class="preview-dot-close"
                    aria-label="關閉預覽"
                    title="關閉預覽"
                    @click="emit('close')"
                />
                <span v-else />
                <span /><span />
            </div>
            <div class="preview-url icon-label" aria-hidden="true">
                <span class="material-symbols-rounded text-sm">lock</span>
                {{ previewDomain }}
            </div>
            <div class="preview-tabs" role="tablist" aria-label="介面預覽">
                <button
                    v-for="view in views"
                    :key="view.id"
                    type="button"
                    role="tab"
                    class="preview-tab icon-label"
                    :class="{ 'preview-tab-active': activeView === view.id }"
                    :aria-selected="activeView === view.id"
                    @click="selectView(view.id)"
                >
                    <span class="material-symbols-rounded text-base" aria-hidden="true">{{ view.icon }}</span>
                    <span class="preview-tab-label">{{ view.label }}</span>
                </button>
            </div>
        </div>

        <!-- Viewport -->
        <div class="preview-viewport">
            <Transition name="view-fade" mode="out-in">
                <!-- Home -->
                <div v-if="activeView === 'home'" key="home" class="preview-pane preview-pane-light">
                    <div v-if="loading" class="preview-skeleton">
                        <div class="skeleton-bento" />
                        <div class="skeleton-row" />
                    </div>
                    <template v-else-if="activeSpotlight">
                        <div class="discover-layout">
                            <article class="feature-card">
                                <Transition name="spot-fade" mode="out-in">
                                    <div :key="activeSpotlight.refId" class="feature-stage">
                                        <div class="feature-photo">
                                            <AppImage
                                                :src="activeSpotlight.image"
                                                :alt="activeSpotlight.title"
                                                class="absolute inset-0"
                                                img-class="object-cover object-top"
                                            />
                                        </div>
                                        <div class="feature-scrim" />
                                        <div class="feature-top">
                                            <span class="feature-kicker">
                                                <span class="kicker-dot" aria-hidden="true" />
                                                焦點新番
                                            </span>
                                            <span v-if="activeSpotlight.episode" class="feature-ep">{{ activeSpotlight.episode }}</span>
                                        </div>
                                        <div class="feature-copy">
                                            <h3 class="feature-title">{{ activeSpotlight.title }}</h3>
                                            <span class="feature-cta icon-label">
                                                <span class="play-orb" aria-hidden="true">
                                                    <span class="material-symbols-rounded text-[1.125em]">play_arrow</span>
                                                </span>
                                                立即觀看
                                            </span>
                                        </div>
                                    </div>
                                </Transition>
                            </article>
                            <div v-if="sideSpotlight.length" class="spot-panel">
                                <div class="spot-rail" :class="{ 'spot-rail-fill': sideSpotlight.length >= 3 }">
                                    <article
                                        v-for="(item, index) in sideSpotlight"
                                        :key="item.refId"
                                        class="spot-card"
                                    >
                                        <div class="spot-media">
                                            <AppImage
                                                :src="item.image"
                                                :alt="item.title"
                                                class="absolute inset-0"
                                                img-class="object-cover object-top"
                                            />
                                            <span v-if="item.episode" class="spot-ep">{{ item.episode }}</span>
                                        </div>
                                        <div class="spot-copy">
                                            <span class="spot-index" aria-hidden="true">{{ padIndex(index + 1) }}</span>
                                            <p class="spot-title">{{ item.title }}</p>
                                            <span class="spot-go icon-label">
                                                觀看
                                                <span class="material-symbols-rounded text-base" aria-hidden="true">arrow_forward</span>
                                            </span>
                                        </div>
                                    </article>
                                </div>
                            </div>
                        </div>

                        <div class="home-schedule">
                            <div class="home-schedule-head">
                                <h4 class="home-schedule-label">每日新番</h4>
                                <p class="home-schedule-sub">這週每天更新的動畫都在這裡。</p>
                            </div>
                            <div class="daily-layout">
                                <nav class="day-rail" aria-label="星期">
                                    <div class="day-rail-list">
                                        <div
                                            class="day-rail-pill"
                                            :style="{ transform: `translateY(calc(${weekRail.findIndex((d) => d.code === selectedDay)} * (var(--day-step) + var(--day-gap))))` }"
                                        />
                                        <button
                                            v-for="day in weekRail"
                                            :key="day.code"
                                            type="button"
                                            class="day-rail-btn cursor-pointer"
                                            :class="{ 'is-active': selectedDay === day.code }"
                                            :aria-pressed="selectedDay === day.code"
                                            :aria-label="day.zh"
                                            @click="selectDay(day.code)"
                                        >{{ day.label }}</button>
                                    </div>
                                </nav>
                                <div class="home-schedule-stage">
                                    <Transition name="schedule-day" mode="out-in">
                                        <div :key="selectedDay" class="daily-stack">
                                            <article
                                                v-for="(item, index) in displayedItems"
                                                :key="item.refId"
                                                class="daily-card"
                                                :style="{ '--card-i': index }"
                                            >
                                                <AppImage
                                                    :src="item.thumbnail || item.image"
                                                    :alt="item.title"
                                                    class="absolute inset-0"
                                                    img-class="h-full w-full object-cover object-top"
                                                />
                                                <div class="daily-scrim" />
                                                <span v-if="item.episode" class="daily-badge">{{ item.episode }}</span>
                                                <div class="daily-copy">
                                                    <p class="daily-title">{{ item.title }}</p>
                                                </div>
                                            </article>
                                            <p v-if="!displayedItems.length" class="daily-empty">
                                                {{ weekRail.find((d) => d.code === selectedDay)?.zh }}暫無更新
                                            </p>
                                        </div>
                                    </Transition>
                                </div>
                            </div>
                        </div>
                    </template>
                    <p v-else class="preview-empty">暫無預覽資料</p>
                </div>

                <!-- Player (matches latest AnimeDetailPage UI) -->
                <div v-else-if="activeView === 'player'" key="player" class="preview-pane preview-pane-light">
                    <div v-if="loading" class="preview-skeleton">
                        <div class="skeleton-player" />
                    </div>
                    <div
                        v-else-if="demoPlayer"
                        :class="
                            theaterMode
                                ? 'grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start'
                                : 'grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.95fr)_minmax(17rem,0.95fr)] lg:items-start'
                        "
                    >
                        <!-- Video Player Stage -->
                        <div :class="theaterMode ? 'lg:col-span-2' : 'min-w-0 space-y-5'">
                            <section
                                class="player-video-wrap cursor-pointer rounded-2xl ring-1 ring-black/10 dark:ring-white/10"
                                aria-label="Video player"
                                @mousemove="onPlayerStageMove"
                                @click.self="togglePlay"
                            >
                                <AppImage
                                    :src="demoPlayer.banner || demoPlayer.image"
                                    :alt="demoPlayer.title"
                                    class="pointer-events-none absolute inset-0"
                                    :img-class="demoPlayer.banner ? 'object-cover object-center' : 'object-cover object-top'"
                                />
                                <div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/75" />

                                <!-- Top Floating Status Pill -->
                                <div class="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-center justify-between gap-2">
                                    <span class="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md ring-1 ring-white/15">
                                        <span class="size-1.5 rounded-full bg-[#FEF08A]" aria-hidden="true" />
                                        第 {{ selectedEpisode }} 集
                                    </span>
                                    <span class="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[0.6875rem] font-semibold text-[#FEF08A] backdrop-blur-md ring-1 ring-white/15">
                                        {{ qualityLabel }} · {{ playbackRate }}×
                                    </span>
                                </div>

                                <Transition name="preview-slide-up">
                                    <PlayerControls
                                        v-show="showControls"
                                        :progress="progress"
                                        :buffered="playerBuffered"
                                        :duration="PLAYER_DURATION_SEC"
                                        :is-dragging-progress="isDraggingProgress"
                                        :is-hovering-progress="isHoveringProgress"
                                        :hover-preview-time="hoverPreviewTime"
                                        :hover-preview-position="hoverPreviewPosition"
                                        :is-playing="isPlaying"
                                        :is-ended="isEnded"
                                        :is-muted="isMuted"
                                        :volume="volume"
                                        :show-volume-slider="showVolumeSlider"
                                        :position-label="positionLabel"
                                        :show-remaining-time="showRemainingTime"
                                        :tooltip-labels="PLAYER_TOOLTIPS"
                                        :is-fullscreen="isFullscreen"
                                        :theater-mode="theaterMode"
                                        :show-settings="showSettings"
                                        :settings-page="settingsPage"
                                        :autoplay-enabled="autoplayEnabled"
                                        :auto-fullscreen-enabled="autoFullscreenEnabled"
                                        :playback-rate="playbackRate"
                                        :playback-speeds="PLAYBACK_SPEEDS"
                                        :quality-label="qualityLabel"
                                        :quality-levels="qualityLevels"
                                        :selected-quality="selectedQuality"
                                        :has-captions="false"
                                        caption-label="關閉"
                                        selected-caption-lang=""
                                        @progress-pointerdown="handleProgressPointerDown"
                                        @progress-pointermove="handleProgressPointerMove"
                                        @progress-pointerup="handleProgressPointerUp"
                                        @progress-pointercancel="handleProgressPointerUp"
                                        @progress-pointerenter="handleProgressPointerEnter"
                                        @progress-pointerleave="handleProgressPointerLeave"
                                        @toggle-play="togglePlay"
                                        @skip-op="skipOp"
                                        @toggle-mute="toggleMute"
                                        @volume-change="handleVolumeChange"
                                        @volume-enter="handleVolumeEnter"
                                        @volume-leave="handleVolumeLeave"
                                        @toggle-time-display="showRemainingTime = !showRemainingTime"
                                        @toggle-settings="showSettings = !showSettings"
                                        @toggle-theater="theaterMode = !theaterMode"
                                        @toggle-fullscreen="isFullscreen = !isFullscreen"
                                        @update:settings-page="settingsPage = $event"
                                        @toggle-autoplay="autoplayEnabled = !autoplayEnabled"
                                        @toggle-auto-fullscreen="autoFullscreenEnabled = !autoFullscreenEnabled"
                                        @set-speed="setPlaybackSpeed"
                                        @set-quality="setQuality"
                                    />
                                </Transition>
                            </section>

                            <!-- Anime Information & Pill Toolbar (inline when not theater mode) -->
                            <section v-if="!theaterMode" class="space-y-4" aria-label="Anime information">
                                <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div class="min-w-0 flex-1">
                                        <h4 class="text-xl font-bold leading-snug text-gray-900 dark:text-white sm:text-2xl">
                                            {{ demoPlayer.title }}
                                        </h4>
                                        <p v-if="demoPlayer.englishTitle" class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                                            {{ demoPlayer.englishTitle }}
                                        </p>
                                    </div>

                                    <!-- Pill Action Buttons (matches AnimeDetailPage toolbar) -->
                                    <div class="flex shrink-0 flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            class="icon-label h-9 gap-1.5 rounded-full bg-black/5 px-3.5 text-xs font-medium text-gray-900 ring-1 ring-black/5 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-white dark:ring-white/10 dark:hover:bg-white/20"
                                            @click="demoFavorite = !demoFavorite"
                                        >
                                            <span
                                                class="material-symbols-rounded text-base"
                                                :class="demoFavorite ? 'text-amber-500 dark:text-[#FEF08A]' : ''"
                                                aria-hidden="true"
                                            >{{ demoFavorite ? 'bookmark_added' : 'bookmark_add' }}</span>
                                            <span>{{ demoFavorite ? '已收藏' : '收藏' }}</span>
                                        </button>
                                        <button
                                            type="button"
                                            class="icon-label h-9 gap-1.5 rounded-full bg-black/5 px-3.5 text-xs font-medium text-gray-900 ring-1 ring-black/5 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-white dark:ring-white/10 dark:hover:bg-white/20"
                                            @click="demoDownloaded = !demoDownloaded"
                                        >
                                            <span
                                                class="material-symbols-rounded text-base"
                                                :class="demoDownloaded ? 'text-emerald-500' : ''"
                                                aria-hidden="true"
                                            >{{ demoDownloaded ? 'offline_pin' : 'download_for_offline' }}</span>
                                            <span>{{ demoDownloaded ? '已下載' : '離線下載' }}</span>
                                        </button>
                                    </div>
                                </div>

                                <!-- Stats Row -->
                                <div class="flex flex-wrap items-center gap-4 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
                                    <span class="icon-label gap-1.5">
                                        <span class="material-symbols-rounded text-base" aria-hidden="true">visibility</span>
                                        <strong class="font-semibold text-gray-900 dark:text-white">{{ formatViews(demoPlayer.views) }}</strong>
                                        <span>觀看</span>
                                    </span>
                                    <span class="icon-label gap-1.5">
                                        <span class="material-symbols-rounded text-base" aria-hidden="true">favorite</span>
                                        <strong class="font-semibold text-gray-900 dark:text-white">{{ formatViews(demoPlayer.likes) }}</strong>
                                        <span>喜歡</span>
                                    </span>
                                    <span class="icon-label gap-1.5">
                                        <span class="material-symbols-rounded text-base text-yellow-400" aria-hidden="true">star</span>
                                        <strong class="font-semibold text-gray-900 dark:text-white">{{ demoPlayer.score }}</strong>
                                    </span>
                                </div>

                                <!-- Tag Pills -->
                                <div class="flex flex-wrap items-center gap-2">
                                    <span
                                        v-for="tag in demoPlayer.tags"
                                        :key="tag"
                                        class="icon-label gap-1 rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-black/5 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10"
                                    >
                                        <span class="material-symbols-rounded text-xs opacity-70" aria-hidden="true">tag</span>
                                        {{ tag }}
                                    </span>
                                </div>

                                <!-- Compact Metadata Cards (matches AnimeDetailPage additionalDetails) -->
                                <div class="grid grid-cols-2 gap-3 pt-1">
                                    <div class="flex items-center gap-3 rounded-xl bg-black/[0.02] p-3 ring-1 ring-black/5 dark:bg-white/[0.04] dark:ring-white/10">
                                        <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:bg-[#FEF08A]/15 dark:text-[#FEF08A]">
                                            <span class="material-symbols-rounded text-lg" aria-hidden="true">movie_filter</span>
                                        </span>
                                        <div class="min-w-0">
                                            <p class="text-[0.6875rem] text-gray-500 dark:text-gray-400">製作公司</p>
                                            <p class="truncate text-xs font-semibold text-gray-900 dark:text-white">{{ demoPlayer.studio }}</p>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-3 rounded-xl bg-black/[0.02] p-3 ring-1 ring-black/5 dark:bg-white/[0.04] dark:ring-white/10">
                                        <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                            <span class="material-symbols-rounded text-lg" aria-hidden="true">calendar_month</span>
                                        </span>
                                        <div class="min-w-0">
                                            <p class="text-[0.6875rem] text-gray-500 dark:text-gray-400">開播與片長</p>
                                            <p class="truncate text-xs font-semibold text-gray-900 dark:text-white">{{ demoPlayer.year || '近期' }} · {{ demoPlayer.duration }} 分鐘</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        <!-- Theater-mode left column info -->
                        <section v-if="theaterMode" class="min-w-0 space-y-4" aria-label="Anime information">
                            <div class="flex flex-wrap items-center justify-between gap-3">
                                <h4 class="text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">{{ demoPlayer.title }}</h4>
                                <div class="flex items-center gap-2">
                                    <button
                                        type="button"
                                        class="icon-label h-9 gap-1.5 rounded-full bg-black/5 px-3.5 text-xs font-medium text-gray-900 ring-1 ring-black/5 dark:bg-white/10 dark:text-white dark:ring-white/10"
                                        @click="demoFavorite = !demoFavorite"
                                    >
                                        <span class="material-symbols-rounded text-base" :class="demoFavorite ? 'text-amber-500 dark:text-[#FEF08A]' : ''">{{ demoFavorite ? 'bookmark_added' : 'bookmark_add' }}</span>
                                        <span>{{ demoFavorite ? '已收藏' : '收藏' }}</span>
                                    </button>
                                    <button
                                        type="button"
                                        class="icon-label h-9 gap-1.5 rounded-full bg-black/5 px-3.5 text-xs font-medium text-gray-900 ring-1 ring-black/5 dark:bg-white/10 dark:text-white dark:ring-white/10"
                                        @click="theaterMode = false"
                                    >
                                        <span class="material-symbols-rounded text-base">close_fullscreen</span>
                                        <span>離開劇院</span>
                                    </button>
                                </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                <span
                                    v-for="tag in demoPlayer.tags"
                                    :key="tag"
                                    class="icon-label gap-1 rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-black/5 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10"
                                >
                                    <span class="material-symbols-rounded text-xs opacity-70">tag</span>
                                    {{ tag }}
                                </span>
                            </div>
                        </section>

                        <!-- Right Sidebar: Continue Watching + Episode Picker + Related Anime -->
                        <aside class="min-w-0 space-y-5" aria-label="Episode list and related content">
                            <!-- Mini Continue Watching Panel -->
                            <div class="rounded-2xl bg-black/[0.02] p-3.5 ring-1 ring-black/5 dark:bg-white/[0.04] dark:ring-white/10">
                                <div class="flex items-center justify-between gap-2 text-xs">
                                    <span class="font-semibold text-gray-900 dark:text-white">繼續觀看 · 第 {{ selectedEpisode }} 集</span>
                                    <span class="tabular-nums text-gray-500 dark:text-gray-400">{{ Math.round(progress) }}%</span>
                                </div>
                                <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                                    <div class="h-full rounded-full bg-gray-900 transition-all duration-300 dark:bg-[#FEF08A]" :style="{ width: `${Math.min(100, progress)}%` }" />
                                </div>
                            </div>

                            <!-- Episode Picker -->
                            <section aria-label="Episode selector">
                                <div class="mb-3 flex items-center justify-between">
                                    <h5 class="text-base font-bold text-gray-900 dark:text-white">選擇集數</h5>
                                    <span class="text-xs text-gray-500 dark:text-gray-400">
                                        共 <strong class="font-semibold text-gray-900 dark:text-white">{{ demoPlayer.episodes }}</strong> 集
                                    </span>
                                </div>
                                <EpisodesPicker
                                    :episodes="demoEpisodesMap"
                                    :watch-progress="demoWatchProgress"
                                    :compact="true"
                                    :model-value="selectedEpisode"
                                    @update:model-value="selectEpisode"
                                    @select="selectEpisode"
                                />
                            </section>

                            <!-- Related / Recommended -->
                            <section v-if="demoRelatedItems.length" aria-label="Related anime">
                                <div class="mb-3 flex flex-wrap gap-2">
                                    <AppChip size="sm" :active="relatedTab === 'related'" @click="relatedTab = 'related'">
                                        相關動漫
                                    </AppChip>
                                    <AppChip size="sm" :active="relatedTab === 'recommended'" @click="relatedTab = 'recommended'">
                                        為你推薦
                                    </AppChip>
                                </div>
                                <div class="grid grid-cols-2 gap-2.5" role="list">
                                    <button
                                        v-for="item in demoRelatedItems"
                                        :key="item.refId"
                                        type="button"
                                        class="group relative overflow-hidden rounded-xl text-left ring-1 ring-black/5 transition-transform duration-200 hover:-translate-y-0.5 dark:ring-white/10"
                                        role="listitem"
                                        @click="selectDemoPlayerAnime(item)"
                                    >
                                        <AppImage
                                            :src="item.image"
                                            :alt="item.title"
                                            class="aspect-[2/3]"
                                            img-class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        >
                                            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                                            <div class="absolute inset-x-0 bottom-0 space-y-1 p-2.5">
                                                <p class="line-clamp-2 text-[0.6875rem] font-semibold leading-snug text-gray-100">{{ item.title }}</p>
                                                <div class="flex items-center justify-between gap-2 text-[0.6875rem] text-gray-200">
                                                    <span class="icon-label gap-0.5">
                                                        <span class="material-symbols-rounded text-xs text-yellow-400">star</span>
                                                        <span class="tabular-nums">{{ item.score }}</span>
                                                    </span>
                                                    <span v-if="item.year" class="tabular-nums opacity-80">{{ item.year }}</span>
                                                </div>
                                            </div>
                                        </AppImage>
                                    </button>
                                </div>
                            </section>
                        </aside>
                    </div>
                    <p v-else class="preview-empty">暫無預覽資料</p>
                </div>

                <!-- History (matches latest AnimeHistoryPage UI) -->
                <div v-else-if="activeView === 'history'" key="history" class="preview-pane preview-pane-light">
                    <div v-if="loading" class="preview-skeleton">
                        <div class="skeleton-history" />
                    </div>
                    <div v-else-if="demoHistoryItems.length" class="space-y-6">
                        <!-- Header -->
                        <div>
                            <!-- Title and Search Row -->
                            <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <h4 class="text-xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-2xl">
                                    觀看紀錄
                                </h4>
                                <div class="relative w-full sm:max-w-xs">
                                    <input
                                        v-model="historySearch"
                                        type="text"
                                        placeholder="搜尋動漫..."
                                        class="page-search"
                                    >
                                    <span class="material-symbols-rounded absolute left-3.5 top-1/2 -translate-y-1/2 text-xl text-gray-400" aria-hidden="true">search</span>
                                </div>
                            </div>

                            <!-- Time Filters & Edit Action Row -->
                            <div class="flex flex-wrap items-center justify-between gap-3">
                                <div class="flex flex-wrap gap-2">
                                    <AppChip
                                        v-for="filter in historyFilterOptions"
                                        :key="filter.value"
                                        :active="historyFilter === filter.value"
                                        @click="historyFilter = filter.value"
                                    >
                                        {{ filter.label }}
                                    </AppChip>
                                </div>
                                <AppChip
                                    :active="historyEditMode"
                                    :icon="historyEditMode ? 'check' : 'edit'"
                                    @click="toggleHistoryEdit"
                                >
                                    {{ historyEditMode ? '完成' : '編輯' }}
                                </AppChip>
                            </div>
                        </div>

                        <!-- No Search Results -->
                        <div v-if="!filteredDemoHistory.length" class="empty-state py-12">
                            <span class="material-symbols-rounded mb-3 text-5xl text-gray-400 opacity-60 dark:text-gray-500">search_off</span>
                            <p class="text-base font-semibold text-gray-800 dark:text-gray-200">找不到相關紀錄</p>
                            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">試試其他搜尋關鍵字或篩選條件</p>
                        </div>

                        <!-- Date-Grouped Portrait AnimeCard Grid -->
                        <div v-else class="space-y-7">
                            <div v-for="(items, dateLabel) in groupedDemoHistory" :key="dateLabel">
                                <div class="mb-3.5 flex items-center gap-3">
                                    <h5 class="text-base font-semibold text-gray-900 dark:text-gray-100">{{ dateLabel }}</h5>
                                    <div class="h-px flex-1 bg-black/10 dark:bg-white/10" />
                                </div>

                                <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
                                    <article
                                        v-for="item in items"
                                        :key="item.refId"
                                        class="history-poster-card group relative cursor-pointer overflow-hidden rounded-xl bg-black/[0.02] ring-1 transition-all duration-300 dark:bg-white/5"
                                        :class="
                                            historyEditMode && historySelectedIds.has(item.refId)
                                                ? 'ring-2 ring-gray-900 dark:ring-white'
                                                : 'ring-black/5 hover:ring-black/10 hover:shadow-xl hover:shadow-black/10 dark:ring-white/10 dark:hover:ring-white/20 dark:hover:shadow-black/60'
                                        "
                                        @click="toggleHistorySelect(item.refId)"
                                    >
                                        <!-- Edit mode checkbox -->
                                        <div
                                            v-if="historyEditMode"
                                            class="pointer-events-none absolute left-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-white/90 shadow-md backdrop-blur-sm dark:bg-gray-950/90"
                                        >
                                            <span
                                                class="material-symbols-rounded text-lg"
                                                :class="historySelectedIds.has(item.refId) ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400'"
                                            >
                                                {{ historySelectedIds.has(item.refId) ? 'check_box' : 'check_box_outline_blank' }}
                                            </span>
                                        </div>

                                        <!-- Portrait 2:3 Poster + Year Badge + Progress Bar + Hover Play -->
                                        <AppImage
                                            :src="item.image"
                                            :alt="item.title"
                                            class="aspect-[2/3] rounded-t-xl"
                                            img-class="h-full w-full object-cover"
                                        >
                                            <div class="absolute inset-0 bg-black/0 transition-colors duration-300 group-hover:bg-black/10" />
                                            <div v-if="item.year" class="absolute right-2 top-2">
                                                <span class="rounded-full border border-white/10 bg-black/70 px-2.5 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-sm">
                                                    {{ item.year }}
                                                </span>
                                            </div>
                                            <div class="absolute inset-x-0 bottom-0 h-1 bg-black/40">
                                                <div class="h-full bg-white" :style="{ width: `${item.progress_percentage}%` }" />
                                            </div>
                                            <div class="absolute bottom-2 right-2 translate-y-1 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                                                <div class="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-lg ring-1 ring-black/5 dark:bg-gray-950/95 dark:ring-white/10">
                                                    <span class="material-symbols-rounded text-lg text-gray-900 dark:text-gray-100">play_arrow</span>
                                                </div>
                                            </div>
                                        </AppImage>

                                        <!-- Info Container -->
                                        <div class="space-y-1.5 p-3">
                                            <h6 class="line-clamp-1 text-sm font-semibold leading-snug text-gray-900 dark:text-gray-100">
                                                {{ item.title }}
                                            </h6>
                                            <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                                                <span class="icon-label gap-1">
                                                    <span class="material-symbols-rounded text-sm">movie</span>
                                                    <span>{{ item.episodes }}</span>
                                                </span>
                                            </div>
                                        </div>
                                    </article>
                                </div>
                            </div>
                        </div>
                    </div>
                    <p v-else class="preview-empty">暫無預覽資料</p>
                </div>

                <!-- Social / Friends (matches latest FriendsPage & FriendListPanel UI) -->
                <div v-else key="social" class="preview-pane preview-pane-light">
                    <div v-if="loading" class="preview-skeleton">
                        <div class="skeleton-social" />
                    </div>
                    <div v-else-if="demoFriends.length" class="space-y-6">
                        <!-- Header -->
                        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <h4 class="text-xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-2xl">
                                    好友動態
                                </h4>
                                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                                    即時查看好友正在追的動畫與上線狀態
                                </p>
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-400">
                                    <span class="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                                    {{ socialStats.online }} 在線
                                </span>
                                <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-400/25 dark:bg-[#FEF08A]/10 dark:text-[#FEF08A] dark:ring-[#FEF08A]/20">
                                    <span class="material-symbols-rounded text-sm" aria-hidden="true">play_circle</span>
                                    {{ socialStats.watching }} 正在觀看
                                </span>
                            </div>
                        </div>

                        <!-- Filter Chips -->
                        <div class="flex flex-wrap gap-2">
                            <AppChip icon="group" :active="socialTab === 'all'" @click="socialTab = 'all'">
                                我的好友
                                <span class="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none dark:bg-white/15">{{ socialStats.total }}</span>
                            </AppChip>
                            <AppChip icon="play_circle" :active="socialTab === 'watching'" @click="socialTab = 'watching'">
                                正在觀看
                                <span class="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none dark:bg-white/15">{{ socialStats.watching }}</span>
                            </AppChip>
                            <AppChip icon="radio_button_checked" :active="socialTab === 'online'" @click="socialTab = 'online'">
                                在線中
                            </AppChip>
                            <AppChip icon="person_add" :active="socialTab === 'requests'" @click="socialTab = 'requests'">
                                好友請求
                                <span
                                    v-if="socialStats.requests > 0"
                                    class="ml-1 rounded-full bg-blue-500 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none text-white"
                                >{{ socialStats.requests }}</span>
                            </AppChip>
                        </div>

                        <!-- Friend Requests View -->
                        <div v-if="socialTab === 'requests'" class="space-y-3">
                            <div v-if="!demoRequests.length" class="empty-state py-12">
                                <span class="material-symbols-rounded mb-2 text-4xl text-gray-400 opacity-60 dark:text-gray-500">inbox</span>
                                <p class="text-sm font-medium text-gray-600 dark:text-gray-400">沒有待處理的好友請求</p>
                            </div>
                            <div v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div
                                    v-for="req in demoRequests"
                                    :key="req.id"
                                    class="flex items-center gap-3.5 rounded-2xl bg-black/[0.02] p-4 ring-1 ring-black/5 dark:bg-white/[0.04] dark:ring-white/10"
                                >
                                    <div class="social-avatar social-avatar-online social-avatar-tint-4 shrink-0">
                                        <span class="social-avatar-logo" aria-hidden="true" />
                                    </div>
                                    <div class="min-w-0 flex-1">
                                        <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">{{ req.name }}</p>
                                        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ req.mutual }} 位共同好友</p>
                                    </div>
                                    <div class="flex shrink-0 items-center gap-1.5">
                                        <AppChip size="sm" variant="solid" @click="acceptDemoRequest(req)">接受</AppChip>
                                        <AppChip size="sm" variant="ghost" @click="rejectDemoRequest(req.id)">拒絕</AppChip>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Friends Status Sections -->
                        <div v-else class="space-y-6">
                            <!-- Watching Now (2-column cards with anime artwork + cover preview) -->
                            <section v-if="demoWatchingFriends.length" class="space-y-3">
                                <div class="flex items-center gap-3">
                                    <h5 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        正在觀看 — {{ demoWatchingFriends.length }}
                                    </h5>
                                    <div class="h-px flex-1 bg-black/10 dark:bg-white/10" />
                                </div>

                                <div class="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                                    <article
                                        v-for="friend in demoWatchingFriends"
                                        :key="friend.id"
                                        class="group relative overflow-hidden rounded-2xl bg-white p-4 ring-1 ring-black/5 transition-all duration-300 hover:shadow-lg dark:bg-white/[0.04] dark:ring-white/10 dark:hover:ring-white/20"
                                    >
                                        <!-- Soft anime backdrop fading left-to-right -->
                                        <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                                            <AppImage
                                                :src="friend.anime.banner || friend.anime.image"
                                                alt=""
                                                class="absolute inset-0 opacity-30 transition-transform duration-700 group-hover:scale-105 dark:opacity-35"
                                                img-class="object-cover object-center"
                                            />
                                            <div class="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/45 dark:from-[#121214] dark:via-[#121214]/88 dark:to-[#121214]/40" />
                                        </div>

                                        <div class="relative z-10 flex items-center gap-3.5">
                                            <div
                                                class="social-avatar social-avatar-watching shrink-0"
                                                :class="`social-avatar-tint-${((friend.id - 1) % 4) + 1}`"
                                            >
                                                <span class="social-avatar-logo" aria-hidden="true" />
                                                <span class="social-status-dot social-dot-watching" />
                                            </div>

                                            <div class="min-w-0 flex-1">
                                                <div class="flex items-center gap-2">
                                                    <p class="truncate text-sm font-bold text-gray-950 dark:text-white">
                                                        {{ friend.name }}
                                                    </p>
                                                    <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700 dark:text-emerald-300">
                                                        觀看中
                                                    </span>
                                                </div>
                                                <p class="mt-1 truncate text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                    {{ friend.anime.title }}
                                                </p>
                                                <p class="mt-0.5 inline-flex items-center gap-1 text-[0.7rem] text-gray-500 dark:text-gray-400">
                                                    <span class="material-symbols-rounded text-xs text-emerald-500" aria-hidden="true">play_circle</span>
                                                    第 {{ friend.episode }} 集
                                                </p>
                                            </div>

                                            <!-- Crisp mini anime poster -->
                                            <AppImage
                                                :src="friend.anime.image"
                                                :alt="friend.anime.title"
                                                class="h-14 w-10 shrink-0 rounded-lg shadow-md ring-1 ring-black/10 dark:ring-white/15"
                                                img-class="h-full w-full object-cover"
                                            />
                                        </div>
                                    </article>
                                </div>
                            </section>

                            <!-- Online / Idle / Offline (clean 2-column grid matching FriendsPage) -->
                            <section v-if="demoOtherFriends.length" class="space-y-3">
                                <div class="flex items-center gap-3">
                                    <h5 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                        線上與其他 — {{ demoOtherFriends.length }}
                                    </h5>
                                    <div class="h-px flex-1 bg-black/10 dark:bg-white/10" />
                                </div>

                                <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    <article
                                        v-for="friend in demoOtherFriends"
                                        :key="friend.id"
                                        class="flex items-center gap-3.5 rounded-2xl bg-black/[0.02] p-4 ring-1 ring-black/5 transition-colors hover:bg-black/[0.04] dark:bg-white/[0.04] dark:ring-white/10 dark:hover:bg-white/[0.07]"
                                        :class="friend.status === 'offline' ? 'opacity-70' : ''"
                                    >
                                        <div
                                            class="social-avatar shrink-0"
                                            :class="[
                                                `social-avatar-${friend.status}`,
                                                `social-avatar-tint-${((friend.id - 1) % 4) + 1}`,
                                            ]"
                                        >
                                            <span class="social-avatar-logo" aria-hidden="true" />
                                            <span class="social-status-dot" :class="`social-dot-${friend.status}`" />
                                        </div>

                                        <div class="min-w-0 flex-1">
                                            <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">
                                                {{ friend.name }}
                                            </p>
                                            <p class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                                                {{ friend.note }}
                                            </p>
                                        </div>

                                        <span class="material-symbols-rounded text-lg text-gray-400 dark:text-gray-500" aria-hidden="true">more_vert</span>
                                    </article>
                                </div>
                            </section>
                        </div>
                    </div>
                    <p v-else class="preview-empty">暫無預覽資料</p>
                </div>
            </Transition>
        </div>
    </div>
</template>

<style scoped src="../styles/WelcomeAppPreviewGrid.css"></style>
