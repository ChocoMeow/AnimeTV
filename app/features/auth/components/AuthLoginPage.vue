<script setup>
const appConfig = useAppConfig()
const user = useSupabaseUser()
const client = useSupabaseClient()
const redirectInfo = useSupabaseCookieRedirect()

const OAUTH_PROVIDERS = [
    { id: 'google', label: '使用 Google 登入', buttonClass: 'login-btn-solid' },
    { id: 'discord', label: '使用 Discord 登入', buttonClass: 'login-btn-quiet' },
]

const ERROR_MESSAGES = {
    user_banned: '你的帳號已被封禁，無法登入。',
    access_denied: '登入請求被拒絕，請重試或聯繫客服。',
    server_error: '伺服器錯誤，請稍後再試',
    temporarily_unavailable: '服務暫時無法使用，請稍後再試',
}

const authStatus = ref('idle') // 'idle', 'verifying', 'success', 'error'
const error = ref('')
const loadingProvider = ref(null)

const redirectPath = computed(() => resolveRedirectPath(redirectInfo.path.value))
const account = computed(() => {
    const { full_name, name, avatar_url } = user.value?.user_metadata ?? {}
    return { name: full_name || name || '用戶', email: user.value?.email, avatar: avatar_url || '' }
})

// Only same-site paths, so the redirect cookie can't send people to another site
function resolveRedirectPath(path) {
    const isLocal = typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
    return isLocal && !path.startsWith('/.well-known') ? path : '/'
}

async function signInWithOAuth(provider) {
    loadingProvider.value = provider
    error.value = ''

    try {
        const { error: authError } = await client.auth.signInWithOAuth({
            provider,
            options: { redirectTo: `${window.location.origin}/login` },
        })
        if (authError) throw authError
    } catch (err) {
        console.error('Login error:', err)
        error.value = '登入失敗，請稍後再試'
        loadingProvider.value = null
    }
}

// The provider sends people back with ?code= or ?error=, in the query or the hash
async function handleOAuthCallback() {
    const { search, hash } = window.location
    const params = new URLSearchParams([
        ...new URLSearchParams(search),
        ...new URLSearchParams(hash.slice(1)),
    ])

    if (params.has('error')) {
        showAuthError(
            ERROR_MESSAGES[params.get('error_code')]
            || ERROR_MESSAGES[params.get('error')]
            || params.get('error_description')
            || '登入失敗，請稍後再試',
        )
    } else if (params.has('code')) {
        authStatus.value = 'verifying'
        try {
            // Wait for GoTrueClient._initialize() first so we never double-exchange the PKCE code.
            const { data } = await client.auth.getSession()
            if (data?.session) return

            const { error: exchangeError } = await client.auth.exchangeCodeForSession(params.get('code'))
            if (exchangeError) throw exchangeError
        } catch (err) {
            console.error('OAuth code exchange failed:', err)
            showAuthError('這次登入沒有完成，請返回後再試一次。')
        }
    }
}

function showAuthError(message) {
    error.value = message
    authStatus.value = 'error'
    // Drop the callback params so a refresh doesn't bring the error back
    window.history.replaceState(window.history.state, '', window.location.pathname)
}

function resetAuthError() {
    error.value = ''
    authStatus.value = 'idle'
}

onMounted(() => {
    if (!user.value) handleOAuthCallback()

    watch(user, (newUser) => {
        if (!newUser || authStatus.value === 'success') return
        authStatus.value = 'success'
        setTimeout(() => navigateTo(resolveRedirectPath(redirectInfo.pluck()), { replace: true }), 1000)
    }, { immediate: true })
})

useHead({ title: `登入 | ${appConfig.siteName}` })
</script>

<template>
    <main class="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-white px-6 py-6 text-center dark:bg-gray-950">
        <AuthShowcase class="-mx-6 self-stretch" />

        <div class="relative z-10 mt-4 w-full max-w-[22rem]">
            <!-- Fixed minimum height keeps the showcase still while the state changes -->
            <div class="min-h-[17rem]" aria-live="polite">
                <Transition name="auth-state" mode="out-in">
                    <!-- Verifying -->
                    <div v-if="authStatus === 'verifying'" key="verifying" class="pt-4">
                        <LoadingSpinner size="lg" label="驗證中" />
                        <h1 class="login-title mt-5">正在驗證登入</h1>
                        <p class="login-sub">請稍候，不要關閉這個頁面。</p>
                    </div>

                    <!-- Success -->
                    <div v-else-if="authStatus === 'success'" key="success">
                        <AppImage
                            :src="account.avatar"
                            alt=""
                            class="mx-auto size-16 rounded-full"
                            error-icon="person"
                            icon-class="text-3xl"
                        />
                        <h1 class="login-title mt-5 break-words">歡迎回來，{{ account.name }}</h1>
                        <p class="login-sub">
                            <span v-if="account.email" class="block truncate">{{ account.email }}</span>
                            正在前往{{ redirectPath !== '/' ? '你剛才的頁面' : '首頁' }}…
                        </p>
                    </div>

                    <!-- Error -->
                    <div v-else-if="authStatus === 'error'" key="error">
                        <span class="material-symbols-rounded text-5xl text-red-600 dark:text-red-400" aria-hidden="true">error</span>
                        <h1 class="login-title mt-4">登入失敗</h1>
                        <p class="login-sub break-words">{{ error }}</p>
                        <button type="button" class="login-btn login-btn-solid mt-7" @click="resetAuthError">
                            返回登入
                        </button>
                    </div>

                    <!-- Sign in -->
                    <div v-else key="idle">
                        <h1>
                            <NuxtLink to="/welcome" class="login-link inline-flex rounded-lg">
                                <AppLogo wordmark class="text-[2.5rem]" loading="eager" fetchpriority="high" />
                            </NuxtLink>
                        </h1>
                        <p class="login-sub">登入後，收藏和觀看進度都會同步。</p>

                        <p v-if="error" role="alert" class="mt-4 text-sm font-medium text-red-600 dark:text-red-400">
                            {{ error }}
                        </p>

                        <div class="mt-8 space-y-3">
                            <button
                                v-for="provider in OAUTH_PROVIDERS"
                                :key="provider.id"
                                type="button"
                                class="login-btn"
                                :class="provider.buttonClass"
                                :disabled="!!loadingProvider"
                                @click="signInWithOAuth(provider.id)"
                            >
                                <span
                                    v-if="loadingProvider === provider.id"
                                    class="size-5 animate-spin rounded-full border-2 border-current border-t-transparent"
                                    aria-hidden="true"
                                />
                                <svg v-else-if="provider.id === 'google'" class="size-5" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                </svg>
                                <svg v-else class="size-5 text-[#5865F2] dark:text-[#8b94f7]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                                </svg>
                                {{ loadingProvider === provider.id ? '正在前往登入頁…' : provider.label }}
                            </button>
                        </div>
                    </div>
                </Transition>
            </div>

            <p class="mt-6 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                登入即表示你同意<NuxtLink to="/terms" class="login-link login-legal">服務條款</NuxtLink>和<NuxtLink to="/privacy" class="login-link login-legal">隱私政策</NuxtLink>。
            </p>
        </div>
    </main>
</template>

<style scoped>
.login-title {
    @apply text-3xl font-extrabold leading-tight tracking-tight text-gray-950 dark:text-white;
}

.login-sub {
    @apply mt-2.5 text-base leading-relaxed text-gray-600 dark:text-gray-400;
}

.login-btn {
    @apply flex h-[3.25rem] w-full items-center justify-center gap-3 rounded-full px-6 text-base font-semibold
           transition-colors duration-200
           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2
           disabled:cursor-not-allowed disabled:opacity-60
           dark:focus-visible:ring-white dark:focus-visible:ring-offset-gray-950;
}

.login-btn-solid {
    @apply bg-gray-950 text-white enabled:hover:bg-gray-800
           dark:bg-white dark:text-gray-950 dark:enabled:hover:bg-gray-200;
}

.login-btn-quiet {
    @apply bg-black/5 text-gray-950 enabled:hover:bg-black/10
           dark:bg-white/10 dark:text-white dark:enabled:hover:bg-white/15;
}

.login-link {
    @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-4
           dark:focus-visible:ring-white dark:focus-visible:ring-offset-gray-950;
}

.login-legal {
    @apply mx-0.5 rounded-sm text-gray-800 underline decoration-black/20 underline-offset-4 transition-colors
           hover:decoration-current dark:text-gray-200 dark:decoration-white/25;
}

.auth-state-enter-active,
.auth-state-leave-active {
    transition: opacity 180ms ease;
}

.auth-state-enter-from,
.auth-state-leave-to {
    opacity: 0;
}
</style>
