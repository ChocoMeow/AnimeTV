<template>
    <div class="welcome-shell min-h-screen bg-[#FAFAF8] text-gray-950 antialiased selection:bg-[#FEF08A] selection:text-[#0A0A0A] dark:bg-gray-950 dark:text-[#F5F5F0]">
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
