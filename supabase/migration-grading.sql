-- 人工批改标记
alter table answers add column if not exists graded boolean not null default false;

alter table answers disable row level security;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
