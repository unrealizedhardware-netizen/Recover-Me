# Recover Me — Firestore Security Specification (Phase 0)

## 1. Master Source of Truth & Relational Mapping
- **Users (`/users/{userId}`)**: PII-isolated user profile documents owned by `request.auth.uid == userId`. Only the owner or a verified Admin may `get`; only an Admin may `list`. No self-assigned admin roles are permitted inside `/users`.
- **Admins (`/admins/{userId}`)**: Read-only role lookup collection plus verified bootstrap owner email (`unrealizedhardware@gmail.com` with `email_verified == true`). Client writes are completely denied.
- **Lost & Found Reports (`/lostItems/{itemId}`, `/foundItems/{itemId}`)**: Community reports authored by verified users (`request.auth.token.email_verified == true`) or Admins. Publicly listable/readable only to signed-in users when `status == 'active'` (or to the owner/admin). Updates by owners are strictly limited to resolving an active item (`status: 'active' -> 'resolved'`) with server `updatedAt == request.time`.
- **Chats & Messages (`/chats/{chatId}`, `/chats/{chatId}/messages/{messageId}`)**: Two-participant threads tied to an existing `lostItems` or `foundItems` document (`exists()`), where both reads and writes require `request.auth.uid in participants` via parent `get()` Master Gate. Messages are immutable once sent and only deletable by thread participants or Admins (enabling full user/data deletion).

## 2. Core Data Invariants
1. Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`) covers every unmatched path.
2. Every single-document operation validates `isValidId(docId)` (`^[a-zA-Z0-9_-]+$`, `1..128` chars) before accessing document fields.
3. Every write (`create` and `update`) begins with its `isValid[Entity](incoming())` blueprint helper enforcing required keys (`hasAll`), strict allowlisted keys (`hasOnly`), runtime types, string/list size bounds, and valid timestamps (`request.time`).
4. Immutable ownership & timestamps (`userId`, `userEmail`, `createdAt`, `itemId`, `participants`) cannot be altered after creation.
5. Every `allow list` rule evaluates `resource.data` directly without delegating filtering solely to the client or calling `get()`/`exists()` inside list rules.

## 3. Dirty Dozen Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Ghost Field Injection on Profile**: `POST /users/{uid}` adding `{ isAdmin: true }` -> rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing on Lost Report**: Signed-in user A creates `/lostItems/{id}` with `userId: "userB"` -> rejected by `incoming().userId == request.auth.uid`.
3. **Unverified User Posting**: Signed-in user with `email_verified: false` attempts to create `/foundItems/{id}` -> rejected by `isVerifiedUser() || isAdmin()`.
4. **Cross-User PII Read**: Signed-in user A calls `get /users/{userB}` -> rejected by `isOwner(userId) || isAdmin()`.
5. **Unfiltered User Directory Scraping**: Non-admin calls `list /users` -> rejected by `allow list: if isAdmin()`.
6. **Admin Email Spoof**: User creates account with `email == 'unrealizedhardware@gmail.com'` and `email_verified == false` -> rejected by `request.auth.token.email_verified == true`.
7. **ID Poisoning**: Attacker writes `/lostItems/bad$id..1500chars` -> rejected by `isValidId(itemId)`.
8. **Timestamp Forgery**: Client creates `/lostItems/{id}` with backdated `createdAt: Timestamp(2020)` -> rejected by `incoming().createdAt == request.time`.
9. **Terminal State Bypass**: Owner tries to reopen or edit title/description on a `status: 'resolved'` report -> rejected by `existing().status == 'active' && affectedKeys().hasOnly(['status', 'updatedAt'])`.
10. **Array Overflow / Oversized Payload**: Client submits 4 images or a >300KB payload in `imageUrls` -> rejected by `imageUrls.size() <= 3` and per-element `.size() <= 300000`.
11. **Orphaned Chat Creation**: User attempts to create `/chats/{chatId}` referencing a non-existent `itemId` -> rejected by `exists(/lostItems/...) || exists(/foundItems/...)`.
12. **Unauthorized Chat Eavesdropping**: User C (not in `participants`) tries to `get` or `list` `/chats/{chatId}/messages` -> rejected by Master Gate `request.auth.uid in get(...).data.participants`.
