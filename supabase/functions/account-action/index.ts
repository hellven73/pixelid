import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const allowed = (Deno.env.get("PIXELID_ALLOWED_ORIGINS") || "https://pixelid-account.heapedankle2.chatgpt.site,https://pixelos-william.heapedankle2.chatgpt.site,https://hellven73.github.io")
  .split(",")
  .filter(Boolean);
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
  };
  if (allowed.includes(origin))
    Object.assign(headers, {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers":
        "authorization,apikey,content-type,x-client-info",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
    });
  const reply = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), { status, headers });
  if (!allowed.includes(origin))
    return reply(403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const bearer = req.headers.get("authorization");
  if (!bearer?.startsWith("Bearer "))
    return reply(401, { error: "Sign in required" });
  try {
    if (Number(req.headers.get("content-length") || 0) > 8192)
      return reply(413, { error: "Request too large" });
    const reader = req.body?.getReader();
    if (!reader) return reply(400, { error: "Missing body" });
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > 8192) {
        await reader.cancel();
        return reply(413, { error: "Request too large" });
      }
      chunks.push(part.value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const body = new TextDecoder().decode(bytes);
    const input = JSON.parse(body);
    const url = Deno.env.get("SUPABASE_URL")!,
      key = Deno.env.get("SUPABASE_ANON_KEY")!,
      secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!url || !key || !secret)
      return reply(503, { error: "Backend configuration incomplete" });
    const userClient = createClient(url, key, {
      global: { headers: { Authorization: bearer } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: user, error: authError } = await userClient.auth.getUser();
    if (authError || !user.user)
      return reply(401, { error: "Session invalid or expired" });
    const { data: context, error: guard } = await userClient.rpc(
      "pixelid_action_context",
      { operation: input.action },
    );
    if (guard || context?.user_id !== user.user.id)
      return reply(403, {
        error: guard?.message || "Operation not authorised",
      });
    const admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const must = <T extends { error: unknown }>(r: T) => {
      if (r.error) throw r.error;
      return r;
    };
    const audit = async (action: string) => {
      must(
        await admin
          .from("pixelid_audit_events")
          .insert({ user_id: user.user!.id, action }),
      );
    };
    switch (input.action) {
      case "request-deletion": {
        const p = must(
          await userClient.from("pixelid_profiles").select("username").single(),
        );
        if (input.confirmation !== p.data?.username)
          return reply(400, { error: "Username confirmation does not match" });
        must(
          await admin
            .from("pixelid_deletion_requests")
            .upsert({ user_id: user.user.id, status: "pending" }),
        );
        await audit("deletion.requested");
        return reply(200, { ok: true });
      }
      case "register-app": {
        if (
          typeof input.name !== "string" ||
          input.name.length < 1 ||
          input.name.length > 60 ||
          !Array.isArray(input.redirect_uris) ||
          input.redirect_uris.length < 1 ||
          input.redirect_uris.length > 10
        )
          return reply(400, { error: "Invalid application" });
        for (const raw of input.redirect_uris) {
          const u = new URL(raw);
          if (
            raw.includes("*") ||
            u.href !== raw ||
            u.hash ||
            u.search ||
            u.username ||
            u.password ||
            !(
              u.protocol === "https:" ||
              (u.protocol === "http:" &&
                ["localhost", "127.0.0.1"].includes(u.hostname))
            )
          )
            return reply(400, { error: "Invalid redirect URI" });
        }
        must(
          await admin
            .from("pixelid_applications")
            .insert({
              owner_id: user.user.id,
              name: input.name,
              redirect_uris: input.redirect_uris,
            }),
        );
        await audit("application.submitted");
        return reply(201, { ok: true });
      }
      case "admin-overview": {
        const [profiles, reports, apps, events] = await Promise.all([
          admin
            .from("pixelid_profiles")
            .select("id", { head: true, count: "exact" }),
          admin
            .from("pixelid_reports")
            .select("id,subject,reason,created_at")
            .eq("status", "pending")
            .order("created_at")
            .limit(100),
          admin
            .from("pixelid_applications")
            .select("id,name,status,owner_id")
            .order("created_at", { ascending: false })
            .limit(100),
          admin
            .from("pixelid_audit_events")
            .select("id,user_id,action,created_at")
            .order("created_at", { ascending: false })
            .limit(100),
        ]);
        [profiles, reports, apps, events].forEach(must);
        return reply(200, {
          users: profiles.count,
          reports: reports.data,
          applications: apps.data,
          events: events.data,
        });
      }
      case "moderate-report": {
        if (typeof input.id !== "string" || !/^[a-f0-9-]{36}$/i.test(input.id))
          return reply(400, { error: "Invalid report ID" });
        must(
          await admin
            .from("pixelid_reports")
            .update({ status: "reviewed" })
            .eq("id", input.id),
        );
        await audit("report.reviewed");
        return reply(200, { ok: true });
      }
      default:
        return reply(400, { error: "Unknown operation" });
    }
  } catch {
    return reply(400, { error: "Request could not be completed" });
  }
});

