-- =====================================================================
-- 기계공방 507 · 교사용 관리 기능 (schema.sql 다음에 적용)
--
-- 교사는 public.teachers 에 이메일이 있는 계정으로 로그인한 사람입니다.
-- 교사 계정을 늘리려면: insert into public.teachers values ('이메일');
-- 그다음 관리 페이지에서 그 이메일로 가입(처음 설정)하면 됩니다.
-- =====================================================================

create table if not exists public.teachers (
  email text primary key check (email = lower(email))
);
alter table public.teachers enable row level security;   -- 정책 없음: 직접 읽기·쓰기 불가

create or replace function public.is_teacher()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.teachers t where t.email = lower(auth.jwt() ->> 'email'));
$$;

-- 가입 제한: 학생용 가짜 주소와 교사 목록의 이메일만 계정을 만들 수 있습니다.
create or replace function public.restrict_signup()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.email ~ '^s[0-9]{4,6}@gear507\.example$'
     or exists (select 1 from public.teachers t where t.email = lower(new.email)) then
    return new;
  end if;
  raise exception '가입할 수 없는 주소입니다.';
end;
$$;

drop trigger if exists on_auth_restrict_signup on auth.users;
create trigger on_auth_restrict_signup
  before insert on auth.users
  for each row execute function public.restrict_signup();

-- 학생 목록과 요약
create or replace function public.admin_students()
returns table (user_id uuid, student_id text, name text, created_at timestamptz,
               total bigint, cleared bigint, stars bigint, last_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_teacher() then raise exception '교사 계정만 볼 수 있습니다.'; end if;
  return query
    select p.id, p.student_id, p.name, p.created_at,
           coalesce(sum(r.score), 0)::bigint, count(r.level_id)::bigint,
           coalesce(sum(r.stars), 0)::bigint, max(r.updated_at)
      from public.profiles p
      left join public.results r on r.user_id = p.id
     group by p.id
     order by p.student_id;
end;
$$;

-- 한 학생의 레벨별 기록
create or replace function public.admin_results(p_user uuid)
returns table (level_id int, score int, stars int, attempts int, hints_used int, time_sec int, updated_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_teacher() then raise exception '교사 계정만 볼 수 있습니다.'; end if;
  return query
    select r.level_id, r.score, r.stars, r.attempts, r.hints_used, r.time_sec, r.updated_at
      from public.results r where r.user_id = p_user order by r.level_id;
end;
$$;

-- 레벨별 통계 (테스트 계정 999xx 제외)
create or replace function public.admin_level_stats()
returns table (level_id int, cleared bigint, avg_attempts numeric, avg_hints numeric, avg_time numeric, avg_score numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_teacher() then raise exception '교사 계정만 볼 수 있습니다.'; end if;
  return query
    select r.level_id, count(*)::bigint, round(avg(r.attempts), 2), round(avg(r.hints_used), 2),
           round(avg(r.time_sec), 0), round(avg(r.score), 0)
      from public.results r join public.profiles p on p.id = r.user_id
     where p.student_id !~ '^999'
     group by r.level_id order by r.level_id;
end;
$$;

-- 학생 비밀번호 다시 정하기 (학생 계정만)
create or replace function public.admin_reset_password(p_user uuid, p_password text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_teacher() then raise exception '교사 계정만 할 수 있습니다.'; end if;
  if char_length(p_password) < 6 then raise exception '비밀번호는 6자 이상이어야 합니다.'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then raise exception '학생 계정이 아닙니다.'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user;
end;
$$;

-- 학생 계정 삭제 (기록도 함께 삭제)
create or replace function public.admin_delete_student(p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_teacher() then raise exception '교사 계정만 할 수 있습니다.'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then raise exception '학생 계정이 아닙니다.'; end if;
  delete from auth.users where id = p_user;
end;
$$;

revoke all on function public.is_teacher(), public.restrict_signup(), public.admin_students(), public.admin_results(uuid),
  public.admin_level_stats(), public.admin_reset_password(uuid, text), public.admin_delete_student(uuid) from public, anon;
grant execute on function public.is_teacher(), public.admin_students(), public.admin_results(uuid),
  public.admin_level_stats(), public.admin_reset_password(uuid, text), public.admin_delete_student(uuid) to authenticated;
