-- DAVRA 1.0 database schema. Supabase SQL Editor'da to'liq ishga tushiring.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text,
 created_at timestamptz not null default now()
);
create table if not exists public.quizzes (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique references public.profiles(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 32),
 slug text not null unique,
 questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions)=10),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.submissions (
 id uuid primary key default gen_random_uuid(),
 quiz_id uuid not null references public.quizzes(id) on delete cascade,
 friend_name text not null check (char_length(friend_name) between 1 and 32),
 score int not null check (score between 0 and 10),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.quizzes enable row level security;
alter table public.submissions enable row level security;
drop policy if exists "profile owner read" on public.profiles;
create policy "profile owner read" on public.profiles for select to authenticated using (auth.uid()=id);
drop policy if exists "profile owner insert" on public.profiles;
create policy "profile owner insert" on public.profiles for insert to authenticated with check (auth.uid()=id);
drop policy if exists "profile owner update" on public.profiles;
create policy "profile owner update" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
drop policy if exists "quiz owner all" on public.quizzes;
create policy "quiz owner all" on public.quizzes for all to authenticated using (auth.uid()=owner_id) with check (auth.uid()=owner_id);
-- Public view exposes only question text, never the correct answers.
create or replace view public.public_quizzes as
select id, slug, display_name,
 (select jsonb_agg(jsonb_build_object('question', q->>'question') order by ord)
  from jsonb_array_elements(questions) with ordinality as t(q,ord)) as questions
from public.quizzes;
grant select on public.public_quizzes to anon, authenticated;
-- Submissions are inserted through a secured RPC so clients cannot submit arbitrary scores.
create or replace function public.submit_davra_result(p_slug text,p_friend_name text,p_answers text[])
returns integer language plpgsql security definer set search_path=public as $$
declare q public.quizzes%rowtype; item jsonb; idx integer:=0; result_score integer:=0;
begin
 if char_length(trim(p_friend_name)) not between 1 and 32 or array_length(p_answers,1)<>10 then
  raise exception 'Invalid submission';
 end if;
 select * into q from public.quizzes where slug=p_slug;
 if not found then raise exception 'Quiz not found'; end if;
 for item in select value from jsonb_array_elements(q.questions) loop
  idx:=idx+1;
  if lower(regexp_replace(trim(coalesce(p_answers[idx],'')),'\s+',' ','g'))=
     lower(regexp_replace(trim(item->>'answer'),'\s+',' ','g')) then result_score:=result_score+1; end if;
 end loop;
 insert into public.submissions(quiz_id,friend_name,score) values(q.id,trim(p_friend_name),result_score);
 return result_score;
end; $$;
revoke all on function public.submit_davra_result(text,text,text[]) from public;
grant execute on function public.submit_davra_result(text,text,text[]) to anon,authenticated;
-- Only quiz owner can see individual submissions.
drop policy if exists "quiz owner reads submissions" on public.submissions;
create policy "quiz owner reads submissions" on public.submissions for select to authenticated
using (exists(select 1 from public.quizzes q where q.id=quiz_id and q.owner_id=auth.uid()));
-- No direct public insert; submissions must use RPC.
drop policy if exists "no direct submissions" on public.submissions;
create policy "no direct submissions" on public.submissions for insert to anon,authenticated with check (false);
