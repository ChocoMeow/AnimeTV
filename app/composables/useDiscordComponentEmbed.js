const EMBED_ID = 'discord:component-embed'
const ACCENT = 0xc5cacf
const BYTE_MAX = 3000

const valueOf = (value) => (typeof value === 'function' ? value() : unref(value))

function clip(value, max = 180) {
    const text = String(value || '').replace(/\s+/g, ' ').trim()
    return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

function escapeMd(value) {
    return String(value || '').replace(/([\\`*_\[\]#])/g, '\\$1')
}

function originOf(requestUrl) {
    const local = ['localhost', '127.0.0.1'].includes(requestUrl.hostname) || requestUrl.hostname.endsWith('.local')
    return !local && requestUrl.protocol === 'http:' ? `https://${requestUrl.host}` : requestUrl.origin
}

function absUrl(url, origin) {
    try {
        return url ? new URL(url, origin).href : `${origin}/og.png`
    } catch {
        return `${origin}/og.png`
    }
}

function serialize(payload) {
    return JSON.stringify(payload).replace(/</g, '\\u003c')
}

function buttons(items) {
    return {
        type: 1,
        components: items.filter(Boolean).map(([label, url]) => ({ type: 2, style: 5, label, url })),
    }
}

function gallery(url, alt) {
    return { type: 12, items: [{ media: { url }, description: alt }] }
}

function container(components) {
    return { component: { type: 17, accent_color: ACCENT, components } }
}

function textNode(payload) {
    const first = payload.component.components[0]
    return first?.content != null ? first : first?.components?.find((item) => item.type === 10)
}

function fitPayload(payload) {
    const text = textNode(payload)
    while (text && new TextEncoder().encode(serialize(payload)).length > BYTE_MAX && text.content.length > 24) {
        text.content = `${text.content.slice(0, -8).trimEnd()}…`
    }
    return payload
}

/**
 * Discord Component Embed for link previews.
 * Must be SSR'd into <head>; Discordbot does not run client JS.
 */
export function useDiscordComponentEmbed(options = {}) {
    const appConfig = useAppConfig()
    const requestUrl = useRequestURL()

    const payload = computed(() => {
        const origin = originOf(requestUrl)
        const github = appConfig.social?.github
        const image = absUrl(valueOf(options.image), origin)
        const animeTitle = valueOf(options.title)

        if (options.kind === 'anime' && animeTitle) {
            const heading = clip(animeTitle, 70)
            const stats = clip(valueOf(options.stats), 80)
            const tags = clip(valueOf(options.tags), 60)
            const description = clip(valueOf(options.description) || appConfig.siteDescription, 140)
            return fitPayload(container([
                {
                    type: 10,
                    content: [
                        `# ${escapeMd(heading)}`,
                        stats && `-# ${escapeMd(stats)}`,
                        tags && escapeMd(tags),
                        description,
                    ].filter(Boolean).join('\n'),
                },
                gallery(image, heading),
                { type: 14, spacing: 1 },
                buttons([
                    ['觀看', absUrl(valueOf(options.pageUrl) || requestUrl.href, origin)],
                    ['全部作品', `${origin}/show-all-anime`],
                    github && ['GitHub', github],
                ]),
            ]))
        }

        const title = clip(animeTitle || `${appConfig.siteName} — 繁中追番，從排程到播放`, 70)
        const description = clip(valueOf(options.description) || appConfig.siteDescription)
        return container([
            { type: 10, content: `${title}\n${description}` },
            gallery(image, title),
            buttons([
                ['歡迎頁', `${origin}/welcome`],
                ['登入', `${origin}/login`],
                ['全部作品', `${origin}/show-all-anime`],
                github && ['GitHub', github],
            ]),
        ])
    })

    useHead(() => ({
        script: [{
            key: EMBED_ID,
            id: EMBED_ID,
            type: 'application/json',
            tagPosition: 'head',
            innerHTML: serialize(payload.value),
        }],
    }))
}
