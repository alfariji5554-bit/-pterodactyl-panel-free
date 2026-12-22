"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Server = {
  id: string;
  name: string;
  status: string;
  memory_mb: number;
  disk_mb: number;
  cpu_percent: number;
};

export default function ServersPage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/"); return; }
    const { data } = await supabase.from("servers").select("*").order("created_at", { ascending: false });
    setServers((data as Server[]) || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function createServer(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("servers").insert({
      owner_id: user.id,
      name: name.trim(),
      status: "offline",
      memory_mb: 1024,
      disk_mb: 5120,
      cpu_percent: 100,
      startup_command: "node index.js",
    });
    setCreating(false);
    if (error) { alert(error.message); return; }
    setName("");
    setShowCreate(false);
    await load();
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-panel-muted">Memuat servers...</div>;
  }

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-panel-card border-r-3 border-panel-border p-4 flex flex-col shrink-0">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-lg bg-panel-accent border-2 border-black shadow-neo-sm flex items-center justify-center font-black text-sm">P</div>
          <span className="font-black">Ptero Free</span>
        </div>
        <nav className="space-y-1 flex-1 text-sm font-semibold">
          <Link href="/dashboard" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Dashboard</Link>
          <Link href="/dashboard/servers" className="block px-3 py-2 rounded-lg bg-panel-accent/20 text-panel-accent border-2 border-panel-accent/40">Servers</Link>
          <Link href="/dashboard/account" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Account</Link>
        </nav>
        <button onClick={handleLogout} className="mt-4 text-sm text-red-400 text-left px-3 font-semibold">Logout</button>
      </aside>

      <main className="flex-1 p-6 md:p-8 overflow-auto">
        <div className="flex items-center justify-between gap-3 mb-6">
          <h1 className="text-2xl font-black">Servers</h1>
          <button onClick={() => setShowCreate(true)} className="neo-btn bg-panel-accent text-white text-sm px-4 py-2 rounded-lg">+ Create Server</button>
        </div>

        {showCreate && (
          <form onSubmit={createServer} className="neo-card p-4 mb-6 flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs font-bold text-panel-muted">Nama server</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full mt-1 bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2 text-sm" placeholder="bot-discord-1" required />
            </div>
            <button type="submit" disabled={creating} className="neo-btn bg-green-600 text-white text-sm px-4 py-2 rounded-lg">{creating ? "..." : "Buat"}</button>
            <button type="button" onClick={() => setShowCreate(false)} className="text-sm text-panel-muted px-2">Batal</button>
          </form>
        )}

        {servers.length === 0 ? (
          <div className="neo-card p-8 text-center text-panel-muted text-sm">
            Belum ada server. Klik <strong>+ Create Server</strong>.
          </div>
        ) : (
          <div className="space-y-3">
            {servers.map((s) => (
              <Link key={s.id} href={`/dashboard/servers/${s.id}`} className="neo-card p-4 flex items-center justify-between hover:border-panel-accent transition block">
                <div>
                  <div className="font-bold">{s.name}</div>
                  <div className="text-xs text-panel-muted mt-0.5">RAM {s.memory_mb} MB · Disk {s.disk_mb} MB · CPU {s.cpu_percent}%</div>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border-2 ${
                  ["online", "starting", "queued"].includes(s.status)
                    ? "bg-green-500/15 text-green-400 border-green-500/40"
                    : "bg-panel-border text-panel-muted border-panel-border"
                }`}>{s.status}</span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
