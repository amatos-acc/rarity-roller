-- Stage 3 of accounts: progress lives on the server.

-- Every category a player has found: the first number that found it, when, and how many
-- rolls have matched it since. It could be worked out from saved_roll each time, but that
-- means checking every category against every roll; this table keeps it ready.
create table collected_category (
    id               bigint generated always as identity primary key,
    player_id        bigint      not null references player (id) on delete cascade,
    category_id      varchar(80) not null,
    first_hundredths bigint      not null,
    first_at         timestamp with time zone not null,
    times            bigint      not null,
    unique (player_id, category_id)
);

-- Small facts about the whole app. The first one: a fingerprint of the scoring rules
-- (categories, odds and tier cutoffs), so the server knows when to score old rolls again.
-- (Not "name" and "value": value is a reserved word in some databases.)
create table app_setting (
    setting_name  varchar(60)  primary key,
    setting_value varchar(200) not null
);

-- A player's best rolls (records and Hall of Fame) without reading all of them.
create index saved_roll_by_player_points on saved_roll (player_id, points_hundredths desc);
