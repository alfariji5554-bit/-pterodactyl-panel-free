/**
 * Telegram Bot helpers — control panel servers via chat.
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
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.description || `Telegram ${method} failed ${res.status}`);
  }
  return data;
}

/** Main menu — ReplyKeyboard like the photo (emoji + labels, multi-row) */
export function mainKeyboard() {
  return {
    keyboard: [
      [{ text: "🖥️ Order Panel" }, { text: "📋 My Server" }],
      [{ text: "📅 Perpanjang Panel" }, { text: "👤 My Profile" }],
      [{ text: "▶️ Start Server" }, { text: "⏹ Stop Server" }],
      [{ text: "🔄 Restart" }, { text: "📜 Logs" }],
      [{ text: "📁 Files" }, { text: "⚙️ Startup" }],
      [{ text: "💬 Hubungi CS" }, { text: "🏠 Menu" }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function serverInlineKeyboard(serverId: string) {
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
        { text: "ℹ️ Detail", callback_data: `detail:${serverId}` },
      ],
    ],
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
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export function isOwner(chatId: number | string, ownerId: string) {
  return String(chatId) === String(ownerId);
}
