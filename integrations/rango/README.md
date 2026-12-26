# Rango online API

The online service is a small PHP 8.2+ and MySQL API for private Rango rooms. It uses short HTTPS requests and does not require a long-running process, WebSocket daemon, queue, or Redis.

## Requirements

- PHP 8.2 or newer
- `pdo_mysql`, `mbstring`, `json`, and `openssl`
- MySQL 8 or compatible MariaDB with InnoDB
- HTTPS and a web server that routes requests to `public/index.php`

## Setup

1. Create a dedicated database and database user.
2. Import `schema.sql`.
3. Point the API document root at this directory's `public/` folder.
4. Provide `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` as private environment variables. A private `config.php` beside `schema.sql` can be used when the host does not expose environment variables.
5. Set `RANGO_ALLOWED_ORIGIN` to one exact HTTPS origin only when a browser client needs CORS. Native clients do not need this setting.
6. Configure the Flutter app with `--dart-define=RANGO_API_BASE_URL=https://your-domain.example/api` or enter the API URL in the online screen.

Never commit `config.php`, database passwords, bearer tokens, `key.properties`, or a signing keystore.

## Endpoints

- `GET /api/health`
- `POST /api/rooms`
- `POST /api/rooms/{code}/join`
- `GET /api/rooms/{code}/state`
- `POST /api/rooms/{code}/start`
- `POST /api/rooms/{code}/guess`
- `POST /api/rooms/{code}/leave`
- `GET /api/players/me`
- `GET /api/players/{playerCode}`
- `GET /api/friends`
- `POST /api/friends/add`

Room and friend routes that expose player data require a bearer token. Room tokens are generated with cryptographic randomness and only their SHA-256 hashes are stored. Expired rooms and invalid tokens are rejected. The API validates room codes, player codes, names, colors, request size, and HTTP methods.

## Checks

Run these commands on a machine with PHP installed.

```bash
php -l src/Api.php
php -l src/ColorScore.php
php tests/ColorScoreTest.php
```

Before a public launch, test the full create, join, poll, start, guess, and leave lifecycle against the deployed HTTPS endpoint. Monitor PHP workers, database connections, response latency, and expired-room cleanup.
