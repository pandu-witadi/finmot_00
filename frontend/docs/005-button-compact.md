## Button Compact Refactoring - Space Optimization

## Summary

Updated button labels, font sizes, and colors across TabTransactions and TabBudgets to save space with visual distinction.

## Changes

### TabTransactions.tsx

**Add Transaction Button (line 739-741):**
```
Before:
<Button onClick={() => setIsAddDialogOpen(true)}>
    Add Transaction
</Button>

After:
<Button onClick={() => setIsAddDialogOpen(true)} className="text-amber-900 hover:text-amber-950 text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1.5">
    + Transaction
</Button>
```

### TabBudgets.tsx

**Add Header Button (line 790-792):**
```
Before:
<Button onClick={() => setIsAddHeaderDialogOpen(true)}>
    Add Header
</Button>

After:
<Button onClick={() => setIsAddHeaderDialogOpen(true)} className="text-amber-900 hover:text-amber-950 text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1.5">
    + Header
</Button>
```

**Add Budget Button (line 906-914):**
```
Before:
<Button variant="ghost" size="icon" ...>
    +
</Button>

After:
<Button variant="ghost" ... className="text-amber-900 hover:text-amber-950 text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1.5">
    + Budget
</Button>
```

## Styling Applied

**Text:**
- Label: `+ Transaction` / `+ Header` / `+ Budget` (concise, symbol prefix)
- Font size: `text-xs` (smaller)
- Color: `text-amber-900` / `hover:text-amber-950` (dark brown)

**Background:**
- Default: `bg-gray-100` (light grey)
- Hover: `hover:bg-gray-200` (slightly lighter grey)

**Size:**
- Padding: `px-3 py-1.5` (encapsulates text content, not fixed icon size)

## Delete Menu Updates

All 'Delete' menu items updated with:
- Font: `font-bold` (bold)
- Text color: `text-red-600 hover:text-red-700` (red for danger action)
- Background: `hover:bg-red-50` (subtle red hover effect)

Updated files:
- `TabTransactions.tsx` - Transaction bulk delete dropdown
- `TabBudgets.tsx` - Budget bulk delete dropdown  
- `TabActuals.tsx` - Actual bulk delete dropdown

## Selection Counter Updates

Updated selection counter to 'n selected' (without parentheses) for consistency across all tabs:

**TabActuals.tsx:**
- Before: `({n}) selected`
- After: `{n} selected`

**TabTransactions.tsx:**
- Already uses `{n} selected` (no parentheses)

## Assign to User Menu

Added 'Assign to User' menu to TabTransactions for bulk assignment of transactions to users:

**Features:**
- Opens modal with user search
- Select multiple users, but assigns to first selected user
- Confirms before assignment
- Updates all selected transactions
- Clears selection after assignment

**Updated files:**
- `TabTransactions.tsx` - Added 'Assign to User' menu item and modal
- `TabActuals.tsx` - Already has 'Assign to User' menu (reference implementation)

## Benefits

1. **Space Savings:** Shorter labels reduce horizontal footprint
2. **Visual Hierarchy:** Light brown color draws attention without overwhelming
3. **Consistency:** Same compact style across transactions and budgets
4. **Modern UI:** Symbol prefix (+) is common pattern for add operations

## Verification

```bash
cd frontend
npx tsc --noEmit 2>&1 | Select-String "ProjectDetail"
# (no output = clean)
```

All ProjectDetail files compile without errors.

## Principles Applied

- **Laziness Protocol:** Removed unnecessary text (7+ characters per button)
- **Minimize Reader Load:** Shorter labels easier to scan quickly
- **Outcome-Oriented Execution:** Single row of controls, space saved for data
- **Visual Parity:** Same compact style across related features