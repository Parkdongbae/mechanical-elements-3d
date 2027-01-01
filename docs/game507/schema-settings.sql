-- =====================================================================
-- 기계공방 507 · 게임 설정 (schema.sql, schema-admin.sql 다음에 적용)
--
-- 교사가 관리 페이지의 "게임 설정" 탭에서 바꾸고, 학생 게임이 읽는 한 줄짜리 표입니다.
--   levels : 학생에게 보일 레벨 번호 목록. null 이면 100개 전부
--   mode   : '2d' = 2D만, '3d' = 3D만, '2d3d' = 2D로 풀고 3D로 보기(3D는 감상만)
-- =====================================================================

create table if not exists public.game_settings (
  id         int primary key default 1 check (id = 1),
  levels     int[],
  mode       text not null default '2d3d' check (mode in ('2d', '3d', '2d3d')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.game_settings (id) values (1) on conflict (id) do nothing;

alter table public.game_settings enable row level security;

drop policy if exists game_settings_read on public.game_settings;
create policy game_settings_read on public.game_settings
  for select to anon, authenticated using (true);

drop policy if exists game_settings_write on public.game_settings;
create policy game_settings_write on public.game_settings
  for update to authenticated
  using (public.is_teacher())
  with check (public.is_teacher() and id = 1);

-- 권한을 필요한 만큼만 남깁니다(행 단위 보호는 위의 정책이 맡습니다).
revoke all on public.game_settings from anon, authenticated;
grant select on public.game_settings to anon, authenticated;
grant update (levels, mode, updated_at, updated_by) on public.game_settings to authenticated;
