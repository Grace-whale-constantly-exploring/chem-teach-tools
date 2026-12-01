-- 题目图片（图标记 → base64 数据）与表格（表标记 → HTML）
alter table questions add column if not exists images jsonb;
alter table questions add column if not exists tables jsonb;

alter table questions disable row level security;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
