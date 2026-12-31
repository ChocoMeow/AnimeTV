<template>
    <div class="welcome-shell min-h-screen bg-[#FAFAF8] text-gray-950 antialiased selection:bg-gray-950 selection:text-white dark:bg-gray-950 dark:text-[#F5F5F0] dark:selection:bg-white dark:selection:text-[#0A0A0A]">
        <slot />
    </div>
</template>

<style scoped>
.welcome-shell {
    font-family:
        'Noto Sans TC',
        'PingFang TC',
        'Microsoft JhengHei',
        ui-sans-serif,
        system-ui,
        sans-serif;
}
</style>
