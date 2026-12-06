<template>
    <div class="toast-viewport">
        <TransitionGroup
            name="toast"
            tag="div"
            class="toast-stack"
            :class="{ 'has-toasts': toasts.length, 'is-expanded': expanded }"
            @mouseenter="expanded = toasts.length > 0"
            @mouseleave="expanded = false"
        >
            <div v-for="(toast, i) in toasts" :key="toast.id" class="toast-layer" :style="layerStyle(i)">
                <div class="toast" :class="toast.type" role="status" aria-live="polite">
                    <span class="toast-icon" aria-hidden="true">
                        <span class="material-symbols-rounded toast-glyph">{{ ICONS[toast.type] || ICONS.info }}</span>
                    </span>
                    <div class="toast-body">
                        <p class="toast-title">{{ toast.title }}</p>
                        <p v-if="toast.message" class="toast-message">{{ toast.message }}</p>
                    </div>
                    <button type="button" class="toast-close" aria-label="Dismiss" @click="hideToast(toast.id)">
                        <span class="material-symbols-rounded toast-glyph toast-glyph--close">close</span>
                    </button>
                </div>
            </div>
        </TransitionGroup>
    </div>
</template>

<script setup>
const ICONS = { info: 'info', success: 'check', error: 'close', warning: 'warning' }
const { toasts, hideToast } = useToast()
const expanded = ref(false)

watch(() => toasts.value.length, (n) => { if (!n) expanded.value = false })

const layerStyle = (i) => {
    const depth = expanded.value ? 0 : toasts.value.length - 1 - i
    return {
        '--d': depth,
        zIndex: expanded.value ? 1 : i + 1,
        pointerEvents: expanded.value || depth === 0 ? 'auto' : 'none',
    }
}
</script>

<style scoped>
.toast-viewport {
    position: fixed;
    inset-inline: 0;
    z-index: 11000;
    display: flex;
    justify-content: center;
    pointer-events: none;
    padding-inline: 1em;
    bottom: calc(4.25em + (env(safe-area-inset-bottom, 0px) / 2));
}
@media (min-width: 768px) {
    .toast-viewport { bottom: 1.5em; }
}

.toast-stack {
    display: grid;
    position: relative;
    width: 100%;
    max-width: 32em;
}
.toast-stack.has-toasts { pointer-events: auto; }
.toast-stack.is-expanded {
    display: flex;
    flex-direction: column;
    gap: 0.625em;
}

.toast-layer {
    grid-area: 1 / 1;
    width: 100%;
    transform-origin: bottom center;
    transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
    transform: translateY(calc(var(--d, 0) * -0.75em)) scale(calc(1 - var(--d, 0) * 0.05));
    opacity: max(0.5, calc(1 - var(--d, 0) * 0.22));
}
.toast-stack.is-expanded .toast-layer {
    grid-area: auto;
    transform: none;
    opacity: 1;
}

.toast {
    display: flex;
    align-items: center;
    gap: 0.75em;
    width: 100%;
    padding: 0.5em;
    border-radius: 9999px;
    font-size: 0.875em;
    background: var(--bg);
    box-shadow: 0 0.75em 2.5em rgba(0, 0, 0, 0.45);
}
.toast.info { --bg: #1e2f4d; --icon: #4f8fd8; }
.toast.success { --bg: #1a3528; --icon: #3d9b62; }
.toast.error { --bg: #3d2428; --icon: #c45c5c; }
.toast.warning { --bg: #3d2e1a; --icon: #c9a03a; }

.toast-icon,
.toast-close {
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    width: 2.5em;
    height: 2.5em;
    border-radius: 9999px;
}
.toast-icon { background: var(--icon); }
.toast-body { flex: 1; min-width: 0; }
.toast-title {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    line-height: 1;
    color: rgba(255, 255, 255, 0.9);
}
.toast-message {
    margin: 0.35em 0 0;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    font-size: 0.857em;
    line-height: 1.35;
    color: rgba(255, 255, 255, 0.6);
}
.toast-close {
    padding: 0;
    border: 0;
    background: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.8);
    transition: background 0.15s, color 0.15s;
}
.toast-close:hover {
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
}
.toast-glyph {
    display: grid;
    place-items: center;
    width: 1em;
    height: 1em;
    font-size: 1.125em;
    line-height: 1;
    color: #fff;
    font-variation-settings: 'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 20;
}
.toast-glyph--close { font-variation-settings: 'FILL' 0, 'wght' 500, 'GRAD' 0, 'opsz' 20; }

.toast-enter-active,
.toast-leave-active,
.toast-move { transition: opacity 0.32s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1); }
.toast-enter-from { opacity: 0 !important; transform: translateY(1.125em) scale(0.96) !important; }
.toast-leave-to { opacity: 0 !important; transform: translateY(0.75em) scale(0.94) !important; }
.toast-leave-active {
    position: absolute;
    inset-inline: 0;
    bottom: 0;
    pointer-events: none !important;
}
.toast-stack.is-expanded .toast-leave-active { bottom: auto; }
</style>
