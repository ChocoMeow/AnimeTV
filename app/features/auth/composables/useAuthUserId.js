/**
 * Auth session identity (JWT) — available after hydrate, no settings DB round-trip.
 * Prefer this over user_settings.id for user-scoped queries.
 */
export function useAuthUserId() {
    const user = useSupabaseUser()
    const userId = computed(() => user.value?.sub || user.value?.id || null)

    /** Run fn when auth user id is ready (immediate if already set). Client only, so the page request can refresh first. */
    function whenUserReady(fn) {
        if (import.meta.server) return
        return watch(userId, (id) => id && fn(id), { immediate: true })
    }

    /** Keep-alive: skip first activate (pairs with whenUserReady), run fn on return visits. */
    function onReturnActivate(fn) {
        let seen = false
        onActivated(() => {
            if (!seen) {
                seen = true
                return
            }
            fn()
        })
    }

    return { userId, whenUserReady, onReturnActivate }
}
