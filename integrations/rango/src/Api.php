<?php
declare(strict_types=1);

require_once __DIR__ . '/ColorScore.php';

final class Api
{
    private const MAX_PLAYERS = 4;
    private const REVEAL_MS = 3000;
    private const GUESS_MS = 60000;
    private const PLAYER_ACTIVE_SECONDS = 35;
    private const ROOM_TTL_MINUTES = 20;

    public function __construct(private readonly PDO $db)
    {
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
        $this->db->exec("SET time_zone = '+00:00'");
    }

    public function handle(string $method, string $route, array $headers, string $body): never
    {
        $data = $this->decodeBody($body);
        $segments = array_values(array_filter(explode('/', trim($route, '/')), 'strlen'));

        if ($method === 'GET' && $route === 'health') {
            self::respond(200, ['status' => 'ok']);
        }
        if ($method === 'POST' && $route === 'rooms') {
            $this->createRoom($data);
        }
        if (count($segments) === 3 && $segments[0] === 'rooms') {
            $roomCode = strtoupper($segments[1]);
            $action = $segments[2];
            if ($action === 'join' && $method === 'POST') {
                $this->joinRoom($roomCode, $data);
            }
            $player = $this->authenticate($roomCode, $headers);
            if ($method === 'GET' && $action === 'state') {
                $this->roomState($roomCode, $player);
            }
            if ($method === 'POST' && $action === 'start') {
                $this->startGame($roomCode, $player);
            }
            if ($method === 'POST' && $action === 'guess') {
                $this->submitGuess($roomCode, $player, $data);
            }
            if ($method === 'POST' && $action === 'leave') {
                $this->leaveRoom($roomCode, $player);
            }
        }

        // Player / friends routes
        if ($method === 'GET' && $route === 'players/me') {
            $this->getMyProfile($headers);
        }
        if ($method === 'GET' && str_starts_with($route, 'players/')) {
            $code = strtoupper(substr($route, strlen('players/')));
            $this->getPlayerByCode($code, $headers);
        }
        if ($method === 'GET' && $route === 'friends') {
            $this->listFriends($headers);
        }
        if ($method === 'POST' && $route === 'friends/add') {
            $this->addFriend($headers, $data);
        }

        self::fail(404, 'not_found', 'Endpoint was not found.');
    }

    /** @return array<string, mixed> */
    private function decodeBody(string $body): array
    {
        if (strlen($body) > 4096) {
            self::fail(413, 'payload_too_large', 'Request is too large.');
        }
        if ($body === '') {
            return [];
        }
        try {
            $data = json_decode($body, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            self::fail(400, 'invalid_json', 'Request body must be valid JSON.');
        }
        if (!is_array($data) || array_is_list($data)) {
            self::fail(400, 'invalid_json', 'Request body must be a JSON object.');
        }
        return $data;
    }

    /** @param array<string, mixed> $data */
    private function createRoom(array $data): never
    {
        $name = $this->validateName($data['name'] ?? null);
        $playerCode = $data['player_code'] ?? null;
        if (!is_string($playerCode) || !preg_match('/^RNG-[A-Z2-9]{6}$/', $playerCode)) {
            self::fail(422, 'invalid_player_code', 'Player code is required.');
        }
        $maxPlayers = self::MAX_PLAYERS;
        $maxRounds = 1;
        $displaySeconds = (int) (self::REVEAL_MS / 1000);
        $this->cleanupExpiredRooms();
        $roomCode = $this->newRoomCode();
        $token = bin2hex(random_bytes(32));
        $this->db->beginTransaction();
        try {
            $playerId = $this->getOrCreatePlayer($playerCode, $name);
            $this->ensurePlayerAvailable($playerId, null);
            $room = $this->db->prepare(
                "INSERT INTO rooms (room_code, host_id, expires_at)
                 VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL " . self::ROOM_TTL_MINUTES . " MINUTE))"
            );
            $room->execute([$roomCode, $playerId]);
            $player = $this->db->prepare(
                'INSERT INTO room_players (player_id, room_code, name, token_hash)
                 VALUES (?, ?, ?, ?)'
            );
            $player->execute([$playerId, $roomCode, $name, hash('sha256', $token)]);
            $this->db->commit();
        } catch (Throwable $error) {
            $this->db->rollBack();
            throw $error;
        }
        self::respond(201, [
            'roomCode' => $roomCode,
            'token' => $token,
            'playerId' => $playerId,
            'playerCode' => $playerCode,
            'maxPlayers' => $maxPlayers,
            'maxRounds' => $maxRounds,
            'displaySeconds' => $displaySeconds,
            'state' => $this->state($roomCode, $playerId),
        ]);
    }

    /** @param array<string, mixed> $data */
    private function joinRoom(string $roomCode, array $data): never
    {
        $name = $this->validateName($data['name'] ?? null);
        $playerCode = $data['player_code'] ?? null;
        if (!is_string($playerCode) || !preg_match('/^RNG-[A-Z2-9]{6}$/', $playerCode)) {
            self::fail(422, 'invalid_player_code', 'Player code is required.');
        }
        $this->validateRoomCode($roomCode);
        $this->db->beginTransaction();
        try {
            $room = $this->lockRoom($roomCode);
            if ($room === null || strtotime($room['expires_at'] . ' UTC') <= time()) {
                $this->db->rollBack();
                self::fail(404, 'room_not_found', 'Room was not found or has expired.');
            }
            if ($room['phase'] !== 'lobby') {
                $this->db->rollBack();
                self::fail(409, 'game_started', 'This room has already started.');
            }
            $playerId = $this->getOrCreatePlayer($playerCode, $name);
            $this->ensurePlayerAvailable($playerId, $roomCode);
            $this->expireInactivePlayers($roomCode);
            $count = $this->activePlayerCount($roomCode);
            $existingPlayer = $this->db->prepare(
                'SELECT 1 FROM room_players WHERE room_code = ? AND player_id = ?'
            );
            $existingPlayer->execute([$roomCode, $playerId]);
            if ($count >= self::MAX_PLAYERS && !$existingPlayer->fetchColumn()) {
                $this->db->rollBack();
                self::fail(409, 'room_full', 'This room is full.');
            }
            $token = bin2hex(random_bytes(32));
            $insert = $this->db->prepare(
                'INSERT INTO room_players (player_id, room_code, name, token_hash)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE name = VALUES(name),
                 token_hash = VALUES(token_hash), last_seen_at = UTC_TIMESTAMP()'
            );
            $insert->execute([$playerId, $roomCode, $name, hash('sha256', $token)]);
            $this->electLobbyHostIfInactive($roomCode, $room['host_id']);
            $this->bumpVersion($roomCode);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
        self::respond(201, [
            'roomCode' => $roomCode,
            'token' => $token,
            'playerId' => $playerId,
            'playerCode' => $playerCode,
            'state' => $this->state($roomCode, $playerId),
        ]);
    }

    /** @param array<string, string> $headers */
    private function authenticate(string $roomCode, array $headers): string
    {
        $this->validateRoomCode($roomCode);
        $authorization = $headers['authorization'] ?? '';
        if (!preg_match('/^Bearer ([a-f0-9]{64})$/i', $authorization, $matches)) {
            self::fail(401, 'unauthorized', 'A valid room token is required.');
        }
        $query = $this->db->prepare(
            'SELECT rp.player_id FROM room_players rp
             INNER JOIN rooms r ON r.room_code = rp.room_code
             WHERE rp.room_code = ? AND rp.token_hash = ?
               AND r.expires_at > UTC_TIMESTAMP()
             LIMIT 1'
        );
        $query->execute([$roomCode, hash('sha256', $matches[1])]);
        $playerId = $query->fetchColumn();
        if (!is_string($playerId)) {
            self::fail(401, 'unauthorized', 'Room token is invalid.');
        }
        return $playerId;
    }

    private function roomState(string $roomCode, string $playerId): never
    {
        $this->advanceRoomIfNeeded($roomCode);
        $this->heartbeat($roomCode, $playerId);
        $this->recoverLobbyHost($roomCode);
        self::respond(200, ['state' => $this->state($roomCode, $playerId)]);
    }

    private function startGame(string $roomCode, string $playerId): never
    {
        $this->db->beginTransaction();
        try {
            $room = $this->lockRoom($roomCode);
            if ($room === null || strtotime($room['expires_at'] . ' UTC') <= time()) {
                $this->db->rollBack();
                self::fail(404, 'room_not_found', 'Room was not found or has expired.');
            }
            if ($room['phase'] !== 'lobby') {
                $this->db->rollBack();
                self::fail(409, 'wrong_phase', 'This room is not waiting to start.');
            }
            $this->heartbeat($roomCode, $playerId);
            $this->expireInactivePlayers($roomCode);
            $hostId = $this->electLobbyHostIfInactive($roomCode, $room['host_id']);
            if ($hostId !== $playerId) {
                $this->db->commit();
                self::fail(403, 'host_required', 'Only the active room host can start the game.');
            }
            if ($this->activePlayerCount($roomCode) < 2) {
                $this->db->commit();
                self::fail(409, 'need_more_players', 'At least two connected players are required.');
            }
            $now = $this->nowMs();
            $update = $this->db->prepare(
                "UPDATE rooms SET phase = 'reveal', round_number = round_number + 1,
                 target_hex = ?, reveal_until_ms = ?, guess_started_ms = 0,
                 guess_until_ms = 0, version = version + 1
                 WHERE room_code = ?"
            );
            $update->execute([
                strtoupper(bin2hex(random_bytes(3))),
                $now + self::REVEAL_MS,
                $roomCode,
            ]);
            $this->db->prepare('DELETE FROM room_submissions WHERE room_code = ?')
                ->execute([$roomCode]);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
        self::respond(200, ['state' => $this->state($roomCode, $playerId)]);
    }

    /** @param array<string, mixed> $data */
    private function submitGuess(string $roomCode, string $playerId, array $data): never
    {
        $createdHex = $data['createdHex'] ?? null;
        if (!is_string($createdHex) || !preg_match('/^[0-9a-f]{6}$/i', $createdHex)) {
            self::fail(422, 'invalid_color', 'Color must be a six-digit RGB hex value.');
        }
        $this->advanceRoomIfNeeded($roomCode);
        $this->db->beginTransaction();
        try {
            $room = $this->lockRoom($roomCode);
            if ($room === null || $room['phase'] !== 'guess') {
                $this->db->rollBack();
                self::fail(409, 'wrong_phase', 'The answer window is not open.');
            }
            $duplicate = $this->db->prepare(
                'SELECT 1 FROM room_submissions WHERE room_code = ? AND player_id = ?'
            );
            $duplicate->execute([$roomCode, $playerId]);
            if ($duplicate->fetchColumn()) {
                $this->db->rollBack();
                self::fail(409, 'already_submitted', 'Your answer was already submitted.');
            }
            $elapsedMs = max(0, min(
                self::GUESS_MS,
                $this->nowMs() - (int) $room['guess_started_ms']
            ));
            $insert = $this->db->prepare(
                'INSERT INTO room_submissions
                 (room_code, player_id, created_hex, score, elapsed_ms)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $insert->execute([
                $roomCode,
                $playerId,
                strtoupper($createdHex),
                ColorScore::score($room['target_hex'], $createdHex),
                $elapsedMs,
            ]);
            $this->bumpVersion($roomCode);
            $submitted = (int) $this->scalar(
                'SELECT COUNT(*) FROM room_submissions WHERE room_code = ?',
                [$roomCode]
            );
            if ($submitted >= $this->activePlayerCount($roomCode)) {
                $this->finishRoom($roomCode);
            }
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
        self::respond(200, ['state' => $this->state($roomCode, $playerId)]);
    }

    private function leaveRoom(string $roomCode, string $playerId): never
    {
        $this->db->beginTransaction();
        try {
            $room = $this->lockRoom($roomCode);
            if ($room === null) {
                $this->db->rollBack();
                self::respond(200, ['left' => true]);
            }
            $this->expirePlayer($roomCode, $playerId);
            $active = $this->activePlayers($roomCode);
            if ($room['host_id'] === $playerId && $room['phase'] === 'lobby' && $active !== []) {
                $this->db->prepare('UPDATE rooms SET host_id = ? WHERE room_code = ?')
                    ->execute([$active[0]['player_id'], $roomCode]);
            }
            if ($active === []) {
                $this->db->prepare('DELETE FROM rooms WHERE room_code = ?')
                    ->execute([$roomCode]);
            } elseif ($room['phase'] === 'guess') {
                $submitted = (int) $this->scalar(
                    'SELECT COUNT(*) FROM room_submissions WHERE room_code = ?',
                    [$roomCode]
                );
                if ($submitted >= count($active)) {
                    $this->finishRoom($roomCode);
                }
            }
            $this->bumpVersion($roomCode);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
        self::respond(200, ['left' => true]);
    }

    private function state(string $roomCode, string $playerId): array
    {
        $roomQuery = $this->db->prepare(
            'SELECT room_code, host_id, phase, round_number, target_hex,
                    reveal_until_ms, guess_started_ms, guess_until_ms, version, expires_at
             FROM rooms WHERE room_code = ? LIMIT 1'
        );
        $roomQuery->execute([$roomCode]);
        $room = $roomQuery->fetch(PDO::FETCH_ASSOC);
        if (!is_array($room)) {
            self::fail(404, 'room_not_found', 'Room was not found or has expired.');
        }
        if (strtotime($room['expires_at'] . ' UTC') <= time()) {
            self::fail(404, 'room_not_found', 'Room was not found or has expired.');
        }
        $playersQuery = $this->db->prepare(
            "SELECT p.player_id, p.name,
                    (p.last_seen_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL " .
                self::PLAYER_ACTIVE_SECONDS . " SECOND)) AS connected
             FROM room_players p WHERE p.room_code = ? ORDER BY p.joined_at, p.player_id"
        );
        $playersQuery->execute([$roomCode]);
        $players = array_map(
            static fn (array $player): array => [
                'id' => $player['player_id'],
                'name' => $player['name'],
                'connected' => (bool) $player['connected'],
            ],
            $playersQuery->fetchAll(PDO::FETCH_ASSOC)
        );
        $state = [
            'roomCode' => $room['room_code'],
            'hostId' => $room['host_id'],
            'selfId' => $playerId,
            'phase' => $room['phase'],
            'roundNumber' => (int) $room['round_number'],
            'version' => (int) $room['version'],
            'revealUntilMs' => (int) $room['reveal_until_ms'],
            'guessUntilMs' => (int) $room['guess_until_ms'],
            'players' => $players,
        ];
        if ($room['phase'] === 'reveal') {
            $state['targetHex'] = $room['target_hex'];
        } elseif ($room['phase'] === 'guess') {
            $submitted = $this->db->prepare(
                'SELECT 1 FROM room_submissions WHERE room_code = ? AND player_id = ?'
            );
            $submitted->execute([$roomCode, $playerId]);
            $hasSubmitted = (bool) $submitted->fetchColumn();
            $state['hasSubmitted'] = $hasSubmitted;
        } elseif ($room['phase'] === 'results') {
            $state['results'] = $this->results($roomCode);
        }
        return $state;
    }

    private function results(string $roomCode): array
    {
        $query = $this->db->prepare(
            'SELECT p.player_id, p.name, s.created_hex, COALESCE(s.score, 0) AS score,
                    COALESCE(s.elapsed_ms, ?) AS elapsed_ms
             FROM room_players p
             LEFT JOIN room_submissions s
               ON s.room_code = p.room_code AND s.player_id = p.player_id
             WHERE p.room_code = ?
             ORDER BY score DESC, elapsed_ms ASC, p.joined_at ASC'
        );
        $query->execute([self::GUESS_MS, $roomCode]);
        return array_map(
            static fn (array $row): array => [
                'playerId' => $row['player_id'],
                'name' => $row['name'],
                'createdHex' => $row['created_hex'],
                'score' => (int) $row['score'],
                'elapsedMs' => (int) $row['elapsed_ms'],
            ],
            $query->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    private function advanceRoomIfNeeded(string $roomCode): void
    {
        $now = $this->nowMs();
        $query = $this->db->prepare(
            'SELECT phase, reveal_until_ms, guess_until_ms
             FROM rooms WHERE room_code = ? LIMIT 1'
        );
        $query->execute([$roomCode]);
        $room = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($room)) {
            return;
        }
        if ($room['phase'] === 'reveal' && (int) $room['reveal_until_ms'] <= $now) {
            $this->db->prepare(
                "UPDATE rooms SET phase = 'guess', guess_started_ms = ?,
                 guess_until_ms = ?, version = version + 1
                 WHERE room_code = ? AND phase = 'reveal' AND reveal_until_ms <= ?"
            )->execute([$now, $now + self::GUESS_MS, $roomCode, $now]);
        } elseif ($room['phase'] === 'guess' && (int) $room['guess_until_ms'] <= $now) {
            $this->finishRoom($roomCode);
        }
    }

    private function finishRoom(string $roomCode): void
    {
        $this->db->prepare(
            "UPDATE rooms SET phase = 'results', version = version + 1,
             expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE)
             WHERE room_code = ? AND phase = 'guess'"
        )->execute([$roomCode]);
    }

    /** @return array<string, mixed>|null */
    private function lockRoom(string $roomCode): ?array
    {
        $query = $this->db->prepare(
            'SELECT room_code, host_id, phase, target_hex, guess_started_ms,
                    guess_until_ms, expires_at
             FROM rooms WHERE room_code = ? FOR UPDATE'
        );
        $query->execute([$roomCode]);
        $room = $query->fetch(PDO::FETCH_ASSOC);
        return is_array($room) ? $room : null;
    }

    private function heartbeat(string $roomCode, string $playerId): void
    {
        $this->db->prepare(
            "UPDATE room_players SET last_seen_at = UTC_TIMESTAMP()
             WHERE room_code = ? AND player_id = ?
               AND last_seen_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 10 SECOND)"
        )->execute([$roomCode, $playerId]);
    }

    private function recoverLobbyHost(string $roomCode): void
    {
        $phaseQuery = $this->db->prepare(
            'SELECT phase FROM rooms WHERE room_code = ? LIMIT 1'
        );
        $phaseQuery->execute([$roomCode]);
        if ($phaseQuery->fetchColumn() !== 'lobby') {
            return;
        }
        $this->db->beginTransaction();
        try {
            $room = $this->lockRoom($roomCode);
            if ($room === null || $room['phase'] !== 'lobby') {
                $this->db->commit();
                return;
            }
            $this->expireInactivePlayers($roomCode);
            $this->electLobbyHostIfInactive($roomCode, $room['host_id']);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    private function electLobbyHostIfInactive(string $roomCode, string $hostId): string
    {
        $activePlayers = $this->activePlayers($roomCode);
        foreach ($activePlayers as $player) {
            if ($player['player_id'] === $hostId) {
                return $hostId;
            }
        }
        if ($activePlayers === []) {
            return $hostId;
        }
        $newHostId = $activePlayers[0]['player_id'];
        $this->db->prepare(
            'UPDATE rooms SET host_id = ?, version = version + 1 WHERE room_code = ?'
        )->execute([$newHostId, $roomCode]);
        return $newHostId;
    }

    private function expireInactivePlayers(string $roomCode): void
    {
        $this->db->prepare(
            'UPDATE room_players SET last_seen_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 36 SECOND)
             WHERE room_code = ? AND last_seen_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL ' .
                self::PLAYER_ACTIVE_SECONDS . ' SECOND)'
        )->execute([$roomCode]);
    }

    private function expirePlayer(string $roomCode, string $playerId): void
    {
        $this->db->prepare(
            'UPDATE room_players SET last_seen_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 36 SECOND)
             WHERE room_code = ? AND player_id = ?'
        )->execute([$roomCode, $playerId]);
    }

    private function activePlayerCount(string $roomCode): int
    {
        return (int) $this->scalar(
            'SELECT COUNT(*) FROM room_players
             WHERE room_code = ?
               AND last_seen_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ' .
                self::PLAYER_ACTIVE_SECONDS . ' SECOND)',
            [$roomCode]
        );
    }

    /** @return list<array{player_id: string, name: string}> */
    private function activePlayers(string $roomCode): array
    {
        $query = $this->db->prepare(
            'SELECT player_id, name FROM room_players
             WHERE room_code = ?
               AND last_seen_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ' .
                self::PLAYER_ACTIVE_SECONDS . ' SECOND)
             ORDER BY joined_at, player_id'
        );
        $query->execute([$roomCode]);
        return $query->fetchAll(PDO::FETCH_ASSOC);
    }

    private function getOrCreatePlayer(string $playerCode, string $name): string
    {
        $query = $this->db->prepare(
            'SELECT player_id FROM players WHERE player_code = ? LIMIT 1 FOR UPDATE'
        );
        $query->execute([$playerCode]);
        $playerId = $query->fetchColumn();
        if (is_string($playerId)) {
            $this->db->prepare('UPDATE players SET name = ? WHERE player_id = ?')
                ->execute([$name, $playerId]);
            return $playerId;
        }

        $playerId = bin2hex(random_bytes(16));
        try {
            $this->db->prepare(
                'INSERT INTO players (player_id, player_code, name, total_score, games_played, best_streak)
                 VALUES (?, ?, ?, 0, 0, 0)'
            )->execute([$playerId, $playerCode, $name]);
        } catch (PDOException $error) {
            if ($error->getCode() !== '23000') {
                throw $error;
            }
            $query->execute([$playerCode]);
            $existingId = $query->fetchColumn();
            if (!is_string($existingId)) {
                throw $error;
            }
            $this->db->prepare('UPDATE players SET name = ? WHERE player_id = ?')
                ->execute([$name, $existingId]);
            return $existingId;
        }
        return $playerId;
    }

    private function ensurePlayerAvailable(string $playerId, ?string $roomCode): void
    {
        $query = $this->db->prepare(
            'SELECT rp.room_code,
                    (rp.last_seen_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ' .
                self::PLAYER_ACTIVE_SECONDS . ' SECOND)) AS connected,
                    (r.expires_at > UTC_TIMESTAMP()) AS room_active
             FROM room_players rp
             JOIN rooms r ON r.room_code = rp.room_code
             WHERE rp.player_id = ? LIMIT 1 FOR UPDATE'
        );
        $query->execute([$playerId]);
        $membership = $query->fetch(PDO::FETCH_ASSOC);
        if (!is_array($membership)) {
            return;
        }

        if ((bool) $membership['connected'] && (bool) $membership['room_active']) {
            if ($membership['room_code'] !== $roomCode) {
                if ($this->db->inTransaction()) {
                    $this->db->rollBack();
                }
                self::fail(
                    409,
                    'already_in_room',
                    'This player is already active in another room.'
                );
            }
            return;
        }

        $this->db->prepare('DELETE FROM room_players WHERE player_id = ?')
            ->execute([$playerId]);
    }

    private function bumpVersion(string $roomCode): void
    {
        $this->db->prepare('UPDATE rooms SET version = version + 1 WHERE room_code = ?')
            ->execute([$roomCode]);
    }

    private function scalar(string $sql, array $parameters): mixed
    {
        $query = $this->db->prepare($sql);
        $query->execute($parameters);
        return $query->fetchColumn();
    }

    private function cleanupExpiredRooms(): void
    {
        if (random_int(1, 20) === 1) {
            $this->db->exec('DELETE FROM rooms WHERE expires_at < UTC_TIMESTAMP()');
        }
    }

    private function newRoomCode(): string
    {
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        for ($attempt = 0; $attempt < 8; $attempt++) {
            $code = '';
            for ($index = 0; $index < 8; $index++) {
                $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $query = $this->db->prepare('SELECT 1 FROM rooms WHERE room_code = ?');
            $query->execute([$code]);
            if (!$query->fetchColumn()) {
                return $code;
            }
        }
        self::fail(503, 'room_unavailable', 'Could not allocate a room. Try again.');
    }

    private function validateName(mixed $value): string
    {
        if (!is_string($value)) {
            self::fail(422, 'invalid_name', 'Player name is required.');
        }
        $name = trim(strip_tags($value));
        if ($name === '' || mb_strlen($name, 'UTF-8') > 20) {
            self::fail(422, 'invalid_name', 'Player name must be 1 to 20 characters.');
        }
        return $name;
    }

    private function validateRoomCode(string $roomCode): void
    {
        if (!preg_match('/^[2-9A-HJ-NP-Z]{8}$/', $roomCode)) {
            self::fail(400, 'invalid_room_code', 'Room code is invalid.');
        }
    }

    private function nowMs(): int
    {
        return (int) floor(microtime(true) * 1000);
    }

    // ---------- Player / Friends ----------

    private function getMyProfile(array $headers): never
    {
        $player = $this->authenticatePlayer($headers);
        $query = $this->db->prepare(
            'SELECT player_id, player_code, name, total_score, games_played, best_streak
             FROM players WHERE player_id = ?'
        );
        $query->execute([$player['player_id']]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            self::fail(404, 'player_not_found', 'Player not found.');
        }
        self::respond(200, $row);
    }

    /** @param array<string, string> $headers */
    private function getPlayerByCode(string $code, array $headers): never
    {
        // Player lookup is used by friend forms and must not become a public
        // directory of names and scores.
        $this->authenticatePlayer($headers);
        if (!preg_match('/^RNG-[A-Z2-9]{6}$/', $code)) {
            self::fail(400, 'invalid_player_code', 'Invalid player code.');
        }
        $query = $this->db->prepare(
            'SELECT player_code, name, total_score, games_played, best_streak
             FROM players WHERE player_code = ?'
        );
        $query->execute([$code]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            self::fail(404, 'player_not_found', 'Player with this code not found.');
        }
        self::respond(200, $row);
    }

    private function listFriends(array $headers): never
    {
        $player = $this->authenticatePlayer($headers);
        $query = $this->db->prepare(
            'SELECT f.id, f.friend_id AS friendId, f.status, f.created_at,
                    p.player_code AS friendCode, p.name AS friendName
             FROM friends f
             JOIN players p ON p.player_id = f.friend_id
             WHERE f.player_id = ? AND f.status = "accepted"
             ORDER BY f.created_at DESC'
        );
        $query->execute([$player['player_id']]);
        self::respond(200, ['friends' => $query->fetchAll(PDO::FETCH_ASSOC)]);
    }

    private function addFriend(array $headers, array $data): never
    {
        $player = $this->authenticatePlayer($headers);
        $code = $data['code'] ?? null;
        if (!is_string($code) || !preg_match('/^RNG-[A-Z2-9]{6}$/', $code)) {
            self::fail(422, 'invalid_player_code', 'Player code is required (RNG-XXXXXX).');
        }
        if ($code === $this->getPlayerCode($player['player_id'])) {
            self::fail(422, 'self_add', 'You cannot add yourself.');
        }
        $query = $this->db->prepare(
            'SELECT player_id FROM players WHERE player_code = ?'
        );
        $query->execute([$code]);
        $friend = $query->fetch(PDO::FETCH_ASSOC);
        if (!$friend) {
            self::fail(404, 'player_not_found', 'Player with this code not found.');
        }
        if ($friend['player_id'] === $player['player_id']) {
            self::fail(422, 'self_add', 'You cannot add yourself.');
        }
        $id = bin2hex(random_bytes(16));
        try {
            $this->db->beginTransaction();
            $this->db->prepare(
                'INSERT INTO friends (id, player_id, friend_id, status)
                 VALUES (?, ?, ?, "pending")'
            )->execute([$id, $player['player_id'], $friend['player_id']]);
            $this->db->commit();
        } catch (\PDOException $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($e->getCode() === '23000') {
                self::fail(409, 'already_friends', 'Friend request already exists.');
            }
            throw $e;
        }
        self::respond(200, ['id' => $id, 'status' => 'pending']);
    }

    private function authenticatePlayer(array $headers): array
    {
        $token = $headers['authorization'] ?? '';
        if (!preg_match('/^Bearer ([a-f0-9]{64})$/i', $token, $matches)) {
            self::fail(401, 'unauthorized', 'Authentication required.');
        }
        $query = $this->db->prepare(
            'SELECT rp.player_id
             FROM room_players rp
             INNER JOIN rooms r ON r.room_code = rp.room_code
             WHERE rp.token_hash = ?
               AND rp.last_seen_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ' .
                self::PLAYER_ACTIVE_SECONDS . ' SECOND)
               AND r.expires_at > UTC_TIMESTAMP()
             LIMIT 1'
        );
        $query->execute([hash('sha256', $matches[1])]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            self::fail(401, 'unauthorized', 'Invalid token.');
        }
        return $row;
    }

    private function getPlayerCode(string $playerId): string
    {
        $query = $this->db->prepare(
            'SELECT player_code FROM players WHERE player_id = ?'
        );
        $query->execute([$playerId]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        return $row['player_code'] ?? '';
    }

    private static function respond(int $status, array $body): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        exit;
    }

    private static function fail(int $status, string $code, string $message): never
    {
        self::respond($status, ['error' => $code, 'message' => $message]);
    }
}
