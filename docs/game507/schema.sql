-- =====================================================================
-- 기계공방 507 · Supabase 데이터베이스 설정
--
-- [적용 방법]
--  1) https://supabase.com 에서 무료 프로젝트를 만듭니다.
--  2) 왼쪽 메뉴 SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--  3) Authentication → Sign In / Providers → Email 에서
--     "Confirm email"(이메일 확인)을 반드시 끕니다.
--     학생 계정은 s{학번}@gear507.example 형태의 가짜 주소라서 확인 메일을 받을 수 없습니다.
--  4) Project Settings → API 의 Project URL 과 anon public 키를 public/game507/js/config.js 에 넣습니다.
--     (service_role 키는 절대 넣지 마세요.)
--  5) 테스트 계정(99901 테스트학생 / 99902 테스트교사 / 99903 전체열기, 비밀번호 test1234)은
--     SQL 로 만들지 않고, 게임의 회원가입 화면에서 직접 만들면 됩니다.
--     학번이 999 로 시작하는 계정은 랭킹에서 본인에게만 보입니다.
--
-- 비밀번호를 잊은 학생은 Authentication → Users 에서 해당 계정을 삭제한 뒤
-- 다시 가입하게 합니다. (삭제하면 점수도 함께 지워집니다.)
-- =====================================================================

-- 학생 정보
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  student_id  text not null unique check (student_id ~ '^[0-9]{4,6}$'),
  name        text not null check (char_length(name) between 1 and 20),
  created_at  timestamptz not null default now()
);

-- 레벨별 최고 기록
create table if not exists public.results (
  user_id     uuid not null references auth.users (id) on delete cascade,
  level_id    int  not null check (level_id between 1 and 100),
  score       int  not null check (score between 0 and 1000),
  stars       int  not null check (stars between 1 and 3),
  attempts    int  not null default 1 check (attempts >= 1),
  hints_used  int  not null default 0 check (hints_used >= 0),
  time_sec    int  not null default 0 check (time_sec >= 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, level_id)
);

-- 가입하면 profiles 행을 자동으로 만듭니다.
-- 학번은 이메일 주소에서 가져오므로 다른 학생의 학번을 가로챌 수 없습니다.
create or replace function public.handle_new_student()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.email ~ '^s[0-9]{4,6}@' then
    insert into public.profiles (id, student_id, name)
    values (new.id,
            substring(new.email from '^s([0-9]+)@'),
            trim(new.raw_user_meta_data ->> 'name'));
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_student_created on auth.users;
create trigger on_auth_student_created
  after insert on auth.users
  for each row execute function public.handle_new_student();

-- 행 수준 보안(RLS): 학생은 자기 데이터만 읽고 쓸 수 있습니다.
alter table public.profiles enable row level security;
alter table public.results  enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "results_select_own" on public.results;
create policy "results_select_own" on public.results
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "results_insert_own" on public.results;
create policy "results_insert_own" on public.results
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "results_update_own" on public.results;
create policy "results_update_own" on public.results
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 랭킹: 로그인한 사용자만 호출 가능. 다른 학생의 학번은 서버에서 가려서 보냅니다.
create or replace function public.ranking(p_limit int default 20)
returns table (student_id text, name text, total bigint)
language sql stable security definer set search_path = public
as $$
  select case when p.id = auth.uid() then p.student_id
              else left(p.student_id, 1) || '**' || substr(p.student_id, 4) end,
         p.name,
         sum(r.score)::bigint
    from public.profiles p
    join public.results r on r.user_id = p.id
   where p.student_id !~ '^999' or p.id = auth.uid()   -- 테스트 계정(999xx)은 본인에게만 보입니다
   group by p.id
   order by 3 desc, p.student_id
   limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function public.ranking(int) from public, anon;
grant execute on function public.ranking(int) to authenticated;

-- 참고: 점수는 학생의 브라우저에서 계산해 저장합니다. 개발자 도구를 잘 아는 학생은
-- 자기 점수를 바꿀 수 있으므로, 성적에 반영하려면 별도의 확인이 필요합니다.

-- 주기적 접속용: 로그인 없이 호출해도 되는 가장 작은 함수.
-- .github/workflows/supabase-keepalive.yml 이 주 2회 호출해 무료 프로젝트의 일시 중지를 막습니다.
create or replace function public.ping()
returns int
language sql stable set search_path = ''
as $$ select 1 $$;

grant execute on function public.ping() to anon, authenticated;
