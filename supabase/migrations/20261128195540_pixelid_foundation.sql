-- User-approved shared PixelFlow/PixelID project. Existing product tables are unchanged.
create schema if not exists pixelid_private;
revoke all on schema pixelid_private from public;
grant usage on schema pixelid_private to authenticated;

create table public.pixelid_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check(username ~ '^[a-z][a-z0-9_]{2,23}$' and username not in ('admin','support','pixelid','system','moderator')),
 display_name text not null check(char_length(display_name) between 1 and 50),
 bio text not null default '' check(char_length(bio)<=280),
 avatar_path text, banner_path text,
 accent text not null default '#b99af4' check(accent ~ '^#[0-9a-fA-F]{6}$'),
 is_public boolean not null default false,
 show_products boolean not null default false,
 show_achievements boolean not null default false,
 created_at timestamptz not null default now(),
 check(avatar_path is null or avatar_path like id::text || '/%'),
 check(banner_path is null or banner_path like id::text || '/%')
);
create table public.pixelid_preferences (
 user_id uuid primary key references auth.users on delete cascade,
 language text not null default 'en' check(language in ('en')),
 analytics boolean not null default false,
 discoverable boolean not null default false,
 friend_requests boolean not null default false,
 online_status boolean not null default false check(online_status=false),
 notifications boolean not null default true
);
create table pixelid_private.roles (
 user_id uuid primary key references auth.users on delete cascade,
 role text not null check(role in ('developer','admin'))
);
create table pixelid_private.restrictions (
 user_id uuid primary key references auth.users on delete cascade,
 reason text not null, created_at timestamptz not null default now()
);
create table public.pixelid_applications (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete restrict,
 name text not null check(char_length(name) between 1 and 60),
 icon_url text, client_id uuid unique,
 redirect_uris text[] not null check(cardinality(redirect_uris) between 1 and 10),
 scopes text[] not null default array['openid','profile','email'] check(scopes <@ array['openid','profile','email']),
 status text not null default 'pending' check(status in ('pending','active','revoked')),
 created_at timestamptz not null default now()
);
create index on public.pixelid_applications(owner_id);
create table public.pixelid_application_permissions (
 application_id uuid not null references public.pixelid_applications on delete cascade,
 scope text not null check(scope in ('openid','profile','email')),
 description text not null check(char_length(description)<=300),
 primary key(application_id,scope)
);
create table public.pixelid_connected_accounts (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,
 application_id uuid not null references public.pixelid_applications on delete restrict,
 legacy_subject text not null check(char_length(legacy_subject) between 1 and 200),
 linked_at timestamptz not null default now(),
 unique(application_id,legacy_subject),unique(user_id,application_id)
);
create index on public.pixelid_connected_accounts(user_id);
create table public.pixelid_friend_requests (
 sender uuid not null references auth.users on delete cascade,recipient uuid not null references auth.users on delete cascade,
 created_at timestamptz not null default now(),primary key(sender,recipient),check(sender<>recipient)
);
create index on public.pixelid_friend_requests(recipient);
create table public.pixelid_friendships (
 user_a uuid not null references auth.users on delete cascade,user_b uuid not null references auth.users on delete cascade,
 created_at timestamptz not null default now(),primary key(user_a,user_b),check(user_a<user_b)
);
create index on public.pixelid_friendships(user_b);
create table public.pixelid_blocks (
 blocker uuid not null references auth.users on delete cascade,blocked uuid not null references auth.users on delete cascade,
 created_at timestamptz not null default now(),primary key(blocker,blocked),check(blocker<>blocked)
);
create index on public.pixelid_blocks(blocked);
create table public.pixelid_reports (
 id uuid primary key default gen_random_uuid(),reporter uuid not null references auth.users on delete cascade,
 subject uuid not null references auth.users on delete cascade,
 reason text not null check(char_length(reason) between 10 and 1000),
 status text not null default 'pending' check(status in ('pending','reviewed')),
 created_at timestamptz not null default now(),check(reporter<>subject)
);
create index on public.pixelid_reports(reporter);
create index on public.pixelid_reports(subject);
create index on public.pixelid_reports(status,created_at);
create table public.pixelid_achievements (
 id uuid primary key default gen_random_uuid(),application_id uuid references public.pixelid_applications on delete restrict,
 code text not null unique check(char_length(code) between 1 and 80),name text not null check(char_length(name) between 1 and 80),
 description text not null check(char_length(description)<=500),category text not null check(char_length(category)<=50),
 created_at timestamptz not null default now()
);
create index on public.pixelid_achievements(application_id);
create table public.pixelid_user_achievements (
 user_id uuid not null references auth.users on delete cascade,achievement_id uuid not null references public.pixelid_achievements on delete cascade,
 progress integer not null default 0 check(progress between 0 and 100),unlocked_at timestamptz,
 showcased boolean not null default false,
 primary key(user_id,achievement_id),check((unlocked_at is null and progress<100) or (unlocked_at is not null and progress=100))
);
create index on public.pixelid_user_achievements(achievement_id);
create table public.pixelid_notifications (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,
 title text not null check(char_length(title)<=100),body text not null check(char_length(body)<=500),
 read boolean not null default false,created_at timestamptz not null default now()
);
create index on public.pixelid_notifications(user_id,created_at desc);
create table public.pixelid_audit_events (
 id uuid primary key default gen_random_uuid(),user_id uuid references auth.users on delete set null,
 action text not null,created_at timestamptz not null default now()
);
create index on public.pixelid_audit_events(user_id,created_at desc);
create table public.pixelid_deletion_requests (
 user_id uuid primary key references auth.users on delete cascade,
 status text not null default 'pending' check(status in ('pending','completed','cancelled')),
 created_at timestamptz not null default now()
);
create table pixelid_private.rate_limits (
 user_id uuid not null references auth.users on delete cascade,action text not null,
 bucket timestamptz not null,counter integer not null default 1,
 primary key(user_id,action,bucket)
);

-- Live session, OAuth-client exclusion, server-held restrictions and MFA checks.
create function pixelid_private.portal_user() returns uuid
language sql stable security definer set search_path='' as $$
 select u.id from auth.users u
 where u.id=(select auth.uid())
 and coalesce(auth.jwt()->>'client_id','')=''
 and u.email_confirmed_at is not null
 and not exists(select 1 from pixelid_private.restrictions r where r.user_id=u.id)
 and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=u.id)
 and (coalesce(auth.jwt()->>'aal','aal1')='aal2' or not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified'))
$$;
revoke all on function pixelid_private.portal_user() from public;
grant execute on function pixelid_private.portal_user() to authenticated;

-- RLS for every table, including the unexposed private schema.
alter table public.pixelid_profiles enable row level security;
alter table public.pixelid_preferences enable row level security;
alter table public.pixelid_applications enable row level security;
alter table public.pixelid_application_permissions enable row level security;
alter table public.pixelid_connected_accounts enable row level security;
alter table public.pixelid_friend_requests enable row level security;
alter table public.pixelid_friendships enable row level security;
alter table public.pixelid_blocks enable row level security;
alter table public.pixelid_reports enable row level security;
alter table public.pixelid_achievements enable row level security;
alter table public.pixelid_user_achievements enable row level security;
alter table public.pixelid_notifications enable row level security;
alter table public.pixelid_audit_events enable row level security;
alter table public.pixelid_deletion_requests enable row level security;
alter table pixelid_private.roles enable row level security;
alter table pixelid_private.restrictions enable row level security;
alter table pixelid_private.rate_limits enable row level security;
revoke all on all tables in schema pixelid_private from public,anon,authenticated;
grant all on all tables in schema pixelid_private to service_role;
revoke all on public.pixelid_profiles from public,anon,authenticated;
grant all on public.pixelid_profiles to service_role;
revoke all on public.pixelid_preferences from public,anon,authenticated;
grant all on public.pixelid_preferences to service_role;
revoke all on public.pixelid_applications from public,anon,authenticated;
grant all on public.pixelid_applications to service_role;
revoke all on public.pixelid_application_permissions from public,anon,authenticated;
grant all on public.pixelid_application_permissions to service_role;
revoke all on public.pixelid_connected_accounts from public,anon,authenticated;
grant all on public.pixelid_connected_accounts to service_role;
revoke all on public.pixelid_friend_requests from public,anon,authenticated;
grant all on public.pixelid_friend_requests to service_role;
revoke all on public.pixelid_friendships from public,anon,authenticated;
grant all on public.pixelid_friendships to service_role;
revoke all on public.pixelid_blocks from public,anon,authenticated;
grant all on public.pixelid_blocks to service_role;
revoke all on public.pixelid_reports from public,anon,authenticated;
grant all on public.pixelid_reports to service_role;
revoke all on public.pixelid_achievements from public,anon,authenticated;
grant all on public.pixelid_achievements to service_role;
revoke all on public.pixelid_user_achievements from public,anon,authenticated;
grant all on public.pixelid_user_achievements to service_role;
revoke all on public.pixelid_notifications from public,anon,authenticated;
grant all on public.pixelid_notifications to service_role;
revoke all on public.pixelid_audit_events from public,anon,authenticated;
grant all on public.pixelid_audit_events to service_role;
revoke all on public.pixelid_deletion_requests from public,anon,authenticated;
grant all on public.pixelid_deletion_requests to service_role;
grant select on public.pixelid_profiles to authenticated;
create policy own_read on public.pixelid_profiles for select to authenticated using (id=(select pixelid_private.portal_user()));
create policy own_update on public.pixelid_profiles for update to authenticated using (id=(select pixelid_private.portal_user())) with check (id=(select pixelid_private.portal_user()));
grant select on public.pixelid_preferences to authenticated;
create policy own_read on public.pixelid_preferences for select to authenticated using (user_id=(select pixelid_private.portal_user()));
create policy own_update on public.pixelid_preferences for update to authenticated using (user_id=(select pixelid_private.portal_user())) with check (user_id=(select pixelid_private.portal_user()));
grant update(username,display_name,bio,avatar_path,banner_path,accent,is_public,show_products,show_achievements) on public.pixelid_profiles to authenticated;
grant update(language,analytics,discoverable,friend_requests,notifications) on public.pixelid_preferences to authenticated;
grant select on public.pixelid_connected_accounts to authenticated;
create policy own_read on public.pixelid_connected_accounts for select to authenticated using(user_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_user_achievements to authenticated;
create policy own_read on public.pixelid_user_achievements for select to authenticated using(user_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_notifications to authenticated;
create policy own_read on public.pixelid_notifications for select to authenticated using(user_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_audit_events to authenticated;
create policy own_read on public.pixelid_audit_events for select to authenticated using(user_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_deletion_requests to authenticated;
create policy own_read on public.pixelid_deletion_requests for select to authenticated using(user_id=(select pixelid_private.portal_user()));
grant update(read) on public.pixelid_notifications to authenticated;
create policy own_update on public.pixelid_notifications for update to authenticated using(user_id=(select pixelid_private.portal_user())) with check(user_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_applications to authenticated;
create policy owner_read on public.pixelid_applications for select to authenticated using(owner_id=(select pixelid_private.portal_user()));
grant select on public.pixelid_application_permissions to authenticated;
create policy owner_read on public.pixelid_application_permissions for select to authenticated using(exists(select 1 from public.pixelid_applications a where a.id=application_id and a.owner_id=(select pixelid_private.portal_user())));
grant select on public.pixelid_friend_requests to authenticated;
create policy own_read on public.pixelid_friend_requests for select to authenticated using(sender=(select pixelid_private.portal_user()) or recipient=(select pixelid_private.portal_user()));
grant select on public.pixelid_friendships to authenticated;
create policy own_read on public.pixelid_friendships for select to authenticated using(user_a=(select pixelid_private.portal_user()) or user_b=(select pixelid_private.portal_user()));
grant select on public.pixelid_blocks to authenticated;
create policy own_read on public.pixelid_blocks for select to authenticated using(blocker=(select pixelid_private.portal_user()));
grant select on public.pixelid_reports to authenticated;
create policy own_read on public.pixelid_reports for select to authenticated using(reporter=(select pixelid_private.portal_user()));
grant insert(reporter,subject,reason) on public.pixelid_reports to authenticated;
create policy own_insert on public.pixelid_reports for insert to authenticated with check(reporter=(select pixelid_private.portal_user()) and status='pending');
grant select on public.pixelid_achievements to authenticated;
create policy read_catalog on public.pixelid_achievements for select to authenticated using((select pixelid_private.portal_user()) is not null);

create function pixelid_private.limit_action(operation text, maximum integer) returns void
language plpgsql security definer set search_path='' as $$
declare n integer; actor uuid := pixelid_private.portal_user();
begin
 if actor is null then raise exception 'Sign in with a verified, unrestricted PixelID and complete two-step verification.' using errcode='42501';end if;
 insert into pixelid_private.rate_limits(user_id,action,bucket) values(actor,operation,date_trunc('hour',now()))
 on conflict(user_id,action,bucket) do update set counter=pixelid_private.rate_limits.counter+1 returning counter into n;
 if n>maximum then raise exception 'Hourly request limit reached.' using errcode='P0001';end if;
end $$;
revoke all on function pixelid_private.limit_action(text,integer) from public;

create function public.pixelid_setup_profile(handle text,display text) returns void
language plpgsql security invoker set search_path='' as $$
begin perform pixelid_private.setup_profile(handle,display);end $$;
create function pixelid_private.setup_profile(handle text,display text) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=pixelid_private.portal_user();
begin
 perform pixelid_private.limit_action('profile-setup',5);
 insert into public.pixelid_profiles(id,username,display_name) values(actor,handle,display);
 insert into public.pixelid_preferences(user_id) values(actor);
 insert into public.pixelid_audit_events(user_id,action) values(actor,'profile.created');
end $$;
revoke all on function pixelid_private.setup_profile(text,text) from public;
grant execute on function pixelid_private.setup_profile(text,text) to authenticated;
revoke all on function public.pixelid_setup_profile(text,text) from public;
grant execute on function public.pixelid_setup_profile(text,text) to authenticated;

create function pixelid_private.public_profile(handle text)
returns table(id uuid,username text,display_name text,bio text,avatar_path text,banner_path text,accent text)
language sql stable security definer set search_path='' as $$
 select p.id,p.username,p.display_name,p.bio,p.avatar_path,p.banner_path,p.accent
 from public.pixelid_profiles p where p.username=handle and p.is_public
 and not exists(select 1 from pixelid_private.restrictions r where r.user_id=p.id)
 and not exists(select 1 from public.pixelid_blocks b where (b.blocker=p.id and b.blocked=auth.uid()) or (b.blocked=p.id and b.blocker=auth.uid()))
$$;
create function public.pixelid_public_profile(handle text)
returns table(id uuid,username text,display_name text,bio text,avatar_path text,banner_path text,accent text)
language sql stable security invoker set search_path='' as $$ select * from pixelid_private.public_profile(handle) $$;
revoke all on function pixelid_private.public_profile(text) from public;
grant usage on schema pixelid_private to anon;
grant execute on function pixelid_private.public_profile(text) to anon,authenticated;
revoke all on function public.pixelid_public_profile(text) from public;
grant execute on function public.pixelid_public_profile(text) to anon,authenticated;

create function pixelid_private.search(term text)
returns table(id uuid,username text,display_name text)
language sql stable security definer set search_path='' as $$
 select p.id,p.username,p.display_name from public.pixelid_profiles p
 join public.pixelid_preferences q on q.user_id=p.id
 where pixelid_private.portal_user() is not null and char_length(term) between 3 and 24
 and p.is_public and q.discoverable and p.id<>auth.uid()
 and p.username like replace(replace(lower(term),'%','\%'),'_','\_') || '%'
 and not exists(select 1 from pixelid_private.restrictions r where r.user_id=p.id)
 and not exists(select 1 from public.pixelid_blocks b where (b.blocker=p.id and b.blocked=auth.uid()) or (b.blocked=p.id and b.blocker=auth.uid()))
 order by p.username limit 20
$$;
create function public.pixelid_search(term text)
returns table(id uuid,username text,display_name text)
language sql stable security invoker set search_path='' as $$ select * from pixelid_private.search(term) $$;
revoke all on function pixelid_private.search(text) from public;
grant execute on function pixelid_private.search(text) to authenticated;
revoke all on function public.pixelid_search(text) from public;
grant execute on function public.pixelid_search(text) to authenticated;

create function public.pixelid_social(operation text,target uuid) returns void
language plpgsql security invoker set search_path='' as $$ begin perform pixelid_private.social(operation,target);end $$;
create function pixelid_private.social(operation text,target uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=pixelid_private.portal_user(); a uuid; b uuid;
begin
 perform pixelid_private.limit_action('social',30);
 if actor=target or target is null then raise exception 'Invalid recipient';end if;
 a:=least(actor,target);b:=greatest(actor,target);
 -- Serialize both directions for block/request/accept races.
 perform pg_advisory_xact_lock(hashtextextended(a::text||b::text,0));
 if operation='block' then
  insert into public.pixelid_blocks(blocker,blocked) values(actor,target) on conflict do nothing;
  delete from public.pixelid_friend_requests where (sender=actor and recipient=target) or(sender=target and recipient=actor);
  delete from public.pixelid_friendships where user_a=a and user_b=b;
 elsif operation='unblock' then delete from public.pixelid_blocks where blocker=actor and blocked=target;
 elsif operation='remove' then delete from public.pixelid_friendships where user_a=a and user_b=b;
 elsif operation='cancel' then delete from public.pixelid_friend_requests where sender=actor and recipient=target;
 elsif operation='decline' then delete from public.pixelid_friend_requests where sender=target and recipient=actor;
 elsif operation in ('request','accept') then
  if exists(select 1 from public.pixelid_blocks where (blocker=actor and blocked=target) or(blocker=target and blocked=actor)) or exists(select 1 from pixelid_private.restrictions where user_id=target) then raise exception 'Request unavailable';end if;
  if operation='request' then
   if not exists(select 1 from public.pixelid_preferences q join public.pixelid_profiles p on p.id=q.user_id where q.user_id=target and q.friend_requests and q.discoverable and p.is_public) then raise exception 'Request unavailable';end if;
   if exists(select 1 from public.pixelid_friendships where user_a=a and user_b=b) then raise exception 'Already friends';end if;
   if (select count(*) from public.pixelid_friend_requests where recipient=target)>=100 then raise exception 'Request unavailable';end if;
   insert into public.pixelid_friend_requests(sender,recipient) values(actor,target) on conflict do nothing;
   insert into public.pixelid_notifications(user_id,title,body) select target,'New friend request','You have a new PixelID friend request.' where exists(select 1 from public.pixelid_preferences where user_id=target and notifications);
  else
   delete from public.pixelid_friend_requests where sender=target and recipient=actor;
   if not found then raise exception 'Request unavailable';end if;
   insert into public.pixelid_friendships(user_a,user_b) values(a,b) on conflict do nothing;
   delete from public.pixelid_friend_requests where sender=actor and recipient=target;
  end if;
 else raise exception 'Unknown social action';end if;
 insert into public.pixelid_audit_events(user_id,action) values(actor,'social.'||operation);
end $$;
revoke all on function pixelid_private.social(text,uuid) from public;
grant execute on function pixelid_private.social(text,uuid) to authenticated;
revoke all on function public.pixelid_social(text,uuid) from public;
grant execute on function public.pixelid_social(text,uuid) to authenticated;

create function public.pixelid_export() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'profile',(select to_jsonb(p) from public.pixelid_profiles p where id=auth.uid()),
 'preferences',(select to_jsonb(p) from public.pixelid_preferences p where user_id=auth.uid()),
 'connections',coalesce((select jsonb_agg(p) from public.pixelid_connected_accounts p where user_id=auth.uid()),'[]'::jsonb),
 'requests',coalesce((select jsonb_agg(p) from public.pixelid_friend_requests p),'[]'::jsonb),
 'friends',coalesce((select jsonb_agg(p) from public.pixelid_friendships p),'[]'::jsonb),
 'blocks',coalesce((select jsonb_agg(p) from public.pixelid_blocks p),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(p) from public.pixelid_reports p),'[]'::jsonb),
 'achievements',coalesce((select jsonb_agg(p) from public.pixelid_user_achievements p),'[]'::jsonb),
 'notifications',coalesce((select jsonb_agg(p) from public.pixelid_notifications p),'[]'::jsonb),
 'deletion_requests',coalesce((select jsonb_agg(p) from public.pixelid_deletion_requests p),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(p) from public.pixelid_audit_events p),'[]'::jsonb))
$$;
revoke all on function public.pixelid_export() from public;
grant execute on function public.pixelid_export() to authenticated;

-- Raster-only public media with explicit ownership. No SVG uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pixelid-media','pixelid-media',true,2097152,array['image/png','image/jpeg','image/webp']);
create policy pixelid_media_read on storage.objects for select to anon,authenticated using(bucket_id='pixelid-media');
create policy pixelid_media_insert on storage.objects for insert to authenticated
with check(bucket_id='pixelid-media' and (storage.foldername(name))[1]=(select pixelid_private.portal_user())::text);
create policy pixelid_media_update on storage.objects for update to authenticated
using(bucket_id='pixelid-media' and (storage.foldername(name))[1]=(select pixelid_private.portal_user())::text)
with check(bucket_id='pixelid-media' and (storage.foldername(name))[1]=(select pixelid_private.portal_user())::text);
create policy pixelid_media_delete on storage.objects for delete to authenticated
using(bucket_id='pixelid-media' and (storage.foldername(name))[1]=(select pixelid_private.portal_user())::text);

create function pixelid_private.report_limit() returns trigger
language plpgsql security definer set search_path='' as $$
begin perform pixelid_private.limit_action('reports',5);return new;end $$;
revoke all on function pixelid_private.report_limit() from public;
create trigger report_limit before insert on public.pixelid_reports for each row execute function pixelid_private.report_limit();

create function pixelid_private.action_context(operation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=pixelid_private.portal_user();r text;
begin
 perform pixelid_private.limit_action('account-actions',30);
 select role into r from pixelid_private.roles where user_id=actor;
 if operation in ('admin-overview','moderate-report') and r is distinct from 'admin' then raise exception 'Administrator access required' using errcode='42501';end if;
 if operation='register-app' and coalesce(r,'') not in ('developer','admin') then raise exception 'Approved developer access required' using errcode='42501';end if;
 if operation not in ('admin-overview','moderate-report','register-app','request-deletion') then raise exception 'Unknown operation';end if;
 if operation<>'admin-overview' and not exists(
   select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) entry
   where entry->>'method'='password' and (entry->>'timestamp')::numeric > extract(epoch from now())-300
 ) then raise exception 'Confirm your password again before this action.' using errcode='42501';end if;
 return jsonb_build_object('user_id',actor,'role',r);
end $$;
revoke all on function pixelid_private.action_context(text) from public;
grant execute on function pixelid_private.action_context(text) to authenticated;
create function public.pixelid_action_context(operation text) returns jsonb
language sql security invoker set search_path='' as $$ select pixelid_private.action_context(operation) $$;
revoke all on function public.pixelid_action_context(text) from public;
grant execute on function public.pixelid_action_context(text) to authenticated;
