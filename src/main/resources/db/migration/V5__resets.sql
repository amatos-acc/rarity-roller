-- Resets: a player can start their history or their collection over. Nothing is deleted from
-- saved_roll, so the leaderboard keeps every roll; these say from when their own tabs count.
alter table player add column history_reset_at timestamp with time zone;
alter table player add column collection_reset_at timestamp with time zone;
