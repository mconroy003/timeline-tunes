-- Player screens now show a live "recent activity" feed (docs/feedback/feedback_001.md
-- item 12), sourced from round_history — that table was never added to the
-- realtime publication in 0001 since nothing consumed it live before now.
alter publication supabase_realtime add table public.round_history;
