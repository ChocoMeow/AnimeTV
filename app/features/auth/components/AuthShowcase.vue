<script setup>
// A ring of anime banners seen from inside, spinning slowly above the login form.
// Each card is cut into narrow strips so the ring is round instead of a polygon.
const STRIPS = 12
const MIN_CARDS = 10
const MS_PER_CARD = 7000
const CARD_PITCH = 1.045 // card width plus the gap after it, in card widths

const { data } = useFetch('/api/public/welcome-preview', {
    key: 'login-showcase',
    server: false,
    pick: ['heroSlides'],
})

const cards = computed(() => {
    const slides = data.value?.heroSlides ?? []
    return slides.length ? Array(Math.ceil(MIN_CARDS / slides.length)).fill(slides).flat() : []
})

const stageStyle = computed(() => ({
    '--strips': STRIPS,
    '--radius-ratio': (cards.value.length * CARD_PITCH) / (2 * Math.PI),
    '--spin-duration': `${cards.value.length * MS_PER_CARD}ms`,
}))

function stripStyle(card, strip) {
    const offset = ((strip + 0.5) / STRIPS - 0.5) / CARD_PITCH
    return { '--strip': strip, '--angle': `${(-360 * (card + offset)) / cards.value.length}deg` }
}

// Dragging scrubs the CSS spin animation; letting go eases its speed back to normal
const ring = useTemplateRef('ring')
let spin = null
let speed = 1
let lastMove = null
let easeFrame = 0

function onDragStart(event) {
    cancelAnimationFrame(easeFrame)
    event.currentTarget.setPointerCapture(event.pointerId)
    spin = ring.value.getAnimations()[0]
    speed = 0
    lastMove = event
}

function onDrag(event) {
    if (!lastMove) return
    const pitch = ring.value.offsetWidth * CARD_PITCH
    const delta = ((lastMove.clientX - event.clientX) / pitch) * MS_PER_CARD
    const total = cards.value.length * MS_PER_CARD
    // Staying one full turn ahead keeps a backwards drag from reaching the start of the animation
    spin.currentTime = total + ((spin.currentTime + delta) % total)
    speed = 0.7 * speed + 0.3 * (delta / Math.max(1, event.timeStamp - lastMove.timeStamp))
    lastMove = event
}

function onDragEnd(event) {
    if (!lastMove) return
    if (event.timeStamp - lastMove.timeStamp > 80) speed = 0
    lastMove = null
    easeSpeed()
}

function easeSpeed() {
    speed += (1 - speed) * 0.04
    const settled = Math.abs(1 - speed) < 0.01
    spin.playbackRate = settled ? 1 : speed
    if (!settled) easeFrame = requestAnimationFrame(easeSpeed)
}

onBeforeUnmount(() => cancelAnimationFrame(easeFrame))
</script>

<template>
    <div class="showcase" aria-hidden="true">
        <div
            v-if="cards.length"
            class="stage"
            :style="stageStyle"
            @pointerdown="onDragStart"
            @pointermove="onDrag"
            @pointerup="onDragEnd"
            @pointercancel="onDragEnd"
        >
            <div ref="ring" class="ring">
                <template v-for="(slide, card) in cards" :key="card">
                    <div v-for="(_, strip) in STRIPS" :key="strip" class="strip" :style="stripStyle(card, strip)">
                        <div class="strip-content">
                            <AppImage
                                :src="slide.banner || slide.image"
                                class="absolute inset-0"
                                loading="eager"
                                :placeholder="false"
                                :reveal="false"
                            />
                            <div class="absolute inset-0 bg-gradient-to-t from-gray-950/90 to-transparent to-55%" />
                            <p class="absolute inset-x-0 bottom-0 line-clamp-2 p-5 text-left text-base font-semibold leading-snug text-white/90 sm:p-7 sm:text-lg">
                                {{ slide.title }}
                            </p>
                        </div>
                    </div>
                </template>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* The height is reserved so the form never shifts while the banners load */
.showcase {
    height: calc(33svh + 3.5rem);
}

.stage {
    --ratio: 0.66;
    --max-width: calc(100vw - 56px);
    --depth: 0.82;
    --card-width: min(var(--max-width), 33svh / var(--ratio));
    --radius: calc(var(--card-width) * var(--radius-ratio));

    position: relative;
    height: 100%;
    perspective: calc(var(--radius) * var(--depth));
    /* Seen from above, so the sides bend down around the form */
    perspective-origin: 50% -50%;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    animation: rise 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@media (min-width: 48rem) {
    .stage {
        --ratio: 0.58;
        --max-width: min(68vw, 620px);
        --depth: 0.66;
    }
}

@media (min-width: 64rem) {
    .stage {
        --ratio: 0.54;
        --max-width: min(54vw, 780px);
        --depth: 0.56;
    }
}

.stage:active {
    cursor: grabbing;
}

.ring {
    position: absolute;
    bottom: 1.5rem;
    left: calc(50% - var(--card-width) / 2);
    width: var(--card-width);
    height: calc(var(--card-width) * var(--ratio));
    transform-style: preserve-3d;
    animation: spin var(--spin-duration) linear infinite;
}

.stage:active .ring {
    animation-play-state: paused;
}

/* 1px of overlap on each side hides the seams between strips */
.strip {
    --strip-width: calc(var(--card-width) / var(--strips));

    position: absolute;
    inset-block: 0;
    left: calc(50% - var(--strip-width) / 2 - 1px);
    width: calc(var(--strip-width) + 2px);
    overflow: hidden;
    backface-visibility: hidden;
    transform: rotateY(var(--angle)) translateZ(calc(-1 * var(--radius)));
}

.strip-content {
    position: relative;
    width: var(--card-width);
    height: 100%;
    overflow: hidden;
    border-radius: 1.5rem;
    transform: translateX(calc(1px - var(--strip) * var(--strip-width)));
}

@keyframes spin {
    from { transform: translateZ(var(--radius)) rotateY(0deg); }
    to { transform: translateZ(var(--radius)) rotateY(360deg); }
}

@keyframes rise {
    from {
        opacity: 0;
        transform: translateY(34px) scale(0.96);
    }
}

@media (prefers-reduced-motion: reduce) {
    .stage { animation: none; }
    .ring { animation-play-state: paused; }
}
</style>
