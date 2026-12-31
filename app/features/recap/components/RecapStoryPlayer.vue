<script setup>
import { formatRecapWatchTime } from '#shared/utils/recap'
import { useRecapStory } from '../composables/useRecapStory'
import RecapSummarySlide from './RecapSummarySlide.vue'

const props = defineProps({
    recap: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const {
    slides, currentIndex, currentSlide, isLastSlide, direction, paused, holding,
    animatedHours, animatedShare, audioPlaying, audioMuted, activeTrack, beatPulse,
    eqHeights, confettiPieces, progressWidth,
    goToSlide, goNext, goPrev, togglePause, replayRecap, closeRecap,
    toggleAudio, cycleTrack, burstConfetti,
    onStagePointerDown, onStagePointerUp, onStagePointerCancel,
} = useRecapStory(toRef(props, 'recap'), { onClose: () => emit('close') })

const SURFACE_MAP = { time: 'accent', clock: 'accent', 'top-anime': 'poster', 'top-five': 'paper', rhythm: 'paper' }
const GLOW_POINTS = [['50%', '34%'], ['84%', '18%'], ['50%', '78%'], ['18%', '16%'], ['78%', '28%'], ['22%', '20%'], ['50%', '52%'], ['50%', '46%'], ['50%', '24%']]
const POLAROID_TILTS = ['-rotate-3', 'rotate-2 translate-y-2', '-rotate-2', 'rotate-3 -translate-y-1', '-rotate-1 translate-y-1', 'rotate-2']
const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日']

const theme = computed(() => props.recap.theme || {})
const overview = computed(() => props.recap.overview || {})
const milestones = computed(() => props.recap.milestones || {})
const rhythm = computed(() => props.recap.rhythm || {})
const viewerProfile = computed(() => props.recap.viewerProfile || {})
const ticket = computed(() => props.recap.ticket || { serial: '', bars: [] })
const topAnime = computed(() => props.recap.topAnime || [])
const collageCovers = computed(() => props.recap.collageCovers || [])
const marqueeWords = computed(() => props.recap.marqueeWords || [])
const numberOne = computed(() => topAnime.value[0] || null)
const topGenres = computed(() => props.recap.topGenres || [])
const topStudios = computed(() => props.recap.topStudios || [])

const watchParts = computed(() => formatRecapWatchTime(overview.value.totalWatchSeconds))
const slideSurface = computed(() => SURFACE_MAP[currentSlide.value] || 'ink')
const chromeIsDark = computed(() => slideSurface.value === 'paper' || (slideSurface.value === 'accent' && theme.value.onAccent === '#0E100C'))

const stageSurfaceStyle = computed(() => {
    const t = theme.value
    if (slideSurface.value === 'paper') return { backgroundColor: t.paper, color: t.paperInk }
    if (slideSurface.value === 'accent') return { backgroundColor: t.accent, color: t.onAccent }
    return { backgroundColor: t.ink || '#0C0C0E', color: '#F5F4F0' }
})

const stageGlowStyle = computed(() => {
    const t = theme.value
    const [x, y] = GLOW_POINTS[currentIndex.value % GLOW_POINTS.length]
    if (slideSurface.value === 'paper') return { background: `radial-gradient(circle at ${x} ${y}, ${t.accent}24 0%, transparent 60%)` }
    if (slideSurface.value === 'accent') return { background: `radial-gradient(circle at ${x} ${y}, ${chromeIsDark.value ? 'rgba(255,255,255,0.36)' : 'rgba(255,255,255,0.24)'} 0%, transparent 64%)` }
    const c = t.accentDark || t.accent || '#F05242'
    return { background: `radial-gradient(circle at ${x} ${y}, ${c}4c 0%, ${c}18 38%, transparent 72%)` }
})

const desktopGlowStyle = computed(() => {
    const c = theme.value.accentDark || theme.value.accent || '#F05242'
    return { background: `radial-gradient(ellipse 62% 58% at 50% 48%, ${c}48 0%, ${c}14 48%, transparent 78%)` }
})

const maxMonthly = computed(() => Math.max(1, ...(rhythm.value.monthlySeconds || [1])))
const maxTopSec = computed(() => Math.max(1, ...topAnime.value.map((a) => a.seconds || 0)))
const peakHourDigits = computed(() => String(rhythm.value.peakHour ?? 21).padStart(2, '0'))

const weekdayStamps = computed(() => {
    const vals = WEEKDAY_SHORT.map((_, i) => Math.max(0, Number(rhythm.value.weekdayTotals?.[i]) || 0))
    const max = Math.max(1, ...vals)
    return vals.map((val, i) => ({ label: WEEKDAY_SHORT[i], isPeak: val === max && val > 0, active: val > 0 }))
})
</script>

<template>
    <div class="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#09090B] sm:p-6">
        <div class="pointer-events-none fixed inset-0 hidden transition-all duration-700 sm:block" :style="desktopGlowStyle" aria-hidden="true" />

        <!-- Desktop Prev -->
        <button
            type="button"
            class="relative z-20 mr-6 hidden size-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition hover:scale-105 hover:bg-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-20 sm:inline-flex"
            :disabled="currentIndex === 0"
            aria-label="上一頁"
            @click="goPrev"
        >
            <span class="material-symbols-rounded text-2xl" aria-hidden="true">chevron_left</span>
        </button>

        <!-- Story Stage -->
        <div
            class="relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden transition-colors duration-500 sm:h-[min(90dvh,53rem)] sm:max-w-[27.5rem] sm:rounded-[2rem] sm:shadow-[0_32px_90px_rgba(0,0,0,0.75)] sm:ring-1 sm:ring-white/15"
            :style="stageSurfaceStyle"
            @pointerdown="onStagePointerDown"
            @pointerup="onStagePointerUp"
            @pointercancel="onStagePointerCancel"
        >
            <div v-if="currentSlide !== 'top-anime'" class="stage-glow pointer-events-none absolute inset-0 z-0" :style="stageGlowStyle" aria-hidden="true" />

            <!-- Background Marquee (Time & Genres) -->
            <div
                v-if="(currentSlide === 'time' || currentSlide === 'genres') && marqueeWords.length"
                class="pointer-events-none absolute inset-x-0 top-[44%] z-0 -rotate-6 select-none overflow-hidden opacity-[0.075]"
                aria-hidden="true"
            >
                <div class="marquee-track flex w-max gap-6 whitespace-nowrap text-5xl font-black tracking-tight">
                    <span v-for="(w, i) in [...marqueeWords, ...marqueeWords]" :key="`${w}-${i}`">{{ w }} ·</span>
                </div>
            </div>

            <!-- Full-Bleed #1 Poster Backdrop -->
            <div v-if="currentSlide === 'top-anime' && numberOne?.image" class="pointer-events-none absolute inset-0 z-0">
                <AppImage :src="numberOne.image" :alt="numberOne.title" class="h-full w-full" img-class="h-full w-full object-cover object-top" loading="eager" />
                <div class="absolute inset-0" style="background: linear-gradient(to bottom, rgba(0,0,0,0.56) 0%, rgba(0,0,0,0.05) 28%, rgba(0,0,0,0.22) 55%, rgba(0,0,0,0.92) 86%, rgba(0,0,0,0.97) 100%);" />
            </div>

            <!-- Confetti Layer -->
            <div v-if="confettiPieces.length" class="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden" aria-hidden="true">
                <span
                    v-for="p in confettiPieces"
                    :key="p.id"
                    class="confetti-bit absolute"
                    :class="p.round ? 'rounded-full' : 'rounded-[2px]'"
                    :style="{ backgroundColor: p.color, width: p.size, height: p.round ? p.size : `calc(${p.size} * 1.45)`, '--tx': p.tx, '--ty': p.ty, '--rot': p.rot, animationDelay: p.delay }"
                />
            </div>

            <!-- Top Chrome -->
            <header class="relative z-20 shrink-0 px-5 pb-2 pt-[max(1rem,env(safe-area-inset-top,1rem))]" @pointerdown.stop @pointerup.stop @click.stop>
                <div class="mb-3 flex gap-1.5" role="tablist" aria-label="回顧進度">
                    <button
                        v-for="(slideId, idx) in slides"
                        :key="slideId"
                        type="button"
                        class="relative h-1 flex-1 overflow-hidden rounded-full py-2 -my-2 bg-clip-content"
                        :aria-label="`第 ${idx + 1} 頁`"
                        :aria-selected="idx === currentIndex"
                        @click="goToSlide(idx)"
                    >
                        <span class="block h-1 w-full overflow-hidden rounded-full" :class="chromeIsDark ? 'bg-black/15' : 'bg-white/25'">
                            <span class="block h-full rounded-full transition-[width] duration-75 ease-linear" :class="chromeIsDark ? 'bg-black' : 'bg-white'" :style="{ width: progressWidth(idx) }" />
                        </span>
                    </button>
                </div>

                <div class="flex items-center justify-between gap-2">
                    <!-- Soundtrack Pill + Next Track -->
                    <div class="inline-flex max-w-[15.5rem] items-center rounded-full p-0.5 text-[0.7rem] font-bold" :class="chromeIsDark ? 'bg-black/10 text-black' : 'bg-white/15 text-white backdrop-blur-sm'">
                        <button
                            type="button"
                            class="inline-flex min-w-0 items-center gap-2 rounded-full py-1 pl-2.5 pr-2 transition active:scale-95"
                            :class="chromeIsDark ? 'hover:bg-black/10' : 'hover:bg-white/15'"
                            :aria-label="audioPlaying && !audioMuted ? '靜音背景音樂' : '播放背景音樂'"
                            @click="toggleAudio"
                        >
                            <span class="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
                                <span
                                    v-for="(h, i) in eqHeights"
                                    :key="i"
                                    class="w-[2.5px] rounded-full transition-[height] duration-150"
                                    :class="chromeIsDark ? 'bg-black' : 'bg-white'"
                                    :style="{ height: audioPlaying && !audioMuted ? `${h}%` : '22%' }"
                                />
                            </span>
                            <span class="truncate">{{ !audioPlaying ? '點擊開啟音樂' : audioMuted ? '音樂已靜音' : activeTrack.title }}</span>
                        </button>
                        <button
                            type="button"
                            class="inline-flex size-6 shrink-0 items-center justify-center rounded-full transition active:scale-90"
                            :class="chromeIsDark ? 'hover:bg-black/15' : 'hover:bg-white/20'"
                            title="切換配樂"
                            aria-label="切換配樂"
                            @click="cycleTrack"
                        >
                            <span class="material-symbols-rounded text-base" aria-hidden="true">skip_next</span>
                        </button>
                    </div>

                    <div class="flex items-center gap-1">
                        <button
                            v-if="!isLastSlide"
                            type="button"
                            class="inline-flex size-8 items-center justify-center rounded-full transition"
                            :class="chromeIsDark ? 'text-black/80 hover:bg-black/10' : 'text-white/90 hover:bg-white/15'"
                            :aria-label="paused ? '繼續' : '暫停'"
                            @click="togglePause"
                        >
                            <span class="material-symbols-rounded text-lg" aria-hidden="true">{{ paused || holding ? 'play_arrow' : 'pause' }}</span>
                        </button>
                        <button
                            type="button"
                            class="inline-flex size-8 items-center justify-center rounded-full transition"
                            :class="chromeIsDark ? 'text-black/80 hover:bg-black/10' : 'text-white/90 hover:bg-white/15'"
                            aria-label="關閉"
                            @click="closeRecap"
                        >
                            <span class="material-symbols-rounded text-lg" aria-hidden="true">close</span>
                        </button>
                    </div>
                </div>
            </header>

            <!-- Slide Content -->
            <div class="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom,1.5rem))] pt-2">
                <Transition :name="direction >= 0 ? 'pop-next' : 'pop-prev'" mode="out-in">
                    <!-- 01. COVER -->
                    <section v-if="currentSlide === 'intro'" key="intro" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1 flex items-center justify-between">
                            <span class="sticker-pill -rotate-2" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">{{ recap.year }} 歲末限定</span>
                            <span class="text-xs font-bold tracking-wider text-white/60 tabular-nums">{{ milestones.firstWatch?.dateShort }} — 12.31</span>
                        </div>

                        <div v-if="collageCovers.length" class="pop-in-2 my-auto grid grid-cols-3 gap-2.5 px-1 py-3">
                            <div
                                v-for="(cover, idx) in collageCovers.slice(0, 6)"
                                :key="cover.id"
                                class="polaroid-bob rounded-xl bg-[#F4EFE6] p-1 pb-2.5 shadow-xl"
                                :class="POLAROID_TILTS[idx % POLAROID_TILTS.length]"
                                :style="{ animationDelay: `${idx * 240}ms` }"
                            >
                                <AppImage :src="cover.image" :alt="cover.title" class="aspect-[2/3] w-full rounded-lg" img-class="h-full w-full object-cover" loading="eager" />
                            </div>
                        </div>

                        <div class="pop-in-3 space-y-4">
                            <div class="flex items-end justify-between gap-3">
                                <div class="min-w-0">
                                    <p class="truncate text-sm font-bold text-white/75">哈囉 {{ recap.user.displayName }} 👋</p>
                                    <h1 class="mt-0.5 text-4xl font-black leading-[1.06] tracking-tight text-white">來看看你今年<br />追了什麼番！</h1>
                                </div>
                                <UserAvatar :src="recap.user.avatarUrl" :name="recap.user.displayName" class="size-12 shrink-0 rotate-3 text-sm shadow-lg" img-class="ring-2 ring-white object-cover" />
                            </div>
                            <div class="flex items-center justify-between gap-3 pt-1">
                                <span class="text-xs text-white/55">建議開啟音效 ♪</span>
                                <button
                                    type="button"
                                    class="sticker-btn inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-black transition hover:scale-105 active:scale-95"
                                    :style="{ backgroundColor: theme.accent, color: theme.onAccent }"
                                    @pointerdown.stop @pointerup.stop @click.stop="goNext"
                                >
                                    <span>開播回顧</span>
                                    <span class="material-symbols-rounded text-lg" aria-hidden="true">play_arrow</span>
                                </button>
                            </div>
                        </div>
                    </section>

                    <!-- 02. TOTAL TIME -->
                    <section v-else-if="currentSlide === 'time'" key="time" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1">
                            <span class="inline-block -rotate-1 rounded-full px-3 py-1 text-xs font-black" :class="chromeIsDark ? 'bg-black text-white' : 'bg-white text-gray-950'">
                                {{ recap.year }} 追番總成績
                            </span>
                            <h2 class="mt-2.5 text-2xl font-black leading-snug">今年你總共在動畫裡待了</h2>
                        </div>

                        <div class="pop-in-2 my-auto space-y-5">
                            <div>
                                <div class="flex items-baseline gap-2">
                                    <span class="text-[5.5rem] font-black leading-[0.86] tracking-[-0.05em] tabular-nums transition-transform duration-150 sm:text-[6.25rem]" :class="beatPulse && 'scale-[1.03]'">
                                        {{ animatedHours.toLocaleString() }}
                                    </span>
                                    <span class="text-2xl font-black">{{ watchParts.unit }}</span>
                                </div>
                                <p v-if="watchParts.sub" class="mt-1.5 text-lg font-extrabold opacity-85 tabular-nums">外加 {{ watchParts.sub }}</p>
                                <p class="mt-3 max-w-xs text-sm font-bold leading-relaxed opacity-90">{{ milestones.watchEquivalence }}</p>
                            </div>

                            <div class="flex flex-wrap gap-2 tabular-nums">
                                <span
                                    v-for="pill in [`${overview.episodeRows.toLocaleString()} 集`, `${overview.uniqueAnimeCount} 部作品`, `${overview.activeDaysCount} 天相伴`]"
                                    :key="pill"
                                    class="rounded-2xl px-3.5 py-2 text-sm font-black"
                                    :class="chromeIsDark ? 'bg-black/12' : 'bg-black/20'"
                                >
                                    {{ pill }}
                                </span>
                            </div>
                        </div>

                        <div v-if="milestones.firstWatch" class="pop-in-3 flex -rotate-1 items-center gap-3.5 rounded-2xl bg-[#F4EFE6] p-3 text-[#111] shadow-[4px_4px_0_rgba(0,0,0,0.28)]">
                            <AppImage :src="milestones.firstWatch.image" :alt="milestones.firstWatch.title" class="aspect-[2/3] h-14 w-10 shrink-0 rounded-lg ring-1 ring-black/10" img-class="h-full w-full object-cover" icon-class="text-base" />
                            <div class="min-w-0 flex-1">
                                <p class="text-[0.6875rem] font-extrabold text-[#635C56] tabular-nums">{{ milestones.firstWatch.dateLabel }} · 今年第一個按下的播放鍵</p>
                                <p class="mt-0.5 truncate text-sm font-black">{{ milestones.firstWatch.title }}</p>
                                <p class="text-xs font-semibold text-[#635C56]">第 {{ milestones.firstWatch.episode }} 集</p>
                            </div>
                        </div>
                    </section>

                    <!-- 03. #1 ANIME -->
                    <section v-else-if="currentSlide === 'top-anime' && numberOne" key="top-anime" class="flex flex-1 flex-col justify-between py-2 text-white">
                        <div class="pop-in-1 flex items-center justify-between">
                            <span class="sticker-pill -rotate-3" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">#1 年度本命</span>
                            <span class="rounded-full bg-black/55 px-3 py-1 text-xs font-black backdrop-blur-sm tabular-nums">獨佔 {{ animatedShare }}%</span>
                        </div>
                        <div class="pop-in-2 mt-auto space-y-3.5">
                            <div>
                                <p v-if="numberOne.studio || numberOne.premiereYear" class="text-xs font-bold text-white/75">
                                    {{ [numberOne.studio, numberOne.premiereYear].filter(Boolean).join(' · ') }}
                                </p>
                                <h2 class="mt-1 line-clamp-3 text-3xl font-black leading-[1.15] tracking-tight">{{ numberOne.title }}</h2>
                                <p class="mt-2 text-sm font-semibold leading-relaxed text-white/90">{{ recap.topAnimeCaption }}</p>
                            </div>
                            <div class="flex flex-wrap items-center gap-2 pt-1 text-xs font-black tabular-nums">
                                <span class="rounded-full px-3.5 py-1.5" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">{{ formatRecapWatchTime(numberOne.seconds).full }}</span>
                                <span class="rounded-full bg-white/18 px-3.5 py-1.5 backdrop-blur-sm">共追 {{ numberOne.episodes }} 集</span>
                            </div>
                        </div>
                    </section>

                    <!-- 04. TOP 5 -->
                    <section v-else-if="currentSlide === 'top-five'" key="top-five" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1 flex items-center justify-between">
                            <div>
                                <h2 class="text-2xl font-black tracking-tight">年度前五強！</h2>
                                <p class="mt-0.5 text-xs font-semibold" :style="{ color: theme.paperMuted }">這幾部陪你度過最多時光</p>
                            </div>
                            <span class="sticker-pill rotate-3" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">TOP {{ topAnime.length }}</span>
                        </div>

                        <ol class="my-auto space-y-2.5">
                            <li
                                v-for="(anime, idx) in topAnime"
                                :key="anime.anime_ref_id"
                                class="pop-row flex items-center gap-3 rounded-2xl bg-white/80 p-2.5 shadow-sm ring-1 ring-black/8"
                                :style="{ animationDelay: `${80 + idx * 75}ms` }"
                            >
                                <span
                                    class="flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-black tabular-nums"
                                    :style="idx === 0 ? { backgroundColor: theme.accent, color: theme.onAccent } : { backgroundColor: 'rgba(17,17,17,0.08)', color: theme.paperInk }"
                                >
                                    {{ idx + 1 }}
                                </span>
                                <AppImage :src="anime.image" :alt="anime.title" class="aspect-[2/3] h-14 w-10 shrink-0 rounded-lg bg-black/10" img-class="h-full w-full object-cover" icon-class="text-base" />
                                <div class="min-w-0 flex-1">
                                    <p class="truncate text-sm font-black leading-snug">{{ anime.title }}</p>
                                    <div class="mt-0.5 flex items-center justify-between text-xs tabular-nums" :style="{ color: theme.paperMuted }">
                                        <span>{{ anime.episodes }} 集</span>
                                        <span class="font-extrabold" :style="{ color: theme.paperInk }">{{ formatRecapWatchTime(anime.seconds).compact }}</span>
                                    </div>
                                    <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                                        <div
                                            class="bar-grow h-full rounded-full"
                                            :style="{ width: `${Math.max(12, Math.round((anime.seconds / maxTopSec) * 100))}%`, backgroundColor: idx === 0 ? theme.accent : theme.paperInk, animationDelay: `${140 + idx * 80}ms` }"
                                        />
                                    </div>
                                </div>
                            </li>
                        </ol>

                        <p class="pop-in-3 text-center text-xs font-semibold" :style="{ color: theme.paperMuted }">每一部都是今年的心頭好</p>
                    </section>

                    <!-- 05. GENRES & STUDIO -->
                    <section v-else-if="currentSlide === 'genres'" key="genres" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1 flex items-center justify-between">
                            <div>
                                <h2 class="text-2xl font-black tracking-tight">你的看番口味</h2>
                                <p class="mt-0.5 text-xs font-semibold text-white/65">片單裡藏不住的喜好</p>
                            </div>
                            <span class="rotate-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-extrabold">{{ recap.tasteBreadth?.label }}</span>
                        </div>

                        <div class="pop-in-2 my-auto space-y-3">
                            <div v-if="topGenres[0]" class="relative">
                                <div class="pointer-events-none absolute -inset-2 rounded-3xl opacity-45 blur-xl" :style="{ backgroundColor: theme.accentDark || theme.accent }" aria-hidden="true" />
                                <div class="relative flex -rotate-1 items-end justify-between rounded-2xl px-5 py-5 shadow-[5px_5px_0_rgba(0,0,0,0.45)]" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">
                                    <div>
                                        <p class="text-xs font-black opacity-80">最常點開</p>
                                        <p class="mt-1 text-4xl font-black leading-none tracking-tight">{{ topGenres[0].tag }}</p>
                                    </div>
                                    <span class="text-3xl font-black tabular-nums leading-none">{{ topGenres[0].percent }}%</span>
                                </div>
                            </div>

                            <div v-if="topGenres.length > 1" class="grid grid-cols-2 gap-2.5">
                                <div v-for="(g, i) in topGenres.slice(1, 3)" :key="g.tag" class="rounded-2xl border border-white/18 bg-white/[0.08] px-4 py-3.5 backdrop-blur-sm" :class="i === 0 ? 'rotate-1' : '-rotate-1'">
                                    <p class="text-[0.6875rem] font-extrabold text-white/55">#{{ i + 2 }}</p>
                                    <div class="mt-1.5 flex items-baseline justify-between gap-2">
                                        <span class="truncate text-lg font-black">{{ g.tag }}</span>
                                        <span class="text-sm font-extrabold tabular-nums text-white/75">{{ g.percent }}%</span>
                                    </div>
                                </div>
                            </div>

                            <div v-if="topGenres.length > 3" class="flex flex-wrap gap-2 pt-1">
                                <span v-for="(g, i) in topGenres.slice(3, 5)" :key="g.tag" class="inline-flex items-baseline gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-white/85 tabular-nums" :class="i === 0 ? '-rotate-1' : 'rotate-1'">
                                    <span>#{{ g.tag }}</span>
                                    <span class="text-white/55">{{ g.percent }}%</span>
                                </span>
                            </div>
                        </div>

                        <div class="pop-in-3 space-y-2.5">
                            <div v-if="topStudios[0]" class="flex items-center justify-between gap-3 rounded-2xl bg-[#F4EFE6] px-4 py-3 text-[#111] shadow-[4px_4px_0_rgba(0,0,0,0.35)]">
                                <div class="min-w-0">
                                    <p class="text-[0.6875rem] font-extrabold text-[#635C56]">最常相遇的動畫公司</p>
                                    <p class="truncate text-base font-black">{{ topStudios[0].studio }}</p>
                                </div>
                                <span class="shrink-0 rounded-full px-3 py-1 text-xs font-black tabular-nums" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">{{ topStudios[0].animeCount }} 部</span>
                            </div>
                            <p v-if="milestones.oldestClassic" class="text-center text-xs font-semibold text-white/70">
                                考古成功！今年還重溫了 {{ milestones.oldestClassic.premiereYear }} 年的《{{ milestones.oldestClassic.title }}》
                            </p>
                        </div>
                    </section>

                    <!-- 06. MONTHLY RHYTHM -->
                    <section v-else-if="currentSlide === 'rhythm'" key="rhythm" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1">
                            <span class="sticker-pill -rotate-2" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">{{ milestones.peakMonth?.label }}最熱血！</span>
                            <h2 class="mt-2.5 text-3xl font-black leading-tight tracking-tight">{{ milestones.peakMonth?.label }}根本停不下來</h2>
                            <p class="mt-1 text-sm font-bold tabular-nums" :style="{ color: theme.paperMuted }">
                                單月狂追 {{ formatRecapWatchTime(milestones.peakMonth?.seconds).full }} · {{ milestones.peakMonth?.episodes }} 集
                            </p>
                        </div>

                        <div class="pop-in-2 my-auto py-2">
                            <div class="flex h-44 items-end justify-between gap-1.5 border-b-2 border-black/15 pb-2">
                                <div v-for="(sec, idx) in rhythm.monthlySeconds" :key="idx" class="flex h-full flex-1 items-end">
                                    <div
                                        class="bar-rise w-full rounded-t-lg"
                                        :style="{
                                            height: `${sec > 0 ? Math.max(9, Math.round((sec / maxMonthly) * 100)) : 3}%`,
                                            backgroundColor: idx + 1 === milestones.peakMonth?.month ? theme.accent : sec > 0 ? 'rgba(17,17,17,0.72)' : 'rgba(17,17,17,0.12)',
                                            boxShadow: idx + 1 === milestones.peakMonth?.month ? `0 0 18px ${theme.accent}77` : undefined,
                                            animationDelay: `${idx * 38}ms`,
                                        }"
                                    />
                                </div>
                            </div>
                            <div class="mt-2 flex justify-between text-[0.65rem] font-extrabold tabular-nums" :style="{ color: theme.paperMuted }">
                                <span v-for="m in 12" :key="m" class="flex-1 text-center" :style="m === milestones.peakMonth?.month ? { color: theme.accent } : undefined">{{ m }}月</span>
                            </div>
                        </div>

                        <div v-if="milestones.biggestBingeDay" class="pop-in-3 rotate-1 rounded-2xl bg-[#111] p-4 text-[#F4EFE6] shadow-[4px_4px_0_rgba(0,0,0,0.2)]">
                            <div class="flex items-center justify-between text-xs font-bold">
                                <span :style="{ color: theme.accentDark || theme.accent }">年度最強馬拉松日</span>
                                <span class="opacity-65 tabular-nums">{{ milestones.biggestBingeDay.dateLabel }}</span>
                            </div>
                            <p class="mt-1 text-lg font-black tabular-nums">
                                單日連刷 {{ formatRecapWatchTime(milestones.biggestBingeDay.seconds).full }} · {{ milestones.biggestBingeDay.episodes }} 集
                            </p>
                            <p v-if="milestones.biggestBingeDay.topAnimeTitle" class="mt-0.5 truncate text-xs opacity-75">
                                那天讓你著迷的是《{{ milestones.biggestBingeDay.topAnimeTitle }}》
                            </p>
                        </div>
                    </section>

                    <!-- 07. PRIME TIME SPLIT-FLAP CLOCK -->
                    <section v-else-if="currentSlide === 'clock'" key="clock" class="flex flex-1 flex-col justify-between py-2">
                        <div class="pop-in-1">
                            <span class="inline-block -rotate-2 rounded-full px-3.5 py-1 text-xs font-black shadow-[3px_3px_0_rgba(0,0,0,0.25)]" :class="chromeIsDark ? 'bg-black text-white' : 'bg-white text-gray-950'">
                                {{ rhythm.timeBand?.label }}
                            </span>
                            <h2 class="mt-3 text-2xl font-black leading-snug tracking-tight">{{ rhythm.timeBand?.caption }}</h2>
                        </div>

                        <div class="pop-in-2 my-auto flex flex-col items-center gap-6">
                            <div class="relative flex -rotate-1 items-center gap-2.5">
                                <div class="pointer-events-none absolute -inset-5 rounded-3xl opacity-35 blur-2xl" :style="{ backgroundColor: chromeIsDark ? '#000' : '#fff' }" aria-hidden="true" />
                                <template v-for="(digits, idx) in [peakHourDigits, '00']" :key="idx">
                                    <span v-if="idx === 1" class="text-5xl font-black leading-none transition-opacity duration-150" :class="beatPulse ? 'opacity-100' : 'opacity-55'" aria-hidden="true">:</span>
                                    <div
                                        class="flip-tile relative flex h-32 w-28 items-center justify-center overflow-hidden rounded-2xl bg-[#111113] text-[#F5F4F0] shadow-[0_14px_32px_rgba(0,0,0,0.42)] ring-1 ring-white/10 transition-transform duration-150 sm:h-36 sm:w-32"
                                        :class="idx === 0 && beatPulse && 'scale-[1.03]'"
                                    >
                                        <span class="text-[4.5rem] font-black leading-none tracking-tight tabular-nums sm:text-[5.25rem]">{{ digits }}</span>
                                        <span class="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/75" aria-hidden="true" />
                                        <span class="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.06] to-transparent" aria-hidden="true" />
                                    </div>
                                </template>
                            </div>

                            <p class="text-xs font-extrabold tracking-[0.14em] uppercase opacity-75">你最常按下播放的黃金時段</p>

                            <div class="flex w-full items-center justify-between gap-1.5">
                                <div
                                    v-for="d in weekdayStamps"
                                    :key="d.label"
                                    class="flex size-10 items-center justify-center rounded-full text-sm font-black transition-transform"
                                    :class="
                                        d.isPeak
                                            ? chromeIsDark ? 'scale-110 -rotate-3 bg-black text-white shadow-lg' : 'scale-110 -rotate-3 bg-white text-gray-950 shadow-lg'
                                            : d.active
                                                ? chromeIsDark ? 'bg-black/15 opacity-90' : 'bg-black/22 opacity-90'
                                                : chromeIsDark ? 'bg-black/6 opacity-40' : 'bg-black/10 opacity-40'
                                    "
                                >
                                    {{ d.label }}
                                </div>
                            </div>
                        </div>

                        <div class="pop-in-3 grid grid-cols-3 border-t pt-4 tabular-nums" :style="{ borderColor: chromeIsDark ? 'rgba(14,16,12,0.22)' : 'rgba(255,255,255,0.24)' }">
                            <div v-for="[v, l] in [[rhythm.peakWeekdayLabel, '最愛追番日'], [`${overview.longestStreakDays} 天`, '最長連追'], [`${overview.averageProgressPercent}%`, '集均完成']]" :key="l">
                                <p class="text-xl font-black">{{ v }}</p>
                                <p class="mt-0.5 text-[0.7rem] font-bold opacity-70">{{ l }}</p>
                            </div>
                        </div>
                    </section>

                    <!-- 08. CINEMA TICKET STUB -->
                    <section v-else-if="currentSlide === 'ticket'" key="ticket" class="flex flex-1 flex-col justify-center py-2">
                        <div class="pop-in-1 relative mx-auto w-full -rotate-1">
                            <div class="pointer-events-none absolute -inset-4 rounded-3xl opacity-45 blur-2xl" :style="{ backgroundColor: theme.accentDark || theme.accent }" aria-hidden="true" />
                            <div class="relative rounded-2xl bg-[#F4EFE6] text-[#111] shadow-2xl">
                                <div class="p-6 pb-5">
                                    <div class="flex items-center justify-between text-[0.65rem] font-extrabold tracking-[0.14em] uppercase text-[#635C56] tabular-nums">
                                        <span>ANIMETV · ADMIT ONE</span>
                                        <span>{{ ticket.serial }}</span>
                                    </div>
                                    <div class="mt-4">
                                        <span class="inline-block -rotate-2 rounded-lg px-2.5 py-1 text-[0.6875rem] font-black tracking-wider uppercase shadow-[2px_2px_0_rgba(0,0,0,0.2)]" :style="{ backgroundColor: theme.accent, color: theme.onAccent }">
                                            {{ viewerProfile.code }}
                                        </span>
                                        <h2 class="mt-3 text-3xl font-black tracking-tight">{{ viewerProfile.type }}</h2>
                                        <p class="mt-2 text-sm font-medium leading-relaxed text-[#4A453F]">{{ viewerProfile.note }}</p>
                                    </div>
                                    <dl class="mt-5 divide-y divide-black/10 border-t border-black/10 text-xs">
                                        <div v-for="row in viewerProfile.facts" :key="row.k" class="flex items-baseline justify-between gap-3 py-2">
                                            <dt class="font-medium text-[#635C56]">{{ row.k }}</dt>
                                            <dd class="truncate font-extrabold tabular-nums">{{ row.v }}</dd>
                                        </div>
                                    </dl>
                                </div>

                                <div class="relative flex items-center">
                                    <span class="-ml-3 size-6 shrink-0 rounded-full" :style="{ backgroundColor: theme.ink || '#0C0C0E' }" aria-hidden="true" />
                                    <div class="w-full border-t-2 border-dashed border-black/20" />
                                    <span class="-mr-3 size-6 shrink-0 rounded-full" :style="{ backgroundColor: theme.ink || '#0C0C0E' }" aria-hidden="true" />
                                </div>

                                <div class="flex items-center justify-between gap-4 px-6 py-4">
                                    <div class="min-w-0">
                                        <p class="truncate text-xs font-black">{{ recap.user.displayName }}</p>
                                        <p class="text-[0.65rem] font-bold tracking-wider text-[#635C56] tabular-nums">{{ recap.year }} · {{ overview.uniqueAnimeCount }} TITLES</p>
                                    </div>
                                    <svg class="h-8 w-28 shrink-0 text-[#111]" viewBox="0 0 112 32" aria-hidden="true">
                                        <rect v-for="(w, i) in ticket.bars" :key="i" :x="i * 4" y="2" :width="w" height="28" fill="currentColor" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 09. SUMMARY & EXPORT -->
                    <RecapSummarySlide v-else key="summary" :recap="recap" @replay="replayRecap" @celebrate="burstConfetti(true)" />
                </Transition>
            </div>
        </div>

        <!-- Desktop Next -->
        <button
            type="button"
            class="relative z-20 ml-6 hidden size-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition hover:scale-105 hover:bg-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-20 sm:inline-flex"
            :disabled="isLastSlide"
            aria-label="下一頁"
            @click="goNext"
        >
            <span class="material-symbols-rounded text-2xl" aria-hidden="true">chevron_right</span>
        </button>
    </div>
</template>

<style scoped>
.sticker-pill {
    display: inline-flex;
    align-items: center;
    border-radius: 9999px;
    padding: 0.3rem 0.85rem;
    font-size: 0.72rem;
    font-weight: 900;
    letter-spacing: 0.04em;
    box-shadow: 3px 3px 0 rgba(0, 0, 0, 0.32);
}
.sticker-btn { box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35), 3px 3px 0 rgba(255, 255, 255, 0.22); }
.stage-glow { transition: background 700ms ease, opacity 500ms ease; }
.marquee-track { animation: recap-marquee 22s linear infinite; }
.polaroid-bob { animation: polaroid-float 4.8s ease-in-out infinite; }
.flip-tile { transform-origin: center; animation: flap-drop 540ms cubic-bezier(0.34, 1.45, 0.64, 1) both; }
.confetti-bit { animation: confetti-pop 1.15s cubic-bezier(0.16, 1, 0.3, 1) forwards; }

.pop-next-enter-active, .pop-next-leave-active, .pop-prev-enter-active, .pop-prev-leave-active {
    transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1), transform 300ms cubic-bezier(0.34, 1.45, 0.64, 1);
}
.pop-next-enter-from { opacity: 0; transform: translateX(22px) scale(0.97); }
.pop-next-leave-to { opacity: 0; transform: translateX(-16px) scale(0.98); }
.pop-prev-enter-from { opacity: 0; transform: translateX(-22px) scale(0.97); }
.pop-prev-leave-to { opacity: 0; transform: translateX(16px) scale(0.98); }

.pop-in-1 { animation: pop-bounce 460ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.pop-in-2 { animation: pop-bounce 520ms 80ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.pop-in-3 { animation: pop-bounce 540ms 160ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.pop-row { animation: pop-bounce 440ms cubic-bezier(0.34, 1.45, 0.64, 1) both; }
.bar-grow { transform-origin: left center; animation: ed-bar-x 640ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.bar-rise { transform-origin: bottom center; animation: ed-bar-y 560ms cubic-bezier(0.34, 1.4, 0.64, 1) both; }

@keyframes pop-bounce { from { opacity: 0; transform: translateY(18px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes polaroid-float { 0%, 100% { translate: 0 0; } 50% { translate: 0 -5px; } }
@keyframes recap-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes confetti-pop {
    0% { opacity: 1; transform: translate(0, 0) scale(0.5) rotate(0deg); }
    65% { opacity: 1; }
    100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(1.05) rotate(var(--rot)); }
}
@keyframes ed-bar-x { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes ed-bar-y { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes flap-drop { from { opacity: 0; transform: perspective(480px) rotateX(-55deg) scale(0.92); } to { opacity: 1; transform: perspective(480px) rotateX(0deg) scale(1); } }

@media (prefers-reduced-motion: reduce) {
    .pop-in-1, .pop-in-2, .pop-in-3, .pop-row, .bar-grow, .bar-rise, .polaroid-bob, .flip-tile, .marquee-track, .confetti-bit {
        animation: none !important;
    }
}
</style>
