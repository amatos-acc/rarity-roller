-- Stage 1 of accounts: players and every roll they make.

-- A player's account. username is shown as typed ("Alex"); username_key is the same name in
-- lower case ("alex"), so "Alex" and "alex" can't both sign up. The password is stored only
-- as a BCrypt hash, never as text.
create table player (
    id            bigint generated always as identity primary key,
    username      varchar(20)  not null,
    username_key  varchar(20)  not null unique,
    password_hash varchar(100) not null,
    created_at    timestamp with time zone not null
);

-- One row per roll, saved by the server the moment it makes the roll, so nobody can add a
-- roll the server didn't make. hundredths is the roll itself (-1,234.56 is -123456);
-- points_hundredths and tier are what it scored when it was rolled.
create table saved_roll (
    id                bigint generated always as identity primary key,
    player_id         bigint      not null references player (id) on delete cascade,
    hundredths        bigint      not null,
    points_hundredths bigint      not null,
    tier              varchar(20) not null,
    pvp               boolean     not null,
    rolled_at         timestamp with time zone not null
);

-- A player's history, newest first.
create index saved_roll_by_player on saved_roll (player_id, rolled_at desc);
-- The global leaderboard: the highest scores first.
create index saved_roll_by_points on saved_roll (points_hundredths desc);
