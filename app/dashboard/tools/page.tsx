"use client";

import Link from "next/link";
import { MobileShell } from "@/components/MobileShell";
import {
  Database,
  Archive,
  Clock,
  Terminal,
  FolderOpen,
  Settings,
} from "lucide-react";

const TOOLS = [
  {
    href: "/dashboard/servers",
    title: "Server Manager",
    desc: "Start, stop, restart, console",
    icon: Terminal,
    color: "text-panel-accent",
  },
  {
    href: "/dashboard/servers",
    title: "File Manager",
    desc: "Upload, extract, hapus, pindah",
    icon: FolderOpen,
    color: "text-panel-success",
  },
  {
    href: "/dashboard/servers",
    title: "Database",
    desc: "Kelola DB (metadata panel)",
    icon: Database,
    color: "text-panel-warn",
  },
  {
    href: "/dashboard/servers",
    title: "Backups",
    desc: "Backup & restore file server",
    icon: Archive,
    color: "text-panel-danger",
  },
  {
    href: "/dashboard/servers",
    title: "Schedules",
    desc: "Jadwal restart / sync",
    icon: Clock,
    color: "text-panel-accent",
  },
  {
    href: "/dashboard/account",
    title: "Settings",
    desc: "Akun, Telegram bot, env",
    icon: Settings,
    color: "text-panel-muted",
  },
];

export default function ToolsPage() {
  return (
    <MobileShell title="Tools">
      <h1 className="text-xl font-black mb-1">Tools</h1>
      <p className="text-panel-muted text-sm mb-5">
        Fitur panel — buka server untuk console, files, startup.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {TOOLS.map((t) => (
          <Link key={t.title} href={t.href} className="neo-card p-4">
            <t.icon size={22} className={`${t.color} mb-3`} />
            <div className="font-bold text-sm">{t.title}</div>
            <div className="text-[11px] text-panel-muted mt-1 leading-snug">
              {t.desc}
            </div>
          </Link>
        ))}
      </div>
      <div className="neo-card p-4 mt-5 text-xs text-panel-muted leading-relaxed">
        <strong className="text-panel-text">Telegram Bot:</strong> set{" "}
        <code className="text-panel-accent">TELEGRAM_BOT_TOKEN</code> +{" "}
        <code className="text-panel-accent">TELEGRAM_OWNER_ID</code> di Netlify,
        set webhook ke{" "}
        <code className="text-panel-accent">/api/telegram</code>, lalu kontrol
        server dari chat.
      </div>
    </MobileShell>
  );
}
