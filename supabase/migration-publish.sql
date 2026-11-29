-- 任务状态：草稿 / 已发布
-- 在 Supabase SQL Editor 里执行一次。

alter table assignments
  add column if not exists status text not null default 'draft'
  check (status in ('draft', 'published'));

-- 已有的任务默认是草稿；如果你想把之前测试的任务直接放出来，可以手动改：
-- update assignments set status = 'published' where status = 'draft';
