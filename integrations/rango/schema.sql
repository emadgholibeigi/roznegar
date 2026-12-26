CREATE TABLE IF NOT EXISTS players (
    player_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_code CHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name VARCHAR(20) NOT NULL,
    total_score INT UNSIGNED NOT NULL DEFAULT 0,
    games_played INT UNSIGNED NOT NULL DEFAULT 0,
    best_streak INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id),
    UNIQUE KEY idx_player_code (player_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS friends (
    id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    friend_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    status ENUM('pending','accepted','rejected','blocked') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY idx_player_friend (player_id, friend_id),
    KEY idx_friends_player (player_id),
    KEY idx_friends_friend (friend_id)
) ENGINE=InnoDB;

CREATE TABLE rooms (
    room_code CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    host_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    phase ENUM('lobby', 'reveal', 'guess', 'results') NOT NULL DEFAULT 'lobby',
    round_number TINYINT UNSIGNED NOT NULL DEFAULT 0,
    target_hex CHAR(6) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
    reveal_until_ms BIGINT UNSIGNED NOT NULL DEFAULT 0,
    guess_started_ms BIGINT UNSIGNED NOT NULL DEFAULT 0,
    guess_until_ms BIGINT UNSIGNED NOT NULL DEFAULT 0,
    version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    PRIMARY KEY (room_code),
    KEY idx_rooms_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE room_players (
    player_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    room_code CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name VARCHAR(20) NOT NULL,
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id),
    UNIQUE KEY idx_player_token (token_hash),
    KEY idx_players_room_seen (room_code, last_seen_at),
    CONSTRAINT fk_players_room FOREIGN KEY (room_code)
        REFERENCES rooms (room_code) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE room_submissions (
    room_code CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_hex CHAR(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    score TINYINT UNSIGNED NOT NULL,
    elapsed_ms MEDIUMINT UNSIGNED NOT NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (room_code, player_id),
    CONSTRAINT fk_submissions_room FOREIGN KEY (room_code)
        REFERENCES rooms (room_code) ON DELETE CASCADE,
    CONSTRAINT fk_submissions_player FOREIGN KEY (player_id)
        REFERENCES room_players (player_id) ON DELETE CASCADE
) ENGINE=InnoDB;
