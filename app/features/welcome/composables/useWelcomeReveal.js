/**
 * One-shot scroll-reveal helper for welcome page sections.
 * SSR-safe: starts un-armed on the server so SSR HTML stays visible,
 * then arms on client mount (skipped when prefers-reduced-motion is set)
 * and flips `isRevealed` once the element enters the viewport.
 */
export function useWelcomeReveal(targetRef, options = {}) {
    const threshold = options.threshold ?? 0.14
    const rootMargin = options.rootMargin ?? '0px 0px -8% 0px'
    const trackVisibility = options.trackVisibility ?? false

    const isArmed = ref(false)
    const isRevealed = ref(false)
    const isVisible = ref(true)
    let observer = null

    onMounted(() => {
        if (!import.meta.client) return
        const el = targetRef.value
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

        if (reduced || !el || !('IntersectionObserver' in window)) {
            isRevealed.value = true
            return
        }

        isArmed.value = true

        // If already scrolled past or well inside the viewport on load, reveal on next frame
        const rect = el.getBoundingClientRect()
        const inView = rect.top < window.innerHeight * 0.92 && rect.bottom > 0
        if (inView) {
            requestAnimationFrame(() => {
                isRevealed.value = true
            })
            if (!trackVisibility) return
        } else if (trackVisibility) {
            isVisible.value = false
        }

        observer = new IntersectionObserver(
            (entries) => {
                const hit = entries.some((entry) => entry.isIntersecting)
                if (trackVisibility) isVisible.value = hit
                if (hit && !isRevealed.value) {
                    isRevealed.value = true
                    if (!trackVisibility) {
                        observer?.disconnect()
                        observer = null
                    }
                }
            },
            { threshold: trackVisibility ? [0, threshold] : threshold, rootMargin },
        )
        observer.observe(el)
    })

    onBeforeUnmount(() => {
        if (observer) {
            observer.disconnect()
            observer = null
        }
    })

    const revealClass = computed(() => ({
        'reveal-armed': isArmed.value && !isRevealed.value,
        'reveal-in': isRevealed.value,
    }))

    return { isArmed, isRevealed, isVisible, revealClass }
}
