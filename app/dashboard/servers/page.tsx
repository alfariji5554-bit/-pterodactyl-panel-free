"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MobileShell } from "@/components/MobileShell";
import { Plus, Search, Server, Play } from "lucide-react";

type ServerRow = {
  id: string;
  name: string;
  status: string;
  memory_mb: number;
  disk_mb: number;
  cpu_percent: number;
  created_at: string;
};

export default function ServersPage() {
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "online" | "offline">("all");
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function load() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/");
      return;
    }
    const { data } = await supabase
      .from("servers")
      .select("id,name,status,memory_mb,disk_mb,cpu_percent,created_at")
      .order("created_at", { ascending: false });
    setServers((data as ServerRow[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createServer() {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("servers")
        .insert({
          name: name.trim(),
          owner_id: user.id,
          status: "offline",
          startup_command: "node index.js",
        })
        .select("id")
        .single();
      if (error) throw error;
      setShowCreate(false);
      setName("");
      if (data?.id) router.push(`/dashboard/servers/${data.id}`);
      else await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal membuat server");
    } finally {
      setCreating(false);
    }
  }

  const filtered = servers.filter((s) => {
    const on = ["online", "starting", "queued"].includes(s.status);
    if (filter === "online" && !on) return false;
    if (filter === "offline" && on) return false;
    if (q && !s.name.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const onlineCount = servers.filter((s) =>
    ["online", "starting", "queued"].includes(s.status)
  ).length;

  return (
    <MobileShell
      title="Servers"
      right={
        <button
          onClick={() => setShowCreate(true)}
          className="neo-btn bg-panel-accent text-white text-xs px-3 py-1.5 rounded-xl flex items-center gap-1"
        >
          <Plus size={14} /> Buat
        </button>
      }
    >
      <h1 className="text-xl font-black mb-1">Daftar Server</h1>
      <p className="text-panel-muted text-sm mb-4">
        Kelola semua server kamu di sini.
      </p>

      {/* Search */}
      <div className="relative mb-3">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-panel-muted"
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari server..."
          className="w-full bg-panel-surface border-2 border-panel-border rounded-xl pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:border-panel-accent"
        />
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-4 overflow-x-auto">
        {(
          [
            ["all", `Semua ${servers.length}`],
            ["online", `Online ${onlineCount}`],
            ["offline", `Offline ${servers.length - onlineCount}`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 whitespace-nowrap ${
              filter === k
                ? "bg-panel-accent/20 border-panel-accent text-panel-accent"
                : "bg-panel-surface border-panel-border text-panel-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="skeleton h-16" />
          <div className="skeleton h-16" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="neo-card p-8 text-center text-panel-muted text-sm">
          Belum ada server. Klik <strong>+ Buat</strong> untuk membuat.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((s) => {
            const on = ["online", "starting", "queued"].includes(s.status);
            return (
              <Link
                key={s.id}
                href={`/dashboard/servers/${s.id}`}
                className="neo-card p-3.5 flex items-center gap-3"
              >
                <div className="w-12 h-12 rounded-xl bg-panel-elevated border-2 border-panel-border flex items-center justify-center shrink-0">
                  <Server size={20} className="text-panel-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold truncate">{s.name}</div>
                  <div className="text-[11px] text-panel-muted font-medium mt-0.5 flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        on ? "bg-panel-success pulse-dot" : "bg-panel-muted"
                      }`}
                    />
                    {s.status} · {s.memory_mb}MB · CPU {s.cpu_percent}%
                  </div>
                </div>
                <div className="w-10 h-10 rounded-full bg-panel-accent border-2 border-black shadow-neo-sm flex items-center justify-center">
                  <Play size={16} className="text-white ml-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="neo-card w-full max-w-md p-5">
            <h3 className="font-black text-lg mb-3">Buat Server</h3>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama server"
              className="w-full bg-panel-bg border-2 border-panel-border rounded-xl px-3 py-2.5 text-sm mb-4 focus:outline-none focus:border-panel-accent"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 neo-btn bg-panel-elevated text-sm py-2.5 rounded-xl"
              >
                Batal
              </button>
              <button
                onClick={createServer}
                disabled={creating || !name.trim()}
                className="flex-1 neo-btn bg-panel-accent text-white text-sm py-2.5 rounded-xl"
              >
                {creating ? "..." : "Buat"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
