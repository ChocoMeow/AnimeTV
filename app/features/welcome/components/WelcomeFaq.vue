<script setup>
import { welcomeFaqs } from '~/features/welcome/data/faqs'

const props = defineProps({
    armed: { type: Boolean, default: false },
    revealed: { type: Boolean, default: true },
})

const appConfig = useAppConfig()
const faqs = computed(() => welcomeFaqs(appConfig.siteName))
const isWaitingReveal = computed(() => props.armed && !props.revealed)

const openItems = ref(new Set([0]))

function toggle(i) {
    const next = new Set(openItems.value)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    openItems.value = next
}
</script>

<template>
    <div class="faq-list" :class="{ 'is-waiting': isWaitingReveal, 'is-revealed': revealed }">
        <article
            v-for="(item, i) in faqs"
            :key="item.q"
            class="faq-item"
            :class="{ 'faq-item--open': openItems.has(i) }"
            :style="{ '--faq-delay': `${i * 85}ms` }"
        >
            <button
                type="button"
                class="faq-question"
                :aria-expanded="openItems.has(i)"
                @click="toggle(i)"
            >
                <span class="faq-question-text">{{ item.q }}</span>
                <span class="material-symbols-rounded faq-icon" aria-hidden="true">expand_more</span>
            </button>
            <div class="faq-body" :class="{ 'faq-body--open': openItems.has(i) }">
                <div class="faq-body-inner">
                    <p class="faq-answer">{{ item.a }}</p>
                </div>
            </div>
        </article>
    </div>
</template>

<style scoped>
.faq-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
}

.faq-item {
    width: 100%;
    border-radius: 1.25rem;
    border: 1px solid rgba(13, 13, 13, 0.08);
    background: #ffffff;
    box-shadow: 0 2px 12px -6px rgba(13, 13, 13, 0.06);
    overflow: hidden;
    transition:
        border-color 320ms cubic-bezier(0.22, 1, 0.36, 1),
        box-shadow 320ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 620ms cubic-bezier(0.22, 1, 0.36, 1) var(--faq-delay, 0ms),
        opacity 520ms ease var(--faq-delay, 0ms);
}

.dark .faq-item {
    border-color: rgba(255, 255, 255, 0.08);
    background: #141416;
    box-shadow: none;
}

.faq-list.is-waiting .faq-item {
    opacity: 0;
    transform: translateY(28px) scale(0.98);
}

.faq-item:hover {
    border-color: rgba(13, 13, 13, 0.16);
}

.dark .faq-item:hover {
    border-color: rgba(255, 255, 255, 0.16);
}

.faq-item--open {
    border-color: rgba(13, 13, 13, 0.24);
    box-shadow: 0 14px 32px -18px rgba(13, 13, 13, 0.14);
}

.dark .faq-item--open {
    border-color: rgba(255, 255, 255, 0.24);
    box-shadow: 0 14px 34px -18px rgba(0, 0, 0, 0.55);
}

.faq-question {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    padding: 1.05rem 1.25rem;
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.45;
    text-align: left;
    color: #0a0a0a;
    background: transparent;
    border: none;
    cursor: pointer;
    user-select: none;
}

.dark .faq-question {
    color: #f5f5f0;
}

.faq-question:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px rgba(13, 13, 13, 0.45);
}

.dark .faq-question:focus-visible {
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.45);
}

.faq-question-text {
    flex: 1;
    min-width: 0;
}

.faq-icon {
    font-size: 1.35rem;
    color: #71717a;
    transition:
        transform 350ms cubic-bezier(0.22, 1, 0.36, 1),
        color 280ms ease;
}

.dark .faq-icon {
    color: #a1a1aa;
}

.faq-item--open .faq-icon {
    color: #0a0a0a;
    transform: rotate(180deg);
}

.dark .faq-item--open .faq-icon {
    color: #ffffff;
}

.faq-body {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.faq-body--open {
    grid-template-rows: 1fr;
}

.faq-body-inner {
    overflow: hidden;
    min-height: 0;
}

.faq-answer {
    margin: 0;
    padding: 0 1.25rem 1.2rem;
    font-size: 0.875rem;
    line-height: 1.7;
    color: #52525b;
    opacity: 0;
    transform: translateY(-0.35rem);
    transition:
        opacity 300ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 350ms cubic-bezier(0.22, 1, 0.36, 1);
}

.faq-body--open .faq-answer {
    opacity: 1;
    transform: translateY(0);
}

.dark .faq-answer {
    color: #a1a1aa;
}

@media (prefers-reduced-motion: reduce) {
    .faq-item,
    .faq-icon,
    .faq-body,
    .faq-answer {
        transition: none !important;
    }

    .faq-list.is-waiting .faq-item {
        opacity: 1;
        transform: none;
    }

    .faq-body:not(.faq-body--open) .faq-answer {
        opacity: 0;
    }

    .faq-body--open .faq-answer {
        opacity: 1;
        transform: none;
    }
}
</style>
