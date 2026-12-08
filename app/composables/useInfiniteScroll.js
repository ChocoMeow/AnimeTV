/**
 * Prefetch when a sentinel nears the viewport (IntersectionObserver).
 * rootMargin uses viewport % so mobile and desktop feel similar; sentinel should sit at the end of the list (not the document).
 */
// rootMargin must be px or % — em is rejected by IntersectionObserver
export function useInfiniteScroll(onLoadMore, { rootMargin = '80% 0px' } = {}) {
    const sentinelRef = ref(null)
    let observer = null
    let pending = false

    async function onIntersect(entries) {
        if (!entries.some((e) => e.isIntersecting) || pending) return
        pending = true
        try {
            await onLoadMore()
        } finally {
            pending = false
            await nextTick()
            // Still in view after load — re-observe so the next page can fire
            const el = sentinelRef.value
            if (el && observer) {
                observer.unobserve(el)
                observer.observe(el)
            }
        }
    }

    onMounted(() => {
        observer = new IntersectionObserver(onIntersect, { root: null, rootMargin, threshold: 0 })
        watch(
            sentinelRef,
            (el, prev) => {
                if (prev) observer.unobserve(prev)
                if (el) observer.observe(el)
            },
            { flush: 'post', immediate: true },
        )
    })

    onBeforeUnmount(() => {
        observer?.disconnect()
        observer = null
    })

    return { sentinelRef }
}
