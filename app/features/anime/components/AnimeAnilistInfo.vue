<script setup>
const props = defineProps({
    anilist: { type: Object, default: null },
    director: { type: String, default: '' },
})

const ROLE_LABEL = {
    MAIN: '主角',
    SUPPORTING: '配角',
    BACKGROUND: '背景',
}

const STAFF_LABEL = {
    '2D Design': '2D 設定',
    '2D Works': '2D 製作',
    '2DCG Director': '2DCG 導演',
    '3D Works': '3D 製作',
    '3DCG Director': '3DCG 導演',
    'Accessory Design': '配件設定',
    'Action Animation Director': '動作作畫監督',
    'Action Animator': '動作作畫',
    'Action Director': '動作導演',
    'ADR Director': 'ADR 導演',
    'ADR Engineer': 'ADR 錄音',
    'ADR Script': 'ADR 劇本',
    'ADR Script Supervisor': 'ADR 劇本監督',
    'Animation Director': '作畫監督',
    'Animation Producer': '動畫製作人',
    'Art Board': '美術板',
    'Art Design': '美術設定',
    'Art Director': '美術監督',
    Assistance: '協力',
    'Assistant ADR Director': '副 ADR 導演',
    'Assistant Animation Director': '副作畫監督',
    'Assistant Art Director': '副美術監督',
    'Assistant Director': '副導演',
    'Assistant Director of Photography': '副攝影監督',
    'Assistant Producer': '副製作人',
    'Assistant Unit Director': '副單元導演',
    'Background Art': '背景',
    'CG Director': 'CG 導演',
    'CG Layout': 'CG 構圖',
    'CG Modeling': 'CG 建模',
    'CG Producer': 'CG 製作人',
    'CG Production Assistant': 'CG 製作助理',
    'CG Supervisor': 'CG 監督',
    'Character Design': '人物設定',
    'Chief Animation Director': '總作畫監督',
    'Chief Director': '總導演',
    'Chief Episode Director': '總演出',
    'Chief Producer': '總製作人',
    'Color Coordination': '色彩協調',
    'Color Design': '色彩設定',
    'Color Design Assistance': '色彩設定協力',
    'Concept Art': '概念藝術',
    'Concept Design': '概念設定',
    'Costume Design': '服裝設定',
    'Creature Design': '生物設定',
    Design: '設定',
    'Design Assistance': '設定協力',
    'Design Manager': '設定管理',
    'Design Works': '設定製作',
    Director: '導演',
    'Director of Photography': '攝影監督',
    Editing: '剪輯',
    'Episode Director': '演出',
    'Executive Producer': '執行製作人',
    'HD Editing': 'HD 剪輯',
    'HD Recording': 'HD 錄製',
    'In-Between Animation': '動畫',
    'Insert Song Composition': '插入曲作曲',
    'Insert Song Lyrics': '插入曲作詞',
    'Insert Song Performance': '插入曲演唱',
    'Key Animation': '原畫',
    '2nd Key Animation': '第二原畫',
    'Knightmare Design': '機體設定',
    'Layout Design': '構圖設定',
    'Literary Arts': '文藝',
    'Literary Arts Assistance': '文藝協力',
    'Main Animator': '主作畫',
    'Main Character Design': '主要人物設定',
    'Mechanical Design': '機械設定',
    'Mix Engineer': '混音',
    'Monitor Graphics': '畫面圖形',
    Music: '音樂',
    'Music Assistance': '音樂協力',
    'Music Chorus Performance': '合唱',
    'Music Director': '音樂監督',
    'Music Producer': '音樂製作人',
    'Music Production': '音樂製作',
    'Music Production Assistance': '音樂製作協力',
    'Offline Editing': '離線剪輯',
    'Original Character Design': '原案人物設定',
    'Original Creator': '原作',
    'Original Story': '原作',
    'Original Work Assistance': '原作協力',
    Planning: '企劃',
    'Planning Assistance': '企劃協力',
    Producer: '製作人',
    Production: '製作進行',
    'Production Assistance': '製作助理',
    'Production Desk': '製作進行',
    'Prop Design': '道具設定',
    'Recording Adjustment': '錄音調整',
    'Recording Engineer': '錄音',
    Script: '劇本',
    'Script Composition': '劇本構成',
    'Series Composition': '系列構成',
    'Series Composition Assistance': '系列構成協力',
    'Set Design': '場景設定',
    'Setting Design Assistance': '設定協力',
    'Sound Director': '音響監督',
    'Sound Effects': '音效',
    'Sound Effects Assistance': '音效協力',
    'Sound Producer': '音響製作人',
    'Sound Production': '音響製作',
    'Special Effects': '特殊效果',
    'Special Effects Supervisor': '特殊效果監督',
    Storyboard: '分鏡',
    'Story Supervisor': '故事監督',
    'Sub Character Design': '副人物設定',
    Supervisor: '監修',
    'Theme Song Arrangement': '主題曲編曲',
    'Theme Song Composition': '主題曲作曲',
    'Theme Song Lyrics': '主題曲作詞',
    'Theme Song Performance': '主題曲演唱',
    'Title Logo Design': '標題設計',
    'Unit Director': '單元導演',
    'Video Editing': '影片剪輯',
    'Visual Director': '視覺導演',
    'World Design': '世界觀設定',
}

const STAFF_LABEL_LC = Object.fromEntries(
    Object.entries(STAFF_LABEL).map(([key, value]) => [key.toLowerCase(), value]),
)

function staffRoleLabel(role) {
    const raw = String(role || '').trim()
    if (!raw) return null
    const base = raw.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
    return STAFF_LABEL_LC[raw.toLowerCase()] || STAFF_LABEL_LC[base.toLowerCase()] || raw
}

const chipScroll = ref(null)

const characters = computed(() => (props.anilist?.characters || []).map((person) => ({
    ...person,
    roleLabel: ROLE_LABEL[person.role] || null,
})))

const staff = computed(() => {
    const skipDirector = Boolean(String(props.director || '').trim())
    const groups = new Map()

    for (const person of props.anilist?.staff || []) {
        if (skipDirector && /^director$/i.test(person.role || '')) continue
        const roleLabel = staffRoleLabel(person.role)
        const existing = groups.get(person.id)
        if (existing) {
            if (roleLabel && !existing.roleLabels.includes(roleLabel)) existing.roleLabels.push(roleLabel)
            continue
        }
        groups.set(person.id, {
            ...person,
            roleLabels: roleLabel ? [roleLabel] : [],
        })
    }

    return [...groups.values()].map((person) => ({
        ...person,
        roleLabel: person.roleLabels.join(' · ') || null,
    }))
})

const showSection = computed(() => characters.value.length || staff.value.length)

watch(() => characters.value.length, () => nextTick(() => chipScroll.value?.rebind()))

defineExpose({
    rebind: () => chipScroll.value?.rebind(),
})
</script>

<template>
    <div v-if="showSection" class="space-y-10">
        <section v-if="characters.length" aria-labelledby="anime-characters-heading">
            <h2 id="anime-characters-heading" class="mb-4 text-lg font-bold text-gray-900 dark:text-white">角色</h2>
            <ChipScrollBar ref="chipScroll" large gap-class="gap-4">
                <div v-for="person in characters" :key="person.id" class="w-28 shrink-0 sm:w-32">
                    <a
                        :href="person.siteUrl || undefined"
                        :target="person.siteUrl ? '_blank' : undefined"
                        rel="noopener noreferrer"
                        class="person-link group block rounded-xl"
                    >
                        <AppImage
                            :src="person.image || ''"
                            :alt="person.name"
                            class="aspect-[3/4] w-full rounded-xl"
                            img-class="object-cover object-top"
                            error-icon="person"
                        />
                        <p class="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-gray-900 dark:text-white">{{ person.name }}</p>
                        <p v-if="person.roleLabel" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ person.roleLabel }}</p>
                    </a>
                    <a
                        v-if="person.voiceActor"
                        :href="person.voiceActor.siteUrl || undefined"
                        :target="person.voiceActor.siteUrl ? '_blank' : undefined"
                        rel="noopener noreferrer"
                        class="person-link mt-2 flex min-w-0 items-center gap-2 rounded-full text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                        :aria-label="`聲優：${person.voiceActor.name}`"
                    >
                        <AppImage
                            :src="person.voiceActor.image || ''"
                            alt=""
                            class="h-6 w-6 shrink-0 rounded-full"
                            img-class="object-cover object-top"
                            icon-class="text-sm"
                            error-icon="mic"
                        />
                        <span class="truncate text-xs">{{ person.voiceActor.name }}</span>
                    </a>
                </div>
            </ChipScrollBar>
        </section>

        <section v-if="staff.length" aria-labelledby="anime-staff-heading">
            <h2 id="anime-staff-heading" class="mb-4 text-lg font-bold text-gray-900 dark:text-white">製作人員</h2>
            <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-6 gap-y-4">
                <li v-for="person in staff" :key="person.id" class="min-w-0">
                    <a
                        :href="person.siteUrl || undefined"
                        :target="person.siteUrl ? '_blank' : undefined"
                        rel="noopener noreferrer"
                        class="person-link group flex min-w-0 items-center gap-3 rounded-xl"
                    >
                        <AppImage
                            :src="person.image || ''"
                            alt=""
                            class="h-12 w-12 shrink-0 rounded-full"
                            img-class="object-cover object-top"
                            icon-class="text-xl"
                            error-icon="person"
                        />
                        <div class="min-w-0">
                            <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">{{ person.name }}</p>
                            <p v-if="person.roleLabel" class="mt-0.5 line-clamp-2 text-xs leading-snug text-gray-500 dark:text-gray-400">{{ person.roleLabel }}</p>
                        </div>
                    </a>
                </li>
            </ul>
        </section>
    </div>
</template>

<style scoped>
/* Inset so the scroller's overflow can't clip it */
.person-link:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
}
</style>
