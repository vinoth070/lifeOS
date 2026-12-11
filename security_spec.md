# LIFEOS Security Specification

## 1. Data Invariants
1. Every document under `/users/{uid}/**` belongs exclusively to the authenticated, email-verified user whose `request.auth.uid == uid` and `data.ownerUid == request.auth.uid`.
2. Unauthenticated users or users with `email_verified != true` cannot read or write any user document.
3. No user may read, list, update, or delete another user's private records (tasks, habits, nutrition, fitness, expenses, reflections, reminders, notes, profile).
4. `ownerUid` and `createdAt` are immutable once created; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on update.
5. Every document ID on single-document operations matches `^[a-zA-Z0-9_\-]+$` and is `<= 128` characters.
6. Every string field is bounded by explicit `.size()` constraints matching `firebase-blueprint.json`.
7. No ghost/shadow fields are accepted (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read**: Unauthenticated user calls `getDoc(users/alice/tasks/t1)`.
2. **Unverified email write**: Authenticated user with `email_verified: false` creates a task.
3. **Cross-user read**: Authenticated `bob` calls `getDoc(users/alice/expenses/e1)`.
4. **Cross-user list**: Authenticated `bob` lists `users/alice/tasks`.
5. **Owner spoofing on create**: Authenticated `alice` writes to `users/alice/tasks/t1` with `ownerUid: "bob"`.
6. **Shadow/ghost field injection**: Authenticated `alice` creates a task containing `{ ..., isAdmin: true }`.
7. **Immutable field tampering**: Authenticated `alice` updates `ownerUid` or `createdAt` on an existing expense.
8. **Client timestamp forgery**: Authenticated `alice` submits a past `createdAt` timestamp instead of `serverTimestamp()`.
9. **Oversized string DoS**: Authenticated `alice` creates a task with a 500-character `title` (limit 200).
10. **Invalid enum value**: Authenticated `alice` creates an expense with `type: "crypto_hack"`.
11. **ID poisoning**: Authenticated `alice` creates a doc with ID containing invalid characters or length > 128.
12. **Negative/invalid money value**: Authenticated `alice` creates an expense with `amountPaise: -500` or string `"100"`.
