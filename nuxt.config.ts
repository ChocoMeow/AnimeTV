// https://nuxt.com/docs/api/configuration/nuxt-config

// Build/prerender only — real values come from .env or container runtime.
const SUPABASE_URL = process.env.NUXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const SUPABASE_KEY = process.env.NUXT_PUBLIC_SUPABASE_KEY || 'placeholder-anon-key'

export default defineNuxtConfig({
    future: { compatibilityVersion: 4 },
    css: ['~/assets/css/tailwind.css'],
    modules: [
        '@nuxtjs/tailwindcss',
        '@nuxtjs/supabase',
        '@vite-pwa/nuxt',
        '@nuxt/image',
        'nuxt-security',
        './modules/video-providers',
    ],
    compatibilityDate: '2025-07-15',
    devtools: { enabled: process.env.NODE_ENV !== 'production' },
    // Dev: Vite scripts break under strict-dynamic CSP
    $development: {
        security: { headers: { contentSecurityPolicy: false } },
    },
    // Global components keep pathPrefix so Skeleton*/Search*/Userprofile* names stay stable.
    // Feature components use pathPrefix: false; use distinctive filenames (e.g. SearchModal.vue).
    components: [
        { path: '~/components', pathPrefix: true },
        { path: '~/features', pattern: '**/components/**', pathPrefix: false },
    ],
    imports: {
        dirs: [
            'composables/**',
            'features/*/composables/**',
            'features/*/utils/**',
        ],
    },
    // Vite 8: use postcss-nesting (ESM) instead of CJS tailwindcss/nesting
    postcss: {
        plugins: {
            'postcss-nesting': {},
            'tailwindcss/nesting': false,
        },
    },
    typescript: {
        tsConfig: {
            exclude: ['../app/service-worker'],
        },
    },
    runtimeConfig: {
        supabaseSecretKey: process.env.NUXT_SUPABASE_SECRET_KEY,
        mediaProxySecret: process.env.NUXT_MEDIA_PROXY_SECRET,
        cfFetchFlaresolverr: process.env.NUXT_CF_FETCH_FLARESOLVERR,
        defaultVideoSource: process.env.NUXT_DEFAULT_VIDEO_SOURCE || 'anikoto',
        aiApiKey: process.env.NUXT_AI_API_KEY,
        aiBaseUrl: process.env.NUXT_AI_BASE_URL,
        aiModel: process.env.NUXT_AI_MODEL,
        aiProxyUrl: process.env.NUXT_AI_PROXY_URL,
        logLevel: process.env.NUXT_LOG_LEVEL,
        logMaxDays: process.env.NUXT_LOG_MAX_DAYS,
        logToFile: process.env.NUXT_LOG_TO_FILE,
        public: {
            supabaseUrl: SUPABASE_URL,
            supabaseKey: SUPABASE_KEY,
            aiEnabled: false,
        },
    },
    $production: {
        vite: {
            build: {
                rolldownOptions: {
                    output: {
                        minify: {
                            compress: { dropConsole: true, dropDebugger: true },
                        },
                    },
                },
            },
        },
        nitro: {
            esbuild: { options: { drop: ['console'] } },
        },
    },
    vite: {
        optimizeDeps: {
            include: ['hls.js'], // dynamic import in player
        },
    },
    // NUXT_DEV_HOST=0.0.0.0 for LAN/device testing
    devServer: {
        port: 3000,
        host: process.env.NUXT_DEV_HOST || 'localhost',
    },
    nitro: {
        preset: 'bun',
        routeRules: {
            '/apple-touch-icon.png': { redirect: '/icons/icon_512x512.png' },
            '/apple-touch-icon-precomposed.png': { redirect: '/icons/icon_512x512.png' },
            '/apple-touch-icon-120x120-precomposed.png': { redirect: '/icons/icon_512x512.png' },
            // Cached /offline shell: no nonce CSP (mismatches after SW serves HTML)
            '/offline': {
                security: { headers: { contentSecurityPolicy: { 'script-src': ["'self'", "'unsafe-inline'"] } } },
            },
            '/api/media/proxy': { security: { rateLimiter: false } },
            '/api/media/download/**': { security: { rateLimiter: false } },
            '/api/presence/ws': { security: { rateLimiter: false } },
        },
        experimental: {
            websocket: true,
        },
        // Only /offline is static for the SW; `/` and `/welcome` SSR at runtime
        prerender: {
            crawlLinks: false,
            routes: ['/offline'],
            failOnError: false,
        },
    },
    experimental: {
        // Prefer `automatic` over `automatic-immediate` — avoids iOS PWA reload loops
        emitRouteChunkError: 'automatic',
        entryImportMap: false,
        early404: true,
    },
    app: {
        head: {
            title: 'AnimeTV',
            script: [
                // Airplane / offline: jump to /offline before Vue paints the cached home shell.
                {
                    innerHTML: `(function(){try{if(navigator.onLine)return;var p=(location.pathname||'/').replace(/\\/$/,'')||'/';if(p==='/offline'||p==='/offline-downloads'||p.indexOf('/anime/')===0)return;location.replace('/offline')}catch(e){}})();`,
                    type: 'text/javascript',
                    tagPosition: 'head',
                },
                {
                    innerHTML:
                        "document.documentElement.classList.toggle('dark', localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches));",
                    type: 'text/javascript',
                    tagPosition: 'head',
                },
                // Instant splash before JS/Vue (all visitors) — avoids first paint showing app shell before Vue.
                {
                    innerHTML: `(function(){try{var h=document.documentElement;h.classList.add('app-splash-pending');var st=document.createElement('style');st.textContent='html.app-splash-pending body{visibility:hidden!important}#app-splash-inline{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:#fff}html.dark #app-splash-inline{background:#0a0a0a}#app-splash-inline img{width:160px;height:160px;object-fit:contain}';document.head.appendChild(st);var el=document.createElement('div');el.id='app-splash-inline';var sb=navigator.standalone&&innerHeight>innerWidth?Math.max(0,Math.min(80,screen.height-innerHeight)):0;if(sb)el.style.paddingBottom=sb+'px';var im=document.createElement('img');im.src=h.classList.contains('dark')?'/icons/splash_logo.webp':'/icons/splash_logo_dark.webp';im.alt='';im.width=160;im.height=160;im.setAttribute('fetchpriority','high');el.appendChild(im);h.appendChild(el);setTimeout(function(){try{document.documentElement.classList.remove('app-splash-pending');var e=document.getElementById('app-splash-inline');e&&e.remove()}catch(x){}},3000)}catch(e){}})();`,
                    type: 'text/javascript',
                    tagPosition: 'head',
                },
            ],
            meta: [
                { name: 'description', content: 'Stream your favorite anime series and movies anytime, anywhere.' },
                { charset: 'utf-8' },
                { name: 'viewport', content: 'width=device-width, initial-scale=1, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover' },
                // iOS specific meta tags
                { name: 'apple-mobile-web-app-capable', content: 'yes' },
                { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
                { name: 'apple-mobile-web-app-title', content: 'AnimeTV' },
                // Android specific meta tags
                { name: 'mobile-web-app-capable', content: 'yes' },
            ],
            link: [
                { rel: 'icon', type: 'image/png', sizes: '64x64', href: '/icons/icon_64x64.png' },
                { rel: 'icon', type: 'image/png', sizes: '64x64', href: '/icons/logo_dark_64x64.png', media: '(prefers-color-scheme: light)' },
                { rel: 'icon', type: 'image/png', sizes: '64x64', href: '/icons/logo_64x64.png', media: '(prefers-color-scheme: dark)' },
                { rel: 'apple-touch-icon', href: '/icons/icon_512x512.png', sizes: '512x512', type: 'image/png' },
                { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
                { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
                // display=swap so text paints immediately; stylesheet is small vs a blocking webfont wait.
                {
                    rel: 'stylesheet',
                    href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@100..900&display=swap',
                },
            ],
        },
    },
    pwa: {
        registerType: 'prompt',
        strategies: 'injectManifest',
        srcDir: 'service-worker',
        filename: 'sw.ts',
        includeAssets: [
            'hero.webp',
            'icons/icon.svg',
            'icons/logo.webp',
            'icons/logo_dark.webp',
            'icons/splash_logo.webp',
            'icons/splash_logo_dark.webp',
            'icons/logo_64x64.png',
            'icons/logo_dark_64x64.png',
            'icons/icon_64x64.png',
            'icons/icon_512x512.png',
            'icons/icon_512x512.webp',
        ],
        injectManifest: {
            globPatterns: ['**/*.{js,css,html,json,ico,png,svg,webp,woff2}'],
        },
        manifest: {
            name: 'AnimeTV',
            short_name: 'AnimeTV',
            description: 'Stream your favorite anime series and movies anytime, anywhere.',
            theme_color: '#0a0a0a',
            background_color: '#0a0a0a',
            display: 'standalone',
            start_url: '/',
            icons: [
                {
                    src: 'icons/icon_64x64.webp',
                    sizes: '64x64',
                    type: 'image/webp',
                },
                {
                    src: 'icons/icon_144x144.webp',
                    sizes: '144x144',
                    type: 'image/webp',
                },
                {
                    src: 'icons/icon_512x512.webp',
                    sizes: '512x512',
                    type: 'image/webp',
                },
                {
                    src: 'icons/icon_1024x1024.webp',
                    sizes: '1024x1024',
                    type: 'image/webp',
                },
            ],
            screenshots: [
                {
                    src: 'screenshot.png',
                    sizes: '1920x960',
                    type: 'image/png',
                    form_factor: 'wide',
                    label: 'Application',
                },
            ],
        },
    },
    supabase: {
        // Fallbacks so `nuxt build` without .env can prerender /offline for the SW.
        url: SUPABASE_URL,
        key: SUPABASE_KEY,
        redirect: false,
        redirectOptions: {
            login: '/login',
            callback: '/login',
            include: undefined,
            exclude: [],
            saveRedirectToCookie: true,
        },
        types: false,
    },
    security: {
        // Console drop is via $production rolldownOptions (Vite 8); security's esbuild path warns
        removeLoggers: false,
        headers: {
            referrerPolicy: 'strict-origin-when-cross-origin',
            // Default is credentialless — breaks wiki YouTube iframes / CDNs without CORP
            crossOriginEmbedderPolicy: 'unsafe-none',
            xFrameOptions: 'DENY',
            strictTransportSecurity: {
                maxAge: 63072000,
                includeSubdomains: true,
                preload: true,
            },
            // Cast: nuxt-security types omit some Permissions-Policy features we set.
            permissionsPolicy: {
                // Default fullscreen/microphone: [] blocks the player + speech mic
                autoplay: ['self'],
                'clipboard-write': ['self'],
                fullscreen: ['self'],
                microphone: ['self'],
                'picture-in-picture': ['self'],
                'web-share': ['self'],
                accelerometer: [],
                'clipboard-read': [],
                gyroscope: [],
                magnetometer: [],
                midi: [],
                payment: [],
                'publickey-credentials-get': [],
                'screen-wake-lock': ['self'],
                'sync-xhr': [],
                usb: [],
                'xr-spatial-tracking': [],
            } as Record<string, string[]>,
            contentSecurityPolicy: {
                'frame-ancestors': ["'none'"],
                // Keep script-src-attr blocked; strip on* attrs from v-html (wiki) instead of allowing unsafe-inline.
                'script-src-attr': ["'none'"],
                // Welcome page + body Noto Sans TC still load Google Fonts.
                'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
                'img-src': ["'self'", 'data:', 'blob:', 'https:'],
                'media-src': ["'self'", 'blob:'],
                'connect-src': [
                    "'self'",
                    'https://*.supabase.co',
                    'wss://*.supabase.co',
                    'https://fonts.googleapis.com',
                    'https://fonts.gstatic.com',
                    'https://graphql.anilist.co',
                ],
                'frame-src': [
                    "'self'",
                    'https://www.youtube.com',
                    'https://www.youtube-nocookie.com',
                    'https://youtube.com',
                ],
                'worker-src': ["'self'", 'blob:'],
                'manifest-src': ["'self'"],
            },
        },
    },
})