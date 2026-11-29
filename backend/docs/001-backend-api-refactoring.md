# Backend API Refactoring Plan

## Current State Analysis

### Common Patterns Across APIs
All backend APIs (`actual.ts`, `budget.ts`, `transaction.ts`, `user.ts`, `project.ts`, `header.ts`) share identical structures:

1. **Authentication Middleware** (lines 22-36, 24-38, etc.)
   - `authorization` header parsing
   - Bearer token extraction
   - `verifyToken()` validation
   - User object attachment

2. **GET List Endpoint** (lines 38-55, 40-56, etc.)
   - Query parameter parsing (`filter`, `sort`, `limit`, `offset`)
   - JSON parsing for complex types
   - Controller invocation

3. **POST Create Endpoint** (lines 57-70, 58-71, etc.)
   - Auth verification
   - `updatedBy` injection from user context
   - Controller invocation

4. **GET by ID Endpoint** (lines 72-85, 73-86, etc.)
   - Record lookup
   - 404 handling if not found
   - Response with 200

5. **PUT Update Endpoint** (lines 87-101, 88-104, etc.)
   - Auth verification
   - User context injection
   - Record lookup and update
   - 404 handling if not found

6. **DELETE Endpoint** (lines 103-121, 106-120, etc.)
   - Auth verification
   - Record deletion
   - 404 handling if not found
   - Special error handling for constrained deletions

### Problems Identified

1. **Code Duplication**
   - Auth middleware duplicated 6 times
   - Query parsing logic duplicated 3 times
   - CRUD patterns duplicated across all resources
   - Error handling boilerplate repeated

2. **Maintenance Burden**
   - Adding auth to new endpoints requires copying 15+ lines
   - Error format changes require edits in 10+ files
   - Consistency drift risk across similar endpoints

3. **Long Functions**
   - `actual.ts`: 140 lines
   - `budget.ts`: 155 lines
   - `user.ts`: 167 lines (longest)
   - `transaction.ts`: 144 lines
   - `project.ts`: 115 lines
   - `header.ts`: 117 lines

## Refactoring Strategy

### Phase 1: Create API Utilities Module

Create `backend/src/utils/api.ts` with:

1. **`createAuthMiddleware()`**
   - Encapsulates authentication logic
   - Returns Fastify hook for route usage

2. **`createResourceRoute()`**
   - Generic CRUD route builder
   - Configurable for each resource
   - Reduces boilerplate to 5-10 lines per resource

3. **`handleNotFoundError()`**
   - Centralized 404 response logic

4. **`parseQueryParams()`**
   - Unified query parameter parsing

### Phase 2: Apply to Existing APIs

Transform each API file from ~140 lines to ~40-50 lines:

**Before (actual.ts, 140 lines):**
```typescript
const actualRoute = async (app: FastifyInstance): Promise<void> => {
    const verifyAuth = async (request: FastifyRequest, reply: FastifyReply) => {
        // 15 lines of auth code
    };
    // 5 endpoints with duplicated patterns
};
```

**After (actual.ts, ~45 lines):**
```typescript
const actualRoute = async (app: FastifyInstance): Promise<void> => {
    const auth = createAuthMiddleware();
    const routes = createResourceRoute(app, '/actual', {
        getAll: getAllActuals,
        getById: getActualById,
        create: createActual,
        update: updateActual,
        delete: deleteActual,
        auth: true,
        parseQuery: true
    });
    // Additional custom routes
};
```

### Phase 3: Custom Endpoint Handlers

For endpoints with special logic (e.g., `transaction/bulk-position`, `actual/clonetotransaction`):

- Extract to dedicated handlers
- Reuse `auth` middleware via composition
- Keep custom logic isolated

## Expected Outcomes

### Lines of Code Reduction

| File | Before | After | Reduction |
|------|--------|-------|-----------|
| actual.ts | 140 | ~45 | 68% |
| budget.ts | 155 | ~48 | 69% |
| transaction.ts | 144 | ~45 | 69% |
| user.ts | 167 | ~50 | 70% |
| project.ts | 115 | ~42 | 63% |
| header.ts | 117 | ~42 | 64% |
| **Total** | **838** | **~270** | **68%** |

### Benefits

1. **Maintainability**: Single source of truth for auth, error handling
2. **Consistency**: Uniform API behavior across all endpoints
3. **Developer Experience**: New resources added in minutes, not hours
4. **Readability**: Route definitions clearer, less noise

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Breaking changes to API contracts | Write tests before refactoring |
| Performance impact from abstraction | Benchmark before/after, inline if needed |
| Learning curve for new developers | Document patterns in code comments |

## Success Criteria

- [ ] All existing tests pass without modification
- [ ] API behavior identical to original (same responses, status codes)
- [ ] Total backend API code reduced by 60%+
- [ ] New endpoint creation takes < 30 lines
- [ ] No performance degradation

## References

- Original files: `backend/src/api/*.ts`
- Related: `backend/src/controller/*.ts` (no changes needed)
- Related: `backend/src/utils/jwt.ts` (no changes needed)