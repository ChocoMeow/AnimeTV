import { serverSupabaseServiceRole } from '#supabase/server'
import { CACHE_LIFETIME } from '#shared/utils/anime'
import { logError } from '~~/server/utils/logger'
import { fetchAnilistWelcomeFallback, getWelcomePreview } from '~~/server/services/anime.service.js'

export default defineCachedEventHandler(
    async (event) => {
        try {
            const client = await serverSupabaseServiceRole(event)
            return await getWelcomePreview(client)
        } catch (err) {
            logError(event, err, { module: 'public-welcome-preview' })
            const fallback = await fetchAnilistWelcomeFallback()
            if (fallback) return fallback
            return { spotlight: [], byDay: {}, browse: [], posters: [], heroSlides: [], tastePicks: [], popularTabs: [] }
        }
    },
    { maxAge: CACHE_LIFETIME / 1000, swr: true, getKey: () => 'public-welcome-preview' },
)
