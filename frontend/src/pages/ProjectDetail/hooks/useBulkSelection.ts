import { useState } from 'react';

export interface SelectionState {
    selectedIds: Set<string>;
}

export function useBulkSelection<T extends { id: string }>(
    items: T[]
): {
    state: SelectionState;
    toggleSelect: (id: string) => void;
    toggleSelectAll: () => void;
    clearSelection: () => void;
    getSelectedItems: () => T[];
    isSelected: (id: string) => boolean;
    selectedCount: number;
} {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set<string>());

    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    const toggleSelectAll = () => {
        if (selectedIds.size === items.length && items.length > 0) {
            setSelectedIds(new Set<string>());
        } else {
            setSelectedIds(new Set(items.map((item) => item.id)));
        }
    };

    const clearSelection = () => {
        setSelectedIds(new Set<string>());
    };

    const getSelectedItems = () => {
        return items.filter((item) => selectedIds.has(item.id));
    };

    const isSelected = (id: string) => selectedIds.has(id);

    const selectedCount = selectedIds.size;

    return {
        state: { selectedIds },
        toggleSelect,
        toggleSelectAll,
        clearSelection,
        getSelectedItems,
        isSelected,
        selectedCount,
    };
}