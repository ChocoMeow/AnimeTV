<script setup>
import { useRecapAvailability } from '../composables/useRecapAvailability'
import { unlockRecapAudio } from '../utils/recapSoundtrack'

const props = defineProps({
    variant: {
        type: String,
        default: 'profile',
        validator: (v) => ['home', 'profile', 'mobile'].includes(v),
    },
})

const { isRecapAvailable, showHomeBanner, recapYear, daysRemaining, dismissBanner } = useRecapAvailability()

const visible = computed(() => (props.variant === 'home' ? showHomeBanner.value : isRecapAvailable.value))
const radiusClass = computed(() => (props.variant === 'home' ? 'rounded-[1.4rem] sm:rounded-[1.75rem]' : 'rounded-3xl'))
const countdownText = computed(() => (daysRemaining.value <= 1 ? '最後一天' : `限時 ${daysRemaining.value} 天`))
</script>

<template>
    <div v-if="visible">
        <div
            class="recap-banner group relative overflow-hidden bg-[#101013] text-white shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)] ring-1 ring-black/10 transition-transform duration-300 hover:-translate-y-0.5 dark:ring-white/12"
            :class="[radiusClass, variant === 'mobile' ? 'px-4 py-3.5' : 'px-5 py-4 sm:px-7 sm:py-5']"
        >
            <!-- Subtle editorial sheen + faint oversized year watermark -->
            <div class="recap-banner-glow pointer-events-none absolute inset-0" aria-hidden="true" />
            <span
                class="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 select-none text-[5.5rem] font-black leading-none tracking-tighter text-white/[0.05] tabular-nums sm:right-24 sm:text-[6.5rem]"
                aria-hidden="true"
            >
                {{ recapYear }}
            </span>

            <div class="relative z-10 flex items-center justify-between gap-3">
                <NuxtLink to="/recap" class="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4" @click="unlockRecapAudio">
                    <!-- Clean frosted Year badge -->
                    <span class="shrink-0 rounded-xl bg-white/12 px-2.5 py-1.5 text-xs font-black tracking-tight text-white ring-1 ring-white/15 tabular-nums sm:rounded-2xl sm:px-3.5 sm:py-2 sm:text-sm">
                        {{ recapYear }}
                    </span>

                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                            <p class="truncate text-base font-black tracking-tight text-white sm:text-lg">
                                你的年度回顧開播啦
                            </p>
                            <span class="hidden shrink-0 rounded-full bg-white/12 px-2 py-0.5 text-[0.6875rem] font-bold text-white/85 sm:inline-block">
                                {{ countdownText }}
                            </span>
                        </div>
                        <p class="mt-0.5 truncate text-xs text-white/70 sm:text-sm">
                            戴上耳機，看看 {{ recapYear }} 年最常陪你的作品 ♪
                        </p>
                    </div>

                    <span class="material-symbols-rounded shrink-0 text-xl text-white/65 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white" aria-hidden="true">
                        arrow_forward
                    </span>
                </NuxtLink>

                <button
                    v-if="variant === 'home'"
                    type="button"
                    class="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white/45 transition hover:bg-white/10 hover:text-white"
                    aria-label="關閉提示"
                    @click="dismissBanner"
                >
                    <span class="material-symbols-rounded text-lg" aria-hidden="true">close</span>
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.recap-banner-glow {
    background:
        radial-gradient(ellipse 50% 140% at 10% 0%, rgba(255, 255, 255, 0.14) 0%, transparent 68%),
        radial-gradient(ellipse 40% 130% at 92% 100%, rgba(251, 191, 36, 0.12) 0%, transparent 68%);
}
</style>
