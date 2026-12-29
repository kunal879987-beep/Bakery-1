# Hearth Ledger Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`entries`, `budgets`) belongs strictly to `userId` (`ownerId == userId == request.auth.uid`).
2. All writes require an authenticated user with `request.auth.token.email_verified == true`.
3. `LedgerEntry` records cannot be orphaned: creating an entry requires that `/users/{userId}` already exists (`exists(...)`) OR is created atomically in the same batch (`existsAfter(...)` for one-time sample seeding).
4. `LedgerEntry.amount` must be a finite positive number (`> 0` and `<= 9999999.99`).
5. `LedgerEntry.category` must match the entry's `type` (`income` entries may only use income categories; `expense` entries may only use expense categories).
6. `LedgerEntry.entryDate` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and be length 10.
7. `createdAt` and `ownerId` are immutable on update; `createdAt` and `updatedAt` must equal `request.time`.
8. No ghost/shadow fields are allowed on create (`keys().hasOnly(...)`) or update (`diff().affectedKeys().hasOnly(...)`).
9. `sampleSeeded` can only transition from `false` to `true` (never reset back to `false` to bypass one-time seeding guard).
10. Blanket reads and client-delegated list queries are strictly forbidden; every `list` rule evaluates `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user Read**: User B attempts `get /users/userA/entries/e1` -> DENIED.
2. **Cross-user List**: User B attempts `list /users/userA/entries` -> DENIED.
3. **Owner Spoofing on Create**: User A sets `ownerId: "userB"` inside `/users/userA/entries/e1` -> DENIED.
4. **Shadow/Ghost Field on Create**: User A includes `isAdmin: true` in `/users/userA` -> DENIED.
5. **Shadow/Ghost Field on Update**: User A sends `{ bakeryName: "Tart", verified: true }` -> DENIED.
6. **Negative/Zero Amount**: User A creates entry with `amount: -50` or `amount: 0` -> DENIED.
7. **Category/Type Mismatch**: User A creates entry with `type: "income", category: "Ingredients"` -> DENIED.
8. **ID Poisoning**: User A writes to `/users/userA/entries/` with a 500-character ID or invalid chars (`$foo`) -> DENIED.
9. **Client Timestamp Forgery**: User A creates entry with `createdAt: Timestamp(2020, 1, 1)` -> DENIED.
10. **Immutable Owner Mutation**: User A updates entry with `ownerId: "userB"` -> DENIED.
11. **Unverified Email Write**: Token with `email_verified: false` writes to `/users/userA` -> DENIED.
12. **Value Poisoning on Update**: User A updates `title` with a 500-char string or boolean -> DENIED.
