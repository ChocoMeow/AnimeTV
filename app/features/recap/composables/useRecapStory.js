import { formatRecapWatchTime } from '#shared/utils/recap'
import { createRecapSoundtrack, getRecapTrackMeta } from '../utils/recapSoundtrack'

const SLIDE_DURATION_MS = 7800
const HOLD_PAUSE_MS = 220

/**
 * Orchestrates the interactive Year Recap story: auto-advance timer,
 * swipe/tap/hold/keyboard controls, count-ups, confetti, and soundtrack.
 */
export function useRecapStory(recapRef, { onClose }) {
    const slides = computed(() => recapRef.value?.slides || ['intro', 'summary'])
    const theme = computed(() => recapRef.value?.theme || {})
    const watchParts = computed(() => formatRecapWatchTime(recapRef.value?.overview?.totalWatchSeconds))
    const numberOne = computed(() => recapRef.value?.topAnime?.[0] || null)

    const currentIndex = ref(0)
    const slideProgress = ref(0)
    const paused = ref(false)
    const holding = ref(false)
    const direction = ref(1)
    const animatedHours = ref(0)
    const animatedShare = ref(0)

    const audioPlaying = ref(false)
    const audioMuted = ref(false)
    const activeTrack = ref(getRecapTrackMeta(theme.value.id))
    const beatPulse = ref(false)
    const eqHeights = ref([32, 60, 44, 72])
    const confettiPieces = ref([])

    const currentSlide = computed(() => slides.value[currentIndex.value] || 'intro')
    const isLastSlide = computed(() => currentIndex.value >= slides.value.length - 1)

    let soundtrack = null
    let rafId = null
    let lastTs = 0
    let beatTimer = null
    let confettiTimer = null
    let confettiSeq = 0

    // ── Confetti ────────────────────────────────────────────────────────────
    function burstConfetti(withChime = false) {
        if (import.meta.client && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return
        const palette = [theme.value.accent || '#D93829', theme.value.accentDark || '#F05242', '#FBBF24', '#FAF6F0', '#38BDF8']
        const base = ++confettiSeq * 100
        confettiPieces.value = Array.from({ length: 24 }, (_, i) => {
            const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.35
            const dist = 90 + Math.random() * 140
            return {
                id: base + i,
                color: palette[i % palette.length],
                tx: `${Math.round(Math.cos(angle) * dist)}px`,
                ty: `${Math.round(Math.sin(angle) * dist - 40)}px`,
                rot: `${Math.round((Math.random() - 0.5) * 520)}deg`,
                size: `${6 + (i % 4) * 2.5}px`,
                round: i % 3 === 0,
                delay: `${(i % 6) * 22}ms`,
            }
        })
        clearTimeout(confettiTimer)
        confettiTimer = setTimeout(() => { confettiPieces.value = [] }, 1250)
        if (withChime) soundtrack?.playSparkleChime()
    }

    // ── Soundtrack ──────────────────────────────────────────────────────────
    async function ensureAudio() {
        if (!soundtrack || audioMuted.value || audioPlaying.value) return
        audioPlaying.value = await soundtrack.start()
    }

    async function toggleAudio() {
        if (!soundtrack) return
        if (!audioPlaying.value) {
            audioMuted.value = false
            soundtrack.setMuted(false)
            audioPlaying.value = await soundtrack.start()
            return
        }
        audioMuted.value = !audioMuted.value
        soundtrack.setMuted(audioMuted.value)
    }

    async function cycleTrack() {
        if (!soundtrack) return
        activeTrack.value = soundtrack.nextTrack()
        audioMuted.value = false
        soundtrack.setMuted(false)
        if (!audioPlaying.value) audioPlaying.value = await soundtrack.start()
    }

    // ── Progress timer & count-ups ──────────────────────────────────────────
    function stopLoop() {
        if (rafId !== null) cancelAnimationFrame(rafId)
        rafId = null
    }

    function startLoop() {
        stopLoop()
        lastTs = 0
        const step = (ts) => {
            if (!lastTs) lastTs = ts
            const dt = ts - lastTs
            lastTs = ts
            if (!paused.value && !holding.value && !isLastSlide.value) {
                slideProgress.value += dt / SLIDE_DURATION_MS
                if (slideProgress.value >= 1) {
                    goNext()
                    return
                }
            }
            rafId = requestAnimationFrame(step)
        }
        rafId = requestAnimationFrame(step)
    }

    function animateSlideNumbers(slideId) {
        const targetH = watchParts.value.hours > 0 ? watchParts.value.hours : watchParts.value.minutes
        const targetS = numberOne.value?.sharePercent || 0
        if (import.meta.client && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
            animatedHours.value = targetH
            animatedShare.value = targetS
            return
        }
        if (slideId !== 'time' && slideId !== 'top-anime') return
        const t0 = performance.now()
        const tick = (now) => {
            const p = Math.min(1, (now - t0) / 760)
            const ease = 1 - Math.pow(1 - p, 3)
            if (slideId === 'time') animatedHours.value = Math.round(targetH * ease)
            if (slideId === 'top-anime') animatedShare.value = Math.round(targetS * ease)
            if (p < 1) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
    }

    function goToSlide(idx) {
        const next = Math.max(0, Math.min(slides.value.length - 1, idx))
        direction.value = next >= currentIndex.value ? 1 : -1
        currentIndex.value = next
        slideProgress.value = next === slides.value.length - 1 ? 1 : 0
        const id = slides.value[next]
        animateSlideNumbers(id)
        if (id === 'top-anime' || id === 'ticket') burstConfetti(true)
        startLoop()
    }

    function goNext() {
        ensureAudio()
        if (currentIndex.value < slides.value.length - 1) goToSlide(currentIndex.value + 1)
    }

    function goPrev() {
        ensureAudio()
        if (currentIndex.value > 0) goToSlide(currentIndex.value - 1)
        else { slideProgress.value = 0; lastTs = 0 }
    }

    function togglePause() { paused.value = !paused.value }
    function replayRecap() { ensureAudio(); paused.value = false; goToSlide(0) }
    function closeRecap() { soundtrack?.destroy(); onClose() }

    // ── Gestures & Keyboard ─────────────────────────────────────────────────
    let pointerActive = false
    let startX = 0
    let startY = 0
    let downAt = 0
    let holdTimer = null
    let didHold = false

    function onStagePointerDown(e) {
        if (e.button !== undefined && e.button !== 0) return
        if (e.target?.closest?.('button, a, input, select, textarea, [role="button"]')) return
        ensureAudio()
        pointerActive = true
        startX = e.clientX
        startY = e.clientY
        downAt = performance.now()
        didHold = false
        clearTimeout(holdTimer)
        holdTimer = setTimeout(() => { didHold = true; holding.value = true }, HOLD_PAUSE_MS)
    }

    function onStagePointerUp(e) {
        clearTimeout(holdTimer)
        holding.value = false
        if (!pointerActive) return
        pointerActive = false
        if (didHold) { didHold = false; return }

        const dx = e.clientX - startX
        const dy = e.clientY - startY
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            dx < 0 ? goNext() : goPrev()
            return
        }
        if (performance.now() - downAt < 350 && Math.hypot(dx, dy) < 16 && currentSlide.value !== 'summary') {
            const rect = e.currentTarget.getBoundingClientRect()
            ;(e.clientX - rect.left) / rect.width < 0.28 ? goPrev() : goNext()
        }
    }

    function onStagePointerCancel() {
        clearTimeout(holdTimer)
        pointerActive = holding.value = didHold = false
    }

    function onKeyDown(e) {
        if ((e.key === 'ArrowRight' || e.key === 'Enter') && currentSlide.value !== 'summary') { e.preventDefault(); goNext() }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev() }
        else if (e.key === ' ') { e.preventDefault(); togglePause() }
        else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleAudio() }
        else if (e.key === 'Escape') { e.preventDefault(); closeRecap() }
    }

    const progressWidth = (i) =>
        i < currentIndex.value ? '100%' : i > currentIndex.value ? '0%' : `${Math.min(100, Math.max(0, slideProgress.value * 100))}%`

    // Unlock audio on the very first gesture anywhere if browser blocked autoplay on hard reload
    function unlockOnFirstGesture() {
        if (audioPlaying.value || audioMuted.value) {
            window.removeEventListener('pointerdown', unlockOnFirstGesture, true)
            window.removeEventListener('keydown', unlockOnFirstGesture, true)
            return
        }
        soundtrack?.start()
    }

    onMounted(() => {
        animateSlideNumbers(currentSlide.value)
        startLoop()
        soundtrack = createRecapSoundtrack(theme.value.id, {
            onStateChange(playing) {
                audioPlaying.value = playing
                if (playing) {
                    window.removeEventListener('pointerdown', unlockOnFirstGesture, true)
                    window.removeEventListener('keydown', unlockOnFirstGesture, true)
                }
            },
            onStep(step, hasMelody) {
                if (audioMuted.value) return
                const isBeat = step % 4 === 0
                if (isBeat) {
                    beatPulse.value = true
                    clearTimeout(beatTimer)
                    beatTimer = setTimeout(() => { beatPulse.value = false }, 140)
                }
                eqHeights.value = [
                    isBeat ? 92 : 28 + ((step * 17) % 42),
                    hasMelody ? 96 : 36 + ((step * 29) % 48),
                    step % 4 === 2 ? 84 : 24 + ((step * 13) % 45),
                    hasMelody || isBeat ? 78 : 30 + ((step * 23) % 40),
                ]
            },
        })
        activeTrack.value = soundtrack.meta
        soundtrack.start()
        window.addEventListener('pointerdown', unlockOnFirstGesture, true)
        window.addEventListener('keydown', unlockOnFirstGesture, true)
        window.addEventListener('keydown', onKeyDown)
    })

    onUnmounted(() => {
        stopLoop()
        clearTimeout(holdTimer)
        clearTimeout(beatTimer)
        clearTimeout(confettiTimer)
        soundtrack?.destroy()
        window.removeEventListener('pointerdown', unlockOnFirstGesture, true)
        window.removeEventListener('keydown', unlockOnFirstGesture, true)
        window.removeEventListener('keydown', onKeyDown)
    })

    return {
        slides, currentIndex, currentSlide, isLastSlide, direction, paused, holding,
        animatedHours, animatedShare, audioPlaying, audioMuted, activeTrack, beatPulse,
        eqHeights, confettiPieces, progressWidth,
        goToSlide, goNext, goPrev, togglePause, replayRecap, closeRecap,
        toggleAudio, cycleTrack, burstConfetti,
        onStagePointerDown, onStagePointerUp, onStagePointerCancel,
    }
}
