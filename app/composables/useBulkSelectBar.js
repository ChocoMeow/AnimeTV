/** Shared flag so MobileBottomNav can yield to the bulk-select action pill. */
export function useBulkSelectBar() {
    const bulkSelectActive = useState('app-bulk-select-active', () => false)

    function setBulkSelectActive(active) {
        bulkSelectActive.value = Boolean(active)
    }

    return { bulkSelectActive, setBulkSelectActive }
}

/** Page-local edit/select state for favorites & history bulk actions. */
export function useBulkEditSelection() {
    const { setBulkSelectActive } = useBulkSelectBar()
    const editMode = ref(false)
    const selectedItems = ref(new Set())

    function enterEditMode() {
        editMode.value = true
        setBulkSelectActive(true)
    }

    function exitEditMode() {
        editMode.value = false
        selectedItems.value = new Set()
        setBulkSelectActive(false)
    }

    function toggleSelectItem(id) {
        const next = new Set(selectedItems.value)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        selectedItems.value = next
    }

    function onCardClick(event, id) {
        if (!editMode.value) return
        event.preventDefault()
        event.stopPropagation()
        toggleSelectItem(id)
    }

    function isSelected(id) {
        return selectedItems.value.has(id)
    }

    function cardWrapClass(id) {
        return [
            'relative rounded-xl transition-all duration-200',
            editMode.value && !isSelected(id) ? 'opacity-70' : 'opacity-100',
            isSelected(id) ? 'ring-2 ring-gray-900 dark:ring-white' : '',
        ]
    }

    return {
        editMode,
        selectedItems,
        enterEditMode,
        exitEditMode,
        onCardClick,
        isSelected,
        cardWrapClass,
    }
}
