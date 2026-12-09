# Security Specification — O-Dirã Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` blocks all undeclared paths.
2. **PII Isolation & Private Vault Scopes**:
   - User email is confined to `/users/{userId}/private/info` (owner only).
   - User vault metadata (`/users/{userId}/vault/meta`) and spaces (`/users/{userId}/spaces/{spaceId}`) are strictly readable, listable (`resource.data.uid == request.auth.uid`), writable, and deletable by the owner (`request.auth.uid == userId`).
3. **Identity Binding**: Every document authored by a user enforces `senderId == request.auth.uid`, `hostId == request.auth.uid`, or `uid == request.auth.uid`. Verified email (`request.auth.token.email_verified == true`) is required on all writes.
4. **Immutable Authorship & Timestamps**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on both creation and update.
5. **Strict Key Allowlisting**: `keys().hasAll(...)` and `keys().hasOnly(...)` reject any shadow/ghost field (`isAdmin`, `role`, `verified`, etc.).
6. **ID Poisoning & Resource Exhaustion Guards**: Every path ID uses `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, length `1..128`), and lists/strings have strict `.size()` bounds.
7. **State Locking & Action-Based Updates**: `game_invites` can only transition from `open` -> `accepted` (updating only `guestId`, `guestName`, `status`, `updatedAt`) or `open` -> `cancelled` (by host, updating only `status`, `updatedAt`). Once non-open, no further updates are permitted.
8. **Query Enforcer**: `allow list` rules on `/chat_messages` and `/game_invites` evaluate `resource.data.roomId == 'global'` explicitly; `allow list` on `/users/{userId}/spaces` evaluates `resource.data.uid == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (Adversarial Tests)
1. **Unauthenticated read/write** on `/chat_messages/m1` or `/users/alice/spaces/s1` -> DENIED.
2. **Unverified email write** (`email_verified: false`) on `/chat_messages/m2` or `/users/alice/spaces/s1` -> DENIED.
3. **Identity spoofing**: creating a `ChatMessage` with `senderId: 'victim_uid'` or `UserSpaceRecord` with `uid: 'victim_uid'` -> DENIED.
4. **Shadow/Ghost field**: creating a `PublicUser` or `UserSpaceRecord` with extra `{ isAdmin: true }` -> DENIED.
5. **PII / Vault leak attempt**: reading `/users/alice/private/info` or `/users/alice/spaces/s1` as user `bob` -> DENIED.
6. **ID poisoning**: creating `/chat_messages/` or `/users/alice/spaces/` with a 1500-char or slash-containing ID -> DENIED.
7. **Timestamp forgery**: creating a `ChatMessage` or `UserSpaceRecord` with client-provided `createdAt` != `request.time` -> DENIED.
8. **Resource exhaustion**: `ChatMessage.text` exceeding 2000 chars, `attachmentDataUrl` exceeding 180000 chars, or `UserSpaceRecord.notes` exceeding 400 items -> DENIED.
9. **Unauthorized room escape**: querying or writing `/chat_messages` with `roomId: 'secret_room'` -> DENIED.
10. **Host hijacking / invalid gameId** on `/game_invites`: updating `hostId` or `gameId` during invite acceptance -> DENIED.
11. **Terminal state resurrection**: updating a `GameInvite` whose existing `status` is `'accepted'` or `'cancelled'` -> DENIED.
12. **Cross-user message/space deletion**: deleting another user's `ChatMessage` or `UserSpaceRecord` -> DENIED.
