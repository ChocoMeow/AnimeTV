import { serverSupabaseClient } from '#supabase/server'
import { createLoggedError } from '~~/server/utils/logger'
import { getYearRecap } from '~~/server/services/recap.service.js'

export default defineEventHandler(async (event) => {
    const user = await authUser(event)
    const client = await serverSupabaseClient(event)
    const query = getQuery(event)

    try {
        return await getYearRecap(client, user, query.tz)
    } catch (err) {
        throw createLoggedError(event, {
            statusCode: 500,
            statusMessage: 'Failed to load year recap',
            err,
            context: { module: 'year-recap' },
        })
    }
})
