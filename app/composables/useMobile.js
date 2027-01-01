const MD = 768 // Tailwind `md`

const isNarrow = ref(false) // width < md — layout, drawer ↔ dialog
const isMobile = ref(false) // narrow OR touch — PWA chrome, pull-to-refresh
const isStandalone = ref(false) // installed / display-mode standalone|minimal-ui
const canHover = ref(false) // fine pointer with real hover
let listening = false

function readStandalone() {
    if (typeof window === 'undefined') return false
    return (
        window.matchMedia('(display-mode: standalone)').matches
        || window.matchMedia('(display-mode: minimal-ui)').matches
        || Boolean(window.navigator?.standalone)
    )
}

function sync() {
    if (typeof window === 'undefined') return
    const narrow = window.innerWidth < MD
    isNarrow.value = narrow
    isMobile.value = narrow || 'ontouchstart' in window
    isStandalone.value = readStandalone()
    canHover.value = window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/** Mobile + installed PWA (same gate as bottom nav). */
const isMobilePwa = computed(() => isMobile.value && isStandalone.value)

export function useMobile() {
    if (import.meta.client && !listening) {
        sync()
        window.addEventListener('resize', sync)
        for (const q of ['(display-mode: standalone)', '(display-mode: minimal-ui)', '(hover: hover) and (pointer: fine)']) {
            window.matchMedia(q).addEventListener('change', sync)
        }
        listening = true
    }
    return {
        isNarrow: readonly(isNarrow),
        isMobile: readonly(isMobile),
        isStandalone: readonly(isStandalone),
        canHover: readonly(canHover),
        isMobilePwa,
    }
}
