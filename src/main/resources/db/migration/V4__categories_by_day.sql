-- Stage 4 of accounts: which categories each player's rolls matched on each day, so the
-- leaderboard's "Top collectors" can count every category found this week or today, not only
-- first finds. found_on is the date in the leaderboard's time zone (app.leaderboard.zone);
-- first_at is the first roll that day that matched it ("day" itself is a reserved word in
-- some databases, hence found_on). The Rescorer fills this table from
-- the saved rolls when it is new, and rebuilds it whenever the rules or the time zone change.
create table found_category_day (
    id          bigint generated always as identity primary key,
    player_id   bigint      not null references player (id) on delete cascade,
    found_on    date        not null,
    category_id varchar(80) not null,
    first_at    timestamp with time zone not null,
    unique (player_id, found_on, category_id)
);

create index found_category_day_by_day on found_category_day (found_on);
