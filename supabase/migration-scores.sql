-- 分数体系：题目分值、答案得分、任务过关线
alter table questions add column if not exists points numeric not null default 3;
alter table answers add column if not exists score numeric not null default 0;
alter table assignments add column if not exists pass_score numeric not null default 60;

alter table questions disable row level security;
alter table answers disable row level security;
alter table assignments disable row level security;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
