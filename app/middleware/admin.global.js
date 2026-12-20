/**
 * Protects /admin: only users with admin role may access. Others get 403 error page.
 * Role check runs on the client after the page request has refreshed the session.
 */
export default defineNuxtRouteMiddleware(async (to) => {
    if (to.path !== '/admin') return

    // Server already refreshed on this page request. Checking /api/admin/check here
    // would send the old cookie again, so the role check waits until the client.
    if (import.meta.server) return

    await useSupabaseClient().auth.getSession()
    const { isAdmin, fetchAdminRole } = useAdmin()
    if (isAdmin.value === null) await fetchAdminRole()
    if (isAdmin.value !== true) {
        return showError(createError({ statusCode: 403, statusMessage: 'Forbidden - You don\'t have permission to access this page' }))
    }
})
