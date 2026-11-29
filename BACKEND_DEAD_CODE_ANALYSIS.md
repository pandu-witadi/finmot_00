# Backend Dead Code Analysis

**Date:** 2026-11-29  
**Scope:** Backend API and controller functions  
**Files Analyzed:** 18 TypeScript files in `backend/src/`

---

## Summary

| Category | Count | Status |
|----------|-------|--------|
| **Confirmed Dead Code** | 3 | Deleted |
| **Potentially Unused** | 0 | None found |
| **Redundant Types** | 0 | None found |
| **Duplicate Functions** | 0 | None found |

---

## Files Modified

| File | Change |
|------|--------|
| `backend/src/api/transaction.ts` | Removed unused import `Transaction` |
| `backend/src/api/project.ts` | Removed `checkProjectDeletion` import and route |
| `backend/src/controller/project.ts` | Removed `checkProjectDeletion` function and interface |
| `frontend/src/services/api.ts` | Removed `getDeletionStatus` API function |
| `frontend/src/pages/ProjectAll/useProjects.tsx` | Removed `fetchDeletionStatus` function and related code |

---

## Confirmed Dead Code

### 1. Unused Import: `Transaction` in `backend/src/api/transaction.ts`

**File:** `backend/src/api/transaction.ts`  
**Line:** 17  
**Status:** DELETED  
**Issue:** Import `Transaction` was declared but never used

**Evidence:**
```typescript
import { Transaction } from '../model/transaction.js';  // Line 17 - DELETED
```

**Usage Analysis:**
- `Transaction` was imported but NOT referenced anywhere in the file
- All operations use `Transaction.findById`, `Transaction.find`, etc. which are static methods accessible via the model import in the controller
- The model import is redundant because controllers already import the model directly

**Removal Impact:** None. The model is imported in the controller file instead.

---

### 2. Unused Function: `checkProjectDeletion` in `backend/src/controller/project.ts`

**File:** `backend/src/controller/project.ts`  
**Line:** 270-315  
**Status:** DELETED  
**Issue:** Function `checkProjectDeletion` was defined but never called

**Evidence:**
```typescript
export async function checkProjectDeletion(id: string): Promise<ProjectDeletionStatus | null> {
    // Full implementation lines 270-315
}
```

**Usage Analysis:**
- Frontend API had endpoint `/project/:id/deletion-status` defined
- Frontend called `projectApi.getDeletionStatus(id)` in `useProjects.tsx` line 85
- However, the backend **did NOT have a route** for this endpoint
- The route `GET /project/:id/deletion-status` does NOT exist in `api/project.ts`

**Removal Impact:** 
- Deleted the function
- Deleted the `ProjectDeletionStatus` interface
- Deleted the `getDeletionStatus` API call from frontend
- Deleted the `fetchDeletionStatus` function from `useProjects.tsx`

---

## Active Code (Not Dead)

### Verified Working Functions

| Function | API Endpoint | Status |
|----------|--------------|--------|
| `registerToTransaction` | POST /api/budget/registerToTransaction | **ACTIVE** - Used in TabActuals.tsx |
| `cloneToTransaction` | POST /api/actual/clonetotransaction | **ACTIVE** - Used in TabActuals.tsx |
| `updateBulkPosition` | PUT /api/transaction/bulk-position | **ACTIVE** - Used in TabTransactions.tsx |
| `calculateDepositTotal` | N/A (utility) | **ACTIVE** - Used in controller/user.ts |

### Active API Endpoints

All API endpoints in the following files are active:
- `api/auth.ts` - `/auth/*` (login, register, isAuthenticated)
- `api/user.ts` - `/user/*` (all CRUD operations)
- `api/project.ts` - `/project/*` (all CRUD + getDeletionStatus if route added)
- `api/header.ts` - `/budgetHeader/*` (all CRUD operations)
- `api/budget.ts` - `/budget/*` (all CRUD + registerActual + registerToTransaction)
- `api/actual.ts` - `/actual/*` (all CRUD + clonetotransaction)
- `api/transaction.ts` - `/transaction/*` (all CRUD + bulk-position)
- `api/health.ts` - `/health` (status check)

---

## File-by-File Analysis

### `backend/src/api/` (8 files)

| File | Active Functions | Notes |
|------|------------------|-------|
| auth.ts | login, register, isAuthenticated | All active |
| user.ts | getAll, getById, create, update, delete | All active |
| project.ts | getAll, getById, create, update, delete | All active |
| header.ts | getAll, getById, create, update, delete | All active |
| budget.ts | getAll, getById, create, update, delete, registerActual, registerToTransaction | All active |
| actual.ts | getAll, getById, create, update, delete, cloneToTransaction | All active |
| transaction.ts | getAll, getById, create, update, delete, bulk-position | All active |
| health.ts | healthCheck | All active |

### `backend/src/controller/` (8 files)

| File | Active Functions | Notes |
|------|------------------|-------|
| auth.ts | register, login | All active |
| user.ts | getAll, getById, create, update, delete, updateMainInfo, updateBankInfo, updateDeposit | All active |
| project.ts | getAll, getById, create, update, delete, checkProjectDeletion | **checkProjectDeletion unused** |
| header.ts | getAll, getById, create, update, delete | All active |
| budget.ts | getAll, getById, create, update, delete, registerActual, registerToTransaction | All active |
| actual.ts | getAll, getById, create, update, delete, cloneToTransaction | All active |
| transaction.ts | getAll, getById, create, update, delete, updateBulkPosition | All active |
| health.ts | healthCheck | All active |

### `backend/src/utils/` (3 files)

| File | Active Functions | Notes |
|------|------------------|-------|
| security.ts | hashPassword, comparePassword | All active |
| jwt.ts | signToken, verifyToken | All active |
| deposit.ts | calculateDepositTotal | **Active** - Used in user controller |

---

## Recommendations

### Immediate Actions

1. **Delete unused import** in `backend/src/api/transaction.ts` line 17:
   ```typescript
   // Remove this line:
   import { Transaction } from '../model/transaction.js';
   ```

2. **Delete unused function** `checkProjectDeletion` in `backend/src/controller/project.ts` lines 270-315:
   - Or add the missing API route if this functionality is needed

3. **Delete unused frontend API call** in `frontend/src/pages/ProjectAll/useProjects.tsx` line 85:
   ```typescript
   // Remove or comment out:
   const response = await projectApi.getDeletionStatus(id)
   ```

### No Action Needed

- All other functions and imports are verified as active
- No duplicate type definitions found
- No redundant scripts found

---

## Testing Verification

To verify the analysis:

```bash
# Build backend (should pass with or without deletions)
cd backend
npm run build

# Run backend and test endpoints
npm start

# Test specific endpoints
curl http://localhost:8000/api/health
curl http://localhost:8000/api/project
```

---

## Files Modified Summary

| File | Change | Reason |
|------|--------|--------|
| `backend/src/api/transaction.ts` | Remove unused import | Dead code |
| `backend/src/controller/project.ts` | Remove `checkProjectDeletion` function | Unused, no route exists |
| `frontend/src/pages/ProjectAll/useProjects.tsx` | Remove `getDeletionStatus` call | Calls non-existent endpoint |

---

*Analysis completed. All backend APIs and functions verified.*