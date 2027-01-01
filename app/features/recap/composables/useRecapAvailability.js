import { getRecapWindowStatus, resolveSafeTimeZone } from '#shared/utils/recap'

const DISMISS_PREFIX = 'animetv:recap-banner-dismissed:'

/** Client-safe reactive check for the Year Recap availability window (Dec 16–Jan 15). */
export function useRecapAvailability() {
    const ready = useState('recap-window-ready', () => false)
    const status = useState('recap-window-status', () => ({
        available: false,
        year: new Date().getUTCFullYear(),
        daysUntilOpen: 0,
        daysRemaining: 0,
        openDateLabel: '',
    }))
    const dismissed = useState('recap-banner-dismissed', () => false)

    onMounted(() => {
        if (ready.value) return
        const next = getRecapWindowStatus(new Date(), resolveSafeTimeZone())
        status.value = next
        ready.value = true
        try {
            dismissed.value = localStorage.getItem(`${DISMISS_PREFIX}${next.year}`) === '1'
        } catch {}
    })

    function dismissBanner() {
        dismissed.value = true
        try {
            localStorage.setItem(`${DISMISS_PREFIX}${status.value.year}`, '1')
        } catch {}
    }

    const isRecapAvailable = computed(() => ready.value && status.value.available)

    return {
        isRecapAvailable,
        recapYear: computed(() => status.value.year),
        daysRemaining: computed(() => status.value.daysRemaining),
        showHomeBanner: computed(() => isRecapAvailable.value && !dismissed.value),
        dismissBanner,
    }
}
