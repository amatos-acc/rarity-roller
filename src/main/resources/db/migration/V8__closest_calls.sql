-- Closest calls: each saved roll remembers its rarest near miss (a category it missed by one
-- digit), so the History tab can find a player's closest call ever without working out the
-- near misses of every roll. Rolls saved before this get filled in by the Rescorer at startup.

-- How rare (1 in this many rolls) the rarest category this roll missed by one digit is, or
-- null if it had no near miss.
alter table saved_roll add column closest_one_in double precision;
-- How many near misses the roll's card listed (0 to 3), for "near misses in the last 7 days".
alter table saved_roll add column near_misses integer not null default 0;

create index saved_roll_by_player_closest on saved_roll (player_id, closest_one_in);
