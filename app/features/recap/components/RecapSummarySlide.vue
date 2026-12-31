<script setup>
import { formatRecapWatchTime } from '#shared/utils/recap'
import { renderRecapPosterBlob } from '../utils/recapShareCard'

const props = defineProps({
    recap: { type: Object, required: true },
})

const emit = defineEmits(['replay', 'celebrate'])
const { showToast } = useToast()

const FINISH_OPTIONS = [
    { id: 'paper', label: '和紙' },
    { id: 'ink', label: '純墨' },
    { id: 'accent', label: '特色' },
]
const FORMAT_OPTIONS = [
    { id: 'story', label: '9:16' },
    { id: 'card', label: '4:5' },
]

const cardFinish = ref('paper')
const cardFormat = ref('story')
const exporting = ref(false)
const copied = ref(false)

const theme = computed(() => props.recap.theme || {})
const overview = computed(() => props.recap.overview || {})
const topAnime = computed(() => props.recap.topAnime || [])
const collageCovers = computed(() => props.recap.collageCovers || [])
const viewerProfile = computed(() => props.recap.viewerProfile || {})
const ticket = computed(() => props.recap.ticket || {})
const watchParts = computed(() => formatRecapWatchTime(overview.value.totalWatchSeconds))

const cardColors = computed(() => {
    const t = theme.value
    if (cardFinish.value === 'paper') {
        return { bg: t.paper || '#F4EFE6', fg: t.paperInk || '#111', muted: t.paperMuted || '#635C56', border: 'rgba(17,17,17,0.14)', accent: t.accent }
    }
    if (cardFinish.value === 'accent') {
        const dark = t.onAccent === '#0E100C'
        return { bg: t.accent, fg: t.onAccent, muted: t.onAccentMuted, border: dark ? 'rgba(14,16,12,0.2)' : 'rgba(255,255,255,0.22)', accent: t.onAccent }
    }
    return { bg: '#121214', fg: '#F5F4F0', muted: 'rgba(245,244,240,0.58)', border: 'rgba(255,255,255,0.14)', accent: t.accentDark || '#F05242' }
})

const shareText = () => [
    `AnimeTV ${props.recap.year} 年度回顧`,
    `${viewerProfile.value.type} · ${watchParts.value.full} · ${overview.value.episodeRows} 集 · ${overview.value.uniqueAnimeCount} 部作品`,
    topAnime.value[0] ? `最常看：《${topAnime.value[0].title}》` : '',
].filter(Boolean).join('\n')

async function downloadPoster() {
    if (exporting.value) return
    exporting.value = true
    try {
        const blob = await renderRecapPosterBlob(props.recap, { finish: cardFinish.value, format: cardFormat.value })
        const url = URL.createObjectURL(blob)
        const a = Object.assign(document.createElement('a'), { href: url, download: `AnimeTV-${props.recap.year}-${cardFinish.value}-${cardFormat.value}.png` })
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1500)
        emit('celebrate')
        showToast({ title: '已儲存年度回顧圖片', type: 'success' })
    } catch (err) {
        console.error('Failed to export recap poster:', err)
        showToast({ title: '無法產生圖片，請稍後再試', type: 'error' })
    } finally {
        exporting.value = false
    }
}

async function shareRecap() {
    const text = shareText()
    try {
        if (navigator.share) {
            try {
                const blob = await renderRecapPosterBlob(props.recap, { finish: cardFinish.value, format: cardFormat.value })
                const file = new File([blob], `AnimeTV-${props.recap.year}-Recap.png`, { type: 'image/png' })
                if (navigator.canShare?.({ files: [file] })) {
                    await navigator.share({ title: `AnimeTV ${props.recap.year} 年度回顧`, text, files: [file] })
                    return
                }
            } catch {}
            await navigator.share({ title: `AnimeTV ${props.recap.year} 年度回顧`, text })
            return
        }
    } catch (err) {
        if (err?.name === 'AbortError') return
    }

    try {
        await navigator.clipboard.writeText(text)
        copied.value = true
        showToast({ title: '已複製文字摘要', type: 'success' })
        setTimeout(() => { copied.value = false }, 2000)
    } catch {
        showToast({ title: '無法複製摘要', type: 'error' })
    }
}
</script>

<template>
    <section
        class="flex flex-1 flex-col justify-between gap-3 overflow-y-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        @pointerdown.stop
        @pointerup.stop
        @click.stop
    >
        <!-- Collectible Poster Preview -->
        <div class="relative">
            <div
                class="pointer-events-none absolute -inset-2 rounded-3xl opacity-30 blur-xl"
                :style="{ backgroundColor: theme.accentDark || theme.accent }"
                aria-hidden="true"
            />
            <div
                class="relative rounded-2xl p-4 shadow-2xl transition-colors duration-300"
                :style="{ backgroundColor: cardColors.bg, color: cardColors.fg, border: `1px solid ${cardColors.border}` }"
            >
                <div
                    class="flex items-center justify-between border-b pb-2 text-[0.65rem] font-extrabold tracking-[0.14em] uppercase tabular-nums"
                    :style="{ borderColor: cardColors.border, color: cardColors.muted }"
                >
                    <span>ANIMETV · {{ recap.year }}</span>
                    <span>{{ ticket.serial }}</span>
                </div>

                <div v-if="collageCovers.length" class="mt-3 grid grid-cols-3 gap-1.5">
                    <AppImage
                        v-for="cover in collageCovers.slice(0, 3)"
                        :key="cover.id"
                        :src="cover.image"
                        :alt="cover.title"
                        class="aspect-[3/4] w-full rounded-lg"
                        img-class="h-full w-full object-cover"
                    />
                </div>

                <div class="mt-3 flex items-baseline justify-between gap-2">
                    <p class="truncate text-lg font-black tracking-tight">{{ viewerProfile.type }}</p>
                    <span class="shrink-0 text-xs font-bold" :style="{ color: cardColors.muted }">{{ recap.user.displayName }}</span>
                </div>

                <div class="mt-2.5 grid grid-cols-3 border-y py-2.5 tabular-nums" :style="{ borderColor: cardColors.border }">
                    <div v-for="[val, label] in [[watchParts.compact, '總時數'], [`${overview.episodeRows} 集`, '觀看集數'], [`${overview.uniqueAnimeCount} 部`, '追番作品']]" :key="label">
                        <p class="text-sm font-black">{{ val }}</p>
                        <p class="text-[0.625rem]" :style="{ color: cardColors.muted }">{{ label }}</p>
                    </div>
                </div>

                <ol v-if="topAnime.length" class="mt-2.5 space-y-1 text-xs">
                    <li v-for="(anime, idx) in topAnime.slice(0, 5)" :key="anime.anime_ref_id" class="flex items-baseline gap-2">
                        <span class="w-4 shrink-0 text-[0.6875rem] font-black tabular-nums" :style="{ color: idx === 0 ? cardColors.accent : cardColors.muted }">
                            0{{ idx + 1 }}
                        </span>
                        <span class="min-w-0 flex-1 truncate font-bold">{{ anime.title }}</span>
                        <span class="shrink-0 text-[0.6875rem] tabular-nums" :style="{ color: cardColors.muted }">
                            {{ formatRecapWatchTime(anime.seconds).compact }}
                        </span>
                    </li>
                </ol>
            </div>
        </div>

        <!-- Finish / Format / Actions -->
        <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <div class="flex flex-1 gap-1 rounded-full bg-white/[0.08] p-1">
                    <button
                        v-for="opt in FINISH_OPTIONS"
                        :key="opt.id"
                        type="button"
                        class="flex-1 rounded-full py-1.5 text-xs font-bold transition"
                        :class="cardFinish === opt.id ? 'bg-white text-gray-950' : 'text-white/65 hover:text-white'"
                        @click="cardFinish = opt.id"
                    >
                        {{ opt.label }}
                    </button>
                </div>
                <div class="flex gap-1 rounded-full bg-white/[0.08] p-1">
                    <button
                        v-for="fmt in FORMAT_OPTIONS"
                        :key="fmt.id"
                        type="button"
                        class="rounded-full px-3 py-1.5 text-xs font-bold tabular-nums transition"
                        :class="cardFormat === fmt.id ? 'bg-white text-gray-950' : 'text-white/65 hover:text-white'"
                        @click="cardFormat = fmt.id"
                    >
                        {{ fmt.label }}
                    </button>
                </div>
            </div>

            <div class="flex gap-2">
                <button
                    type="button"
                    class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-black text-gray-950 transition hover:scale-[1.02] active:scale-95 disabled:opacity-60"
                    :disabled="exporting"
                    @click="downloadPoster"
                >
                    <span class="material-symbols-rounded text-lg" aria-hidden="true">{{ exporting ? 'hourglass_top' : 'download' }}</span>
                    <span>{{ exporting ? '產生中' : '儲存圖片' }}</span>
                </button>
                <button
                    type="button"
                    class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/20 text-sm font-bold text-white transition hover:bg-white/10 active:scale-95"
                    @click="shareRecap"
                >
                    <span class="material-symbols-rounded text-lg" aria-hidden="true">{{ copied ? 'check' : 'ios_share' }}</span>
                    <span>{{ copied ? '已複製' : '分享' }}</span>
                </button>
                <button
                    type="button"
                    class="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white transition hover:scale-105 hover:bg-white/10 active:scale-90"
                    aria-label="撒花慶祝"
                    title="撒花慶祝"
                    @click="emit('celebrate')"
                >
                    <span class="material-symbols-rounded text-xl" aria-hidden="true">celebration</span>
                </button>
            </div>

            <div class="flex items-center justify-between pt-0.5 text-xs text-white/60">
                <button type="button" class="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:text-white" @click="emit('replay')">
                    <span class="material-symbols-rounded text-base" aria-hidden="true">replay</span>
                    重看一次
                </button>
                <NuxtLink to="/profile" class="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:text-white">
                    <span>觀看統計</span>
                    <span class="material-symbols-rounded text-base" aria-hidden="true">arrow_forward</span>
                </NuxtLink>
            </div>
        </div>
    </section>
</template>
