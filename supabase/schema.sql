-- ChemQuest MVP schema
-- 在 Supabase SQL Editor 里整段执行一次。

create table if not exists classes (
  code text primary key,
  name text not null,
  password text not null,
  created_at timestamptz not null default now()
);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references classes(code) on delete cascade,
  knowledge_point text not null,
  difficulty int not null check (difficulty between 1 and 3),
  type text not null check (type in ('fill', 'judge')),
  content text not null,
  answers jsonb not null,
  explanation text,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  class_code text primary key references classes(code) on delete cascade,
  level_count int not null default 3,
  questions_per_level int not null default 3,
  time_limit int not null default 180,
  updated_at timestamptz not null default now()
);

create table if not exists progress (
  id uuid primary key default gen_random_uuid(),
  class_code text not null references classes(code) on delete cascade,
  name text not null,
  current_level int not null default 1,
  completed_levels jsonb not null default '[]'::jsonb,
  last_active_at timestamptz not null default now(),
  unique (class_code, name)
);

-- MVP 简化：开放 anon 读写。
-- 注意：上生产前应改为 RLS policy，至少限制写操作。
alter table classes disable row level security;
alter table questions disable row level security;
alter table tasks disable row level security;
alter table progress disable row level security;
