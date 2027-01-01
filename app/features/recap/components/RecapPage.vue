<script setup>
import { RECAP_WINDOW_LABEL, resolveSafeTimeZone } from '#shared/utils/recap'
import { unlockRecapAudio } from '../utils/recapSoundtrack'
import RecapStoryPlayer from './RecapStoryPlayer.vue'

const appConfig = useAppConfig()
const router = useRouter()
const { whenUserReady } = useAuthUserId()

const loading = ref(true)
const loadError = ref(false)
const recap = ref(null)

async function fetchRecap() {
    loading.value = true
    loadError.value = false
    try {
        await useSupabaseClient().auth.getSession().catch(() => null)
        recap.value = await $fetch('/api/recap', { query: { tz: resolveSafeTimeZone() } })
    } catch (err) {
        console.error('Failed to load year recap:', err)
        loadError.value = true
    } finally {
        loading.value = false
    }
}

const exitRecap = () => (window.history.length > 1 ? router.back() : navigateTo('/'))

onMounted(() => unlockRecapAudio())
whenUserReady(fetchRecap)

useHead(() => ({
    title: recap.value?.year ? `${recap.value.year} 年度回顧 | ${appConfig.siteName}` : `年度回顧 | ${appConfig.siteName}`,
}))
</script>

<template>
    <div class="min-h-[100dvh] w-full bg-[#0A0A0A] text-[#F5F4F0]">
        <!-- Loading -->
        <div v-if="loading" class="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
            <div class="size-7 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            <p class="mt-4 text-sm font-medium text-white/70">整理年度觀看紀錄中</p>
        </div>

        <!-- Error -->
        <div v-else-if="loadError || !recap" class="flex min-h-[100dvh] items-center justify-center px-6 text-center">
            <div class="w-full max-w-sm space-y-5 border-t border-white/15 pt-6">
                <p class="text-xs font-bold tracking-[0.16em] uppercase text-white/45">ERROR</p>
                <h1 class="text-xl font-bold">無法載入年度回顧</h1>
                <p class="text-sm text-white/60">請稍後再試或重新整理頁面。</p>
                <div class="flex justify-center gap-2 pt-2">
                    <button type="button" class="inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-bold text-gray-950 transition hover:opacity-90" @click="fetchRecap">重試</button>
                    <button type="button" class="inline-flex h-10 items-center rounded-full border border-white/15 px-5 text-sm font-semibold text-white transition hover:bg-white/10" @click="exitRecap">返回</button>
                </div>
            </div>
        </div>

        <!-- Locked (outside Dec 16–Jan 15) or Empty Year -->
        <div v-else-if="!recap.available || recap.empty" class="flex min-h-[100dvh] items-center justify-center px-6">
            <div class="w-full max-w-md rounded-2xl bg-[#F4EFE6] p-7 text-[#111] shadow-2xl">
                <div class="flex items-center justify-between border-b border-black/15 pb-3 text-[0.6875rem] font-bold tracking-[0.16em] uppercase text-[#635C56] tabular-nums">
                    <span>ANIMETV · {{ recap.year || recap.window?.year }}</span>
                    <span>{{ recap.available ? 'NO RECORDS' : RECAP_WINDOW_LABEL }}</span>
                </div>

                <template v-if="!recap.available">
                    <h1 class="mt-5 text-2xl font-black tracking-tight">{{ recap.window?.year }} 年度回顧尚未開放</h1>
                    <p class="mt-2 text-sm leading-relaxed text-[#524C46]">年度回顧於每年 12 月 16 日至隔年 1 月 15 日開放查看。</p>
                    <div v-if="recap.window?.daysUntilOpen > 0" class="mt-6 flex items-baseline justify-between border-y border-black/12 py-4 tabular-nums">
                        <span class="text-xs font-semibold text-[#635C56]">距離開放</span>
                        <span class="text-3xl font-black">{{ recap.window.daysUntilOpen }} <span class="text-sm font-bold">天</span></span>
                    </div>
                    <div class="mt-6 flex items-center justify-between">
                        <span class="text-xs text-[#635C56]">{{ recap.window?.openDateLabel }} 開啟</span>
                        <NuxtLink to="/" class="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#111] px-5 text-sm font-bold text-white transition hover:opacity-90">
                            <span>回首頁</span>
                            <span class="material-symbols-rounded text-base" aria-hidden="true">arrow_forward</span>
                        </NuxtLink>
                    </div>
                </template>

                <template v-else>
                    <h1 class="mt-5 text-2xl font-black tracking-tight">{{ recap.user?.displayName }}，{{ recap.year }} 年還沒有觀看紀錄</h1>
                    <p class="mt-2 text-sm leading-relaxed text-[#524C46]">{{ recap.year }} 年尚未累積到播放紀錄，開始追番後下次年度回顧就會幫你完整記錄。</p>
                    <p v-if="recap.overview?.favoritesTotalCount > 0" class="mt-3 text-xs font-semibold text-[#635C56]">目前收藏清單中有 {{ recap.overview.favoritesTotalCount }} 部待看作品。</p>
                    <div class="mt-6 flex justify-end gap-2">
                        <button type="button" class="inline-flex h-10 items-center rounded-full border border-black/15 px-4 text-sm font-semibold transition hover:bg-black/5" @click="exitRecap">返回</button>
                        <NuxtLink to="/" class="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#111] px-5 text-sm font-bold text-white transition hover:opacity-90">
                            <span>逛逛新番</span>
                            <span class="material-symbols-rounded text-base" aria-hidden="true">arrow_forward</span>
                        </NuxtLink>
                    </div>
                </template>
            </div>
        </div>

        <!-- Story Player -->
        <RecapStoryPlayer v-else :recap="recap" @close="exitRecap" />

        <GlobalToast />
    </div>
</template>
