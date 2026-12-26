import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  getTelegramConfig,
  sendMessage,
  mainKeyboard,
  serverInlineKeyboard,
  pickServerKeyboard,
  isOwner,
  tg,
  norm,
} from "@/lib/telegram/bot";
import { dispatchRuntime, cancelRuntimeRuns } from "@/lib/runtime/github-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const pending = new Map<string, { action: string; serverId?: string; at: number }>();

function adminSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL belum di-set di Netlify");
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY belum di-set di Netlify (wajib untuk bot). Supabase → Settings → API → service_role (secret)"
    );
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

function errMsg(e: unknown) {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === "string") return e;
  try {
    return JSON.stringify(e).slice(0, 300);
  } catch {
    return "unknown";
  }
}

async function listServers() {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("servers")
    .select("id,name,status,memory_mb,disk_mb,cpu_percent,startup_command,created_at,owner_id")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error("Supabase servers: " + error.message);
  return data || [];
}

async function getServer(id: string) {
  const sb = adminSupabase();
  const { data, error } = await sb.from("servers").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function getLogs(serverId: string, limit = 20) {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("runtime_logs")
    .select("log_level,message,created_at,id")
    .eq("server_id", serverId)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Logs: " + error.message);
  return (data || []).reverse();
}

async function listFiles(serverId: string, limit = 25) {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("server_files")
    .select("path,name,is_directory,size_bytes")
    .eq("server_id", serverId)
    .order("path")
    .limit(limit);
  if (error) throw new Error("Files: " + error.message);
  return data || [];
}

async function hardStop(serverId: string) {
  const sb = adminSupabase();
  const { error } = await sb
    .from("servers")
    .update({ status: "stopped", updated_at: new Date().toISOString() })
    .eq("id", serverId);
  if (error) throw new Error("Update status: " + error.message);
  const n = await cancelRuntimeRuns(serverId);
  return n;
}

async function softStart(server: { id: string; name: string; startup_command?: string | null }) {
  const sb = adminSupabase();
  await sb
    .from("servers")
    .update({ status: "starting", updated_at: new Date().toISOString() })
    .eq("id", server.id);
  await dispatchRuntime(server);
}

async function createServer(name: string) {
  const sb = adminSupabase();
  const { data: existing } = await sb.from("servers").select("owner_id").limit(1);
  if (!existing?.[0]?.owner_id) {
    throw new Error(
      "Belum ada server di DB. Buat 1 server dulu dari web panel supaya owner_id terisi, lalu bot bisa create."
    );
  }
  const owner_id = existing[0].owner_id;
  const { data, error } = await sb
    .from("servers")
    .insert({
      name: name.slice(0, 80),
      owner_id,
      status: "offline",
      startup_command: "node index.js",
      memory_mb: 1024,
      disk_mb: 5120,
      cpu_percent: 100,
    })
    .select("id,name,status")
    .single();
  if (error) throw new Error("Create server: " + error.message);
  return data;
}

async function handleCallback(cfg: { token: string; ownerId: string }, cq: any) {
  const chatId = cq.message?.chat?.id;
  const data = String(cq.data || "");
  await tg(cfg.token, "answerCallbackQuery", { callback_query_id: cq.id, text: "OK" });

  if (!isOwner(chatId, cfg.ownerId)) {
    await sendMessage(cfg.token, chatId, "Unauthorized");
    return;
  }

  const [action, serverId] = data.split(":");
  if (!serverId) {
    await sendMessage(cfg.token, chatId, "Callback tidak valid");
    return;
  }

  const server = await getServer(serverId);
  if (!server) {
    await sendMessage(cfg.token, chatId, "Server tidak ditemukan");
    return;
  }

  if (action === "start") {
    await softStart(server);
    await sendMessage(
      cfg.token,
      chatId,
      "Starting <b>" +
        server.name +
        "</b>...\nWorkflow di-dispatch.\nAuto-continue tiap ~6 jam selama status <b>bukan stopped</b>."
    );
    return;
  }

  if (action === "stop") {
    const n = await hardStop(server.id);
    await sendMessage(
      cfg.token,
      chatId,
      "<b>STOP MANUAL</b> — <b>" +
        server.name +
        "</b>\nStatus DB: <code>stopped</code>\nWorkflow dibatalkan: <b>" +
        n +
        "</b> run\nContinuation <b>TIDAK</b> jalan sampai Start lagi."
    );
    return;
  }

  if (action === "restart") {
    await hardStop(server.id);
    await new Promise((r) => setTimeout(r, 1500));
    await softStart(server);
    await sendMessage(cfg.token, chatId, "Restart <b>" + server.name + "</b>...");
    return;
  }

  if (action === "logs") {
    const logs = await getLogs(server.id, 18);
    const body =
      logs.length === 0
        ? "<i>Belum ada log. Start server dulu.</i>"
        : logs
            .map((l: any) => {
              const safe = String(l.message).replace(/</g, "&lt;").slice(0, 140);
              return "<code>" + safe + "</code>";
            })
            .join("\n");
    await sendMessage(cfg.token, chatId, "<b>Logs — " + server.name + "</b>\n\n" + body);
    return;
  }

  if (action === "files") {
    const files = await listFiles(server.id, 20);
    const body =
      files.length === 0
        ? "<i>Belum ada file.</i>"
        : files
            .map((f: any) => (f.is_directory ? "DIR " : "FILE ") + "<code>" + String(f.path).slice(0, 60) + "</code>")
            .join("\n");
    await sendMessage(cfg.token, chatId, "<b>Files — " + server.name + "</b>\n\n" + body);
    return;
  }

  if (action === "detail") {
    await sendMessage(
      cfg.token,
      chatId,
      "<b>" +
        server.name +
        "</b>\nStatus: <b>" +
        server.status +
        "</b>\nRAM: " +
        server.memory_mb +
        " MB · Disk: " +
        server.disk_mb +
        " MB\nStartup:\n<code>" +
        (server.startup_command || "node index.js") +
        "</code>\nID: <code>" +
        server.id +
        "</code>",
      { reply_markup: serverInlineKeyboard(server.id, server.name) }
    );
    return;
  }

  if (action === "startup") {
    pending.set(String(chatId), { action: "set_startup", serverId: server.id, at: Date.now() });
    await sendMessage(
      cfg.token,
      chatId,
      "Startup sekarang:\n<code>" +
        (server.startup_command || "node index.js") +
        "</code>\n\nKirim command baru (contoh: <code>node index.js</code>)."
    );
    return;
  }

  if (action === "cmd") {
    pending.set(String(chatId), { action: "panel_cmd", serverId: server.id, at: Date.now() });
    await sendMessage(
      cfg.token,
      chatId,
      "Mode command untuk <b>" +
        server.name +
        "</b>\nKirim teks command. Akan dicatat di runtime_logs sebagai [panel-telegram]."
    );
    return;
  }

  if (action === "delete") {
    await hardStop(server.id);
    const sb = adminSupabase();
    await sb.from("servers").delete().eq("id", server.id);
    await sendMessage(cfg.token, chatId, "Server <b>" + server.name + "</b> dihapus.");
    return;
  }
}

async function handleText(cfg: { token: string; ownerId: string }, msg: any) {
  const chatId = msg.chat.id;
  const text = String(msg.text || "").trim();
  const n = norm(text);

  if (!isOwner(chatId, cfg.ownerId)) {
    await sendMessage(cfg.token, chatId, "Bot private — hanya owner.");
    return;
  }

  const pend = pending.get(String(chatId));
  if (pend && Date.now() - pend.at < 5 * 60 * 1000) {
    if (pend.action === "create_server") {
      pending.delete(String(chatId));
      const row = await createServer(text);
      await sendMessage(
        cfg.token,
        chatId,
        "Server dibuat: <b>" + row.name + "</b>\nID: <code>" + row.id + "</code>",
        { reply_markup: serverInlineKeyboard(row.id, row.name) }
      );
      return;
    }
    if (pend.action === "set_startup" && pend.serverId) {
      pending.delete(String(chatId));
      const sb = adminSupabase();
      const { error } = await sb
        .from("servers")
        .update({ startup_command: text.slice(0, 500), updated_at: new Date().toISOString() })
        .eq("id", pend.serverId);
      if (error) throw new Error(error.message);
      await sendMessage(cfg.token, chatId, "Startup diupdate:\n<code>" + text.slice(0, 200) + "</code>");
      return;
    }
    if (pend.action === "panel_cmd" && pend.serverId) {
      pending.delete(String(chatId));
      const sb = adminSupabase();
      await sb.from("runtime_logs").insert({
        server_id: pend.serverId,
        log_level: "info",
        message: "[panel-telegram] cmd: " + text.slice(0, 500),
      });
      await sendMessage(cfg.token, chatId, "Command dicatat di logs:\n<code>" + text.slice(0, 200) + "</code>");
      return;
    }
  }

  if (n === "/start" || n === "menu" || n.includes("bantuan") || n === "help") {
    await sendMessage(
      cfg.token,
      chatId,
      "<b>Savaar Panel Bot</b>\n\n" +
        "Kontrol server (Supabase + GitHub Actions).\n\n" +
        "<b>Stop manual</b> = status stopped + cancel workflow → TIDAK auto-lanjut.\n" +
        "<b>Habis 6 jam</b> = timeout → auto workflow baru HANYA jika status masih online/starting.\n\n" +
        "Pilih tombol bawah:",
      { reply_markup: mainKeyboard() }
    );
    return;
  }

  if (n.includes("server saya") || n.includes("my server") || n === "servers") {
    const servers = await listServers();
    if (!servers.length) {
      await sendMessage(cfg.token, chatId, "Belum ada server. Ketik Buat Server atau buat dari web.");
      return;
    }
    await sendMessage(cfg.token, chatId, "<b>" + servers.length + " server</b> — tap kontrol:");
    for (const s of servers) {
      const on = ["online", "starting", "queued"].includes(String(s.status));
      await sendMessage(
        cfg.token,
        chatId,
        (on ? "ONLINE" : "OFF") + " <b>" + s.name + "</b>\nStatus: <code>" + s.status + "</code> · " + s.memory_mb + "MB",
        { reply_markup: serverInlineKeyboard(s.id, s.name) }
      );
    }
    return;
  }

  if (n.includes("buat server") || n === "create") {
    pending.set(String(chatId), { action: "create_server", at: Date.now() });
    await sendMessage(cfg.token, chatId, "Kirim <b>nama server</b> sekarang:");
    return;
  }

  if (n === "start" || n.endsWith("start") || n.includes("start")) {
    const servers = await listServers();
    if (!servers.length) {
      await sendMessage(cfg.token, chatId, "Tidak ada server.");
      return;
    }
    if (servers.length === 1) {
      await softStart(servers[0]);
      await sendMessage(cfg.token, chatId, "Starting <b>" + servers[0].name + "</b>...");
      return;
    }
    await sendMessage(cfg.token, chatId, "Pilih server Start:", {
      reply_markup: pickServerKeyboard(servers, "start"),
    });
    return;
  }

  if (n === "stop" || n.includes("stop")) {
    const servers = await listServers();
    if (!servers.length) {
      await sendMessage(cfg.token, chatId, "Tidak ada server.");
      return;
    }
    await sendMessage(
      cfg.token,
      chatId,
      "<b>STOP MANUAL</b> — pilih server.\nMembatalkan workflow + cegah auto-continue.",
      { reply_markup: pickServerKeyboard(servers, "stop") }
    );
    return;
  }

  if (n.includes("restart")) {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Pilih server Restart:", {
      reply_markup: pickServerKeyboard(servers, "restart"),
    });
    return;
  }

  if (n.includes("logs") || n === "log") {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Logs server mana?", {
      reply_markup: pickServerKeyboard(servers, "logs"),
    });
    return;
  }

  if (n.includes("files") || n.includes("file")) {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Files server mana?", {
      reply_markup: pickServerKeyboard(servers, "files"),
    });
    return;
  }

  if (n.includes("startup")) {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Ubah startup server mana?", {
      reply_markup: pickServerKeyboard(servers, "startup"),
    });
    return;
  }

  if (n.includes("jalankan") || n.includes("cmd") || n.includes("command")) {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Command ke server mana?", {
      reply_markup: pickServerKeyboard(servers, "cmd"),
    });
    return;
  }

  if (n.includes("status")) {
    const servers = await listServers();
    if (!servers.length) {
      await sendMessage(cfg.token, chatId, "Tidak ada server.");
      return;
    }
    const lines = servers
      .map((s: any) => {
        const on = ["online", "starting", "queued"].includes(String(s.status));
        return (on ? "ON" : "OFF") + " <b>" + s.name + "</b> — <code>" + s.status + "</code>";
      })
      .join("\n");
    await sendMessage(cfg.token, chatId, "<b>Status semua</b>\n\n" + lines);
    return;
  }

  if (n.includes("hapus")) {
    const servers = await listServers();
    await sendMessage(cfg.token, chatId, "Hapus server mana? (stop + delete)", {
      reply_markup: pickServerKeyboard(servers, "delete"),
    });
    return;
  }

  if (n.includes("profil") || n.includes("profile")) {
    await sendMessage(
      cfg.token,
      chatId,
      "<b>Profil</b>\nOwner: <code>" +
        cfg.ownerId +
        "</code>\nChat: <code>" +
        chatId +
        "</code>\nPanel: " +
        (process.env.NEXT_PUBLIC_PANEL_URL || "-")
    );
    return;
  }

  await sendMessage(cfg.token, chatId, "Ketik <b>Menu</b> untuk keyboard.", {
    reply_markup: mainKeyboard(),
  });
}

export async function POST(req: Request) {
  const cfg = getTelegramConfig();
  if (!cfg) {
    return Response.json({ error: "TELEGRAM_BOT_TOKEN / TELEGRAM_OWNER_ID belum di-set" }, { status: 503 });
  }

  let update: any;
  try {
    update = await req.json();
  } catch {
    return Response.json({ ok: true });
  }

  try {
    if (update.callback_query) {
      await handleCallback(cfg, update.callback_query);
    } else if (update.message) {
      await handleText(cfg, update.message);
    }
  } catch (e) {
    console.error("telegram error", e);
    const chatId = update?.message?.chat?.id || update?.callback_query?.message?.chat?.id;
    if (chatId) {
      try {
        await sendMessage(cfg.token, chatId, "<b>Error</b>\n<code>" + errMsg(e) + "</code>");
      } catch {}
    }
  }

  return Response.json({ ok: true });
}

export async function GET(req: Request) {
  const cfg = getTelegramConfig();
  if (!cfg) {
    return Response.json({ ok: false, error: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_OWNER_ID" });
  }
  const url = new URL(req.url);
  const panel = process.env.NEXT_PUBLIC_PANEL_URL || url.protocol + "//" + url.host;
  if (url.searchParams.get("setWebhook") === "1") {
    const webhookUrl = panel.replace(/\/$/, "") + "/api/telegram";
    const data = await tg(cfg.token, "setWebhook", {
      url: webhookUrl,
      drop_pending_updates: true,
      allowed_updates: ["message", "callback_query"],
    });
    return Response.json({ ok: true, webhookUrl, result: data });
  }
  return Response.json({ ok: true, hint: "Buka " + panel + "/api/telegram?setWebhook=1" });
}
