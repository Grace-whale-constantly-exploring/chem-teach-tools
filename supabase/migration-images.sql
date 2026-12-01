-- 题目图片（图标记 → base64 数据）
alter table questions add column if not exists images jsonb;

alter table questions disable row level security;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
