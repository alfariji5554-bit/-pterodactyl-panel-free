"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";

export default function DashboardPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, online: 0, offline: 0 });
  const router = useRouter();
  const supabase = createClient();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/"); return; }
      setEmail(user.email ?? null);
      const { data: servers } = await supabase.from("servers").select("status");
      const rows = (servers || []) as Array<{ status: string }>;
      setStats({
        total: rows.length,
        online: rows.filter((s) => ["online", "starting", "queued"].includes(s.status)).length,
        offline: rows.filter((s) => !["online", "starting", "queued"].includes(s.status)).length,
      });
      setLoading(false);
    }
    load();
  }, [router, supabase]);

  useEffect(() => {
    if (!loading && rootRef.current) {
      gsap.fromTo(rootRef.current.querySelectorAll("[data-anim]"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, duration: 0.4, ease: "power2.out" });
    }
  }, [loading]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-panel-muted">Memuat...</div>;
  }

  return (
    <div className="min-h-screen flex" ref={rootRef}>
      <aside className="w-64 bg-panel-card border-r-3 border-panel-border p-4 flex flex-col shrink-0">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-lg bg-panel-accent border-2 border-black shadow-neo-sm flex items-center justify-center font-black text-sm">P</div>
          <span className="font-black tracking-tight">Ptero Free</span>
        </div>
        <nav className="space-y-1 flex-1 text-sm font-semibold">
          <Link href="/dashboard" className="block px-3 py-2 rounded-lg bg-panel-accent/20 text-panel-accent border-2 border-panel-accent/40">Dashboard</Link>
          <Link href="/dashboard/servers" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Servers</Link>
          <Link href="/dashboard/account" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Account</Link>
        </nav>
        <button onClick={handleLogout} className="mt-4 text-sm text-red-400 hover:text-red-300 text-left px-3 font-semibold">Logout</button>
      </aside>

      <main className="flex-1 p-6 md:p-8 overflow-auto">
        <h1 data-anim className="text-2xl font-black mb-1">Dashboard</h1>
        <p data-anim className="text-panel-muted text-sm mb-8">Selamat datang, {email}</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {[
            { label: "Total Server", value: stats.total, color: "text-white" },
            { label: "Online / Starting", value: stats.online, color: "text-green-400" },
            { label: "Offline", value: stats.offline, color: "text-panel-muted" },
          ].map((c) => (
            <div key={c.label} data-anim className="neo-card p-5">
              <div className="text-panel-muted text-xs font-bold uppercase tracking-wide">{c.label}</div>
              <div className={`text-3xl font-black mt-1 ${c.color}`}>{c.value}</div>
            </div>
          ))}
        </div>

        <div data-anim className="neo-card p-6">
          <h2 className="font-black mb-2">Runtime info</h2>
          <p className="text-sm text-panel-muted leading-relaxed">
            Server dijalankan lewat GitHub Actions (maks ~6 jam/job). Setelah job selesai, cycle berikutnya
            langsung di-dispatch otomatis selama status bukan stopped. File tersimpan di Supabase — tidak hilang antar cycle.
          </p>
          <Link href="/dashboard/servers" className="inline-block mt-4 neo-btn bg-panel-accent text-white text-sm px-4 py-2 rounded-lg">
            Kelola Servers →
          </Link>
        </div>
      </main>
    </div>
  );
}
