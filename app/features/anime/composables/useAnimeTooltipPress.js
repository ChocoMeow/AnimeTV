/** Long-press → tooltip drawer (mobile PWA). One press at a time. */
const LONG_MS = 450
const MOVE_PX = 10
const SCROLL_COOLDOWN_MS = 150

let lastScrollAt = -Infinity
let activeCancel = null
let scrollBound = false

function watchScroll() {
    if (scrollBound || typeof window === 'undefined') return
    scrollBound = true
    window.addEventListener('scroll', () => {
        lastScrollAt = performance.now()
        activeCancel?.()
    }, { capture: true, passive: true })
}

const preventDefault = (e) => e.preventDefault()

/**
 * @param {(item: object, el: Element, options?: object) => void} openTooltip
 * @param {() => boolean} [enabled]
 */
export function useAnimeTooltipPress(openTooltip, enabled = () => true) {
    let timer = null
    let suppressTimer = null
    let abort = null
    let suppressClick = false
    const cache = new WeakMap()

    function clear() {
        clearTimeout(timer)
        timer = null
        abort?.abort()
        abort = null
        if (activeCancel === clear) activeCancel = null
    }

    function onDown(item, e) {
        if (!enabled() || !openTooltip || !item) return
        if (e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return clear()

        clearTimeout(suppressTimer)
        suppressClick = false
        activeCancel?.()
        clear()

        // Ignore touches that catch or continue a momentum scroll
        const downAt = performance.now()
        if (downAt - lastScrollAt < SCROLL_COOLDOWN_MS) return

        const el = e.currentTarget
        const x0 = e.clientX
        const y0 = e.clientY
        const sx0 = window.scrollX
        const sy0 = window.scrollY

        abort = new AbortController()
        const opts = { passive: true, signal: abort.signal }
        const onMove = (ev) => {
            if (ev.isPrimary === false) return clear()
            const pt = ev.touches ? (ev.touches.length === 1 ? ev.touches[0] : null) : ev
            if (!pt || Math.abs(pt.clientX - x0) > MOVE_PX || Math.abs(pt.clientY - y0) > MOVE_PX) clear()
        }
        for (const ev of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur']) {
            window.addEventListener(ev, clear, opts)
        }
        window.addEventListener('pointermove', onMove, opts)
        window.addEventListener('touchmove', onMove, opts)
        window.addEventListener('touchstart', (ev) => ev.touches?.length > 1 && clear(), { capture: true, ...opts })

        activeCancel = clear
        timer = setTimeout(() => {
            const scrolled = lastScrollAt >= downAt || Math.abs(window.scrollX - sx0) > 2 || Math.abs(window.scrollY - sy0) > 2
            clear()
            if (scrolled || !enabled() || !el?.isConnected) return
            suppressClick = true
            suppressTimer = setTimeout(() => { suppressClick = false }, 600)
            globalThis.getSelection?.()?.removeAllRanges?.()
            openTooltip(item, el, { delay: 0, fromLongPress: true })
            navigator.vibrate?.(10)
        }, LONG_MS)
    }

    function onClick(e) {
        if (!suppressClick) return
        e.preventDefault()
        e.stopPropagation()
        clearTimeout(suppressTimer)
        suppressClick = false
    }

    function pressBind(item) {
        if (!enabled() || !item) return {}
        watchScroll()
        let bound = cache.get(item)
        if (!bound) {
            bound = {
                draggable: false,
                onPointerdown: (e) => onDown(item, e),
                onClick,
                onContextmenu: preventDefault,
                onDragstart: preventDefault,
            }
            cache.set(item, bound)
        }
        return bound
    }

    onBeforeUnmount(() => {
        clear()
        clearTimeout(suppressTimer)
    })
    return { pressBind }
}
