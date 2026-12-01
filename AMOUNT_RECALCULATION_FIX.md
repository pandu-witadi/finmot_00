# Transaction.amount Recalculation Fix

## Summary

Fixed transaction.amount to be properly recalculated when connected actuals are modified. The `amount` field is stored as an optimization (pre-calculated sum of actuals) but must be updated whenever linked actuals change.

## Operations That Affect transaction.amount

All 5 cases update `transaction.amount` by writing to the database. **No calculation happens during read operations**—the amount is retrieved directly from the stored field.

1. **Actual clone to transaction** (`cloneToTransaction` in actual.ts)
   - Fixed: Recalculates `transaction.amount` after adding actual to arrActual
   - Added: `calculateAmountFromActuals` call after `$push` to arrActual (lines 340-344)
   - Note: Transaction created with initial amount, actual added to arrActual, then amount recalculated

2. **Actual registered to transaction** (`registerToTransaction` in budget.ts)
   - Fixed: Recalculates `transaction.amount` after linking actual
   - Added `calculateAmountFromActuals` helper function (line 33)
   - Added: Updates `transaction.amount` field with new calculated value (lines 338-342)

3. **Actual unregistered from transaction** (`updateActual` in actual.ts)
   - Fixed: Recalculates `transaction.amount` when actual is unlinked
   - Added: Removes actual from `transaction.arrActual`, then recalculates and updates `transaction.amount` (lines 268-283)
   - Note: Triggered when `body.transaction === null` in updateActual

4. **Actual amount edited, connected transaction recomputed** (`updateActual` in actual.ts)
   - Fixed: Recalculates `transaction.amount` when actual's amount changes (lines 285-295)
   - Note: Only recalculates if the actual has an amount change AND is linked to a transaction

5. **Update transaction arrActual** (`updateTransaction` in transaction.ts)
   - Fixed: Recalculates `transaction.amount` when arrActual array changes (lines 231-234, ~256-257)
   - Note: Happens when updating transaction with new arrActual list

## Files Modified

### backend/src/controller/budget.ts
- Added `calculateAmountFromActuals` helper function (line ~33)
- Modified `registerToTransaction` to recalculate transaction.amount after linking actual (lines ~338-342)

### backend/src/controller/actual.ts
- Added `calculateAmountFromActuals` helper function (line ~7)
- Modified `updateActual` to recalculate transaction.amount when actual.amount changes (lines ~285-295)
- Modified `updateActual` to recalculate transaction.amount when actual is unlinked (lines ~268-283)
- Modified `cloneToTransaction` to recalculate transaction.amount after adding actual to arrActual (lines ~340-344)

### backend/src/controller/transaction.ts
- Added `calculateAmountFromActuals` helper function (line ~6)
- Modified `updateTransaction` to recalculate transaction.amount when arrActual changes (lines ~231-234, ~256-257)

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

### Read Operations (no calculation)
When loading transactions:
- `getTransactionById`: Retrieves `amount` directly from stored field (line ~90)
- `getAllTransactions`: Retrieves `amount` directly from stored field (line ~90)
- `transactionToResponse`: Returns stored `amount` value (line ~90)

The `transactionToResponse` function does NOT recalculate amount—it reads the stored value.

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
- No calculation occurs during read operations—amount is retrieved from stored field
- Actuals cannot be deleted if connected to a transaction
- All write operations that modify the `arrActual` array or `actual.amount` trigger recalculation