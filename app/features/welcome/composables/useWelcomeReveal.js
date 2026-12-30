/**
 * One-shot scroll-reveal helper for welcome page sections.
 * SSR-safe: starts un-armed on the server so SSR HTML stays visible,
 * then arms on client mount (skipped when prefers-reduced-motion is set)
 * and flips `isRevealed` once the element enters the viewport.
 */
export function useWelcomeReveal(targetRef, options = {}) {
    const threshold = options.threshold ?? 0.14
    const rootMargin = options.rootMargin ?? '0px 0px -8% 0px'

    const isArmed = ref(false)
    const isRevealed = ref(false)
    let observer = null

    onMounted(() => {
        if (!import.meta.client) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            isRevealed.value = true
            return
        }

        const el = targetRef.value
        if (!el || !('IntersectionObserver' in window)) {
            isRevealed.value = true
            return
        }

        isArmed.value = true

        // If already scrolled past or well inside the viewport on load, reveal on next frame
        const rect = el.getBoundingClientRect()
        if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
            requestAnimationFrame(() => {
                isRevealed.value = true
            })
            return
        }

        observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    isRevealed.value = true
                    observer?.disconnect()
                    observer = null
                }
            },
            { threshold, rootMargin },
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

    return { isArmed, isRevealed, revealClass }
}
