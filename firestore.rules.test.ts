// Security verification specification for firestore.rules (Dirty Dozen invariants)
export const DIRTY_DOZEN_CASES = [
  { id: 1, description: 'Unauthenticated read on /users/{userId}', expected: 'PERMISSION_DENIED' },
  { id: 2, description: 'Cross-user read on /users/{otherUserId}', expected: 'PERMISSION_DENIED' },
  { id: 3, description: 'Cross-user read on PII /users/{otherUserId}/private/info', expected: 'PERMISSION_DENIED' },
  { id: 4, description: 'Shadow field isAdmin=true on UserProfile create', expected: 'PERMISSION_DENIED' },
  { id: 5, description: 'Spoofed uid != request.auth.uid on UserProfile create', expected: 'PERMISSION_DENIED' },
  { id: 6, description: 'Mutating immutable createdAt on UserProfile update', expected: 'PERMISSION_DENIED' },
  { id: 7, description: 'Creating conversation with ownerId != auth.uid', expected: 'PERMISSION_DENIED' },
  { id: 8, description: 'Mutating ownerId on conversation update', expected: 'PERMISSION_DENIED' },
  { id: 9, description: 'Oversized title > 200 chars on conversation write', expected: 'PERMISSION_DENIED' },
  { id: 10, description: 'Invalid document ID (>128 chars or bad chars)', expected: 'PERMISSION_DENIED' },
  { id: 11, description: 'Creating message without owned parent conversation', expected: 'PERMISSION_DENIED' },
  { id: 12, description: 'Cross-user list query on conversations', expected: 'PERMISSION_DENIED' },
  { id: 13, description: 'Creating /leaderboard/{uid} with email field, inviteCount > 0, or backdated joinedAt', expected: 'PERMISSION_DENIED' },
  { id: 14, description: 'Incrementing /leaderboard/{uid} inviteCount without atomic /referrals/{otherUid} create', expected: 'PERMISSION_DENIED' },
  { id: 15, description: 'Self-referral /referrals/{uid} with inviterUid == uid or leaderboard list limit > 100', expected: 'PERMISSION_DENIED' },
] as const;
