/**
 * Auth session identity (JWT) — available after hydrate, no settings DB round-trip.
 * Prefer this over user_settings.id for user-scoped queries.
 */
export function useAuthUserId() {
    const user = useSupabaseUser()
    const userId = computed(() => user.value?.sub || user.value?.id || null)

    /** Run fn when auth user id is ready (immediate if already set). */
    function whenUserReady(fn) {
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
