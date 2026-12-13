# NOVA AI Studio — Security Specification

## 1. Data Invariants
1. **User Isolation (PII Protection)**: `/users/{userId}` stores email and preferences; only `request.auth.uid == userId` with `email_verified == true` may read or write.
2. **Board & Card Master Gate**: `/boards/{boardId}/cards/{cardId}` cannot be read or written unless the parent `/boards/{boardId}` exists AND either `ownerId == request.auth.uid` OR `isShared == true` (for authenticated verified teammates).
3. **Immutable Ownership & Timestamps**: `ownerId`, `id`, `boardId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Payload Boundaries**: Every string field enforces `.size()` bounds matching `firebase-blueprint.json`; `scenes` (max 30) and `tracks` (max 20) arrays are strictly bounded; shadow fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write on `/projects/{id}`
2. Unverified email (`email_verified: false`) create/update on `/boards/{id}`
3. Shadow field injection (`{ ..., isAdmin: true }`) on `/users/{uid}`
4. Identity spoofing (`ownerId: "victim_uid"`) on `/projects/{id}` create
5. Changing `ownerId` during `/projects/{id}` update
6. Modifying `createdAt` or forging past/future timestamps on create/update
7. ID poisoning (1,500-char document ID or invalid characters `../admin`)
8. Cross-user PII read (`get /users/other_uid`)
9. Accessing cards under a private (`isShared: false`) board owned by another user
10. Blanket list query on `/projects` without `ownerId == request.auth.uid`
11. Unbounded `scenes` array (> 30 items) or oversized `title` (> 160 chars)
12. Invalid enum value on `BoardCard.column` (e.g., `"hacked"`) or `StudioProject.renderStatus`
