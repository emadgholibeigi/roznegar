<?php
declare(strict_types=1);
require_once __DIR__ . '/Validation.php';
final class RoznegarApi {
    public function __construct(private PDO $db, private array $config) {}
    private function query(string $sql, array $parameters = []): PDOStatement {
        $query = $this->db->prepare($sql);
        $query->execute($parameters);
        return $query;
    }
    public function handle(string $method, string $route, array $input, string $authorization, string $ip, array $query = []): array {
        if ($method === 'GET' && $route === 'health') {
            $this->query('SELECT version FROM roznegar_schema WHERE version = 1')->fetchColumn() ?: throw new RuntimeException('Schema migration missing.');
            return ['ok' => true, 'service' => 'roznegar', 'schema' => 1];
        }
        if ($method === 'POST' && in_array($route, ['auth/register','auth/login'], true)) {
            $this->limit('auth-ip:' . $ip, 30, 900);
            $phone = Validation::phone($input['phone'] ?? null);
            $this->limit('auth-phone:' . $phone, 10, 900);
            $password = Validation::password($input['password'] ?? null);
            return $route === 'auth/register' ? $this->register($phone, $password, Validation::name($input['name'] ?? null)) : $this->login($phone, $password);
        }
        $user = $this->authenticate($authorization);
        $this->limit('requests:' . $user['id'], 240, 60);
        return match ([$method, $route]) {
            ['GET', 'auth/me'] => ['user' => $this->publicUser($user)],
            ['POST', 'auth/logout'] => $this->logout($authorization),
            ['POST', 'auth/password'] => $this->changePassword($user, $input),
            ['GET', 'sync/pull'] => $this->pull($user['id'], $query['cursor'] ?? '0'),
            ['POST', 'sync/push'] => $this->push($user['id'], $input),
            default => throw new ApiFault(404, 'مسیر پیدا نشد.'),
        };
    }
    private function limit(string $key, int $maximum, int $seconds): void {
        $bucket = hash('sha256', $key);
        // Atomic increment works across all PHP workers. The server's REMOTE_ADDR is never taken from an untrusted proxy header.
        $this->query('INSERT INTO roznegar_rate_limits (bucket, hits, expires_at) VALUES (?, 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND)) ON DUPLICATE KEY UPDATE hits = IF(expires_at <= UTC_TIMESTAMP(), 1, hits + 1), expires_at = IF(expires_at <= UTC_TIMESTAMP(), VALUES(expires_at), expires_at)', [$bucket, $seconds]);
        $row = $this->query('SELECT hits, GREATEST(1, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), expires_at)) AS wait_seconds FROM roznegar_rate_limits WHERE bucket = ?', [$bucket])->fetch();
        if ((int)$row['hits'] > $maximum) throw new ApiFault(429, 'تعداد درخواست‌ها زیاد است؛ کمی صبر کنید.', (int)$row['wait_seconds']);
    }
    private function publicUser(array $user): array { return ['id' => $user['id'], 'phone' => $user['phone'], 'name' => $user['name']]; }
    private function register(string $phone, string $password, string $name): array {
        $id = bin2hex(random_bytes(16));
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $this->db->beginTransaction();
            $this->query('INSERT INTO roznegar_users (id, phone, name, password_hash) VALUES (?, ?, ?, ?)', [$id, $phone, $name, $hash]);
            $session = $this->session(['id' => $id, 'phone' => $phone, 'name' => $name]);
            $this->db->commit();
            return $session;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            if ($error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062) throw new ApiFault(409, 'ثبت‌نام انجام نشد. اگر حساب دارید، وارد شوید.');
            throw $error;
        }
    }
    private function login(string $phone, string $password): array {
        $user = $this->query('SELECT * FROM roznegar_users WHERE phone = ?', [$phone])->fetch();
        // A fixed valid dummy bcrypt hash prevents skipping the password work for unknown accounts.
        $valid = password_verify($password, $user['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.');
        if (!$user || !$valid) throw new ApiFault(401, 'شماره موبایل یا رمز عبور درست نیست.');
        $this->db->beginTransaction();
        try {
            $current = $this->query('SELECT * FROM roznegar_users WHERE id = ? FOR UPDATE', [$user['id']])->fetch();
            if (!hash_equals($current['password_hash'], $user['password_hash'])) throw new ApiFault(401, 'رمز تغییر کرده است؛ دوباره وارد شوید.');
            if (password_needs_rehash($current['password_hash'], PASSWORD_DEFAULT)) $this->query('UPDATE roznegar_users SET password_hash = ? WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $user['id']]);
            $result = $this->session($current);
            $this->db->commit();
            return $result;
        } catch (Throwable $error) { $this->db->rollBack(); throw $error; }
    }
    private function session(array $user): array {
        $token = bin2hex(random_bytes(32));
        $days = max(1, min(180, (int)($this->config['session_days'] ?? 90)));
        $expiry = gmdate('Y-m-d H:i:s', time() + $days * 86400);
        $this->query('INSERT INTO roznegar_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [hash('sha256', $token), $user['id'], $expiry]);
        return ['user' => $this->publicUser($user), 'token' => $token, 'expiresAt' => str_replace(' ', 'T', $expiry) . 'Z'];
    }
    private function token(string $header): string {
        if (!preg_match('/^Bearer ([a-f0-9]{64})$/D', $header, $match)) throw new ApiFault(401, 'برای ادامه وارد حساب شوید.');
        return hash('sha256', $match[1]);
    }
    private function authenticate(string $header): array {
        $hash = $this->token($header);
        $user = $this->query('SELECT u.* FROM roznegar_users u INNER JOIN roznegar_sessions s ON s.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()', [$hash])->fetch();
        if (!$user) throw new ApiFault(401, 'نشست ورود منقضی شده است.');
        return $user;
    }
    private function logout(string $header): array {
        $this->query('DELETE FROM roznegar_sessions WHERE token_hash = ?', [$this->token($header)]);
        return ['ok' => true];
    }
    private function changePassword(array $user, array $input): array {
        $this->limit('password:' . $user['id'], 5, 900);
        $old = Validation::password($input['currentPassword'] ?? null);
        $new = Validation::password($input['newPassword'] ?? null);
        $hash = password_hash($new, PASSWORD_DEFAULT);
        $this->db->beginTransaction();
        try {
            $current = $this->query('SELECT * FROM roznegar_users WHERE id = ? FOR UPDATE', [$user['id']])->fetch();
            if (!password_verify($old, $current['password_hash'])) throw new ApiFault(401, 'رمز فعلی درست نیست.');
            $this->query('UPDATE roznegar_users SET password_hash = ? WHERE id = ?', [$hash, $user['id']]);
            $this->query('DELETE FROM roznegar_sessions WHERE user_id = ?', [$user['id']]);
            $session = $this->session($current);
            $this->db->commit();
            return $session;
        } catch (Throwable $error) { $this->db->rollBack(); throw $error; }
    }
    private function remote(array $row): array {
        return ['key' => $row['record_key'], 'value' => $row['payload'] === null ? null : json_decode($row['payload'], true, 64, JSON_THROW_ON_ERROR), 'revision' => (int)$row['revision']];
    }
    private function pull(string $id, mixed $cursor): array {
        if (!is_string($cursor) || !preg_match('/^[0-9]{1,15}$/D', $cursor)) throw new ApiFault(422, 'نشانگر همگام‌سازی معتبر نیست.');
        $this->db->beginTransaction();
        try {
            // Consistent read snapshot: never advance the cursor past rows committed after this read.
            $revision = (int)$this->query('SELECT revision FROM roznegar_users WHERE id = ?', [$id])->fetchColumn();
            if ((int)$cursor > $revision) throw new ApiFault(409, 'نسخهٔ محلی از سرور جلوتر است؛ بازیابی نسخهٔ پشتیبان سرور را بررسی کنید.');
            $rows = $this->query('SELECT record_key, payload, revision FROM roznegar_records WHERE user_id = ? AND revision > ? AND revision <= ? ORDER BY revision LIMIT 201', [$id, (int)$cursor, $revision])->fetchAll();
            $more = count($rows) > 200;
            if ($more) array_pop($rows);
            $next = $more ? (int)$rows[count($rows) - 1]['revision'] : $revision;
            $this->db->commit();
            return ['records' => array_map($this->remote(...), $rows), 'cursor' => $next, 'hasMore' => $more];
        } catch (Throwable $error) { $this->db->rollBack(); throw $error; }
    }
    private function push(string $id, array $input): array {
        $operations = $input['operations'] ?? null;
        if (!is_array($operations) || !array_is_list($operations) || count($operations) < 1 || count($operations) > 40) throw new ApiFault(422, 'هر بسته باید ۱ تا ۴۰ تغییر داشته باشد.');
        $operations = array_map(Validation::operation(...), $operations);
        if (count(array_unique(array_column($operations, 'key'))) !== count($operations) || count(array_unique(array_column($operations, 'id'))) !== count($operations)) throw new ApiFault(422, 'تغییر تکراری در بسته وجود دارد.');
        $this->db->beginTransaction();
        try {
            // Per-account database lock serializes committed writes. Other accounts/apps stay independent.
            $revision = (int)$this->query('SELECT revision FROM roznegar_users WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
            $accepted = []; $conflicts = [];
            foreach ($operations as $op) {
                $hash = hash('sha256', json_encode($op, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
                $previous = $this->query('SELECT request_hash, response FROM roznegar_operations WHERE user_id = ? AND operation_id = ?', [$id, $op['id']])->fetch();
                if ($previous) {
                    if (!hash_equals($previous['request_hash'], $hash)) throw new ApiFault(409, 'شناسهٔ درخواست برای محتوای دیگری استفاده شده است.');
                    $accepted[] = ['id' => $op['id'], 'record' => json_decode($previous['response'], true, 64, JSON_THROW_ON_ERROR)];
                    continue;
                }
                $row = $this->query('SELECT record_key, payload, revision FROM roznegar_records WHERE user_id = ? AND record_key = ?', [$id, $op['key']])->fetch();
                $current = $row ? $this->remote($row) : ['key' => $op['key'], 'value' => null, 'revision' => 0];
                if ($current['revision'] !== $op['baseRevision']) { $conflicts[] = $current; continue; }
                if (!$row && (int)$this->query('SELECT COUNT(*) FROM roznegar_records WHERE user_id = ?', [$id])->fetchColumn() >= 100000) throw new ApiFault(422, 'ظرفیت دادهٔ حساب پر شده است؛ با پشتیبانی تماس بگیرید.');
                $payload = $op['value'] === null ? null : json_encode($op['value'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
                $revision++;
                $this->query('INSERT INTO roznegar_records (user_id, record_key, revision, payload) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE revision = VALUES(revision), payload = VALUES(payload)', [$id, $op['key'], $revision, $payload]);
                $record = ['key' => $op['key'], 'value' => $op['value'], 'revision' => $revision];
                $this->query('INSERT INTO roznegar_operations (user_id, operation_id, request_hash, response) VALUES (?, ?, ?, ?)', [$id, $op['id'], $hash, json_encode($record, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
                $accepted[] = ['id' => $op['id'], 'record' => $record];
            }
            $this->query('UPDATE roznegar_users SET revision = ? WHERE id = ?', [$revision, $id]);
            $this->db->commit();
            return ['accepted' => $accepted, 'conflicts' => $conflicts];
        } catch (Throwable $error) { if ($this->db->inTransaction()) $this->db->rollBack(); throw $error; }
    }
}
