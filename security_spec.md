# PeakTorque Firestore Security Spec

## Authorization Invariants
- Collection: `/playerSaves/{userId}` — strictly private per user.
- Read (`get`): authenticated user with verified email whose `request.auth.uid == userId`.
- List: explicitly denied (`allow list: if false;`) to prevent enumeration of player accounts.
- Create: authenticated verified owner matching `userId`, `ownerId == request.auth.uid`, valid schema (`isValidPlayerSave`), `createdAt == request.time`, `updatedAt == request.time`.
- Update: authenticated verified owner matching `userId`, `ownerId` immutable, `createdAt` immutable, `updatedAt == request.time`, `affectedKeys().hasOnly(...)` enforced, valid schema enforced.
- Delete: explicitly denied from clients to prevent accidental cloud save wiping (resets overwrite safely with a fresh validated document).
- All other paths: default deny (`allow read, write: if false;`).

## Data Integrity Invariants
- `userId`: matches `^[a-zA-Z0-9_-]{1,128}$` (safe UID length/charset).
- `version`: integer in `[1, 10]`.
- `coins`: integer/number in `[0, 1000000000]`.
- `selectedVehicle`, `selectedMap`, `selectedCharacter`: string length `1..64`.
- `selectedPower`: enum in `['laser', 'fire', 'plasma', 'nova']`.
- `activePowerSlot`: enum in `['vehicle', 'character']`.
- `muted`: boolean.
- `settings`: map with size `<= 20`.
- `unlockedMaps`: map with size `<= 80`.
- `unlockedCharacters`: map with size `<= 80`.
- `vehicles`: map with size `<= 80`.
- `bestByMap`: map with size `<= 80`.
- `stats`: map with size `<= 20`.
- `claimedChallenges`: map with size `<= 120`.
- `bestSingleRun`: map with size `<= 20`.

## Dirty Dozen Adversarial Payloads (must be rejected)
1. Unauthenticated read or write to `/playerSaves/{uid}`.
2. User A reading or writing `/playerSaves/{userB}`.
3. Unverified email token writing to `/playerSaves/{uid}`.
4. Listing `/playerSaves` collection.
5. Create with spoofed `ownerId != request.auth.uid`.
6. Update mutating `ownerId` or `createdAt`.
7. Create/update with injected extra root key (e.g. `isAdmin: true`).
8. Create/update with negative `coins: -500` or excessive `coins: 999999999999`.
9. Create/update with invalid `activePowerSlot: "godmode"` or `selectedPower: "nuke"`.
10. Create/update with forged client timestamp `updatedAt: 0` instead of `request.time`.
11. Create/update with oversized map (`unlockedMaps` or `vehicles` > 80 entries).
12. Client `delete` on `/playerSaves/{uid}` or access to any unknown collection `/admins/x`.
