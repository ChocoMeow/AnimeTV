<script setup>
/** Vaul / iOS sheet — pull down to dismiss (handle, header, or content-at-top). */
const MS = 400
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const CLOSE_Y = 100
const CLOSE_V = 0.5

const props = defineProps({
    modelValue: { type: Boolean, required: true },
    title: { type: String, default: '' },
    persistent: { type: Boolean, default: false },
    maxHeight: { type: String, default: 'max-h-[90vh]' },
    showDragHandle: { type: Boolean, default: true },
    /** No title bar; content (e.g. media) bleeds under the grabber */
    flush: { type: Boolean, default: false },
    zClass: { type: String, default: 'z-50' },
})

const showHeader = computed(() => !props.flush && (!!props.title || !!useSlots().header))

const emit = defineEmits(['update:modelValue'])

const drawerRef = ref(null)
const contentRef = ref(null)
const teleportTo = shallowRef('body')

let dragging = false
let fromContent = false
let tracking = false
let startX = 0
let startY = 0
let lastY = 0
let lastT = 0
let velocity = 0
let ty = 0
let sheetH = 0

const yOf = (e) => (e.touches ? e.touches[0].clientY : e.clientY)

function close() {
    if (!props.persistent) emit('update:modelValue', false)
}

function lockScroll(on) {
    if (import.meta.client) document.body.style.overflow = on ? 'hidden' : ''
}

function setSheet(y, transition = 'none') {
    const el = drawerRef.value
    if (!el) return
    el.style.transition = transition
    el.style.transform = `translate3d(0, ${y}px, 0)`
}

function begin(y, content = false) {
    if (props.persistent || !drawerRef.value) return
    dragging = true
    fromContent = content
    startY = lastY = y
    lastT = Date.now()
    velocity = ty = 0
    sheetH = drawerRef.value.getBoundingClientRect().height
    setSheet(0)
}

function move(y, e) {
    if (!dragging) return
    const now = Date.now()
    if (now > lastT) velocity = (y - lastY) / (now - lastT)
    lastY = y
    lastT = now
    ty = Math.max(0, y - startY)
    setSheet(ty)
    if (e?.cancelable) e.preventDefault()
}

function end() {
    if (!dragging || !drawerRef.value) return
    const dismiss = !props.persistent && (ty > CLOSE_Y || velocity > CLOSE_V)
    setSheet(dismiss ? sheetH : 0, `transform ${MS}ms ${EASE}`)
    if (dismiss) setTimeout(() => emit('update:modelValue', false), MS)
    dragging = fromContent = tracking = false
    ty = velocity = 0
}

function onHandleStart(e) {
    begin(yOf(e))
    e.preventDefault()
}

function onContentStart(e) {
    if (props.persistent || e.touches?.length !== 1) return
    const { clientX, clientY } = e.touches[0]
    startX = clientX
    startY = lastY = clientY
    lastT = Date.now()
    tracking = true
}

function onContentMove(e) {
    if (!tracking || props.persistent || e.touches?.length !== 1) return
    const t = e.touches[0]
    if (!dragging) {
        const dx = t.clientX - startX
        const dy = t.clientY - startY
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) return (tracking = false)
        // Only pull-down dismiss when content is scrolled to the top
        if (dy < 8 || (contentRef.value?.scrollTop ?? 0) > 1) {
            if (dy >= 8) tracking = false
            return
        }
        begin(t.clientY, true)
    }
    move(t.clientY, e)
}

function onDocMove(e) {
    if (dragging && !fromContent) move(yOf(e), e)
}

function onDocEnd() {
    if (dragging && !fromContent) end()
}

function onContentEnd() {
    tracking = false
    if (dragging && fromContent) end()
}

function reset() {
    if (!drawerRef.value) return
    drawerRef.value.style.transform = drawerRef.value.style.transition = ''
}

function onKey(e) {
    if (e.key === 'Escape') close()
}

function syncTeleport() {
    teleportTo.value = document.fullscreenElement || 'body'
}

const touchMoveOpts = { passive: false }

function bindDrag(on) {
    const fn = on ? 'addEventListener' : 'removeEventListener'
    document[fn]('mousemove', onDocMove)
    document[fn]('mouseup', onDocEnd)
    document[fn]('touchmove', onDocMove, touchMoveOpts)
    document[fn]('touchend', onDocEnd)
}

watch(
    () => props.modelValue,
    (open) => {
        if (open) {
            syncTeleport()
            lockScroll(true)
            bindDrag(true)
            nextTick(reset)
        } else {
            bindDrag(false)
            lockScroll(false)
            dragging = fromContent = tracking = false
            nextTick(reset)
        }
    },
    { immediate: true },
)

onMounted(() => {
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', syncTeleport)
})

onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('fullscreenchange', syncTeleport)
    bindDrag(false)
    lockScroll(false)
})
</script>

<template>
    <Teleport :to="teleportTo">
        <Transition name="drawer" appear>
            <div
                v-if="modelValue"
                data-no-ptr
                class="surface-overlay fixed inset-0 flex items-end justify-center"
                :class="zClass"
                @click.self="close()"
            >
                <div
                    ref="drawerRef"
                    class="drawer-sheet surface-sheet relative flex w-full flex-col md:mx-auto md:max-w-[31.25em]"
                    :class="[maxHeight, flush && 'overflow-hidden']"
                    @click.stop
                >
                    <div
                        v-if="showDragHandle"
                        class="z-30 flex cursor-grab touch-none select-none justify-center active:cursor-grabbing"
                        :class="flush
                            ? 'absolute inset-x-0 top-0 pb-2 pt-3'
                            : 'shrink-0 pb-2 pt-3'"
                        @mousedown="onHandleStart"
                        @touchstart="onHandleStart"
                    >
                        <div class="sheet-grabber" />
                    </div>

                    <div
                        v-if="showHeader"
                        class="flex shrink-0 cursor-grab touch-none select-none items-center justify-between px-4 pb-4 pt-2 active:cursor-grabbing"
                        @mousedown="onHandleStart"
                        @touchstart="onHandleStart"
                    >
                        <slot name="header">
                            <h3 v-if="title" class="text-xl font-bold text-gray-900 dark:text-white">
                                {{ title }}
                            </h3>
                        </slot>
                    </div>

                    <div
                        ref="contentRef"
                        class="min-h-0 flex-1 overflow-y-auto overscroll-contain"
                        :class="[
                            flush ? 'px-0 pt-0' : 'px-4 pt-4',
                            $slots.footer ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom,0em))]',
                        ]"
                        @touchstart.passive="onContentStart"
                        @touchmove="onContentMove"
                        @touchend="onContentEnd"
                        @touchcancel="onContentEnd"
                    >
                        <slot />
                    </div>

                    <div
                        v-if="$slots.footer"
                        class="shrink-0 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0em))]"
                    >
                        <slot name="footer" />
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.drawer-sheet {
    will-change: transform;
    backface-visibility: hidden;
    /* Cover 1px transform seam at viewport bottom */
    margin-bottom: -3px;
    padding-bottom: 3px;
}

.drawer-enter-active,
.drawer-leave-active {
    transition: opacity 400ms cubic-bezier(0.32, 0.72, 0, 1);
}

.drawer-enter-active > .drawer-sheet,
.drawer-leave-active > .drawer-sheet {
    transition: transform 400ms cubic-bezier(0.32, 0.72, 0, 1);
}

.drawer-enter-from,
.drawer-leave-to {
    opacity: 0;
}

.drawer-enter-from > .drawer-sheet,
.drawer-leave-to > .drawer-sheet {
    transform: translate3d(0, 100%, 0);
}

@media (prefers-reduced-motion: reduce) {
    .drawer-enter-active,
    .drawer-leave-active,
    .drawer-enter-active > .drawer-sheet,
    .drawer-leave-active > .drawer-sheet {
        transition-duration: 1ms;
    }
}
</style>
