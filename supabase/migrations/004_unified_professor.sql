begin;
create extension if not exists pgcrypto;
create table if not exists public.att_settings(id boolean primary key default true check(id),data jsonb not null);
create table if not exists public.att_directory(
 id text primary key,name text not null,email text not null unique,rc text not null,
 roles text[] not null check(roles <@ array['team','professor']::text[] and cardinality(roles)>0),
 test boolean not null default false,metadata jsonb not null default '{}'
);
alter table public.att_directory add column if not exists metadata jsonb not null default '{}';
create unique index if not exists att_directory_email_lower on public.att_directory(lower(email));
create table if not exists public.att_profiles(
 id uuid primary key references auth.users(id) on delete restrict,name text not null default '',
 email text not null,email_verified boolean not null default false,roles text[] not null default array['student']::text[],
 data jsonb not null default '{}',archives text[] not null default '{}',
 account_status text not null default '활성',student_number text,directory_id text references public.att_directory(id)
);
alter table public.att_profiles add column if not exists account_status text not null default '활성';
alter table public.att_profiles add column if not exists student_number text;
alter table public.att_profiles add column if not exists directory_id text references public.att_directory(id);
create unique index if not exists att_student_number_unique on public.att_profiles(student_number) where student_number is not null;
create unique index if not exists att_profile_directory_unique on public.att_profiles(directory_id) where directory_id is not null;
create table if not exists public.att_courses(id text primary key,professor_id uuid references public.att_profiles(id),data jsonb not null);
create unique index if not exists att_course_section_unique on public.att_courses((data->>'year'),(data->>'semester'),upper(trim(data->>'code')),(data->>'section'));
create table if not exists public.att_rc(id text primary key,data jsonb not null);
create table if not exists public.att_majors(id text primary key,data jsonb not null);
create table if not exists public.att_requests(
 id uuid primary key,student_id uuid not null references public.att_profiles(id),team_id uuid not null references public.att_profiles(id),
 revision int not null,document jsonb not null,updated_at timestamptz not null default now()
);
create table if not exists public.att_events(
 id uuid primary key default gen_random_uuid(),at timestamptz not null default now(),
 actor_id uuid references public.att_profiles(id),request_id uuid,action text not null,description text not null default ''
);
create table if not exists public.att_outbox(
 id uuid primary key default gen_random_uuid(),at timestamptz not null default now(),
 request_id uuid references public.att_requests(id),revision int not null default 0,target uuid not null references public.att_profiles(id),
 target_role text not null,kind text not null,status text not null default '대기',attempts int not null default 0,
 available_at timestamptz not null default now(),locked_at timestamptz,last_error text,
 unique(request_id,revision,target,target_role,kind)
);
alter table public.att_outbox alter column request_id drop not null;
create table if not exists public.att_registrations(
 id uuid primary key default gen_random_uuid(),professor_id uuid not null references public.att_profiles(id),
 course_id text not null,type text not null,data jsonb not null,status text not null default '검증 대기',
 rejection_reason text,at timestamptz not null default now(),verified_at timestamptz,verified_by uuid
);
create unique index if not exists att_pending_registration_unique on public.att_registrations(professor_id,course_id) where status='검증 대기';
create table if not exists public.att_profile_changes(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.att_profiles(id),
 student_number text not null,status text not null default '검증 대기',at timestamptz not null default now()
);
create table if not exists public.att_challenges(
 id uuid primary key default gen_random_uuid(),email text not null,kind text not null,professor_id text,actor_id uuid,
 code_hash text not null,attempts int not null default 0,expires_at timestamptz not null,created_at timestamptz not null default now(),
 verified_at timestamptz,consumed_at timestamptz
);
create index if not exists att_challenge_email_time on public.att_challenges(email,created_at desc);
do $$
declare t text;
begin
 foreach t in array array['att_settings','att_directory','att_profiles','att_courses','att_rc','att_majors','att_requests','att_events','att_outbox','att_registrations','att_profile_changes','att_challenges'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

create or replace function public.att_handle_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare p att_directory;e jsonb;
begin
 if tg_op='INSERT' then
  if coalesce(new.raw_app_meta_data->>'attendance_verified','')<>'true' then raise exception '서비스의 인증번호 회원가입을 이용하세요.';end if;
  if new.raw_app_meta_data->>'attendance_kind'='professor' then
   select * into p from att_directory where id=new.raw_app_meta_data->>'directory_id' and lower(email)=lower(new.email);
   if not found then raise exception '등록된 교수 정보가 없습니다.';end if;
   insert into att_profiles(id,name,email,email_verified,roles,data,account_status,directory_id)
   values(new.id,p.name,new.email,true,p.roles,p.metadata||jsonb_build_object('rc',p.rc,'profileCompleted',true),'관리자 승인 대기',p.id);
  else
   e:=new.raw_app_meta_data->'attendance_enrollment';
   if lower(split_part(new.email,'@',2))<>'handong.ac.kr' then raise exception '학교 이메일만 허용합니다.';end if;
   if coalesce(e->>'studentNumber','')!~'^[0-9]{6,12}$' or trim(coalesce(e->>'department',''))='' or coalesce(e->>'enrolledSemesters','')!~'^(10|[1-9])$' then raise exception '학생 가입 정보를 확인하세요.';end if;
   insert into att_profiles(id,name,email,email_verified,roles,student_number,data,account_status)
   values(new.id,'',new.email,true,array['student'],e->>'studentNumber',
    e||jsonb_build_object('profileCompleted',false,'firstMajorId','undecided','secondMajorId','none','major1','전공 미정','major2','해당 없음','createdAt',now()),'활성');
  end if;
 else update att_profiles set email=new.email,email_verified=new.email_confirmed_at is not null where id=new.id;
 end if;
 return new;
end $$;
drop trigger if exists att_auth_user on auth.users;
create trigger att_auth_user after insert or update of email,email_confirmed_at on auth.users for each row execute function public.att_handle_user();

create or replace function public.att_begin_challenge(p_id uuid,p_email text,p_kind text,p_professor text,p_actor uuid,p_hash text)
returns void language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(lower(p_email),0));
 if exists(select 1 from att_challenges where email=lower(p_email) and created_at>now()-interval '60 seconds') then raise exception '재발송은 60초 후 가능합니다.';end if;
 if (select count(*) from att_challenges where email=lower(p_email) and created_at>now()-interval '1 hour')>=10 then raise exception '한 시간 후 다시 시도하세요.';end if;
 update att_challenges set consumed_at=now() where email=lower(p_email) and consumed_at is null;
 insert into att_challenges(id,email,kind,professor_id,actor_id,code_hash,expires_at) values(p_id,lower(p_email),p_kind,p_professor,p_actor,p_hash,now()+interval '5 minutes');
end $$;
create or replace function public.att_check_challenge(p_id uuid,p_hash text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c att_challenges;
begin
 select * into c from att_challenges where id=p_id for update;
 if not found or c.consumed_at is not null then return '{"ok":false,"message":"유효한 인증 요청이 아닙니다."}';end if;
 if c.expires_at<=now() then return '{"ok":false,"message":"인증번호가 만료되었습니다."}';end if;
 if c.attempts>=5 then return '{"ok":false,"message":"입력 횟수를 초과했습니다."}';end if;
 if c.verified_at is not null then return '{"ok":true}';end if;
 update att_challenges set attempts=attempts+1 where id=p_id;
 if c.code_hash<>p_hash then return '{"ok":false,"message":"인증번호가 일치하지 않습니다."}';end if;
 update att_challenges set verified_at=now() where id=p_id;return '{"ok":true}';
end $$;
create or replace function public.att_consume_challenge(p_id uuid,p_kind text,p_actor uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c att_challenges;
begin
 select * into c from att_challenges where id=p_id for update;
 if not found or c.consumed_at is not null or c.verified_at is null or c.expires_at<=now()
 or (p_kind='register' and c.kind not in ('student','professor'))
 or (p_kind='emailChange' and (c.kind<>'emailChange' or c.actor_id is distinct from p_actor)) then raise exception '이메일 인증을 다시 완료하세요.';end if;
 update att_challenges set consumed_at=now() where id=p_id;return to_jsonb(c);
end $$;
create or replace function public.att_can_read(d jsonb,u uuid)
returns boolean language sql stable security definer set search_path=public as $$
select exists(select 1 from att_profiles p where p.id=u and p.email_verified and p.account_status='활성' and (
 'admin'=any(p.roles) or d->>'studentId'=p.id::text
 or 'team'=any(p.roles) and d#>>'{teamReview,professorId}'=p.id::text
 or 'professor'=any(p.roles) and d#>>'{teamReview,status}'='승인 완료' and exists(select 1 from jsonb_array_elements(d->'reviews') v where v->>'professorId'=p.id::text)));
$$;
create or replace function public.att_reference(d jsonb,k text)
returns boolean language sql immutable as $$
select coalesce(d#>>'{manual,key}'=k,false) or coalesce(d#>>'{artifacts,original,key}'=k,false) or coalesce(d#>>'{artifacts,signed,key}'=k,false)
 or exists(select 1 from jsonb_array_elements(coalesce(d->'evidence','[]')) f where f->>'key'=k)
 or exists(select 1 from jsonb_array_elements(coalesce(d->'history','[]')) h where h#>>'{manual,key}'=k or h#>>'{artifacts,original,key}'=k or h#>>'{artifacts,signed,key}'=k or exists(select 1 from jsonb_array_elements(coalesce(h->'evidence','[]')) f where f->>'key'=k));
$$;
create or replace function public.att_file_visible(k text)
returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from att_requests where att_reference(document,k) and att_can_read(document,auth.uid()));$$;
create or replace function public.att_file_referenced(k text)
returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from att_requests where att_reference(document,k));$$;
create or replace function public.att_can_upload()
returns boolean language sql stable security definer set search_path=public as $$
select exists(select 1 from att_profiles where id=auth.uid() and email_verified and account_status='활성' and 'student'=any(roles) and coalesce((data->>'profileCompleted')::boolean,false));
$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('evidence','evidence',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists evidence_insert on storage.objects;
drop policy if exists evidence_read on storage.objects;
drop policy if exists evidence_delete_unsubmitted on storage.objects;
drop policy if exists att_upload on storage.objects;
drop policy if exists att_read on storage.objects;
drop policy if exists att_delete on storage.objects;
create policy att_upload on storage.objects for insert to authenticated with check(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text and (storage.foldername(name))[2] in ('manual','evidence') and att_can_upload());
create policy att_read on storage.objects for select to authenticated using(bucket_id='evidence' and (att_file_visible(name) or ((storage.foldername(name))[1]=auth.uid()::text and (storage.foldername(name))[2] in ('manual','evidence') and not att_file_referenced(name))));
create policy att_delete on storage.objects for delete to authenticated using(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text and (storage.foldername(name))[2] in ('manual','evidence') and not att_file_referenced(name));

create or replace function public.att_commit_v3(p_actor uuid,p_action text,p_args jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare p att_profiles;r att_requests;d jsonb;v jsonb;views jsonb:='[]';decision text;target uuid;
begin
 select * into p from att_profiles where id=p_actor and email_verified and account_status='활성';
 if not found then raise exception '활성 계정이 필요합니다.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_args->>'id',0));
 select * into r from att_requests where id=(p_args->>'id')::uuid for update;
 if p_action='submit' then
  if not 'student'=any(p.roles) or not coalesce((p.data->>'profileCompleted')::boolean,false) then raise exception '기본 정보를 완료하세요.';end if;
  if r.id is not null and (r.student_id<>p.id or r.revision<>(p_args->>'revision')::int-1 or r.team_id::text<>p_args#>>'{teamReview,professorId}' or coalesce((r.document->>'withdrawn')::boolean,false)
   or not (r.document#>>'{teamReview,status}' in ('검토 중','보완 요청') or exists(select 1 from jsonb_array_elements(r.document->'reviews') x where x->>'status'='보완 요청'))) then raise exception '수정할 수 없는 신청입니다.';end if;
  if r.id is null and (p_args->>'revision')::int<>1 then raise exception '제출 차수를 확인하세요.';end if;
  d:=p_args-'studentSignature';
  insert into att_requests(id,student_id,team_id,revision,document) values((d->>'id')::uuid,p.id,(d#>>'{teamReview,professorId}')::uuid,(d->>'revision')::int,d)
  on conflict(id) do update set document=excluded.document,revision=excluded.revision,updated_at=now();
  update att_outbox set status='이전 제출본 · 종료' where request_id=(d->>'id')::uuid and status in ('대기','재시도');
  insert into att_outbox(request_id,revision,target,target_role,kind) values((d->>'id')::uuid,(d->>'revision')::int,(d#>>'{teamReview,professorId}')::uuid,'team','팀교수 서명 승인 요청') on conflict do nothing;
 else
  if r.id is null or r.revision<>(p_args->>'revision')::int or coalesce((r.document->>'withdrawn')::boolean,false) then raise exception '신청 상태가 변경되었습니다.';end if;
  d:=r.document;decision:=p_args->>'decision';
  if p_action='team' then
   if r.team_id<>p.id or not 'team'=any(p.roles) or d#>>'{teamReview,status}'<>'검토 중' then raise exception '담당 팀교수 검토 대상이 아닙니다.';end if;
   if decision not in ('승인 완료','보완 요청','반려') then raise exception '결과를 확인하세요.';end if;
   if decision='승인 완료' and (p_args#>>'{signed,key}' is null or coalesce(p_args->>'signature','')='') then raise exception '팀교수 서명이 필요합니다.';end if;
   if decision<>'승인 완료' and trim(coalesce(p_args->>'feedback',''))='' then raise exception '검토 의견이 필요합니다.';end if;
   d:=jsonb_set(d,'{teamReview}',d->'teamReview'||jsonb_build_object('status',decision,'feedback',p_args->>'feedback','signature',p_args->>'signature','signerName',p.name,'rc',p.data->>'rc','approvedAt',case when decision='승인 완료' then now() else null end));
   if decision='승인 완료' then d:=jsonb_set(d,'{artifacts,signed}',p_args->'signed');end if;
   for v in select value from jsonb_array_elements(d->'reviews') loop views:=views||jsonb_build_array(v||jsonb_build_object('status',case when decision='승인 완료' then '검토 중' else '전달 대기' end));end loop;
   d:=jsonb_set(d,'{reviews}',views);
   if decision='승인 완료' then
    for target in select distinct (x->>'professorId')::uuid from jsonb_array_elements(views) x loop
     insert into att_outbox(request_id,revision,target,target_role,kind) values(r.id,r.revision,target,'professor','서명본 수업별 확인 요청') on conflict do nothing;
    end loop;
   end if;
  elsif p_action='course' then
   if not 'professor'=any(p.roles) or d#>>'{teamReview,status}'<>'승인 완료' then raise exception '수업 확인 권한이 없습니다.';end if;
   if decision not in ('확인 완료','보완 요청','반려') then raise exception '결과를 확인하세요.';end if;
   if decision<>'확인 완료' and trim(coalesce(p_args->>'feedback',''))='' then raise exception '검토 의견이 필요합니다.';end if;
   if not exists(select 1 from jsonb_array_elements(d->'reviews') x where x->>'courseId'=p_args->>'courseId' and x->>'professorId'=p.id::text and x->>'status'='검토 중') then raise exception '처리 대상 수업이 아닙니다.';end if;
   for v in select value from jsonb_array_elements(d->'reviews') loop
    if v->>'courseId'=p_args->>'courseId' and v->>'professorId'=p.id::text then v:=v||jsonb_build_object('status',decision,'feedback',p_args->>'feedback','updatedAt',now());end if;
    views:=views||jsonb_build_array(v);
   end loop;d:=jsonb_set(d,'{reviews}',views);
  elsif p_action='withdraw' then
   if r.student_id<>p.id or d#>>'{teamReview,status}'='반려' or exists(select 1 from jsonb_array_elements(d->'reviews') x where x->>'status'='반려') or
   (d#>>'{teamReview,status}'='승인 완료' and not exists(select 1 from jsonb_array_elements(d->'reviews') x where x->>'status' not in ('확인 완료','승인 완료'))) then raise exception '취소할 수 없습니다.';end if;
   d:=d||'{"withdrawn":true}'::jsonb;
  else raise exception '지원하지 않는 작업입니다.';end if;
  update att_requests set document=d||jsonb_build_object('updatedAt',now()),updated_at=now() where id=r.id;
  insert into att_outbox(request_id,revision,target,target_role,kind) values(r.id,r.revision,r.student_id,'student',p_action||' · '||coalesce(decision,'신청 취소')||coalesce(' · '||(p_args->>'courseId'),'')) on conflict do nothing;
 end if;
 insert into att_events(actor_id,request_id,action,description) values(p.id,(p_args->>'id')::uuid,p_action,coalesce(decision,'문서 제출'));
 return '{"ok":true}';
end $$;

create or replace function public.att_course_delete(p_actor uuid,p_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare p att_profiles;c att_courses;used boolean;
begin
 select * into p from att_profiles where id=p_actor and account_status='활성' and email_verified;
 if not found or not ('professor'=any(p.roles) or 'admin'=any(p.roles)) then raise exception '교수 권한이 필요합니다.';end if;
 select * into c from att_courses where id=p_id for update;
 if not found or (c.professor_id<>p.id and not 'admin'=any(p.roles)) then raise exception '본인 강의만 삭제할 수 있습니다.';end if;
 select exists(select 1 from att_requests where exists(select 1 from jsonb_array_elements(document->'reviews') v where v->>'courseId'=p_id)
 or exists(select 1 from jsonb_array_elements(coalesce(document->'history','[]')) h where exists(select 1 from jsonb_array_elements(h->'reviews') v where v->>'courseId'=p_id))) into used;
 if used then update att_courses set data=data||'{"isActive":false,"registrationStatus":"비활성화"}'::jsonb where id=p_id;
 else delete from att_courses where id=p_id;end if;
 update att_registrations set status='취소',rejection_reason='강의 삭제 또는 비활성화' where course_id=p_id and status='검증 대기';
 insert into att_events(actor_id,action,description) values(p.id,'courseDelete',p_id||case when used then ' · 비활성화' else ' · 삭제' end);
 return jsonb_build_object('archived',used);
end $$;
create or replace function public.att_course_decision(p_actor uuid,p_id uuid,p_approve boolean,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare r att_registrations;d jsonb;
begin
 if not exists(select 1 from att_profiles where id=p_actor and 'admin'=any(roles) and account_status='활성') then raise exception '관리자 권한이 필요합니다.';end if;
 select * into r from att_registrations where id=p_id for update;
 if not found or r.status<>'검증 대기' then raise exception '대기 요청이 아닙니다.';end if;
 if not p_approve and trim(coalesce(p_reason,''))='' then raise exception '반려 사유가 필요합니다.';end if;
 if p_approve then
  if not exists(select 1 from att_profiles where id=r.professor_id and account_status='활성' and 'professor'=any(roles)) then raise exception '활성 교수 계정이 아닙니다.';end if;
  d:=r.data||jsonb_build_object('professorId',r.professor_id,'registrationStatus','등록 승인 완료','isActive',true);
  insert into att_courses(id,professor_id,data) values(r.course_id,r.professor_id,d) on conflict(id) do update set professor_id=excluded.professor_id,data=excluded.data;
 end if;
 update att_registrations set status=case when p_approve then '승인 완료' else '반려' end,rejection_reason=p_reason,verified_at=now(),verified_by=p_actor where id=r.id;
 insert into att_outbox(target,target_role,kind) values(r.professor_id,'professor','강의 요청 '||case when p_approve then '승인 완료' else '반려' end);
end $$;
create or replace function public.att_claim_mail()
returns setof public.att_outbox language plpgsql security definer set search_path=public as $$
begin
 update att_outbox set status='재시도',locked_at=null where status='처리 중' and locked_at<now()-interval '10 minutes';
 return query with q as(select id from att_outbox where status in ('대기','재시도') and attempts<5 and available_at<=now() order by at for update skip locked limit 20)
 update att_outbox o set status='처리 중',attempts=o.attempts+1,locked_at=now() from q where o.id=q.id returning o.*;
end $$;
do $$
declare p record;
begin
 for p in select oid::regprocedure as name from pg_proc where pronamespace='public'::regnamespace and proname in ('att_handle_user','att_begin_challenge','att_check_challenge','att_consume_challenge','att_commit_v3','att_course_delete','att_course_decision','att_claim_mail','att_can_read') loop
 execute format('revoke all on function %s from public,anon,authenticated',p.name);
 execute format('grant execute on function %s to service_role',p.name);
 end loop;
end $$;
revoke all on function public.att_file_visible(text),public.att_file_referenced(text),public.att_can_upload() from public,anon;
grant execute on function public.att_file_visible(text),public.att_file_referenced(text),public.att_can_upload() to authenticated;
commit;
