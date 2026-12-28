/**
 * Ensures the browser's singleton Supabase client refreshes expired sessions
 * before authenticated `/api/*` requests hit the server, and retries once if
 * the server asks for a refresh (`401` + `X-Auth-Refresh: 1`).
 */
const SKIP_API_PATH = /^\/api\/(?:public\/|media\/|presence\/ws)/

let inflightForceRefresh = null
let lastRefreshAt = 0

function isAuthApiUrl(input) {
    try {
        const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url
        const url = new URL(raw, location.origin)
        return url.origin === location.origin && url.pathname.startsWith('/api/') && !SKIP_API_PATH.test(url.pathname)
    } catch {
        return false
    }
}

export default defineNuxtPlugin({
    name: 'auth-fetch',
    setup() {
        const client = useSupabaseClient()
        const next = globalThis.fetch.bind(globalThis)

        const forceRefreshOnce = (requestedAt) => {
            if (lastRefreshAt > requestedAt) return Promise.resolve(true)
            if (!inflightForceRefresh) {
                inflightForceRefresh = client.auth.refreshSession()
                    .then(({ data, error }) => {
                        const ok = Boolean(!error && data?.session)
                        if (ok) lastRefreshAt = Date.now()
                        return ok
                    })
                    .catch(() => false)
                    .finally(() => { inflightForceRefresh = null })
            }
            return inflightForceRefresh
        }

        globalThis.fetch = async (input, init) => {
            if (!navigator.onLine || !isAuthApiUrl(input)) {
                return await next(input, init)
            }

            await client.auth.getSession().catch(() => null)
            const requestedAt = Date.now()
            const res = await next(input, init)

            if (
                res.status === 401
                && res.headers.get('x-auth-refresh') === '1'
                && !(init?.body instanceof ReadableStream)
                && !(input instanceof Request && input.body !== null)
            ) {
                if (await forceRefreshOnce(requestedAt)) return await next(input, init)
            }

            return res
        }
    },
})
