import { isAgeRestrictedGamerTitle, isUsableGamerListing } from '#shared/utils/anime'
import { parseViews } from '#shared/utils/format'

/** R18 badge sits outside `.theme-name` on search / home / list cards. */
export function isGamerCardAgeRestricted($, el) {
    return $(el).find('.label-edition.color-R18').length > 0
}

/** Soft 404: missing / expired sn still returns HTML with `<h1>訊息</h1>`. */
export function isMissingGamerAnimePage($) {
    const h1 = $('h1').first().text().replace(/\s+/g, ' ').trim()
    const docTitle = $('title').first().text().trim()
    return (
        h1 === '訊息'
        || /系統訊息/.test(docTitle)
        || /目前無此動畫|動畫授權已到期/.test($.root().text())
    )
}

/** Detail page titles — poster alt often omits「年齡限制版」; h1 / <title> keep it. */
export function isAgeRestrictedGamerDetail(...titles) {
    return titles.some(isAgeRestrictedGamerTitle)
}

/**
 * Parse a `.theme-list-main` (or similar) card.
 * @param {{ formatYear?: (raw: string|null) => string|null }} [opts]
 */
export function parseGamerThemeCard($, el, { formatYear } = {}) {
    const $el = $(el)
    const href = $el.attr('href') || $el.find('a').attr('href') || ''
    const yearRaw = $el.find('.theme-time').text().trim().replace(/^年份：/, '') || null
    return {
        refId: href.match(/sn=(\d+)/)?.[1] || null,
        image: $el.find('.theme-img').attr('data-src')?.trim() || null,
        title: $el.find('.theme-name').text().trim() || null,
        year: formatYear ? formatYear(yearRaw) : yearRaw,
        episodes: $el.find('.theme-number').text().trim() || null,
        views: parseViews($el.find('.show-view-number p').text().trim()),
        ageRestricted: isGamerCardAgeRestricted($, el),
    }
}

/**
 * Map theme cards → usable (non-R18) listings.
 * @param {string|null} selector cheerio selector, or pass `nodes` for a pre-filtered list
 * @param {{ formatYear?: Function, ageRestrictedIds?: Set<string>, nodes?: any[] }} [opts]
 */
export function mapGamerThemeCards($, selector, { formatYear, ageRestrictedIds, nodes } = {}) {
    const list = nodes || $(selector).toArray()
    return list
        .map((el) => {
            const item = parseGamerThemeCard($, el, { formatYear })
            if (item.refId && item.ageRestricted) ageRestrictedIds?.add(String(item.refId))
            return item
        })
        .filter(isUsableGamerListing)
        .map(({ ageRestricted: _drop, ...rest }) => rest)
}
