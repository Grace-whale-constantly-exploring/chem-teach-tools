-- 从「题库直接答题」升级为「任务驱动」。
-- 在 Supabase SQL Editor 里执行一次。

create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references classes(code) on delete cascade,
  title text not null,
  type text not null default 'practice' check (type in ('practice', 'paper', 'challenge')),
  time_limit_minutes int not null default 3,
  deadline timestamptz,
  created_at timestamptz not null default now()
);

alter table questions add column if not exists assignment_id uuid references assignments(id) on delete cascade;
alter table progress add column if not exists assignment_id uuid references assignments(id) on delete cascade;

-- progress 原来按班级+姓名唯一，现在按任务+姓名唯一。
alter table progress drop constraint if exists progress_class_code_name_key;
alter table progress add constraint progress_assignment_name_key unique (assignment_id, name);

alter table assignments disable row level security;
