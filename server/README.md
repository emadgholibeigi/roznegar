# Roznegar PHP API

PHP 8.2+ (8.3 recommended), PDO MySQL/MariaDB, InnoDB, mbstring, JSON and OpenSSL. No Composer packages, Redis or persistent queue worker are needed. Source, database and configuration are isolated from the optional Rango API.

## Setup

1. Create a dedicated database/user with utf8mb4 and grant access only to that database.
2. Install `schema.sql` (or run `php bin/migrate.php`). Schema version 1 only creates prefixed tables; it never drops data. Use a migration-capable account for installation; the runtime account needs only SELECT/INSERT/UPDATE/DELETE.
3. Keep this directory outside `public_html`. Copy `config.example.php` to a private `config.php`, or set `ROZNEGAR_CONFIG` to its absolute path. Environment variables `ROZNEGAR_DB_HOST/PORT/NAME/USER/PASSWORD` also work.
4. A public entry point should require this release's `public/index.php`. Deploy its `.htaccess` alongside it; Authorization must be forwarded by LiteSpeed/Apache.
5. Set exact `allowed_origins`: `https://localhost` for Android Capacitor, plus the actual HTTPS origin for a web deployment. No wildcard credentials or embedded database credentials.
6. Configure `VITE_API_BASE_URL` with your own API entry point when building the client; use HTTPS for a deployed server.
7. Run the bounded `bin/cleanup.php` daily. Keep independent database backups outside the public directory and perform restore drills.


## Protocol

All calls use `index.php?route=ROUTE`. Pretty paths are optional. Responses are JSON with `Cache-Control: no-store`; errors include `message` and a request ID. Request bodies must be JSON objects, at most 1 MiB. Methods: GET/POST/OPTIONS.

| Method | Route | Request / result |
| --- | --- | --- |
| GET | `health` | Service and schema/database health |
| POST | `auth/register` | `{phone,password,name}` → `{user,token,expiresAt}` |
| POST | `auth/login` | `{phone,password}` → session |
| GET | `auth/me` | Current public user |
| POST | `auth/logout` | Revoke this bearer token |
| POST | `auth/password` | `{currentPassword,newPassword}` → new session; revoke all previous sessions |
| GET | `sync/pull&cursor=N` | `{records,cursor,hasMore}`; max 200 records/page |
| POST | `sync/push` | `{operations:[...]}` → `{accepted,conflicts}` |

Authenticated routes require `Authorization: Bearer TOKEN`. Tokens are 32 random bytes, only SHA-256 token hashes are persisted, sessions expire after 90 days by default. Passwords use PHP's `password_hash` / `password_verify`; minimum 8 Unicode characters, maximum 72 bytes prevents bcrypt truncation. Phone values normalize Persian/Arabic digits and Iranian country codes to `09XXXXXXXXX`.

Phone is the account identifier. **SMS ownership verification and self-service forgotten-password recovery are not included**, because no SMS provider credentials or verification requirement was supplied. The UI does not claim that numbers are verified. Do not reset a password solely on knowledge of a phone number.

A record is `{key,value,revision}`. `value:null` is a persistent deletion tombstone. Keys are collection/ID, with category IDs for budgets, dates for journals/wellness, and one key per top-level setting. Record content is validated against application types and bounded to 64 KiB.

An operation is `{id,key,value,baseRevision}`. IDs are fresh UUIDs. A request contains at most 40 unique operations/keys. Each accepted operation advances the account revision; stale revisions return the current remote record as a conflict. Independent records in the same batch can still succeed. Invalid batches are rejected before writes.

A per-account InnoDB lock serializes committed writes, including concurrent PHP workers. Successful operation receipts and their request hashes are stored in the same transaction, so retrying after a lost response cannot create duplicate changes. Reusing an operation ID with another payload is rejected. Receipts expire after 90 days; revision checks and retained tombstones still prevent old writes from being executed twice.

Pulls use account revisions as cursors and return records sorted by revision. Pull pagination is bounded to a captured revision. The client advances its cursor only after local durable commit. Conflicts preserve both versions and pause only the conflicting records until the user chooses the version to keep.

## Rate limits and local-first behavior

Authentication: 30 attempts/IP/15 min and 10 attempts/phone/15 min (registrations and logins combined). Authenticated API: 240 calls/account/minute; password changes 5/account/15 min. Atomic DB counters work across workers. 429 responses expose `Retry-After` to configured clients. Database lock timeouts/deadlocks return 503 with a short retry interval.

The app writes its account data and coalescing outbox in one IndexedDB commit before publishing changes to React. A Web Lock prevents two tabs from overwriting the same account's local state. Data is kept per account; logging out retains that account's local changes for the next login on this device. Passwords are never stored locally; the session token is stored in origin-scoped IndexedDB. This is not application-level encrypted storage. Android OS backup is disabled.

One sync request runs at a time. Changes debounce for approximately 300 ms, batches are bounded by bytes/count, and failures use exponential backoff and jitter while respecting Retry-After. Online/visibility events and visible 15-second polling resume work. Mobile OS suspension/termination cannot guarantee background execution; persisted work resumes when the app is active again. Login requires internet the first time, existing sessions can open offline. Expired sessions retain data and need fresh login to sync.

## Checks

Build the generic local PHP test image first:

```sh
docker build -t roznegar-php-test:local -f server/tests/Dockerfile .
```

Then, from the repository root:

```sh
npm run lint
npm test
# Isolated ephemeral MariaDB and PHP test environment (never use production credentials):
docker compose -p roznegar-check -f server/tests/compose.yml up --abort-on-container-exit --exit-code-from test db test
docker compose -p roznegar-check -f server/tests/compose.yml down
```

The integration suite tests real SQL, account isolation, idempotency, conflicts, deletion, pagination, concurrent writers, password changes, expiry and rate limiting. `ValidationTest.php` tests input validation. `FixtureTest.php` checks every record flattened from the application's seeded fixture.

`tests/browser-sync.mjs` uses real Chromium, IndexedDB and a local test API to verify two-device sync, persisted offline queues, conflicts, storage failure, Retry-After, tab locking and the account UI. It refuses to use a production API. Start the optional `web` Compose service on localhost:8809 and Vite on localhost:3001 with `VITE_API_BASE_URL=http://127.0.0.1:8809/index.php`, then run with Node 22+.

Logs include request IDs and error type/code without passwords, bearer tokens or full database error text. Test load/resource limits on the actual shared host before promising concurrent-user capacity.

Implementation references: [PHP password hashing](https://www.php.net/manual/en/function.password-hash.php), [PDO transactions](https://www.php.net/manual/en/pdo.transactions.php).
