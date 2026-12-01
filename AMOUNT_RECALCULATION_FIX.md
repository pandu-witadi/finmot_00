# Transaction.amount Recalculation Fix

## Summary

Fixed transaction.amount to be properly recalculated when connected actuals are modified. The `amount` field is stored as an optimization (pre-calculated sum of actuals) but must be updated whenever linked actuals change.

## Operations That Affect transaction.amount

1. **Actual clone to transaction** (`cloneToTransaction` in actual.ts)
   - Fixed: Now reloads transaction with populated actuals to get correct amount
   - Added `.populate('arrActual')` when reloading after save

2. **Actual registered to transaction** (`registerToTransaction` in budget.ts)
   - Fixed: Now recalculates `transaction.amount` after linking actual
   - Added `calculateAmountFromActuals` helper function

3. **Actual or several actuals deleted** (`updateTransaction` in transaction.ts)
   - Already correct: Recalculates `amount` when `arrActual` is modified
   - No changes needed

4. **Actual amount change** (`updateActual` in actual.ts)
   - Fixed: Now recalculates `transaction.amount` when actual's amount changes
   - Added `calculateAmountFromActuals` helper function

## Files Modified

### backend/src/controller/budget.ts
- Added `calculateAmountFromActuals` helper function (line ~33)
- Modified `registerToTransaction` to recalculate transaction.amount after linking actual (lines ~340-342)

### backend/src/controller/actual.ts
- Added `calculateAmountFromActuals` helper function (line ~6)
- Modified `updateActual` to recalculate transaction.amount when actual.amount changes (lines ~269-279)
- Modified `cloneToTransaction` to reload transaction with `.populate('arrActual')` (lines ~330-334)

### frontend/src/pages/ProjectDetail/TabTransactions.tsx
- Fixed `<p>` inside `<p>` hydration error in Delete dialog by using `asChild={true}` on DialogDescription

### frontend/src/pages/ProjectDetail/TabBudgets.tsx
- Fixed `<p>` inside `<p>` hydration error in Delete dialog by using `asChild={true}` on DialogDescription

## Key Implementation Details

### calculateAmountFromActuals Helper
```typescript
async function calculateAmountFromActuals(actualIds: mongoose.Types.ObjectId[]): Promise<number> {
    if (actualIds.length === 0) return 0;
    const actuals = await Actual.find({ _id: { $in: actualIds } });
    return actuals.reduce((sum, a) => sum + a.amount, 0);
}
```

### Transaction Schema (unchanged)
The `amount` field remains in the schema as an optimization:
- Stores pre-calculated sum of connected actuals
- Avoids joins/lookups on every read
- Must be updated whenever actuals are added, removed, or modified

## Hydration Error Fix

**Problem:** `<p>` cannot be a descendant of `<p>`. Radix UI's `DialogDescription` renders a `<p>` tag, so nesting another `<p>` inside it causes a hydration error.

**Solution:** Use `asChild={true}` prop on `DialogDescription` to render a `<div>` instead of `<p>`, then use `<p>` inside it.

## Verification

All changes build successfully:
```bash
cd backend; npm run build
# Exit code: 0
```

## Notes

- `amount` is calculated from `arrActual` array (linked actual document IDs)
- `amountPaid` is a separate user-manual field (not affected by these changes)
- The `transactionToResponse` function also calculates `amount` from actuals for read operations (already correct)
- Existing transactions in database may have `amountPaid: 0` if the field was added after they were created