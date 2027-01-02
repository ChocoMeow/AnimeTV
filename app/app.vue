<script setup>
const appConfig = useAppConfig()
const requestUrl = useRequestURL()
const defaultTitle = `${appConfig.siteName} — 繁中追番，從排程到播放`
const ogImage = computed(() => `${requestUrl.origin}/og.png`)

useSeoMeta({
    description: () => appConfig.siteDescription,
    ogTitle: defaultTitle,
    ogDescription: () => appConfig.siteDescription,
    ogImage,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: defaultTitle,
    ogImageType: 'image/png',
    ogUrl: () => requestUrl.href,
    ogType: 'website',
    ogLocale: 'zh_TW',
    ogSiteName: () => appConfig.siteName,
    twitterCard: 'summary_large_image',
    twitterTitle: defaultTitle,
    twitterDescription: () => appConfig.siteDescription,
    twitterImage: ogImage,
    twitterImageAlt: defaultTitle,
})
useDiscordComponentEmbed()
</script>

<template>
    <NuxtRouteAnnouncer />
    <NuxtPwaAssets />
    <AppSplashScreen />
    <PullToRefresh />
    <NuxtLayout>
        <NuxtLoadingIndicator :throttle="0" />
        <NuxtPage />
    </NuxtLayout>
</template>
