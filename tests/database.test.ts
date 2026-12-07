import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
let pg: PGlite;
const alice = "10000000-0000-0000-0000-000000000001",
  bob = "10000000-0000-0000-0000-000000000002",
  charlie = "10000000-0000-0000-0000-000000000003";
const sid = "20000000-0000-0000-0000-000000000001";
async function claims(id = alice, extra: Record<string, unknown> = {}) {
  await pg.exec("reset role");
  await pg.query("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({
      sub: id,
      session_id: sid,
      aal: "aal1",
      amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      ...extra,
    }),
  ]);
  await pg.exec("set role authenticated");
}
async function rows(sql: string) {
  return (await pg.query(sql)).rows as any[];
}
beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema storage;grant usage on schema public,auth,storage to anon,authenticated,service_role;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users);
 create table auth.mfa_factors(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,status text);
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated;grant select on storage.objects to anon;
 create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
 `);
  await pg.exec(
    readFileSync(
      new URL(
        "../supabase/migrations/20261128195540_pixelid_foundation.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261128195738_pixelos_shared_account_storage.sql',import.meta.url),'utf8'));
  await pg.query(
    "insert into auth.users values($1,now()),($2,now()),($3,now())",
    [alice, bob, charlie],
  );
  await pg.query("insert into auth.sessions values($1,$2)", [sid, alice]);
  await pg.query(
    "insert into public.pixelid_profiles(id,username,display_name) values($1,'alice','Alice'),($2,'bobby','Bob'),($3,'charlie','Charlie')",
    [alice, bob, charlie],
  );
  await pg.query(
    "insert into public.pixelid_preferences(user_id) values($1),($2),($3)",
    [alice, bob, charlie],
  );
}, 30000);
afterAll(async () => {
  await pg.close();
});
describe.sequential("PostgreSQL security under actual restricted roles", () => {
  it("enables RLS on every project table", async () => {
    await pg.exec("reset role");
    const r = await rows(
      "select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','pixelid_private') and relkind='r' and not relrowsecurity",
    );
    expect(r).toEqual([]);
  });
  it("allows the owner to read only their profile", async () => {
    await claims();
    expect(
      (await rows("select * from pixelid_profiles")).map((r) => r.id),
    ).toEqual([alice]);
  });
  it("rejects cross-user updates", async () => {
    await claims();
    expect(
      await rows(
        `update pixelid_profiles set bio='tampered' where id='${bob}' returning id`,
      ),
    ).toEqual([]);
  });
  it("rejects owner ID changes at the column privilege boundary", async () => {
    await claims();
    await expect(
      pg.exec(`update pixelid_profiles set id='${bob}' where id='${alice}'`),
    ).rejects.toThrow(/permission denied/);
  });
  it("rejects unauthenticated private access", async () => {
    await pg.exec("reset role;set role anon");
    await expect(pg.exec("select * from pixelid_profiles")).rejects.toThrow(
      /permission denied/,
    );
  });
  it("does not expose private profiles through the public RPC", async () => {
    await pg.exec("reset role;set role anon");
    expect(await rows("select * from pixelid_public_profile('alice')")).toEqual(
      [],
    );
  });
  it("excludes emails and security activity from public profiles", async () => {
    await claims();
    await pg.exec("update pixelid_profiles set is_public=true");
    await pg.exec("reset role;set role anon");
    const r = await rows("select * from pixelid_public_profile('alice')");
    expect(r).toHaveLength(1);
    expect(Object.keys(r[0]).sort()).toEqual(
      [
        "id",
        "username",
        "display_name",
        "bio",
        "avatar_path",
        "banner_path",
        "accent",
      ].sort(),
    );
  });
  it("rejects OAuth app tokens from portal tables", async () => {
    await claims(alice, { client_id: "untrusted-client" });
    expect(await rows("select * from pixelid_profiles")).toEqual([]);
    await expect(
      pg.exec("select pixelid_social('request','" + bob + "')"),
    ).rejects.toThrow(/verified/);
  });
  it("rejects stale/revoked sessions", async () => {
    await claims(alice, { session_id: "revoked" });
    expect(await rows("select * from pixelid_profiles")).toEqual([]);
  });
  it("rejects unverified identities", async () => {
    await pg.exec("reset role");
    await pg.query(
      "update auth.users set email_confirmed_at=null where id=$1",
      [alice],
    );
    await claims();
    expect(await rows("select * from pixelid_profiles")).toEqual([]);
    await pg.exec("reset role");
    await pg.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [alice],
    );
  });
  it("requires AAL2 for users who enrolled MFA", async () => {
    await pg.exec("reset role");
    await pg.query(
      "insert into auth.mfa_factors(user_id,status) values($1,'verified')",
      [alice],
    );
    await claims();
    expect(await rows("select * from pixelid_profiles")).toEqual([]);
    await claims(alice, { aal: "aal2" });
    expect(await rows("select * from pixelid_profiles")).toHaveLength(1);
    await pg.exec("reset role;delete from auth.mfa_factors");
  });
  it("rejects forged admin user metadata", async () => {
    await claims(alice, { user_metadata: { role: "admin" } });
    await expect(
      pg.exec("select pixelid_action_context('admin-overview')"),
    ).rejects.toThrow(/Administrator/);
  });
  it("protects role assignments", async () => {
    await claims();
    await expect(
      pg.exec(`insert into pixelid_private.roles values('${alice}','admin')`),
    ).rejects.toThrow(/permission denied/);
  });
  it("requires approved developer access", async () => {
    await claims();
    await expect(
      pg.exec("select pixelid_action_context('register-app')"),
    ).rejects.toThrow(/developer/);
  });
  it("requires recent password authentication for deletion requests", async () => {
    await claims(alice, { amr: [{ method: "password", timestamp: 1 }] });
    await expect(
      pg.exec("select pixelid_action_context('request-deletion')"),
    ).rejects.toThrow(/password again/);
  });
  it("permits server-held administrator role", async () => {
    await pg.exec("reset role");
    await pg.query("insert into pixelid_private.roles values($1,'admin')", [
      alice,
    ]);
    await claims();
    expect(
      (
        await rows("select pixelid_action_context('admin-overview') as context")
      )[0].context.role,
    ).toBe("admin");
    await pg.exec("reset role;delete from pixelid_private.roles");
  });
  it("rejects client-issued achievements", async () => {
    await claims();
    await expect(
      pg.exec(
        `insert into pixelid_user_achievements(user_id,achievement_id,progress,unlocked_at) values('${alice}',gen_random_uuid(),100,now())`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
  it("rejects direct connection linking and app registration", async () => {
    await claims();
    await expect(
      pg.exec(
        `insert into pixelid_applications(owner_id,name,redirect_uris) values('${alice}','Evil',array['https://evil.example'])`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
  it("rejects friend requests when recipient opts out", async () => {
    await claims();
    await expect(
      pg.exec(`select pixelid_social('request','${bob}')`),
    ).rejects.toThrow(/unavailable/);
  });
  it("creates, accepts and removes requests server-side", async () => {
    await pg.exec("reset role");
    await pg.query("update pixelid_profiles set is_public=true where id=$1", [
      bob,
    ]);
    await pg.query(
      "update pixelid_preferences set friend_requests=true,discoverable=true where user_id=$1",
      [bob],
    );
    await claims();
    await pg.exec(`select pixelid_social('request','${bob}')`);
    expect(await rows("select * from pixelid_friend_requests")).toHaveLength(1);
    await pg.exec("reset role");
    await pg.query("update auth.sessions set user_id=$1", [bob]);
    await claims(bob);
    await pg.exec(`select pixelid_social('accept','${alice}')`);
    expect(await rows("select * from pixelid_friendships")).toHaveLength(1);
    await pg.exec("reset role");
    await pg.query("update auth.sessions set user_id=$1", [alice]);
    await claims();
    await pg.exec(`select pixelid_social('block','${bob}')`);
    expect(await rows("select * from pixelid_friendships")).toHaveLength(0);
    await expect(
      pg.exec(`select pixelid_social('request','${bob}')`),
    ).rejects.toThrow(/unavailable/);
  });
  it("prevents another user reading block records", async () => {
    await pg.exec("reset role");
    await pg.query("update auth.sessions set user_id=$1", [bob]);
    await claims(bob);
    expect(await rows("select * from pixelid_blocks")).toEqual([]);
    await pg.exec("reset role");
    await pg.query("update auth.sessions set user_id=$1", [alice]);
  });
  it("prevents report status escalation", async () => {
    await claims();
    await expect(
      pg.exec(
        `insert into pixelid_reports(reporter,subject,reason,status) values('${alice}','${bob}','A detailed reason','reviewed')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
  it("rate limits social writes atomically", async () => {
    await pg.exec(
      "reset role; delete from pixelid_private.rate_limits where action='social'",
    );
    await claims();
    for (let i = 0; i < 30; i++)
      await pg.exec(`select pixelid_social('unblock','${charlie}')`);
    await expect(
      pg.exec(`select pixelid_social('unblock','${charlie}')`),
    ).rejects.toThrow(/Hourly/);
  });
  it("returns only owned data in exports", async () => {
    await claims();
    const data = (await rows("select pixelid_export() as export"))[0].export;
    expect(data.profile.id).toBe(alice);
    expect(data.preferences.user_id).toBe(alice);
    expect(data.profile.username).toBe("alice");
    expect(data.blocks.every((b: any) => b.blocker === alice)).toBe(true);
  });
  it("protects PixelOS backups from other identities and revoked sessions",async()=>{
    await claims();await pg.exec(`insert into pixelos_workspaces(user_id,payload) values('${alice}','{"settings":{"name":"Alice"}}')`);
    expect(await rows('select * from pixelos_workspaces')).toHaveLength(1);
    await expect(pg.exec(`insert into pixelos_workspaces(user_id,payload) values('${bob}','{}')`)).rejects.toThrow(/row-level security/);
    expect(await rows(`update pixelos_workspaces set payload='{}' where user_id='${bob}' returning user_id`)).toEqual([]);
    await claims(alice,{session_id:'revoked'});expect(await rows('select * from pixelos_workspaces')).toEqual([]);
  });
  it("excludes unrelated OAuth app tokens from workspace backups",async()=>{await claims(alice,{client_id:'untrusted-client'});expect(await rows('select * from pixelos_workspaces')).toEqual([])});
  it("enforces media folder ownership", async () => {
    await claims();
    await pg.exec(
      `insert into storage.objects(bucket_id,name) values('pixelid-media','${alice}/avatar.png')`,
    );
    await expect(
      pg.exec(
        `insert into storage.objects(bucket_id,name) values('pixelid-media','${bob}/avatar.png')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
  it("does not leak sensitive tables to anonymous roles", async () => {
    await pg.exec("reset role;set role anon");
    for (const t of [
      "pixelid_preferences",
      "pixelid_connected_accounts",
      "pixelid_reports",
      "pixelid_audit_events",
    ])
      await expect(pg.exec("select * from " + t)).rejects.toThrow(
        /permission denied/,
      );
  });
});
