# Security Specification & Invariants

## 1. Data Invariants
1. A user profile document at `/users/{userId}` can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId`.
2. PII (`email`, `phoneNumber`) is strictly isolated in `/users/{userId}/private/info` and can never be read or written by any user other than `userId`.
3. A conversation at `/users/{userId}/conversations/{conversationId}` must always have `ownerId == request.auth.uid` and `id == conversationId`, with immutable `ownerId` and `createdAt`.
4. A message at `/users/{userId}/conversations/{conversationId}/messages/{messageId}` must belong to an existing parent conversation owned by `request.auth.uid`, with `ownerId == request.auth.uid` and `id == messageId`.
5. Unbounded arrays are prohibited; messages reside in a subcollection.
6. All string fields enforce explicit `.size()` bounds and all document IDs enforce `isValidId()`.
7. Public leaderboard documents at `/leaderboard/{userId}` contain zero PII (never store email or phone), enforce server-timestamp `joinedAt == request.time` on creation (immutable thereafter), enforce `inviteCount == 0` on creation, limit list queries to `<= 100`, and only allow `inviteCount` to increment by `+1` atomically alongside creation of a one-time `/referrals/{referredId}` record.
8. Referral records at `/referrals/{referredId}` can only be created once by `request.auth.uid == referredId`, strictly forbid self-referrals (`inviterUid != request.auth.uid`), and can never be updated or deleted.

## 2. Dirty Dozen Payloads (Must All Yield PERMISSION_DENIED)
1. Unauthenticated read of `/users/user1`.
2. Authenticated `user2` reading `/users/user1`.
3. Authenticated `user2` reading PII at `/users/user1/private/info`.
4. Creating `/users/user1` with shadow field `isAdmin: true`.
5. Creating `/users/user1` with mismatched `uid: "user2"`.
6. Updating `/users/user1` with spoofed `createdAt` timestamp instead of immutable `existing().createdAt`.
7. Creating `/users/user1/conversations/conv1` with `ownerId: "user2"`.
8. Updating `/users/user1/conversations/conv1` to change `ownerId`.
9. Creating a conversation with oversized `title` (> 200 chars).
10. Creating a conversation with invalid ID (`bad/id` or > 128 chars).
11. Creating a message in a non-existent parent conversation.
12. Listing `/users/user1/conversations` as `user2`.
13. Creating `/leaderboard/user1` with spoofed `inviteCount > 0` or backdated `joinedAt != request.time` or extra field `email`.
14. Updating `/leaderboard/user1` directly to increment own `inviteCount` without an atomic `/referrals/{otherUid}` creation.
15. Creating `/referrals/user1` with `inviterUid == "user1"` (self-referral) or listing `/leaderboard` with `limit > 100`.
