"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MobileShell } from "@/components/MobileShell";
import { HardDrive, Server, Activity, Users, Play } from "lucide-react";

type ServerRow = {
  id: string;
  name: string;
  status: string;
  memory_mb: number;
  disk_mb: number;
  cpu_percent: number;
};

export default function DashboardPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push("/");
          return;
        }
        if (cancelled) return;
        setEmail(user.email ?? null);
        const { data, error: qErr } = await supabase
          .from("servers")
          .select("id,name,status,memory_mb,disk_mb,cpu_percent")
          .order("created_at", { ascending: false });
        if (qErr) throw qErr;
        if (!cancelled) setServers((data as ServerRow[]) || []);
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Gagal memuat dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [router, supabase]);

  const online = servers.filter((s) =>
    ["online", "starting", "queued"].includes(s.status)
  ).length;
  const offline = servers.length - online;
  const totalDisk = servers.reduce((a, s) => a + (s.disk_mb || 0), 0);

  if (loading) {
    return (
      <MobileShell title="Dashboard">
        <div className="space-y-3">
          <div className="skeleton h-24" />
          <div className="grid grid-cols-2 gap-3">
            <div className="skeleton h-20" />
            <div className="skeleton h-20" />
            <div className="skeleton h-20" />
            <div className="skeleton h-20" />
          </div>
        </div>
      </MobileShell>
    );
  }

  return (
    <MobileShell
      title="Dashboard"
      right={
        <div className="w-8 h-8 rounded-full bg-panel-accent/30 border-2 border-panel-accent flex items-center justify-center text-xs font-black">
          {(email || "U")[0].toUpperCase()}
        </div>
      }
    >
      {/* Welcome */}
      <section className="neo-card p-4 mb-4 relative overflow-hidden">
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-3xl bg-panel-accent/20 border-2 border-panel-accent/30 rotate-12" />
        <p className="text-panel-muted text-xs font-bold uppercase tracking-wider mb-1">
          Welcome back
        </p>
        <h1 className="text-xl font-black truncate relative z-10">
          {email?.split("@")[0] || "Admin"} 👋
        </h1>
        <p className="text-panel-muted text-sm mt-1 relative z-10">
          Kelola server kamu dengan mudah di panel free.
        </p>
      </section>

      {error && (
        <div className="mb-4 text-sm text-panel-danger bg-panel-danger/10 border-2 border-panel-danger/30 rounded-xl px-3 py-2 font-medium">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        {[
          {
            label: "Total Servers",
            value: servers.length,
            icon: Server,
            color: "text-panel-accent",
          },
          {
            label: "Online",
            value: online,
            icon: Activity,
            color: "text-panel-success",
          },
          {
            label: "Offline",
            value: offline,
            icon: Users,
            color: "text-panel-muted",
          },
          {
            label: "Disk Alloc",
            value: `${(totalDisk / 1024).toFixed(1)} GB`,
            icon: HardDrive,
            color: "text-panel-warn",
          },
        ].map((c) => (
          <div key={c.label} className="neo-card p-3.5">
            <div className="flex items-center justify-between mb-2">
              <c.icon size={16} className={c.color} />
            </div>
            <div className={`text-2xl font-black ${c.color}`}>{c.value}</div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-panel-muted mt-0.5">
              {c.label}
            </div>
          </div>
        ))}
      </div>

      {/* Your servers */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-black text-sm">Your Servers</h2>
        <Link
          href="/dashboard/servers"
          className="text-xs font-bold text-panel-accent"
        >
          Lihat Semua →
        </Link>
      </div>

      {servers.length === 0 ? (
        <div className="neo-card p-6 text-center text-panel-muted text-sm">
          Belum ada server.{" "}
          <Link href="/dashboard/servers" className="text-panel-accent font-bold">
            Buat sekarang
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {servers.slice(0, 5).map((s) => {
            const on = ["online", "starting", "queued"].includes(s.status);
            return (
              <Link
                key={s.id}
                href={`/dashboard/servers/${s.id}`}
                className="neo-card p-3.5 flex items-center gap-3 active:scale-[0.99] transition"
              >
                <div className="w-11 h-11 rounded-xl bg-panel-elevated border-2 border-panel-border flex items-center justify-center shrink-0">
                  <Server size={18} className="text-panel-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{s.name}</div>
                  <div className="text-[11px] text-panel-muted font-medium flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        on ? "bg-panel-success pulse-dot" : "bg-panel-muted"
                      }`}
                    />
                    {s.status} · {s.memory_mb} MB
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-panel-accent/20 border-2 border-panel-accent/40 flex items-center justify-center">
                  <Play size={14} className="text-panel-accent ml-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="neo-card p-4 mt-5 text-xs text-panel-muted leading-relaxed">
        <span className="font-bold text-panel-text">Runtime:</span> GitHub
        Actions max ~6 jam/job. Setelah selesai, cycle berikutnya auto-dispatch
        selama status bukan stopped. File tersimpan di Supabase.
      </div>
    </MobileShell>
  );
}
