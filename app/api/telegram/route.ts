import { createClient } from "@supabase/supabase-js";
import {
  getTelegramConfig,
  sendMessage,
  mainKeyboard,
  serverInlineKeyboard,
  isOwner,
  tg,
} from "@/lib/telegram/bot";
import { getGitHubConfig, githubRequest } from "@/lib/runtime/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function adminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase env missing");
  return createClient(url, key, { auth: { persistSession: false } });
}

async function dispatchStart(server: {
  id: string;
  name: string;
  startup_command: string | null;
}) {
  const config = getGitHubConfig();
  if (!config) throw new Error("GitHub config belum lengkap di Netlify");
  await githubRequest(
    `/actions/workflows/${encodeURIComponent(config.workflow)}/dispatches`,
    {
      method: "POST",
      body: JSON.stringify({
        ref: config.ref,
        inputs: {
          server_id: server.id,
          server_name: String(server.name).slice(0, 100),
          startup_command: String(
            server.startup_command || "node index.js"
          ).slice(0, 500),
        },
      }),
    }
  );
  const sb = adminSupabase();
  await sb
    .from("servers")
    .update({ status: "starting", updated_at: new Date().toISOString() })
    .eq("id", server.id);
}

async function stopServer(serverId: string) {
  const sb = adminSupabase();
  await sb
    .from("servers")
    .update({ status: "stopped", updated_at: new Date().toISOString() })
    .eq("id", serverId);
  // Continuation job will see stopped and not redispatch
}

async function listServers() {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("servers")
    .select("id,name,status,memory_mb,startup_command")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data || [];
}

async function getLogs(serverId: string, limit = 15) {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("runtime_logs")
    .select("log_level,message,created_at")
    .eq("server_id", serverId)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).reverse();
}

async function listFiles(serverId: string, limit = 20) {
  const sb = adminSupabase();
  const { data, error } = await sb
    .from("server_files")
    .select("path,name,is_directory,size_bytes")
    .eq("server_id", serverId)
    .order("path")
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function POST(req: Request) {
  const cfg = getTelegramConfig();
  if (!cfg) {
    return Response.json(
      { error: "TELEGRAM_BOT_TOKEN / TELEGRAM_OWNER_ID belum di-set" },
      { status: 503 }
    );
  }

  let update: any;
  try {
    update = await req.json();
  } catch {
    return Response.json({ ok: true });
  }

  try {
    // Callback buttons
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message?.chat?.id;
      const data = String(cq.data || "");
      if (!isOwner(chatId, cfg.ownerId)) {
        await tg(cfg.token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Unauthorized",
          show_alert: true,
        });
        return Response.json({ ok: true });
      }
      await tg(cfg.token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "OK",
      });

      const [action, serverId] = data.split(":");
      const servers = await listServers();
      const server = servers.find((s: any) => s.id === serverId);

      if (!server) {
        await sendMessage(cfg.token, chatId, "❌ Server tidak ditemukan.");
        return Response.json({ ok: true });
      }

      if (action === "start") {
        await dispatchStart(server);
        await sendMessage(
          cfg.token,
          chatId,
          `▶️ <b>${server.name}</b> starting…\nCycle ~6 jam, auto-restart selama status bukan stopped.`
        );
      } else if (action === "stop") {
        await stopServer(server.id);
        await sendMessage(
          cfg.token,
          chatId,
          `⏹ <b>${server.name}</b> di-set <b>stopped</b>. Cycle berikutnya dibatalkan.`
        );
      } else if (action === "restart") {
        await stopServer(server.id);
        await new Promise((r) => setTimeout(r, 800));
        await dispatchStart(server);
        await sendMessage(cfg.token, chatId, `🔄 Restart <b>${server.name}</b>…`);
      } else if (action === "logs") {
        const logs = await getLogs(server.id, 12);
        const body =
          logs.length === 0
            ? "<i>Belum ada log. Start server dulu.</i>"
            : logs
                .map(
                  (l: any) =>
                    `<code>${String(l.message).slice(0, 120)}</code>`
                )
                .join("\n");
        await sendMessage(
          cfg.token,
          chatId,
          `📜 <b>Logs — ${server.name}</b>\n\n${body}`
        );
      } else if (action === "files") {
        const files = await listFiles(server.id, 15);
        const body =
          files.length === 0
            ? "<i>Kosong</i>"
            : files
                .map(
                  (f: any) =>
                    `${f.is_directory ? "📁" : "📄"} <code>${f.path}</code>`
                )
                .join("\n");
        await sendMessage(
          cfg.token,
          chatId,
          `📁 <b>Files — ${server.name}</b>\n\n${body}`
        );
      } else if (action === "detail") {
        await sendMessage(
          cfg.token,
          chatId,
          `ℹ️ <b>${server.name}</b>\nStatus: <b>${server.status}</b>\nRAM: ${server.memory_mb} MB\nStartup: <code>${server.startup_command || "node index.js"}</code>`,
          { reply_markup: serverInlineKeyboard(server.id) }
        );
      }
      return Response.json({ ok: true });
    }

    const msg = update.message;
    if (!msg?.chat?.id) return Response.json({ ok: true });
    const chatId = msg.chat.id;
    const text = String(msg.text || "").trim();

    if (!isOwner(chatId, cfg.ownerId)) {
      await sendMessage(
        cfg.token,
        chatId,
        "⛔ Bot ini private. Hanya owner yang diizinkan."
      );
      return Response.json({ ok: true });
    }

    const lower = text.toLowerCase();

    if (
      lower === "/start" ||
      lower === "🏠 menu" ||
      lower === "menu" ||
      lower.includes("order panel")
    ) {
      await sendMessage(
        cfg.token,
        chatId,
        `✨ <b>Savaar Panel Bot</b>\n\nKontrol server dari Telegram.\nPilih menu di bawah:`,
        { reply_markup: mainKeyboard() }
      );
      return Response.json({ ok: true });
    }

    if (lower.includes("my server") || lower.includes("my server") || lower === "📋 my server") {
      const servers = await listServers();
      if (!servers.length) {
        await sendMessage(cfg.token, chatId, "Belum ada server di panel.");
        return Response.json({ ok: true });
      }
      for (const s of servers) {
        const on = ["online", "starting", "queued"].includes(
          String(s.status)
        );
        await sendMessage(
          cfg.token,
          chatId,
          `${on ? "🟢" : "⚫"} <b>${s.name}</b>\nStatus: <code>${s.status}</code> · ${s.memory_mb} MB`,
          { reply_markup: serverInlineKeyboard(s.id) }
        );
      }
      return Response.json({ ok: true });
    }

    if (lower.includes("my profile") || lower.includes("profil")) {
      await sendMessage(
        cfg.token,
        chatId,
        `👤 <b>Profile</b>\nOwner ID: <code>${cfg.ownerId}</code>\nChat: <code>${chatId}</code>\nPanel: ${process.env.NEXT_PUBLIC_PANEL_URL || "Netlify"}`
      );
      return Response.json({ ok: true });
    }

    if (lower.includes("start server") || lower === "▶️ start server") {
      const servers = await listServers();
      if (!servers[0]) {
        await sendMessage(cfg.token, chatId, "Tidak ada server.");
        return Response.json({ ok: true });
      }
      // start first / or list
      if (servers.length === 1) {
        await dispatchStart(servers[0]);
        await sendMessage(
          cfg.token,
          chatId,
          `▶️ Starting <b>${servers[0].name}</b>…`
        );
      } else {
        await sendMessage(
          cfg.token,
          chatId,
          "Pilih server untuk Start:",
          {
            reply_markup: {
              inline_keyboard: servers.map((s: any) => [
                {
                  text: `▶️ ${s.name}`,
                  callback_data: `start:${s.id}`,
                },
              ]),
            },
          }
        );
      }
      return Response.json({ ok: true });
    }

    if (lower.includes("stop server") || lower === "⏹ stop server") {
      const servers = await listServers();
      await sendMessage(cfg.token, chatId, "Pilih server untuk Stop:", {
        reply_markup: {
          inline_keyboard: servers.map((s: any) => [
            { text: `⏹ ${s.name}`, callback_data: `stop:${s.id}` },
          ]),
        },
      });
      return Response.json({ ok: true });
    }

    if (lower.includes("restart")) {
      const servers = await listServers();
      await sendMessage(cfg.token, chatId, "Pilih server Restart:", {
        reply_markup: {
          inline_keyboard: servers.map((s: any) => [
            { text: `🔄 ${s.name}`, callback_data: `restart:${s.id}` },
          ]),
        },
      });
      return Response.json({ ok: true });
    }

    if (lower.includes("logs") || lower === "📜 logs") {
      const servers = await listServers();
      await sendMessage(cfg.token, chatId, "Logs server mana?", {
        reply_markup: {
          inline_keyboard: servers.map((s: any) => [
            { text: `📜 ${s.name}`, callback_data: `logs:${s.id}` },
          ]),
        },
      });
      return Response.json({ ok: true });
    }

    if (lower.includes("files") || lower === "📁 files") {
      const servers = await listServers();
      await sendMessage(cfg.token, chatId, "Files server mana?", {
        reply_markup: {
          inline_keyboard: servers.map((s: any) => [
            { text: `📁 ${s.name}`, callback_data: `files:${s.id}` },
          ]),
        },
      });
      return Response.json({ ok: true });
    }

    if (lower.includes("startup")) {
      const servers = await listServers();
      const lines = servers
        .map(
          (s: any) =>
            `• <b>${s.name}</b>\n  <code>${s.startup_command || "node index.js"}</code>`
        )
        .join("\n\n");
      await sendMessage(
        cfg.token,
        chatId,
        `⚙️ <b>Startup commands</b>\n\n${lines || "Kosong"}`
      );
      return Response.json({ ok: true });
    }

    if (lower.includes("hubungi") || lower.includes("cs")) {
      await sendMessage(
        cfg.token,
        chatId,
        "💬 Hubungi admin panel / cek Netlify + GitHub Actions logs."
      );
      return Response.json({ ok: true });
    }

    if (lower.includes("perpanjang")) {
      await sendMessage(
        cfg.token,
        chatId,
        "📅 Runtime gratis = cycle GitHub Actions ~6 jam, auto lanjut selama status online/starting."
      );
      return Response.json({ ok: true });
    }

    // fallback
    await sendMessage(
      cfg.token,
      chatId,
      "Ketik <b>Menu</b> atau /start untuk keyboard kontrol.",
      { reply_markup: mainKeyboard() }
    );
  } catch (e) {
    console.error("telegram handler", e);
    try {
      const chatId =
        update?.message?.chat?.id || update?.callback_query?.message?.chat?.id;
      if (chatId && cfg) {
        await sendMessage(
          cfg.token,
          chatId,
          `⚠️ Error: ${e instanceof Error ? e.message : "unknown"}`
        );
      }
    } catch {}
  }

  return Response.json({ ok: true });
}

/** GET: set webhook helper */
export async function GET(req: Request) {
  const cfg = getTelegramConfig();
  if (!cfg) {
    return Response.json({
      ok: false,
      error: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_OWNER_ID",
    });
  }
  const url = new URL(req.url);
  const set = url.searchParams.get("setWebhook");
  const panel =
    process.env.NEXT_PUBLIC_PANEL_URL ||
    `${url.protocol}//${url.host}`;
  if (set === "1") {
    const webhookUrl = `${panel.replace(/\/$/, "")}/api/telegram`;
    const data = await tg(cfg.token, "setWebhook", {
      url: webhookUrl,
      drop_pending_updates: true,
    });
    return Response.json({ ok: true, webhookUrl, result: data });
  }
  return Response.json({
    ok: true,
    hint: `Buka ${panel}/api/telegram?setWebhook=1 untuk set webhook`,
  });
}
