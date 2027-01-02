<script setup>
const user = useSupabaseUser()

function goAuth() {
    navigateTo(user.value ? '/' : '/login')
}
</script>

<template>
    <div class="legal-shell min-h-screen bg-[#FAFAF8] text-gray-950 antialiased selection:bg-gray-950 selection:text-white dark:bg-gray-950 dark:text-[#F5F5F0] dark:selection:bg-white dark:selection:text-[#0A0A0A]">
        <header class="sticky top-0 z-40 w-full bg-[#FAFAF8]/90 backdrop-blur-md dark:bg-gray-950/90">
            <div class="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:h-[88px] sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
                <NuxtLink :to="user ? '/' : '/welcome'" class="inline-flex items-center justify-self-start">
                    <AppLogo wordmark class="text-lg sm:text-xl" loading="eager" fetchpriority="high" />
                </NuxtLink>

                <LegalDocSwitcher class="hidden md:inline-flex" />

                <button
                    type="button"
                    class="inline-flex h-10 items-center justify-center rounded-full bg-gray-950 px-6 text-sm font-semibold text-white transition-colors hover:bg-gray-800 dark:bg-[#1A1A1E] dark:ring-1 dark:ring-white/10 dark:hover:bg-[#26262C] sm:h-11 sm:px-7 md:justify-self-end"
                    @click="goAuth"
                >
                    {{ user ? '進入 App' : '登入' }}
                </button>
            </div>
        </header>

        <slot />

        <SiteFooter :bordered="false" container-class="max-w-6xl" />
    </div>
</template>

<style scoped>
.legal-shell {
    font-family:
        'Noto Sans TC',
        'PingFang TC',
        'Microsoft JhengHei',
        ui-sans-serif,
        system-ui,
        sans-serif;
}
</style>
