-- 学生名单 + 答题明细（统计/错题档案用）
-- 在 Supabase SQL Editor 里执行一次。

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references classes(code) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (class_code, name)
);

create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references classes(code) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  student_name text not null,
  question_id uuid not null references questions(id) on delete cascade,
  input text,
  correct boolean not null,
  created_at timestamptz not null default now()
);

alter table students disable row level security;
alter table answers disable row level security;

grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
