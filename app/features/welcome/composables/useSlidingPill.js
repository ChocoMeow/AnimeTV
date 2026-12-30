/**
 * Tracks the active button's bounding box inside a pill tab container
 * and animates a single sliding indicator pill across variable-width items.
 */
export function useSlidingPill(containerRef, activeIndexRef) {
    const btnEls = ref([])
    const pill = reactive({ x: 0, y: 0, w: 0, h: 0, ready: false, animate: false })
    let resizeObserver = null

    function setBtnRef(idx, el) {
        if (el) btnEls.value[idx] = el
    }

    function sync(animate = true) {
        if (!import.meta.client) return
        const btn = btnEls.value[activeIndexRef.value]
        if (!btn) return
        pill.animate = animate && pill.ready
        pill.x = btn.offsetLeft
        pill.y = btn.offsetTop
        pill.w = btn.offsetWidth
        pill.h = btn.offsetHeight
        pill.ready = true
    }

    const pillStyle = computed(() => ({
        width: `${pill.w}px`,
        height: `${pill.h}px`,
        transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
    }))

    watch(activeIndexRef, () => nextTick(() => sync(true)))

    watch(
        containerRef,
        (el) => {
            if (!import.meta.client) return
            if (resizeObserver) {
                resizeObserver.disconnect()
                resizeObserver = null
            }
            if (!el) return
            nextTick(() => {
                sync(false)
                if ('ResizeObserver' in window) {
                    resizeObserver = new ResizeObserver(() => sync(false))
                    resizeObserver.observe(el)
                }
            })
        },
        { flush: 'post' },
    )

    onBeforeUnmount(() => {
        if (resizeObserver) resizeObserver.disconnect()
    })

    return { pill, pillStyle, setBtnRef, sync }
}
