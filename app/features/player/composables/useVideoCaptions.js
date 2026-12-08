import {
    captionDisplayLabel,
    captionLang,
    captionMenuRank,
    captionPrefFamily,
    findTrackForPref,
    isEnCaptionTrack,
    isForcedCaptionTrack,
    isTwCaptionTrack,
    normCaptionCode,
    pickFullCaptionTrack,
    pickPreferredCaptionLang,
    preferFullCaptionTrack,
    translateTrackId,
    translateTrackLabel,
} from '#shared/utils/captions'

const LANG_KEY = 'videoCaptionLang'
const LAST_KEY = 'videoCaptionLangLast'
const OFF = 'off'
const AI_POLL_MS = 20_000
const GOOGLE_POLL_MS = 2_000
const AI_POLL_MAX_MS = 10 * 60_000
const VTT_TYPE = 'text/vtt;charset=utf-8'

const storageGet = (key) => {
    if (!import.meta.client) return null
    try { return localStorage.getItem(key) } catch { return null }
}
const storageSet = (key, value) => {
    if (!import.meta.client) return
    try { localStorage.setItem(key, value) } catch { /* ignore */ }
}
const sameLang = (a, b) => normCaptionCode(a) === normCaptionCode(b)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const findMeta = (tracks, lang) => tracks.find((t) => sameLang(t.srclang, lang))
const cueText = (cue) => String(cue?.text || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+>/g, '').trim()

function normalizeList(raw) {
    if (!Array.isArray(raw)) return []
    return raw
        .filter((c) => c?.srclang && (c?.src || c?.vttText))
        .map((c) => {
            const srclang = String(c.srclang)
            const label = String(c.label || '')
            return {
                srclang,
                label: captionDisplayLabel(srclang, label),
                forced: isForcedCaptionTrack(c),
                ...(c.vttText ? { vttText: String(c.vttText) } : { src: String(c.src) }),
            }
        })
}

function pickLang(tracks, allowOff = true) {
    if (!tracks.length) return null
    const saved = storageGet(LANG_KEY)
    if (allowOff && saved === OFF) return null
    // Honor saved preference across episodes (English stays English, Chinese stays Chinese).
    for (const pref of [saved, storageGet(LAST_KEY)]) {
        if (!pref || pref === OFF) continue
        const hit = findTrackForPref(tracks, pref)
        if (hit) return hit.srclang
    }
    // Default language: Chinese.
    return pickPreferredCaptionLang(tracks)
}

function pickAiSourceTrack(tracks, targetLang) {
    // Forced English is never used as translate source.
    const candidates = tracks.filter((t) => t?.src && !sameLang(t.srclang, targetLang))
    return pickFullCaptionTrack(candidates, isEnCaptionTrack) || pickFullCaptionTrack(candidates)
}

/**
 * Selected WebVTT → blob URL + overlay text.
 * Inline: track `hidden` + PlayerCaptionOverlay.
 * iOS native FS: track `showing` so Safari paints the same language.
 */
export function useVideoCaptions({ videoRef, captions, aiCaptionLangs, episodeToken, notify, onCaptionAdded }) {
    const aiEnabled = Boolean(useRuntimeConfig().public.aiEnabled)
    const baseTracks = computed(() => normalizeList(toValue(captions)))
    /** Optimistic AI tracks until the parent merges them into `captions`. */
    const localExtras = ref([])
    const available = computed(() => {
        const byLang = new Map()
        for (const t of [...baseTracks.value, ...localExtras.value]) {
            if (!t?.srclang) continue
            byLang.set(t.srclang, preferFullCaptionTrack(byLang.get(t.srclang), t))
        }
        return [...byLang.values()].sort(
            (a, b) => captionMenuRank(a) - captionMenuRank(b) || a.label.localeCompare(b.label, 'zh'),
        )
    })
    /** Pending translate options — hidden when upstream already has that language. */
    const pendingAiLangs = computed(() => {
        const have = new Set(available.value.map((t) => t.srclang))
        const engines = [
            ...(aiEnabled ? [{ engine: 'ai', icon: 'auto_awesome' }] : []),
            { engine: 'google', icon: 'translate' },
        ]
        return (toValue(aiCaptionLangs) || [])
            .flatMap((code) => {
                const m = captionLang(code)
                if (!m) return []
                return engines
                    .filter((e) => !have.has(translateTrackId(m.srclang, e.engine)))
                    .map((e) => ({
                        srclang: m.srclang,
                        label: translateTrackLabel(m, e.engine),
                        engine: e.engine,
                        icon: e.icon,
                    }))
            })
            .sort((a, b) => captionMenuRank(a) - captionMenuRank(b))
    })
    const hasCaptions = computed(() => available.value.length > 0 || pendingAiLangs.value.length > 0)

    const tracks = ref([])
    const selectedLang = ref(null)
    const activeCaptionText = ref('')
    const aiLoadingLang = ref(null)
    const aiError = ref('')
    const nativeVideoFs = ref(false)
    const captionLabel = computed(() =>
        selectedLang.value
            ? (findMeta(available.value, selectedLang.value)?.label || selectedLang.value)
            : '關閉',
    )

    const cache = new Map()
    let gen = 0
    let onCueChange = null
    let unbindNativeFs = null

    function revokeCache() {
        for (const url of cache.values()) {
            try { URL.revokeObjectURL(url) } catch { /* ignore */ }
        }
        cache.clear()
    }

    function clearCueListeners() {
        const list = videoRef.value?.textTracks
        if (!onCueChange || !list) return
        for (const t of list) t.removeEventListener('cuechange', onCueChange)
    }

    function syncCues() {
        activeCaptionText.value = ''
        const video = videoRef.value
        const lang = selectedLang.value
        if (nativeVideoFs.value || !video?.textTracks || !lang) return
        for (const track of video.textTracks) {
            if (!sameLang(track.language, lang)) continue
            const cues = track.activeCues
            if (cues?.length) activeCaptionText.value = Array.from(cues).map(cueText).filter(Boolean).join('\n')
            return
        }
    }

    function applyModes() {
        const list = videoRef.value?.textTracks
        if (!list) return
        clearCueListeners()
        onCueChange = syncCues
        const lang = selectedLang.value
        const onMode = nativeVideoFs.value ? 'showing' : 'hidden'
        for (const track of list) {
            if (track.kind !== 'subtitles' && track.kind !== 'captions') continue
            track.mode = lang && sameLang(track.language, lang) ? onMode : 'disabled'
            track.addEventListener('cuechange', onCueChange)
        }
        syncCues()
    }

    /** Call before `webkitEnterFullscreen` so the selected track is already showing. */
    function setNativeVideoFullscreen(active) {
        if (nativeVideoFs.value === Boolean(active)) return
        nativeVideoFs.value = Boolean(active)
        applyModes()
    }

    async function ensure(lang) {
        if (!lang || cache.has(lang)) return
        const meta = findMeta(available.value, lang)
        if (!meta) return
        const g = gen
        try {
            let blob = meta.vttText ? new Blob([meta.vttText], { type: VTT_TYPE }) : null
            if (!blob) {
                const res = await fetch(meta.src)
                if (!res.ok || g !== gen) return
                blob = await res.blob()
            }
            if (g !== gen) return
            const url = URL.createObjectURL(blob)
            if (g !== gen) return URL.revokeObjectURL(url)
            cache.set(lang, url)
        } catch { /* skip */ }
    }

    async function show(lang) {
        selectedLang.value = lang || null
        if (!lang) {
            tracks.value = []
            activeCaptionText.value = ''
        } else {
            await ensure(lang)
            const src = cache.get(lang)
            const meta = findMeta(available.value, lang)
            tracks.value = src && meta ? [{ srclang: meta.srclang, label: meta.label, src }] : []
        }
        await nextTick()
        applyModes()
    }

    function rememberLang(lang) {
        if (lang) {
            storageSet(LANG_KEY, lang)
            storageSet(LAST_KEY, lang)
        } else {
            storageSet(LANG_KEY, OFF)
        }
    }

    function setCaptionLang(lang) {
        rememberLang(lang || null)
        show(lang || null)
        const name = lang ? (findMeta(available.value, lang)?.label || lang) : '關閉'
        notify?.(`字幕 ${name}`, lang ? 'closed_caption' : 'closed_caption_disabled')
    }

    function toggleCaptions() {
        if (!available.value.length) return
        setCaptionLang(selectedLang.value ? null : pickLang(available.value, false))
    }

    function revokeLang(lang) {
        const url = cache.get(lang)
        if (!url) return
        try { URL.revokeObjectURL(url) } catch { /* ignore */ }
        cache.delete(lang)
    }

    /** Apply AI/Google VTT locally; `persist` merges into parent only on final ready. */
    async function applyAiCaption(caption, { persist = false, notifyReady = false } = {}) {
        if (!caption?.vttText || !caption?.srclang) return null
        const srclang = String(caption.srclang)
        const track = {
            srclang,
            label: String(caption.label || captionDisplayLabel(srclang)),
            vttText: String(caption.vttText),
        }
        const rest = localExtras.value.filter((t) => !sameLang(t.srclang, srclang))
        localExtras.value = [...rest, track]
        revokeLang(srclang)
        if (persist) onCaptionAdded?.(track)
        rememberLang(srclang)
        if (notifyReady) notify?.(`字幕 ${track.label}`, 'closed_caption')
        await nextTick()
        await show(srclang)
        return track
    }

    async function requestAiCaption(langOrOpt, { silent = false } = {}) {
        const engine = langOrOpt?.engine === 'google' ? 'google' : 'ai'
        const lang = typeof langOrOpt === 'object' ? langOrOpt.srclang : langOrOpt
        const meta = captionLang(lang)
        const token = String(toValue(episodeToken) || '').trim()
        if (!meta || !token || aiLoadingLang.value) return false

        const trackId = translateTrackId(meta.srclang, engine)
        if (findMeta(available.value, trackId)) {
            setCaptionLang(trackId)
            return true
        }

        const source = pickAiSourceTrack(available.value, meta.srclang)
        if (!source?.src) {
            aiError.value = '找不到可翻譯的原始字幕'
            if (!silent) notify?.(aiError.value, 'error')
            return false
        }

        const loadingKey = `${engine}:${meta.srclang}`
        aiLoadingLang.value = loadingKey
        aiError.value = ''
        const g = gen
        const startedAt = Date.now()
        const failMsg = engine === 'google' ? 'Google 字幕翻譯失敗' : 'AI 字幕產生失敗'
        const req = {
            method: 'POST',
            timeout: 30_000,
            body: {
                token,
                lang: meta.srclang,
                engine,
                sourceSrc: source.src,
                sourceLang: source.srclang,
            },
        }

        try {
            let res = await $fetch('/api/captions', req)
            let applied = false
            while (res?.status === 'pending') {
                if (res?.caption?.vttText) {
                    await applyAiCaption(res.caption)
                    applied = true
                }
                if (Date.now() - startedAt > AI_POLL_MAX_MS) {
                    throw new Error(engine === 'google' ? 'Google 字幕翻譯逾時，請稍後再試' : 'AI 字幕產生逾時，請稍後再試')
                }
                await sleep(engine === 'google' ? GOOGLE_POLL_MS : AI_POLL_MS)
                if (g !== gen) return false
                res = await $fetch('/api/captions', req)
            }
            if (!res?.caption?.vttText || !res?.caption?.srclang) throw new Error('empty caption')
            await applyAiCaption(res.caption, { persist: true, notifyReady: !silent && !applied })
            return true
        } catch (err) {
            const msg = err?.data?.message || err?.statusMessage || err?.message || failMsg
            aiError.value = msg
            if (!silent) notify?.(msg, 'error')
            return false
        } finally {
            aiLoadingLang.value = null
        }
    }

    watch(baseTracks, (list) => {
        gen++
        revokeCache()
        localExtras.value = []
        aiError.value = ''

        const pref = storageGet(LANG_KEY)
        if (pref === OFF) {
            show(null)
            return
        }

        show(pickLang(list))

        // Default / saved Chinese preference + no Chinese track yet → auto-translate.
        const wantsZh = captionPrefFamily(pref || 'TW') === 'zh'
        const canTw = (toValue(aiCaptionLangs) || []).some((c) => captionLang(c)?.srclang === 'TW')
        if (wantsZh && canTw && !list.some(isTwCaptionTrack)) {
            // AI when enabled, otherwise Google.
            requestAiCaption({ srclang: 'TW', engine: aiEnabled ? 'ai' : 'google' }, { silent: true })
        }
    }, { immediate: true })

    watch(() => videoRef.value, (video) => {
        unbindNativeFs?.()
        unbindNativeFs = null
        if (!video) return
        const onBegin = () => setNativeVideoFullscreen(true)
        const onEnd = () => setNativeVideoFullscreen(false)
        video.addEventListener('webkitbeginfullscreen', onBegin)
        video.addEventListener('webkitendfullscreen', onEnd)
        unbindNativeFs = () => {
            video.removeEventListener('webkitbeginfullscreen', onBegin)
            video.removeEventListener('webkitendfullscreen', onEnd)
        }
    }, { immediate: true })

    onScopeDispose(() => {
        gen++
        unbindNativeFs?.()
        clearCueListeners()
        revokeCache()
    })

    return {
        hasCaptions,
        captionTracks: available,
        pendingAiLangs,
        aiLoadingLang,
        aiError,
        resolvedCaptionTracks: tracks,
        selectedCaptionLang: selectedLang,
        captionLabel,
        activeCaptionText,
        nativeVideoFullscreen: nativeVideoFs,
        applyCaptionTracks: applyModes,
        setCaptionLang,
        toggleCaptions,
        requestAiCaption,
        setNativeVideoFullscreen,
    }
}
