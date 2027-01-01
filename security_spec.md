# Security Specification: 3D Lily Garden (`gardens/{userId}`)

## 1. Data Invariants
- Every garden document resides strictly at `/gardens/{userId}` where `userId` matches `request.auth.uid`.
- No user may read, list, create, update, or delete another user's garden.
- `ownerId` and `createdAt` are immutable after creation.
- All timestamp writes (`createdAt`, `updatedAt`, and `dayStartedAt` on create/day advance) must equal `request.time`.
- `currentDay` is strictly an integer between `1` and `4`.
- `ornaments` contains strictly the 6 known ornament keys (`o1_pearl`, `o2_crescent`, `o3_quartz`, `o4_leaf`, `o5_wing`, `o6_star`), each containing strictly `earned` (bool), `theta` (number in `[-6.2832, 6.2832]`), and `y` (number in `[0.12, 0.90]`).
- `dayTasks` contains strictly the 4 boolean keys (`water`, `soil`, `leaf`, `bud`).
- `dayCompleted` contains strictly the 4 boolean keys (`1`, `2`, `3`, `4`).
- `lastWateredDayKey` must be empty `""` or match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` with max length 16.
- Writes require a verified email token (`request.auth.token.email_verified == true`).

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/gardens/abc123`.
2. Authenticated user `uidA` reading `/gardens/uidB`.
3. Authenticated user attempting a collection `list` query on `/gardens`.
4. Creating `/gardens/uidA` with `ownerId: "uidB"` (identity spoofing).
5. Creating `/gardens/uidA` with ghost shadow field `isAdmin: true`.
6. Creating `/gardens/uidA` with forged client `createdAt` timestamp instead of `request.time`.
7. Updating `/gardens/uidA` to mutate `ownerId` or `createdAt`.
8. Updating `/gardens/uidA` with `currentDay: 99` (out-of-range stage).
9. Updating `/gardens/uidA` with `lastWateredDayKey: "A".repeat(500)` (size poisoning).
10. Updating `/gardens/uidA` with an invalid ornament key `o99_hack` or `y: 50.0` (out-of-bounds float).
11. Updating `/gardens/uidA` with unverified email token (`email_verified: false`).
12. Deleting or writing to an arbitrary collection `/secrets/doc1` (global default-deny catch-all).
