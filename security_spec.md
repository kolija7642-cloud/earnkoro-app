# EarnKoro Firestore Security Specification

## 1. Data Invariants
- Private user account records (`/users/{userId}`) including email, phone, and bKash/Nagad balance state are readable and writable exclusively by their verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Collection listing is disabled.
- Transaction ledger entries (`/users/{userId}/transactions/{txId}`) are append-only, owner-scoped, and require the parent `/users/{userId}` document to exist.
- Public leaderboard entries (`/leaderboard/{userId}`) contain zero PII (no email, no phone, no account number) and can only be written by their matching owner UID.
- Withdrawal requests (`/withdrawals/{withdrawalId}`) strictly enforce Bangladeshi mobile format (`^01[3-9][0-9]{8}$`), allowed methods (`bKash` or `Nagad`), minimum withdrawal (`>= 1000`), and owner-scoped `get`/`list`. Once status reaches `paid` or `rejected`, updates are locked.
- Creator short videos (`/videos/{videoId}`) contain no PII, allow public browsing, enforce creator ownership on create/edit/delete, and allow verified users to increment views/likes by exactly +1 per write.
- Tournament entries (`/tournamentEntries/{entryId}`) are strictly owner-scoped and immutable after creation.

## 2. Adversarial "Dirty Dozen" Scenarios Blocked by Rules
1. Cross-user profile read (`GET /users/victimUid` as attacker) -> DENIED.
2. User collection scraping (`LIST /users`) -> DENIED.
3. Shadow field injection on profile create (`isAdmin: true`) -> DENIED via `hasOnly`.
4. Unverified email spoofing (`email_verified: false`) -> DENIED via `isVerifiedUser()`.
5. Client-forged `createdAt` timestamp on transaction create -> DENIED via `incoming().createdAt == request.time`.
6. Owner UID spoofing on withdrawal create (`userId: victimUid`) -> DENIED.
7. Invalid bKash/Nagad mobile format (`accountNumber: "12345"`) -> DENIED via regex.
8. Below-minimum withdrawal request (`amountTaka: 100`) -> DENIED (`>= 1000`).
9. Unauthorized withdrawal list query without `where('userId', '==', uid)` -> DENIED.
10. Over-sized string DoS in video title (10KB string) -> DENIED via `.size() <= 120`.
11. Mutating an immutable transaction ledger document -> DENIED (`allow update, delete: if false`).
12. Inflating video views by +1,000,000 in a single update -> DENIED (`incoming().views == existing().views + 1`).

## 3. Production Hardening Reminder
For real-money payouts, balance credits (surveys, spins, referrals, video CPM) and withdrawal approvals should be migrated to trusted server-side Cloud Functions / backend APIs with device fingerprinting and anti-VPN checks so balances cannot be altered by modified clients.
