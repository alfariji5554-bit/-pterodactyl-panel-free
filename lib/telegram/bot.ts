/**
 * Telegram helpers — full panel control
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_OWNER_ID
 */

const API = (token: string) => `https://api.telegram.org/bot${token}`;

export function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const ownerId = process.env.TELEGRAM_OWNER_ID?.trim();
  if (!token || !ownerId) return null;
  return { token, ownerId };
}

export async function tg(token: string, method: string, body: Record<string, unknown>) {
  const res = await fetch(`${API(token)}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(String(data.description || `Telegram ${method} HTTP ${res.status}`));
  }
  return data;
}

export function mainKeyboard() {
  return {
    keyboard: [
      [{ text: "📋 Server Saya" }, { text: "➕ Buat Server" }],
      [{ text: "▶️ Start" }, { text: "⏹ Stop" }, { text: "🔄 Restart" }],
      [{ text: "📜 Logs" }, { text: "📁 Files" }, { text: "⚙️ Startup" }],
      [{ text: "💻 Jalankan Cmd" }, { text: "📊 Status" }],
      [{ text: "🗑 Hapus Server" }, { text: "👤 Profil" }],
      [{ text: "ℹ️ Bantuan" }, { text: "🏠 Menu" }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function serverInlineKeyboard(serverId: string, name?: string) {
  return {
    inline_keyboard: [
      [
        { text: "▶️ Start", callback_data: `start:${serverId}` },
        { text: "⏹ Stop", callback_data: `stop:${serverId}` },
        { text: "🔄 Restart", callback_data: `restart:${serverId}` },
      ],
      [
        { text: "📜 Logs", callback_data: `logs:${serverId}` },
        { text: "📁 Files", callback_data: `files:${serverId}` },
        { text: "📊 Status", callback_data: `detail:${serverId}` },
      ],
      [
        { text: "⚙️ Startup", callback_data: `startup:${serverId}` },
        { text: "💻 Cmd", callback_data: `cmd:${serverId}` },
      ],
    ],
  };
}

export function pickServerKeyboard(
  servers: { id: string; name: string }[],
  action: string
) {
  return {
    inline_keyboard: servers.map((s) => [
      { text: String(s.name).slice(0, 40), callback_data: `${action}:${s.id}` },
    ]),
  };
}

export async function sendMessage(
  token: string,
  chatId: number | string,
  text: string,
  extra: Record<string, unknown> = {}
) {
  return tg(token, "sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...extra,
  });
}

export function isOwner(chatId: number | string, ownerId: string) {
  return String(chatId) === String(ownerId);
}

export function norm(text: string) {
  return text
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
