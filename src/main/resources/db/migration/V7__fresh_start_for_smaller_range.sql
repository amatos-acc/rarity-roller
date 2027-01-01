-- The range shrank from ±5,000,000.00 to ±2,000,000.00 (2026-12-31), and the categories and tiers
-- changed with it. Like the last range change, everyone starts over: every saved roll and collected
-- category is cleared. Accounts, passwords and trusted browsers stay.
delete from collected_category;
delete from saved_roll;
update player set history_reset_at = null, collection_reset_at = null;
