<script setup>
import ProfileBarChart from './ProfileBarChart.vue'
import ProfilePillTabs from './ProfilePillTabs.vue'
import ProfileRankBars from './ProfileRankBars.vue'

const appConfig = useAppConfig()
const user = useSupabaseUser()
const { userId, whenUserReady } = useAuthUserId()

const MONTHLY_OPTIONS = [
    { value: 'monthly', label: '單月觀看' },
    { value: 'cumulative', label: '累積成長' },
]
const PERIOD_OPTIONS = [
    { value: 'week', label: '近 7 天' },
    { value: 'month', label: '近 30 天' },
    { value: 'year', label: '近 12 月' },
]
const HEATMAP_TONES = [
    'bg-black/[0.045] dark:bg-white/[0.05]',
    'bg-gray-900/20 dark:bg-white/20',
    'bg-gray-900/45 dark:bg-white/40',
    'bg-gray-900/70 dark:bg-white/70',
    'bg-gray-950 dark:bg-white',
]
const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日']

const emptyChartData = (period = 'month') => ({
    timeSpent: { labels: [], values: [] },
    genreDistribution: [],
    topAnimeByTime: [],
    topStudios: [],
    period,
})

const loading = ref(true)
const loadError = ref(false)
const analytics = ref(null)
const monthlyMode = ref('monthly')
const statsPeriod = ref('month')
const chartData = ref(emptyChartData('month'))
const chartLoading = ref(false)
const activeHeatmapIndex = ref(null)

const displayName = computed(() => user.value?.user_metadata?.name || user.value?.user_metadata?.full_name || '使用者')
const email = computed(() => user.value?.email || '')
const avatarUrl = computed(() => user.value?.user_metadata?.avatar_url || user.value?.user_metadata?.picture || '')
const heroBackdrop = computed(() => analytics.value?.topAnimeByTime?.[0]?.anime_image || '')

const sumValues = (arr) => (arr || []).reduce((acc, v) => acc + (v || 0), 0)

/** Human watch-time label (not m:ss — that is shared formatDuration). */
function formatWatchLabel(seconds) {
    if (!seconds || seconds < 60) return `${Math.round(seconds || 0)} 秒`
    const m = Math.floor(seconds / 60)
    const h = Math.floor(m / 60)
    const mins = m % 60
    if (h > 0) return mins > 0 ? `${h} 小時 ${mins} 分鐘` : `${h} 小時`
    return `${mins} 分鐘`
}

const totalWatchParts = computed(() => {
    const seconds = analytics.value?.summary?.totalWatchSeconds || 0
    if (!seconds || seconds < 60) return { primary: `${Math.round(seconds)}`, unit: '秒', sub: '' }
    const m = Math.floor(seconds / 60)
    const h = Math.floor(m / 60)
    const mins = m % 60
    if (h > 0) return { primary: h.toLocaleString(), unit: '小時', sub: mins > 0 ? `${mins} 分鐘` : '' }
    return { primary: `${mins}`, unit: '分鐘', sub: '' }
})

const avgProgressRing = computed(() => {
    const pct = Math.min(100, Math.max(0, Number(analytics.value?.summary?.averageProgressPercent) || 0))
    const circumference = 2 * Math.PI * 16
    return { pct, circumference, offset: circumference * (1 - pct / 100) }
})

const activeMonthlyValues = computed(() => {
    const vals = analytics.value?.monthlyWatch?.values || []
    if (monthlyMode.value !== 'cumulative') return vals
    let sum = 0
    return vals.map((v) => (sum += v || 0))
})

const monthlyTotalSeconds = computed(() => sumValues(analytics.value?.monthlyWatch?.values))
const periodTotalSeconds = computed(() => sumValues(chartData.value?.timeSpent?.values))

const activeHeatmapDays = computed(() =>
    (analytics.value?.heatmap42?.values || []).filter((v) => (v || 0) > 0).length,
)

const activeHeatmapInfo = computed(() => {
    const idx = activeHeatmapIndex.value
    const h = analytics.value?.heatmap42
    if (idx === null || !h?.labels?.[idx]) return null
    return { date: h.labels[idx], label: formatWatchLabel(h.values[idx] || 0) }
})

function heatmapTileClass(val, peak) {
    if (!val || val <= 0 || !peak) return HEATMAP_TONES[0]
    return HEATMAP_TONES[Math.min(4, Math.floor((val / peak) * 4) + 1)]
}

function toRankBarItems(list, getValue, formatText, { includeShare = false } = {}) {
    if (!list?.length) return []
    const values = list.map((item) => getValue(item) || 0)
    const max = Math.max(1, ...values)
    const total = Math.max(1, sumValues(values))
    return list.map((item, i) => ({
        label: item.label,
        valueText: formatText(values[i], total),
        metaText: includeShare ? `${Math.round((values[i] / total) * 100)}%` : '',
        ratio: values[i] / max,
    }))
}

const tagRankItems = computed(() =>
    toRankBarItems(analytics.value?.topTagsByTime, (x) => x.seconds, formatWatchLabel, { includeShare: true }),
)
const studioRankItems = computed(() =>
    toRankBarItems(analytics.value?.topStudios, (x) => x.seconds, formatWatchLabel),
)
const periodGenreItems = computed(() =>
    toRankBarItems(chartData.value.genreDistribution.slice(0, 5), (x) => x.value, (v, total) => `${Math.round((v / total) * 100)}%`),
)
const periodStudioItems = computed(() =>
    toRankBarItems(chartData.value.topStudios.slice(0, 5), (x) => x.seconds, formatWatchLabel),
)

const behaviorCharts = computed(() => {
    const a = analytics.value
    if (!a) return []
    return [
        {
            id: 'hour',
            title: '追番時段',
            subtitle: '24 小時累積觀看分布',
            badge: a.summary.peakHourLabel ? `最常 ${a.summary.peakHourLabel}` : '',
            badgeSolid: true,
            labels: a.watchByHour.labels,
            values: a.watchByHour.values,
            formatValue: formatWatchLabel,
            formatAxis: (l) => `${Number(l.slice(0, 2))}時`,
            sparseAxis: true,
            ariaLabel: '24 小時觀看時段分布',
        },
        {
            id: 'weekday',
            title: '週間節奏',
            subtitle: '星期一至星期日累積時數',
            badge: a.summary.favoriteWeekdayLabel ? `最愛 ${a.summary.favoriteWeekdayLabel}` : '',
            badgeSolid: true,
            labels: a.watchByWeekday.labels,
            values: a.watchByWeekday.values,
            formatValue: formatWatchLabel,
            formatAxis: (l) => l.replace('週', ''),
            ariaLabel: '每週各日觀看時數分布',
        },
        {
            id: 'progress',
            title: '單集完成度分布',
            subtitle: '各播放進度區間的集數筆數',
            badge: `集均 ${a.summary.averageProgressPercent}%`,
            labels: a.progressHistogram.labels,
            values: a.progressHistogram.values,
            formatValue: (v) => `${v} 集`,
            ariaLabel: '播放完成度分布',
        },
        {
            id: 'episodes',
            title: '集數區間偏好',
            subtitle: '各集數範圍花費的觀看時間',
            badge: `深度觀看 ${a.summary.deepWatchedAnimeCount} / ${a.summary.uniqueAnimeCount} 部`,
            labels: a.episodeBuckets.labels,
            values: a.episodeBuckets.values,
            formatValue: formatWatchLabel,
            formatLabel: (l) => `第 ${l} 集`,
            formatAxis: (l) => `第${l}集`,
            ariaLabel: '集數區間觀看時間分布',
        },
    ]
})

async function fetchAnalytics() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    analytics.value = await $fetch('/api/profile/analytics', { query: { tz } })
}

async function fetchChartData() {
    chartLoading.value = true
    try {
        const data = await $fetch('/api/profile/stats', { query: { period: statsPeriod.value } })
        chartData.value = { ...emptyChartData(statsPeriod.value), ...data }
    } catch (err) {
        console.error('Failed to fetch chart data:', err)
        chartData.value = emptyChartData(statsPeriod.value)
    } finally {
        chartLoading.value = false
    }
}

async function loadAll() {
    loading.value = true
    loadError.value = false
    try {
        await useSupabaseClient().auth.getSession().catch(() => null)
        await fetchAnalytics()
        await fetchChartData()
    } catch (e) {
        console.error(e)
        loadError.value = true
    } finally {
        loading.value = false
    }
}

// Auth ready after hard reload — ensure session is fresh, then load sequentially
// so parallel /api/profile/* calls never race on a single-use refresh token.
whenUserReady(loadAll)

watch(statsPeriod, () => {
    if (userId.value) fetchChartData()
})

useHead({ title: `個人資料 | ${appConfig.siteName}` })
</script>

<template>
    <div class="mx-auto max-w-7xl px-3 py-6 sm:px-4 sm:py-8 md:px-6">
        <!-- Loading Skeleton -->
        <div v-if="loading" class="space-y-6 animate-pulse">
            <div class="h-44 rounded-3xl bg-black/[0.04] dark:bg-white/[0.05]" />
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
                <div v-for="n in 5" :key="n" class="h-28 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05]" :class="n === 1 && 'col-span-2 sm:col-span-1'" />
            </div>
            <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div class="h-72 rounded-3xl bg-black/[0.04] dark:bg-white/[0.05] lg:col-span-7" />
                <div class="h-72 rounded-3xl bg-black/[0.04] dark:bg-white/[0.05] lg:col-span-5" />
            </div>
        </div>

        <!-- Error State -->
        <div v-else-if="loadError || !analytics" class="profile-card flex flex-col items-center justify-center px-6 py-20 text-center">
            <span class="material-symbols-rounded mb-3 text-4xl text-gray-400 dark:text-gray-500" aria-hidden="true">error_outline</span>
            <p class="text-base font-semibold text-gray-900 dark:text-white">無法載入個人統計資料</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">請稍後再試或重新整理頁面</p>
            <button
                type="button"
                class="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gray-950 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-gray-950"
                @click="loadAll"
            >
                <span class="material-symbols-rounded text-base" aria-hidden="true">refresh</span>
                重新載入
            </button>
        </div>

        <!-- Main Dashboard -->
        <div v-else class="space-y-6 sm:space-y-8">
            <!-- ── 1. HERO PROFILE CARD ── -->
            <section class="profile-card relative overflow-hidden p-5 sm:p-7">
                <div v-if="heroBackdrop" class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                    <AppImage
                        :src="heroBackdrop"
                        alt=""
                        class="absolute inset-0 h-full w-full scale-110 opacity-20 blur-2xl dark:opacity-25"
                        img-class="h-full w-full object-cover object-center"
                        :placeholder="false"
                        :reveal="false"
                    />
                    <div class="absolute inset-0 bg-gradient-to-r from-[#FAFAF8]/95 via-[#FAFAF8]/85 to-[#FAFAF8]/70 dark:from-[#141416]/95 dark:via-[#141416]/85 dark:to-[#141416]/70" />
                </div>
                <div
                    v-else
                    class="pointer-events-none absolute inset-0 bg-gradient-to-br from-black/[0.03] via-transparent to-transparent dark:from-white/[0.05]"
                    aria-hidden="true"
                />

                <div class="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div class="flex min-w-0 items-start gap-4 sm:items-center sm:gap-5">
                        <UserAvatar
                            :src="avatarUrl"
                            :name="displayName"
                            :max-initials="2"
                            rounded="rounded-2xl"
                            class="size-16 shrink-0 text-lg sm:size-20 sm:text-xl"
                            img-class="object-cover"
                        />
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-2">
                                <h1 class="truncate text-2xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-3xl">
                                    {{ displayName }}
                                </h1>
                                <span
                                    v-if="analytics.summary.currentStreakDays > 0"
                                    class="inline-flex items-center gap-1 rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-semibold text-gray-900 ring-1 ring-black/10 dark:bg-white/15 dark:text-white dark:ring-white/20"
                                >
                                    <span class="material-symbols-rounded text-sm" aria-hidden="true">local_fire_department</span>
                                    連續 {{ analytics.summary.currentStreakDays }} 天
                                </span>
                            </div>

                            <p v-if="email" class="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">{{ email }}</p>

                            <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                                <span v-if="analytics.summary.firstWatchAt" class="inline-flex items-center gap-1">
                                    <span class="material-symbols-rounded text-sm opacity-75" aria-hidden="true">flag</span>
                                    最早紀錄 {{ formatDate(analytics.summary.firstWatchAt) }}
                                </span>
                                <span v-if="analytics.summary.lastWatchAt" class="inline-flex items-center gap-1">
                                    <span class="material-symbols-rounded text-sm opacity-75" aria-hidden="true">schedule</span>
                                    最近觀看 {{ formatDate(analytics.summary.lastWatchAt) }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <NuxtLink
                        to="/settings"
                        class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gray-950 px-5 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-100 sm:w-auto sm:text-sm"
                    >
                        <span class="material-symbols-rounded text-base" aria-hidden="true">settings</span>
                        帳號設定
                    </NuxtLink>
                </div>
            </section>

            <!-- ── 2. KEY METRICS STRIP ── -->
            <section class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4" aria-label="核心觀看數據">
                <div class="col-span-2 flex flex-col justify-between rounded-2xl bg-gray-950 p-4 text-white shadow-sm dark:bg-white dark:text-gray-950 sm:col-span-1 sm:p-5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-semibold text-white/70 dark:text-gray-950/65">累積觀看時間</span>
                        <span class="material-symbols-rounded text-lg text-white/70 dark:text-gray-950/65" aria-hidden="true">hourglass_top</span>
                    </div>
                    <div class="mt-3">
                        <p class="flex items-baseline gap-1.5">
                            <span class="text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{{ totalWatchParts.primary }}</span>
                            <span class="text-xs font-bold text-white/80 dark:text-gray-950/80">{{ totalWatchParts.unit }}</span>
                            <span v-if="totalWatchParts.sub" class="text-xs font-semibold text-white/65 dark:text-gray-950/60">{{ totalWatchParts.sub }}</span>
                        </p>
                        <p class="mt-1 text-[0.6875rem] font-medium text-white/60 dark:text-gray-950/60">近 12 個月累積</p>
                    </div>
                </div>

                <div class="profile-subcard flex flex-col justify-between p-4 sm:p-5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">觀看集數</span>
                        <span class="material-symbols-rounded text-lg text-gray-400 dark:text-gray-500" aria-hidden="true">subscriptions</span>
                    </div>
                    <div class="mt-3">
                        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-gray-950 dark:text-white sm:text-3xl">
                            {{ analytics.summary.episodeRows.toLocaleString() }}
                        </p>
                        <p class="mt-1 text-[0.6875rem] text-gray-400 dark:text-gray-500">集播放紀錄</p>
                    </div>
                </div>

                <div class="profile-subcard flex flex-col justify-between p-4 sm:p-5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">追番作品</span>
                        <span class="material-symbols-rounded text-lg text-gray-400 dark:text-gray-500" aria-hidden="true">movie</span>
                    </div>
                    <div class="mt-3">
                        <p class="flex items-baseline gap-1">
                            <span class="text-2xl font-extrabold tracking-tight tabular-nums text-gray-950 dark:text-white sm:text-3xl">
                                {{ analytics.summary.uniqueAnimeCount }}
                            </span>
                            <span class="text-xs text-gray-500 dark:text-gray-400">部</span>
                        </p>
                        <p class="mt-1 text-[0.6875rem] text-gray-400 dark:text-gray-500">
                            {{ analytics.summary.deepWatchedAnimeCount }} 部曾看到結尾 (≥95%)
                        </p>
                    </div>
                </div>

                <div class="profile-subcard flex flex-col justify-between p-4 sm:p-5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">集均完成度</span>
                        <svg class="size-8 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                            <circle cx="20" cy="20" r="16" fill="none" stroke-width="4" class="stroke-black/10 dark:stroke-white/10" />
                            <circle
                                cx="20"
                                cy="20"
                                r="16"
                                fill="none"
                                stroke-width="4"
                                stroke-linecap="round"
                                class="stroke-gray-950 transition-all duration-500 dark:stroke-white"
                                :stroke-dasharray="avgProgressRing.circumference"
                                :stroke-dashoffset="avgProgressRing.offset"
                            />
                        </svg>
                    </div>
                    <div class="mt-2">
                        <p class="text-2xl font-extrabold tracking-tight tabular-nums text-gray-950 dark:text-white sm:text-3xl">
                            {{ avgProgressRing.pct }}<span class="text-base font-bold text-gray-400">%</span>
                        </p>
                        <p class="mt-1 text-[0.6875rem] text-gray-400 dark:text-gray-500">平均每集進度</p>
                    </div>
                </div>

                <div class="profile-subcard flex flex-col justify-between p-4 sm:p-5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">最長連續</span>
                        <span class="material-symbols-rounded text-lg text-gray-900 dark:text-white" aria-hidden="true">local_fire_department</span>
                    </div>
                    <div class="mt-3">
                        <p class="flex items-baseline gap-1">
                            <span class="text-2xl font-extrabold tracking-tight tabular-nums text-gray-950 dark:text-white sm:text-3xl">
                                {{ analytics.summary.longestStreakDays }}
                            </span>
                            <span class="text-xs text-gray-500 dark:text-gray-400">天</span>
                        </p>
                        <p class="mt-1 text-[0.6875rem] text-gray-400 dark:text-gray-500">
                            目前連續 {{ analytics.summary.currentStreakDays }} 天
                        </p>
                    </div>
                </div>
            </section>

            <!-- ── 3. ACTIVITY & HEATMAP ROW ── -->
            <section class="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div class="profile-card p-5 sm:p-6 lg:col-span-7">
                    <div class="mb-5 flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 class="text-lg font-bold tracking-tight text-gray-950 dark:text-white sm:text-xl">近 12 個月觀看趨勢</h2>
                            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                                {{ monthlyMode === 'cumulative' ? '近一年累積觀看時間成長曲線' : '每月總觀看時數，高亮標示高峰月份' }}
                            </p>
                        </div>
                        <ProfilePillTabs v-model="monthlyMode" :options="MONTHLY_OPTIONS" aria-label="月度圖表模式" />
                    </div>

                    <ProfileBarChart
                        :labels="analytics.monthlyWatch.labels"
                        :values="activeMonthlyValues"
                        :format-value="formatWatchLabel"
                        :format-label="(l) => (monthlyMode === 'cumulative' ? `累積至 ${l}` : l)"
                        :format-axis="(l) => `${Number(l.slice(5))}月`"
                        :height="168"
                        :highlight-peak="monthlyMode === 'monthly'"
                        aria-label="近 12 個月觀看時間長條圖"
                    >
                        <template #hint>
                            <span class="text-gray-400 dark:text-gray-500">12 個月合計</span>
                            <span class="font-semibold tabular-nums text-gray-700 dark:text-gray-200">
                                {{ formatWatchLabel(monthlyTotalSeconds) }}
                            </span>
                        </template>
                    </ProfileBarChart>
                </div>

                <div class="profile-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
                    <div>
                        <div class="mb-4 flex items-start justify-between gap-3">
                            <div>
                                <h2 class="text-lg font-bold tracking-tight text-gray-950 dark:text-white sm:text-xl">近 42 天活躍熱圖</h2>
                                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                                    活躍 <strong class="font-semibold text-gray-900 dark:text-white">{{ activeHeatmapDays }}</strong> / 42 天
                                </p>
                            </div>
                            <span class="rounded-full bg-black/[0.04] px-2.5 py-1 text-[0.6875rem] font-medium tabular-nums text-gray-600 dark:bg-white/[0.07] dark:text-gray-300">
                                {{ activeHeatmapInfo ? `${activeHeatmapInfo.date} · ${activeHeatmapInfo.label}` : '點擊格子查看當日' }}
                            </span>
                        </div>

                        <div class="mb-1.5 grid grid-cols-7 gap-1.5 text-center">
                            <span v-for="d in WEEKDAY_HEADERS" :key="d" class="text-[0.6875rem] font-medium text-gray-400 dark:text-gray-500">{{ d }}</span>
                        </div>

                        <div class="grid grid-cols-7 gap-1.5" @mouseleave="activeHeatmapIndex = null">
                            <button
                                v-for="(val, i) in analytics.heatmap42.values"
                                :key="i"
                                type="button"
                                class="aspect-square rounded-md transition-transform duration-150 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-gray-950 dark:focus:ring-white"
                                :class="[
                                    heatmapTileClass(val, analytics.heatmap42.peak),
                                    activeHeatmapIndex === i && 'ring-2 ring-gray-950 dark:ring-white',
                                ]"
                                :title="`${analytics.heatmap42.labels[i]}：${formatWatchLabel(val || 0)}`"
                                @mouseenter="activeHeatmapIndex = i"
                                @click="activeHeatmapIndex = activeHeatmapIndex === i ? null : i"
                            />
                        </div>
                    </div>

                    <div class="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs text-gray-400 dark:border-white/[0.06] dark:text-gray-500">
                        <span>每日觀看強度</span>
                        <div class="flex items-center gap-1.5">
                            <span>少</span>
                            <span v-for="(tone, idx) in HEATMAP_TONES" :key="idx" class="size-3 rounded" :class="tone" />
                            <span>多</span>
                        </div>
                    </div>
                </div>
            </section>

            <!-- ── 4. ALL-TIME TASTE DNA ── -->
            <section class="profile-card space-y-7 p-5 sm:p-6">
                <div class="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h2 class="text-lg font-bold tracking-tight text-gray-950 dark:text-white sm:text-xl">全時期追番基因</h2>
                        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">近 12 個月累積最愛的作品、標籤與製作公司</p>
                    </div>
                    <span class="text-xs text-gray-400 dark:text-gray-500">
                        共 {{ analytics.summary.uniqueAnimeCount }} 部作品 · 深度觀看 {{ analytics.summary.deepWatchedAnimeCount }} 部
                    </span>
                </div>

                <div>
                    <h3 class="mb-3.5 text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">累積觀看時間最多</h3>
                    <div
                        v-if="analytics.topAnimeByTime.length"
                        class="scrollbar-none -mx-5 flex items-start gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-3.5 sm:overflow-visible sm:px-0 lg:grid-cols-8"
                    >
                        <NuxtLink
                            v-for="(a, idx) in analytics.topAnimeByTime"
                            :key="a.anime_ref_id"
                            :to="`/anime/${a.anime_ref_id}`"
                            class="group relative block aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-2xl bg-black/[0.04] ring-1 ring-black/[0.07] transition-all duration-300 hover:shadow-lg hover:shadow-black/15 hover:ring-black/20 dark:bg-white/[0.04] dark:ring-white/10 dark:hover:shadow-black/60 dark:hover:ring-white/25 sm:w-full"
                        >
                            <AppImage :src="a.anime_image" :alt="a.anime_title" class="h-full w-full" img-class="h-full w-full object-cover">
                                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                                <span
                                    class="absolute left-2 top-2 inline-flex size-6 items-center justify-center rounded-full text-[0.6875rem] font-extrabold shadow-sm backdrop-blur-sm"
                                    :class="idx === 0 ? 'bg-white text-gray-950' : 'bg-black/65 text-white ring-1 ring-white/15'"
                                >{{ idx + 1 }}</span>
                                <div class="absolute inset-x-0 bottom-0 p-2.5">
                                    <p class="line-clamp-2 text-xs font-bold leading-snug text-white">{{ a.anime_title }}</p>
                                    <p class="mt-1 text-[0.6875rem] font-medium tabular-nums text-white/80">{{ formatWatchLabel(a.seconds) }}</p>
                                </div>
                            </AppImage>
                        </NuxtLink>
                    </div>
                    <p v-else class="text-sm text-gray-500 dark:text-gray-400">尚無足夠觀看紀錄</p>
                </div>

                <div class="grid grid-cols-1 gap-7 border-t border-black/[0.06] pt-6 dark:border-white/[0.06] lg:grid-cols-2 lg:gap-10">
                    <ProfileRankBars title="偏好標籤" subtitle="依作品標籤均分時數" :items="tagRankItems" numbered empty-text="尚無標籤資料" />
                    <ProfileRankBars title="常看製作公司" subtitle="累積觀看時數" :items="studioRankItems" numbered empty-text="尚無製作公司資料" />
                </div>
            </section>

            <!-- ── 5. PERIOD EXPLORER ── -->
            <section class="profile-card p-5 sm:p-6">
                <div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 class="text-lg font-bold tracking-tight text-gray-950 dark:text-white sm:text-xl">區間趨勢探索</h2>
                        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">切換時間範圍查看短期觀看變化</p>
                    </div>
                    <ProfilePillTabs v-model="statsPeriod" :options="PERIOD_OPTIONS" aria-label="統計時間區間" class="self-start sm:self-auto" />
                </div>

                <div class="space-y-7 transition-opacity duration-200" :class="chartLoading && 'pointer-events-none opacity-50'">
                    <ProfileBarChart
                        :labels="chartData.timeSpent.labels"
                        :values="chartData.timeSpent.values"
                        :format-value="formatWatchLabel"
                        :format-axis="(l) => (statsPeriod === 'year' ? `${Number(l.slice(5))}月` : l)"
                        :height="148"
                        empty-text="此區間尚無觀看紀錄"
                        aria-label="區間內觀看時間長條圖"
                    >
                        <template #hint>
                            <span class="text-gray-400 dark:text-gray-500">期間合計</span>
                            <span class="font-semibold tabular-nums text-gray-700 dark:text-gray-200">
                                {{ formatWatchLabel(periodTotalSeconds) }}
                            </span>
                        </template>
                    </ProfileBarChart>

                    <div class="grid grid-cols-1 gap-6 border-t border-black/[0.06] pt-6 dark:border-white/[0.06] lg:grid-cols-12">
                        <div class="lg:col-span-5">
                            <h3 class="mb-3.5 text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">區間觀看最多</h3>
                            <ul v-if="chartData.topAnimeByTime.length" class="space-y-2.5">
                                <li v-for="(a, idx) in chartData.topAnimeByTime.slice(0, 5)" :key="`${a.anime_ref_id}-${idx}`">
                                    <NuxtLink
                                        :to="`/anime/${a.anime_ref_id}`"
                                        class="group -mx-1.5 flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                                    >
                                        <span
                                            class="w-5 text-center text-xs font-extrabold tabular-nums"
                                            :class="idx === 0 ? 'text-gray-950 dark:text-white' : 'text-gray-400'"
                                        >{{ idx + 1 }}</span>
                                        <AppImage
                                            :src="a.anime_image"
                                            :alt="a.anime_title"
                                            class="aspect-[2/3] h-[3.75rem] w-10 shrink-0 rounded-lg dark:bg-white/10"
                                            img-class="h-full w-full object-cover"
                                            icon-class="text-base"
                                        />
                                        <div class="min-w-0 flex-1">
                                            <p class="truncate text-sm font-semibold text-gray-900 group-hover:underline dark:text-gray-100">{{ a.anime_title }}</p>
                                            <p class="text-xs tabular-nums text-gray-500 dark:text-gray-400">{{ formatWatchLabel(a.seconds) }}</p>
                                        </div>
                                    </NuxtLink>
                                </li>
                            </ul>
                            <p v-else class="text-sm text-gray-500 dark:text-gray-400">此區間尚無紀錄</p>
                        </div>

                        <ProfileRankBars title="區間標籤分布" :items="periodGenreItems" empty-text="此區間尚無標籤" class="lg:col-span-3" />
                        <ProfileRankBars title="區間製作公司" :items="periodStudioItems" empty-text="此區間尚無公司資料" class="lg:col-span-4" />
                    </div>
                </div>
            </section>

            <!-- ── 6. VIEWING RHYTHM & BEHAVIOR ── -->
            <section class="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-label="觀看習慣與行為分析">
                <div v-for="chart in behaviorCharts" :key="chart.id" class="profile-card p-5 sm:p-6">
                    <div class="mb-4 flex items-start justify-between gap-3">
                        <div>
                            <h2 class="text-base font-bold text-gray-950 dark:text-white sm:text-lg">{{ chart.title }}</h2>
                            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ chart.subtitle }}</p>
                        </div>
                        <span
                            v-if="chart.badge"
                            class="rounded-full px-3 py-1 text-xs tabular-nums"
                            :class="
                                chart.badgeSolid
                                    ? 'bg-gray-950 font-semibold text-white dark:bg-white dark:text-gray-950'
                                    : 'bg-black/[0.04] font-medium text-gray-600 dark:bg-white/[0.07] dark:text-gray-300'
                            "
                        >{{ chart.badge }}</span>
                    </div>
                    <ProfileBarChart
                        :labels="chart.labels"
                        :values="chart.values"
                        :format-value="chart.formatValue"
                        :format-label="chart.formatLabel"
                        :format-axis="chart.formatAxis"
                        :sparse-axis="chart.sparseAxis"
                        :height="120"
                        :aria-label="chart.ariaLabel"
                    />
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.profile-card {
    @apply rounded-3xl bg-white/80 ring-1 ring-black/[0.07] dark:bg-[#141416] dark:ring-white/[0.08];
}

.profile-subcard {
    @apply rounded-2xl bg-white/80 ring-1 ring-black/[0.07] dark:bg-[#141416] dark:ring-white/[0.08];
}

.scrollbar-none {
    scrollbar-width: none;
    -ms-overflow-style: none;
}

.scrollbar-none::-webkit-scrollbar {
    display: none;
}
</style>
