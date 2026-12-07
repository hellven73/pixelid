-- Additive shared-project extension. Existing PixelFlow data and policies are unchanged.
create policy deny_client_access on pixelid_private.roles for all to anon,authenticated using(false) with check(false);
create policy deny_client_access on pixelid_private.restrictions for all to anon,authenticated using(false) with check(false);
create policy deny_client_access on pixelid_private.rate_limits for all to anon,authenticated using(false) with check(false);

create table public.pixelos_workspaces (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=8388608),
 updated_at timestamptz not null default now()
);
alter table public.pixelos_workspaces enable row level security;
revoke all on public.pixelos_workspaces from public,anon,authenticated;
grant select,insert,update,delete on public.pixelos_workspaces to authenticated;
grant all on public.pixelos_workspaces to service_role;
create policy own_read on public.pixelos_workspaces for select to authenticated using(user_id=(select pixelid_private.portal_user()));
create policy own_insert on public.pixelos_workspaces for insert to authenticated with check(user_id=(select pixelid_private.portal_user()));
create policy own_update on public.pixelos_workspaces for update to authenticated using(user_id=(select pixelid_private.portal_user())) with check(user_id=(select pixelid_private.portal_user()));
create policy own_delete on public.pixelos_workspaces for delete to authenticated using(user_id=(select pixelid_private.portal_user()));
;

