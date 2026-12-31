/**
 * Procedural Web Audio soundtrack engine for AnimeTV Year Recap.
 * 4 original 8-bar studio-filtered instrumental tracks with track switching.
 */

export const RECAP_TRACKS = [
    {
        id: 'sunset-citypop',
        title: '黃昏海岸 · City-Pop',
        bpm: 106,
        swing: 0.08,
        padGain: 0.055,
        chordStyle: 'citypop',
        drumStyle: 'disco',
        chords: [[58, 62, 65, 69], [57, 60, 64, 67], [50, 57, 60, 64], [48, 55, 57, 64], [58, 62, 65, 69], [57, 61, 64, 67], [50, 53, 57, 60], [48, 55, 58, 62]],
        bass: [46, 45, 38, 36, 46, 45, 38, 36],
        melody: [
            [0, 0, 74, 0, 77, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0],
            [0, 0, 72, 0, 76, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0],
            [74, 0, 0, 76, 77, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0],
            [76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 0, 0, 72, 0, 0, 0],
            [0, 0, 77, 0, 81, 0, 84, 0, 81, 0, 79, 0, 77, 0, 0, 0],
            [76, 0, 0, 79, 81, 0, 79, 0, 76, 0, 73, 0, 0, 0, 0, 0],
            [74, 0, 77, 0, 81, 0, 86, 0, 84, 0, 81, 0, 77, 0, 74, 0],
            [76, 0, 79, 0, 82, 0, 79, 0, 77, 0, 74, 0, 72, 0, 0, 0],
        ],
    },
    {
        id: 'starlight-chill',
        title: '星夜微風 · Lo-Fi Chill',
        bpm: 86,
        swing: 0.14,
        padGain: 0.065,
        chordStyle: 'felt',
        drumStyle: 'chill',
        chords: [[56, 60, 63, 67], [55, 58, 62, 65], [53, 56, 60, 63], [51, 55, 58, 62], [54, 58, 61, 65], [48, 55, 58, 62], [53, 56, 60, 67], [58, 60, 63, 65]],
        bass: [44, 43, 41, 39, 42, 36, 41, 46],
        melody: [
            [75, 0, 0, 79, 0, 0, 77, 0, 75, 0, 0, 72, 0, 0, 0, 0],
            [74, 0, 0, 77, 0, 0, 75, 0, 74, 0, 0, 70, 0, 0, 0, 0],
            [72, 0, 0, 75, 0, 0, 77, 0, 79, 0, 75, 0, 72, 0, 0, 0],
            [74, 0, 75, 0, 79, 0, 0, 0, 75, 0, 0, 0, 0, 0, 0, 0],
            [77, 0, 0, 80, 0, 0, 77, 0, 75, 0, 73, 0, 0, 0, 0, 0],
            [75, 0, 0, 79, 0, 0, 82, 0, 79, 0, 75, 0, 72, 0, 0, 0],
            [77, 0, 75, 0, 72, 0, 75, 0, 79, 0, 77, 0, 75, 0, 0, 0],
            [74, 0, 0, 75, 0, 0, 77, 0, 75, 0, 0, 0, 0, 0, 0, 0],
        ],
    },
    {
        id: 'fireworks-pop',
        title: '煙火季節 · Anime Pop',
        bpm: 120,
        swing: 0.03,
        padGain: 0.05,
        chordStyle: 'bouncy',
        drumStyle: 'pop',
        chords: [[57, 61, 64, 68], [59, 63, 66, 68], [56, 59, 63, 66], [49, 56, 59, 63], [54, 57, 61, 64], [56, 59, 63, 66], [57, 61, 64, 68], [59, 64, 66, 69]],
        bass: [45, 47, 44, 37, 42, 44, 45, 47],
        melody: [
            [76, 0, 80, 0, 83, 0, 80, 0, 76, 0, 73, 0, 76, 0, 0, 0],
            [78, 0, 80, 0, 83, 0, 85, 0, 83, 0, 80, 0, 78, 0, 0, 0],
            [75, 0, 78, 0, 80, 0, 83, 0, 80, 0, 78, 0, 75, 0, 0, 0],
            [76, 0, 80, 0, 83, 0, 88, 0, 85, 0, 83, 0, 80, 0, 76, 0],
            [73, 0, 76, 0, 80, 0, 81, 0, 80, 0, 76, 0, 73, 0, 0, 0],
            [75, 0, 78, 0, 80, 0, 83, 0, 80, 0, 78, 0, 75, 0, 0, 0],
            [76, 0, 80, 0, 83, 0, 85, 0, 88, 0, 85, 0, 83, 0, 80, 0],
            [83, 0, 81, 0, 80, 0, 78, 0, 76, 0, 0, 0, 0, 0, 0, 0],
        ],
    },
    {
        id: 'neon-drive',
        title: '午夜高速 · Synth Lounge',
        bpm: 102,
        swing: 0.06,
        padGain: 0.065,
        chordStyle: 'lounge',
        drumStyle: 'chill',
        chords: [[56, 60, 63, 67], [58, 62, 65, 67], [48, 55, 58, 62], [55, 58, 62, 65], [53, 56, 60, 67], [55, 58, 62, 65], [56, 60, 63, 67], [58, 60, 63, 65]],
        bass: [44, 46, 36, 43, 41, 43, 44, 46],
        melody: [
            [79, 0, 0, 75, 79, 0, 82, 0, 79, 0, 75, 0, 72, 0, 0, 0],
            [77, 0, 0, 74, 77, 0, 82, 0, 79, 0, 77, 0, 74, 0, 0, 0],
            [75, 0, 79, 0, 82, 0, 86, 0, 84, 0, 82, 0, 79, 0, 0, 0],
            [77, 0, 79, 0, 82, 0, 79, 0, 77, 0, 74, 0, 0, 0, 0, 0],
            [75, 0, 79, 0, 80, 0, 79, 0, 75, 0, 72, 0, 0, 0, 0, 0],
            [74, 0, 77, 0, 79, 0, 82, 0, 79, 0, 77, 0, 74, 0, 0, 0],
            [75, 0, 79, 0, 84, 0, 82, 0, 79, 0, 75, 0, 72, 0, 0, 0],
            [77, 0, 75, 0, 74, 0, 72, 0, 74, 0, 0, 0, 0, 0, 0, 0],
        ],
    },
]

const THEME_TRACK = {
    vermilion: 'fireworks-pop',
    cobalt: 'starlight-chill',
    plum: 'starlight-chill',
    forest: 'starlight-chill',
    'acid-slate': 'neon-drive',
}

const findTrack = (id) =>
    RECAP_TRACKS.find((t) => t.id === id)
    || RECAP_TRACKS.find((t) => t.id === THEME_TRACK[id])
    || RECAP_TRACKS[0]

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12)

export function getRecapTrackMeta(id) {
    const t = findTrack(id)
    return { id: t.id, title: t.title, bpm: t.bpm }
}

let sharedAudioCtx = null

/**
 * Create/resume the shared AudioContext during a user gesture (e.g. clicking the Recap banner)
 * so the soundtrack starts immediately after `/api/recap` finishes loading — even on Safari/iOS.
 */
export function unlockRecapAudio() {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtx()
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {})
    }
    return sharedAudioCtx
}

export function createRecapSoundtrack(initialId, { onStep, onStateChange } = {}) {
    let preset = findTrack(initialId)
    let ctx = null
    let masterGain = null
    let delayNode = null
    let delayInput = null
    let noiseBuffer = null
    let timer = null
    let isPlaying = false
    let isMuted = false
    let nextNoteTime = 0
    let currentStep = 0
    let stateHandler = null

    const stepDur = () => 60 / preset.bpm / 4

    function beginScheduler() {
        if (!ctx || !masterGain || ctx.state !== 'running') return false
        masterGain.gain.cancelScheduledValues(ctx.currentTime)
        masterGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.78, ctx.currentTime, 0.16)
        if (!isPlaying) {
            isPlaying = true
            nextNoteTime = ctx.currentTime + 0.06
            timer = setInterval(tick, 45)
        }
        onStateChange?.(true)
        return true
    }

    function ensureContext() {
        if (ctx) return ctx
        ctx = unlockRecapAudio()
        if (!ctx) return null

        const comp = ctx.createDynamicsCompressor()
        comp.threshold.value = -16
        comp.knee.value = 20
        comp.ratio.value = 3.5

        const lpf = ctx.createBiquadFilter()
        lpf.type = 'lowpass'
        lpf.frequency.value = 5400

        masterGain = ctx.createGain()
        masterGain.gain.value = 0.0001
        masterGain.connect(lpf)
        lpf.connect(comp)
        comp.connect(ctx.destination)

        // Dotted-eighth warm delay send
        delayInput = ctx.createGain()
        delayInput.gain.value = 0.28
        delayNode = ctx.createDelay(1.2)
        delayNode.delayTime.value = stepDur() * 3
        const delayLpf = ctx.createBiquadFilter()
        delayLpf.type = 'lowpass'
        delayLpf.frequency.value = 1550
        const fb = ctx.createGain()
        fb.gain.value = 0.34
        delayInput.connect(delayNode)
        delayNode.connect(delayLpf)
        delayLpf.connect(masterGain)
        delayLpf.connect(fb)
        fb.connect(delayNode)

        noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate)
        const ch = noiseBuffer.getChannelData(0)
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1

        stateHandler = () => {
            if (ctx?.state === 'running' && !isPlaying && !isMuted) beginScheduler()
        }
        ctx.addEventListener('statechange', stateHandler)
        return ctx
    }

    function playPoly(notes, time, dur, { type = 'triangle', freqStart = 1800, freqEnd = 700, peak = 0.1, attack = 0.02, sendDelay = true } = {}) {
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(freqStart, time)
        filter.frequency.exponentialRampToValueAtTime(freqEnd, time + dur)

        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, time)
        env.gain.linearRampToValueAtTime(peak / Math.sqrt(notes.length), time + attack)
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur)

        filter.connect(env)
        env.connect(masterGain)
        if (sendDelay) env.connect(delayInput)

        notes.forEach((midi, i) => {
            const osc = ctx.createOscillator()
            osc.type = i === 0 ? 'sine' : type
            osc.frequency.setValueAtTime(midiToFreq(midi), time)
            osc.detune.setValueAtTime(i % 2 === 0 ? 3 : -3, time)
            osc.connect(filter)
            osc.start(time)
            osc.stop(time + dur + 0.04)
        })
    }

    function playPluck(midi, time, dur = 0.42) {
        const freq = midiToFreq(midi)
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(2400, time)
        filter.frequency.exponentialRampToValueAtTime(950, time + dur)

        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, time)
        env.gain.linearRampToValueAtTime(0.082, time + 0.012)
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur)

        const osc1 = ctx.createOscillator()
        const osc2 = ctx.createOscillator()
        const harm = ctx.createGain()
        osc1.type = 'sine'
        osc1.frequency.setValueAtTime(freq, time)
        osc2.type = 'triangle'
        osc2.frequency.setValueAtTime(freq * 2, time)
        harm.gain.setValueAtTime(0.16, time)
        harm.gain.exponentialRampToValueAtTime(0.001, time + 0.08)

        osc1.connect(filter)
        osc2.connect(harm)
        harm.connect(filter)
        filter.connect(env)
        env.connect(masterGain)
        env.connect(delayInput)
        osc1.start(time)
        osc2.start(time)
        osc1.stop(time + dur + 0.04)
        osc2.stop(time + dur + 0.04)
    }

    function playNoise(time, { type = 'bandpass', freq = 1800, q = 1, gain = 0.07, dur = 0.1 }) {
        if (!noiseBuffer) return
        const src = ctx.createBufferSource()
        src.buffer = noiseBuffer
        const flt = ctx.createBiquadFilter()
        flt.type = type
        flt.frequency.value = freq
        flt.Q.value = q
        const env = ctx.createGain()
        env.gain.setValueAtTime(gain, time)
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur)
        src.connect(flt)
        flt.connect(env)
        env.connect(masterGain)
        src.start(time)
        src.stop(time + dur + 0.02)
    }

    function playKick(time, gain = 0.21) {
        const osc = ctx.createOscillator()
        const env = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(125, time)
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.095)
        env.gain.setValueAtTime(gain, time)
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18)
        osc.connect(env)
        env.connect(masterGain)
        osc.start(time)
        osc.stop(time + 0.2)
    }

    function scheduleStep(idx, time) {
        const sd = stepDur()
        const bar = Math.floor(idx / 16) % preset.chords.length
        const s = idx % 16
        const chord = preset.chords[bar]
        const root = preset.bass[bar]

        if (s === 0) playPoly(chord.slice(0, 3), time, sd * 15.5, { type: 'sine', freqStart: 780, freqEnd: 580, peak: preset.padGain, attack: 0.38, sendDelay: false })

        // Chords
        const chordMap = {
            citypop: { 0: [4.5, 1], 6: [3, 0.85], 11: [2.4, 0.72] },
            felt: { 0: [10, 0.95], 10: [5.2, 0.65] },
            bouncy: { 0: [3.8, 1], 6: [3.8, 0.82], 12: [3.8, 0.82] },
            lounge: { 0: [6.5, 0.95], 8: [6.5, 0.72] },
        }[preset.chordStyle]
        if (chordMap[s]) {
            const [len, vel] = chordMap[s]
            playPoly(chord, time, sd * len, { freqStart: preset.chordStyle === 'felt' ? 1250 : 1850, peak: 0.115 * vel })
        }

        // Bass
        const bassMap = {
            disco: { 0: [0, 3.2, 1], 3: [12, 1.4, 0.7], 6: [0, 2.2, 0.9], 10: [7, 2, 0.82], 14: [12, 1.5, 0.72] },
            pop: { 0: [0, 2.4, 1], 4: [0, 2.4, 0.85], 8: [0, 2.4, 0.85], 12: [0, 2.4, 0.85], 14: [7, 1.6, 0.78] },
            chill: { 0: [0, 6.5, 0.95], 10: [7, 4, 0.75] },
        }[preset.drumStyle]
        if (bassMap[s]) {
            const [offset, len, vel] = bassMap[s]
            playPoly([root + offset], time, sd * len, { type: 'triangle', freqStart: 480, freqEnd: 240, peak: 0.19 * vel, attack: 0.014, sendDelay: false })
        }

        // Melody
        const note = preset.melody[bar]?.[s] || 0
        if (note) playPluck(note, time, sd * 3.6)

        // Drums
        const kickSteps = preset.drumStyle === 'disco' ? [0, 4, 8, 12] : preset.drumStyle === 'pop' ? [0, 6, 10] : [0, 7, 10]
        if (kickSteps.includes(s)) playKick(time, preset.drumStyle === 'chill' ? 0.19 : 0.21)
        if (s === 4 || s === 12) playNoise(time, preset.drumStyle === 'chill' ? { freq: 1400, q: 1.4, gain: 0.055, dur: 0.075 } : { freq: 1900, q: 0.9, gain: 0.08, dur: 0.11 })
        if (s % 2 === 0) playNoise(time, { type: 'highpass', freq: 6800, gain: s % 4 === 2 ? 0.034 : 0.016, dur: 0.028 })

        if (onStep) {
            const ms = Math.max(0, (time - ctx.currentTime) * 1000)
            setTimeout(() => isPlaying && onStep(s, Boolean(note)), ms)
        }
    }

    function tick() {
        if (!ctx || !isPlaying) return
        const sd = stepDur()
        const total = preset.chords.length * 16
        while (nextNoteTime < ctx.currentTime + 0.15) {
            scheduleStep(currentStep, nextNoteTime + (currentStep % 2 ? sd * preset.swing : 0))
            nextNoteTime += sd
            currentStep = (currentStep + 1) % total
        }
    }

    async function start() {
        const c = ensureContext()
        if (!c) return false
        if (c.state === 'running') return beginScheduler()
        // Never hang if the browser blocks autoplay until first gesture
        c.resume().then(() => { if (c.state === 'running') beginScheduler() }).catch(() => {})
        return false
    }

    function setMuted(muted) {
        isMuted = Boolean(muted)
        if (!ctx || !masterGain) return
        masterGain.gain.cancelScheduledValues(ctx.currentTime)
        masterGain.gain.setTargetAtTime(isMuted || !isPlaying ? 0.0001 : 0.78, ctx.currentTime, 0.08)
    }

    function nextTrack() {
        const i = RECAP_TRACKS.findIndex((t) => t.id === preset.id)
        preset = RECAP_TRACKS[(i + 1) % RECAP_TRACKS.length]
        currentStep = 0
        if (ctx && delayNode) delayNode.delayTime.setTargetAtTime(stepDur() * 3, ctx.currentTime, 0.05)
        if (ctx && isPlaying) nextNoteTime = ctx.currentTime + 0.06
        return { id: preset.id, title: preset.title, bpm: preset.bpm }
    }

    function playSparkleChime() {
        if (isMuted || !ctx || ctx.state !== 'running') return
        const base = preset.chords[0]
        ;[...base.map((n) => n + 12), base[0] + 24].forEach((m, i) => playPluck(m, ctx.currentTime + 0.02 + i * 0.065, 0.6))
    }

    function destroy() {
        isPlaying = false
        clearInterval(timer)
        timer = null
        if (ctx && stateHandler) ctx.removeEventListener('statechange', stateHandler)
        if (masterGain && ctx) {
            try {
                masterGain.gain.cancelScheduledValues(ctx.currentTime)
                masterGain.gain.setValueAtTime(0.0001, ctx.currentTime)
                masterGain.disconnect()
            } catch {}
        }
        stateHandler = ctx = masterGain = delayNode = delayInput = noiseBuffer = null
    }

    return {
        get meta() { return { id: preset.id, title: preset.title, bpm: preset.bpm } },
        start,
        setMuted,
        nextTrack,
        playSparkleChime,
        destroy,
    }
}
