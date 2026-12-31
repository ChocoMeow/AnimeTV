/** Long-press → tooltip drawer (mobile PWA). One press at a time. */
const LONG_MS = 450
const MOVE_PX = 10
const LOCK = 'anime-tooltip-pressing'

/**
 * @param {(item: object, el: Element, options?: object) => void} openTooltip
 * @param {() => boolean} [enabled]
 */
export function useAnimeTooltipPress(openTooltip, enabled = () => true) {
    let timer = null
    let suppressClick = false
    let x0 = 0
    let y0 = 0

    function clearSelection() {
        globalThis.getSelection?.()?.removeAllRanges?.()
    }

    function clear() {
        clearTimeout(timer)
        timer = null
        document.documentElement.classList.remove(LOCK)
    }

    function onDown(item, e) {
        if (!enabled() || !openTooltip || !item) return
        if (e.pointerType === 'mouse' && e.button !== 0) return
        const el = e.currentTarget
        suppressClick = false
        x0 = e.clientX
        y0 = e.clientY
        clear()
        document.documentElement.classList.add(LOCK)
        clearSelection()
        timer = setTimeout(() => {
            timer = null
            suppressClick = true
            clearSelection()
            openTooltip(item, el, { delay: 0, fromLongPress: true })
            navigator.vibrate?.(10)
        }, LONG_MS)
    }

    function onMove(e) {
        if (!timer) return
        if (Math.abs(e.clientX - x0) > MOVE_PX || Math.abs(e.clientY - y0) > MOVE_PX) clear()
    }

    function onClick(e) {
        if (!suppressClick) return
        e.preventDefault()
        e.stopPropagation()
        suppressClick = false
    }

    function pressBind(item) {
        if (!enabled()) return {}
        return {
            draggable: false,
            onPointerdown: (e) => onDown(item, e),
            onPointermove: onMove,
            onPointerup: clear,
            onPointercancel: clear,
            onClick,
            onContextmenu: (e) => e.preventDefault(),
            onDragstart: (e) => e.preventDefault(),
        }
    }

    onBeforeUnmount(clear)
    return { pressBind }
}
