# Frontend /ProjectDetail Refactoring Plan

## Current State Analysis

### Components in /ProjectDetail

| File | Lines | Description |
|------|-------|-------------|
| `TabTransactions.tsx` | 884 | Transaction management with drag-and-drop |
| `TabBudgets.tsx` | 1110 | Budget headers and budgets management |
| `TabActuals.tsx` | 967 | Actual records management |
| `ActualEditDialog.tsx` | 238 | Edit actual dialog |
| `ActualRegisterDialog.tsx` | 148 | Register actual dialog |
| `BudgetAddDialog.tsx` | 132 | Add budget dialog |
| `HeaderAddDialog.tsx` | 93 | Add header dialog |
| `HeaderEditDialog.tsx` | ~80 | Edit header dialog |
| `BudgetEditDialog.tsx` | ~100 | Edit budget dialog |
| `ProjectActuals.ts` | ~60 | Actual data types |

**Total: ~4700 lines of React/TypeScript code**

### Common Patterns Identified

#### 1. Filter and Sort Helpers (Duplicated 3x)

All three tabs (`TabTransactions`, `TabBudgets`, `TabActuals`) have nearly identical filter/sort functions:

```typescript
// Same pattern in all three files:
function filterByType(items, type) { ... }
function sortByDate(items, order) { ... }
function calculateTotal(selectedItems, items) { ... }
```

**Existing extraction**: `actuals-filters.ts` exists but is underutilized.

#### 2. Dialog Forms (Highly Similar)

Dialog components share common structure:

```
BudgetAddDialog.tsx
HeaderAddDialog.tsx  
ActualRegisterDialog.tsx
```

Common pattern:
- `isOpen` / `onOpenChange` props
- Form state with `useState`
- Cancel button
- Confirm button with form submission
- Same validation patterns

#### 3. Data Loading (Duplicated)

All tabs follow same pattern:
```typescript
useEffect(() => {
    if (active) {
        loadData();
    }
}, [projectId, active]);

const loadData = async () => {
    try {
        const [res1, res2, res3] = await Promise.all([...]);
        // Process data
    } catch (error) {
        toast.error("...");
    } finally {
        setIsLoading(false);
    }
};
```

#### 4. Bulk Selection Helpers (Duplicated)

Each tab has:
- `selectedIds: Set<string>`
- `toggleSelectAll()`
- `toggleSelect(id)`

#### 5. CRUD Operation Wrappers (Duplicated)

Each tab has:
- `handleCreateOperation()`
- `handleUpdateOperation()`
- `handleDeleteOperation()`
- `handleSaveOperation()`

#### 6. Error Handling (Duplicated)

Same pattern in all files:
```typescript
catch (error: any) {
    const errorMessage = error?.response?.data?.error || "Failed to ...";
    toast.error(errorMessage);
}
```

## Refactoring Strategy

### Phase 1: Create Shared Helpers

Create `frontend/src/pages/ProjectDetail/hooks/` directory:

**hooks/useFilterSort.ts** - Filter/sort logic
- `filterByType<T>()`
- `sortByDate<T>()`
- `filterBySearch<T>()`
- `calculateTotalAmount<T>()`

**hooks/useBulkSelection.ts** - Bulk selection state
- `useBulkSelection<T>()` hook
- `toggleSelectAll()`
- `toggleSelect()`
- `getSelectedItems()`

**hooks/useAsyncOperation.ts** - Async operation handling
- `useAsyncOperation()`
- `handleCreate()`
- `handleUpdate()`
- `handleDelete()`
- `handleSave()`

**hooks/useDataLoader.ts** - Data loading logic
- `useDataLoader<T>()` hook
- Parallel data fetching
- Error handling
- Loading state

### Phase 2: Create Reusable Dialog Components

**components/DialogForm.tsx** - Generic form dialog
```typescript
interface DialogFormProps<T> {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    title: string;
    form: T;
    setForm: Dispatch<SetStateAction<T>>;
    onSubmit: (data: T) => void;
    renderFields: () => ReactNode;
}
```

**components/ConfirmationDialog.tsx** - Delete/confirm dialog
```typescript
interface ConfirmationDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
}
```

### Phase 3: Refactor Individual Tabs

**TabTransactions.tsx** → Use hooks + shared dialogs
**TabBudgets.tsx** → Use hooks + shared dialogs
**TabActuals.tsx** → Use hooks + shared dialogs

### Phase 4: Extract Shared Types

**types/project-detail.ts** - Common types
- `FilterState`
- `SortState`
- `SelectionState`

## Expected Outcomes

### Code Reduction

| Component | Before | After | Reduction |
|-----------|--------|-------|-----------|
| TabTransactions | 884 | ~500 | -43% |
| TabBudgets | 1110 | ~650 | -41% |
| TabActuals | 967 | ~550 | -43% |
| Dialogs | 400 | ~200 | -50% |
| **Total** | **4700** | **~2400** | **-49%** |

### Benefits

1. **DRY Compliance**: Filter/sort logic in one place
2. **Consistent UX**: All dialogs follow same patterns
3. **Easier Testing**: Reusable hooks can be unit tested
4. **Better Maintainability**: Changes in one place
5. **Cleaner Tabs**: Business logic separated from UI

## Architecture

```
frontend/src/pages/ProjectDetail/
├── hooks/                      # New: Shared logic
│   ├── useFilterSort.ts
│   ├── useBulkSelection.ts
│   ├── useAsyncOperation.ts
│   └── useDataLoader.ts
├── components/                 # New: Shared UI
│   ├── DialogForm.tsx
│   ├── ConfirmationDialog.tsx
│   ├── TypeBadge.tsx
│   ├── DoneBadge.tsx
│   └── ActiveBadge.tsx
├── utils/                      # Existing helpers
│   ├── actuals-filters.ts
│   └── actuals-users.ts
├── types/
│   └── project-detail.ts      # New: Common types
├── TabTransactions.tsx         # Refactored
├── TabBudgets.tsx              # Refactored
├── TabActuals.tsx              # Refactored
└── index.tsx                   # No changes
```

## Principles Applied

- **Laziness Protocol** - Remove duplicate filter/sort code
- **Model the Domain** - Encode project detail patterns in hooks
- **Boundary Discipline** - Separate data loading from UI rendering
- **Minimize Reader Load** - Tabs become focused on business logic

## Implementation Steps

1. Create `hooks/` directory and shared hooks
2. Create `components/` directory for reusable dialogs
3. Create `types/project-detail.ts` with common types
4. Refactor `TabActuals.tsx` first (smallest tab)
5. Refactor `TabTransactions.tsx`
6. Refactor `TabBudgets.tsx`
7. Update `ProjectDetailInfo.tsx` if needed
8. Verify all tabs work correctly
9. Remove unused code

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Breaking filter behavior | Unit test each hook before integration |
| Breaking dialog behavior | Storybook components before using in tabs |
| State management changes | Gradual migration, keep old props supported |

## Success Criteria

- [ ] All existing tests pass without modification
- [ ] Total code reduced by 40%+
- [ ] Filter/sort logic in single file
- [ ] All dialogs use shared `DialogForm` component
- [ ] Error handling centralized in hooks