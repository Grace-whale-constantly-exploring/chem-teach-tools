-- 选择题选项
alter table questions add column if not exists options jsonb;

alter table questions disable row level security;
grant all on all tables in schema public to anon, authenticated;
