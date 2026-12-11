# Security Specification — SAO FY 2569 Executive Lecturer Dashboard

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in Firestore is denied for both read and write.
2. **Read-Only Executive Presentation**: Published official report records (`resource.data.published == true`) in `/report_meta/{reportId}` and `/lecture_records/{recordId}` may be read by executives without login friction, while unpublished drafts remain restricted to verified admins.
3. **Zero PII Exposure**: Neither `/report_meta` nor `/lecture_records` stores emails, phone numbers, or addresses. `/admins/{adminUid}` stores only `{ uid, role, createdAt }` and is strictly readable only by the owner admin or another verified admin.
4. **Admin-Only Verified Writes**: All `create`, `update`, and `delete` operations require `request.auth != null`, `request.auth.token.email_verified == true`, and verified admin status (either document existence in `/admins/$(request.auth.uid)` or bootstrapped admin email `songkran.sirichaithanakul@gmail.com`).
5. **Strict Schema & Size Bounds**: Every string has an explicit `.size()` bound, every array is bounded (`<= 25`) with element type checks, every numeric field is bounded and non-negative, document IDs match `^[a-zA-Z0-9_\-]+$`, `updatedByUid == request.auth.uid`, and `updatedAt == request.time`.
6. **Immutable Identifiers**: On update, `id` and `fiscalYear` (for `lecture_records`), and `fiscalYear` (for `report_meta`), cannot be mutated.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Write**: Anonymous client attempts `setDoc` on `/lecture_records/Q1-01`.
2. **Non-Admin Signed-In Write**: Verified regular Google user (`other@example.com`) attempts to create/update `/lecture_records/Q1-01`.
3. **Email Spoofing Attack**: User with admin email `songkran.sirichaithanakul@gmail.com` but `email_verified: false` attempts to write `/report_meta/fy2569`.
4. **Self-Assigned Admin Escalation**: Regular user attempts to create `/admins/{theirUid}` with `{ uid: theirUid, role: "admin" }`.
5. **Shadow / Ghost Field Injection**: Admin attempts to write `/lecture_records/Q1-01` containing an extra undeclared field `isSuperAdmin: true`.
6. **Document ID Poisoning**: Admin attempts to write `/lecture_records/../../evil$id` or a 200-character ID violating `isValidId()`.
7. **Resource Exhaustion (Oversized String)**: Admin attempts to write a 50KB `topic` string exceeding `maxLength: 1000`.
8. **Array Flooding**: Admin attempts to write `speakers` array with 30 items exceeding `.size() <= 25`.
9. **Value Poisoning (Invalid Type)**: Admin attempts to update `attendees` to a string `"99999"` or negative integer `-50`.
10. **Client-Spoofed Timestamp**: Admin attempts to write `updatedAt` with a forged past timestamp instead of `request.time`.
11. **Identity Spoofing on Audit Field**: Admin attempts to set `updatedByUid` to another user's UID (`"someone-else"`).
12. **Unpublished / Unauthorized Scraping**: Unauthenticated user attempts `list` on `/lecture_records` without `where('published', '==', true)` or attempts `get` on `/admins/{uid}`.
