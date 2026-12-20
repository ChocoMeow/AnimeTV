/**
 * Global route gate: offline access, auth, settings, admin, presence.
 * Page flags via definePageMeta: { public, publicSsr, offlineAccess, offlineOnly }.
 * Settings/admin/presence load in the background so they do not block first paint.
 */
export default defineNuxtRouteMiddleware(async (to) => {
    const path = (to.path || '/').replace(/\/$/, '') || '/'
    const offline = import.meta.client && !navigator.onLine

    // Hard nav — /offline SW shell has no auth; soft nav would bounce logged-in users to /welcome
    if (to.meta.offlineOnly && import.meta.client && !offline) {
        location.replace('/')
        return abortNavigation()
    }
    if (offline && !to.meta.offlineAccess) {
        // Hard nav — client router would fetch /_payload.json and fail offline
        if (import.meta.client) {
            location.replace('/offline')
            return abortNavigation()
        }
        return navigateTo('/offline')
    }

    const user = useSupabaseUser()
    const session = useSupabaseSession()
    const { mark, clear, wasSignedIn } = useOfflineAuthCache()

    // Session/cookie can outlive a failed claims check; do not treat that as logout.
    const loggedIn = Boolean(user.value || session.value || hasAuthCookie())
        || (import.meta.client && wasSignedIn())
    if ((user.value || session.value) && import.meta.client) mark()
    if (import.meta.client && !user.value && wasSignedIn() && !offline) {
        useSupabaseClient().auth.getSession().then(({ data }) => {
            if (!data.session) clear()
        })
    }

    // Refresh once in the browser before any API call uses the session cookie.
    if (loggedIn && import.meta.client && !offline) {
        await useSupabaseClient().auth.getSession()
    }

    if (!loggedIn) {
        // Prerender real HTML shells for the SW precache (avoid meta-refresh stubs).
        if (path === '/') {
            if (import.meta.prerender) return
            return navigateTo('/welcome')
        }
        if (import.meta.server && (to.meta.publicSsr || to.meta.offlineAccess)) return

        if (!to.meta.public) {
            if (offline) return
            const redirectInfo = useSupabaseCookieRedirect()
            redirectInfo.path.value = to.fullPath
            return navigateTo('/login')
        }
        return
    }

    if (import.meta.server || offline) return

    const { fetchSettings, settingsLoaded, userSettings } = useUserSettings()
    const { initialize: initializeStatus } = useUserStatus()
    const { isIncognito } = useIncognitoMode()
    const { fetchAdminRole } = useAdmin()

    function maybeInitPresence() {
        if (settingsLoaded.value && userSettings.value?.id && navigator.onLine && !isIncognito.value) {
            initializeStatus()
        }
    }

    if (!settingsLoaded.value && navigator.onLine) {
        Promise.all([fetchSettings(), fetchAdminRole()]).then(maybeInitPresence)
        return
    }

    maybeInitPresence()
})

function hasAuthCookie() {
    const prefix = useRuntimeConfig().public.supabase?.cookiePrefix
    if (!prefix) return false
    const header = import.meta.server
        ? (useRequestHeaders(['cookie']).cookie || '')
        : document.cookie
    return header.split(';').some((part) => {
        const name = part.trim().split('=')[0]
        return name === prefix || name.startsWith(`${prefix}.`)
    })
}
