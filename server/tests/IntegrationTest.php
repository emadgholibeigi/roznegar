<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/src/Database.php';
require_once dirname(__DIR__) . '/src/Api.php';
if (getenv('ROZNEGAR_TEST_DATABASE') !== '1' || !str_ends_with(getenv('ROZNEGAR_DB_NAME') ?: '', '_test')) throw new RuntimeException('Run only in an isolated test database.');
$db = roznegarDatabase(roznegarConfig()); $api = new RoznegarApi($db, []); $passed = 0;
function ok(bool $value, string $label): void { global $passed; if (!$value) throw new RuntimeException('FAIL ' . $label); $passed++; echo "PASS $label\n"; }
function callApi(string $method, string $route, array $data = [], string $token = '', array $query = []): array { global $api; return $api->handle($method, $route, $data, $token ? 'Bearer ' . $token : '', '127.0.0.1', $query); }
function fails(int $status, callable $call, string $label): void { try { $call(); } catch (ApiFault $e) { ok($e->status === $status, $label); return; } throw new RuntimeException('Expected failure: ' . $label); }
function op(string $key, mixed $value, int $base = 0): array { return ['id' => vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex(random_bytes(16)), 4)), 'key' => $key, 'value' => $value, 'baseRevision' => $base]; }
function push(string $token, array $operations): array { return callApi('POST', 'sync/push', ['operations' => $operations], $token); }
function pull(string $token, int $cursor = 0): array { return callApi('GET', 'sync/pull', [], $token, ['cursor' => (string)$cursor]); }
ok(callApi('GET', 'health')['ok'] === true, 'database health');
$a = callApi('POST', 'auth/register', ['phone' => '09120000001', 'password' => 'Strong-test-password', 'name' => 'test one']);
$b = callApi('POST', 'auth/register', ['phone' => '09120000002', 'password' => 'Strong-test-password', 'name' => 'test two']);
$token = $a['token'];
ok(strlen($token) === 64, 'registration creates session');
$stored = $db->query('SELECT password_hash FROM roznegar_users LIMIT 1')->fetchColumn();
ok($stored !== 'Strong-test-password' && password_verify('Strong-test-password', $stored), 'only password hashes are stored');
ok(!$db->query("SELECT 1 FROM roznegar_sessions WHERE token_hash = '$token'")->fetchColumn(), 'only session token hashes are stored');
fails(409, fn() => callApi('POST','auth/register',['phone'=>'09120000001','password'=>'Strong-test-password','name'=>'duplicate']), 'duplicate account rejected');
fails(401, fn() => callApi('POST','auth/login',['phone'=>'09120000001','password'=>'Wrong-password']), 'wrong password rejected');
$secondSession = callApi('POST','auth/login',['phone'=>'09120000001','password'=>'Strong-test-password']);
ok($secondSession['user']['id'] === $a['user']['id'], 'login returns same account');
fails(401, fn() => pull('invalid'), 'invalid bearer rejected');
$first = op('settings/theme', 'dark'); $sent = push($token, [$first]);
ok(count($sent['accepted']) === 1 && $sent['accepted'][0]['record']['revision'] === 1, 'first write accepted');
$replay = push($token, [$first]); ok($replay === $sent, 'retry after a lost response is idempotent');
fails(409, fn() => push($token, [[...$first, 'value' => 'light']]), 'reused operation id cannot change content');
ok(count(pull($token)['records']) === 1 && pull($b['token'])['records'] === [], 'accounts cannot see one another data');
$conflict = push($token, [op('settings/theme', 'light', 0)]);
ok(count($conflict['conflicts']) === 1 && $conflict['conflicts'][0]['value'] === 'dark', 'stale revision conflicts instead of overwriting');
$revision = push($token, [op('settings/theme', 'light', 1)])['accepted'][0]['record']['revision'];
ok($revision === 2, 'explicit conflict resolution updates latest revision');
$note = ['id'=>'note1','title'=>'hello','content'=>'private','tags'=>[],'pinned'=>false,'folder'=>'personal','date'=>'2026-12-27','updatedAt'=>'2026-12-27T00:00:00Z'];
$noteWrite = push($token, [op('notes/note1', $note)])['accepted'][0]['record'];
$deleted = push($token, [op('notes/note1', null, $noteWrite['revision'])]);
ok($deleted['accepted'][0]['record']['value'] === null, 'delete writes a persistent tombstone');
$latest = pull($token); ok(in_array(null, array_column($latest['records'], 'value'), true), 'new devices receive tombstones');
$before = $latest['cursor'];
fails(422, fn() => push($token, [op('settings/focusMinutes', 30), op('settings/theme','invalid')]), 'invalid batch rejected atomically');
ok(pull($token, $before)['records'] === [], 'invalid batch did not write partial data');
fails(422, fn() => push($token, [op('settings/theme','dark',2), op('settings/theme','dark',2)]), 'duplicate keys rejected');
$mix = push($token, [op('settings/theme','dark',0), op('settings/focusMinutes',30)]);
ok(count($mix['accepted']) === 1 && count($mix['conflicts']) === 1, 'independent changes progress when another record conflicts');
// Two PHP workers race with the same base revision. Only one can win.
$db->beginTransaction(); $db->query("SELECT revision FROM roznegar_users WHERE id = '" . $a['user']['id'] . "' FOR UPDATE");
$workers = [];
foreach (['dark','light'] as $value) {
    $pipes = [];
    $process = proc_open([PHP_BINARY, __DIR__ . '/ConcurrentPush.php', $token, op('settings/theme',$value)['id'], $value, (string)$revision], [1=>['pipe','w'],2=>['pipe','w']], $pipes);
    $workers[] = [$process, $pipes];
}
$db->commit(); $wins=0; $lost=0;
foreach ($workers as [$process,$pipes]) { $output=stream_get_contents($pipes[1]); $errors=stream_get_contents($pipes[2]); fclose($pipes[1]); fclose($pipes[2]); if(proc_close($process)!==0) throw new RuntimeException($errors); $r=json_decode($output,true,64,JSON_THROW_ON_ERROR); $wins+=count($r['accepted']); $lost+=count($r['conflicts']); }
ok($wins===1 && $lost===1, 'concurrent writers serialize without lost updates');
// More than one pull page, covering all allowed record IDs and a stable cursor.
for ($batch=0;$batch<6;$batch++) { $ops=[]; for($i=0;$i<40;$i++){ $id='n'.($batch*40+$i); $ops[]=op('notes/'.$id,[...$note,'id'=>$id]); } push($token,$ops); }
$page=pull($token); ok($page['hasMore'] && count($page['records'])===200, 'pull paginates large accounts');
$page2=pull($token,$page['cursor']); ok(!$page2['hasMore'] && count($page2['records'])>40, 'next page continues without skips');
ok(pull($token,$page2['cursor'])['records']===[], 'unchanged pull is empty');
fails(409, fn()=>pull($token,999999), 'server restore cursor mismatch detected');
$changed = callApi('POST','auth/password',['currentPassword'=>'Strong-test-password','newPassword'=>'Different-password'], $token);
fails(401, fn()=>pull($token), 'password change revokes old session');
fails(401, fn()=>pull($secondSession['token']), 'password change revokes other devices');
ok(pull($changed['token'])['cursor']>0, 'password change preserves account data');
callApi('POST','auth/logout',[], $changed['token']); fails(401, fn()=>pull($changed['token']), 'logout revokes session');
$db->exec("UPDATE roznegar_sessions SET expires_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 SECOND) WHERE user_id = '".$b['user']['id']."'");
fails(401, fn()=>pull($b['token']), 'expired sessions rejected');
$bucket=hash('sha256','auth-phone:09120000001'); $db->prepare('UPDATE roznegar_rate_limits SET hits=10, expires_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 900 SECOND) WHERE bucket=?')->execute([$bucket]);
fails(429, fn()=>callApi('POST','auth/login',['phone'=>'09120000001','password'=>'Strong-test-password']), 'shared database auth rate limit enforced');
echo "Integration checks passed: $passed\n";
