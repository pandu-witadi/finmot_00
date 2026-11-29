export type SortOrder = 'none' | 'asc' | 'desc';
export type TypeFilter = 'all' | 'income' | 'expense';

export function filterByType<T extends { type?: 'income' | 'expense' }>(
    items: T[],
    filterType: TypeFilter
): T[] {
    if (filterType === 'all') {
        return items;
    }
    return items.filter((item) => item.type === filterType);
}

export function sortByDate<T extends { exDate?: Date | string }>(
    items: T[],
    sortByDate: SortOrder
): T[] {
    if (sortByDate === 'none') {
        return items;
    }
    return [...items].sort((a, b) => {
        const dateA = new Date(a.exDate || 0).getTime();
        const dateB = new Date(b.exDate || 0).getTime();
        return sortByDate === 'asc' ? dateA - dateB : dateB - dateA;
    });
}

export function filterBySearch<T extends { name?: string; tags?: string[] }>(
    items: T[],
    searchTerm: string
): T[] {
    if (!searchTerm) {
        return items;
    }
    const term = searchTerm.toLowerCase();
    return items.filter((item) => {
        const nameMatch = item.name?.toLowerCase().includes(term);
        const tagMatch = item.tags?.some((tag) => tag.toLowerCase().includes(term));
        return nameMatch || tagMatch;
    });
}

export function calculateTotalAmount<T extends { id: string; amount?: number; type?: 'income' | 'expense' }>(
    items: T[],
    selectedIds: Set<string>
): number {
    return Array.from(selectedIds).reduce((sum, id) => {
        const item = items.find((i) => i.id === id);
        if (!item) return sum;
        const sign = item.type === 'income' ? 1 : -1;
        return sum + (item.amount || 0) * sign;
    }, 0);
}