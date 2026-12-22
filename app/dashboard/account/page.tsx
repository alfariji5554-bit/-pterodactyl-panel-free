"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AccountPage() {
  const [email, setEmail] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push("/");
      else setEmail(user.email ?? null);
    });
  }, []);

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-panel-card border-r-3 border-panel-border p-4 flex flex-col shrink-0">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-lg bg-panel-accent border-2 border-black shadow-neo-sm flex items-center justify-center font-black text-sm">P</div>
          <span className="font-black">Ptero Free</span>
        </div>
        <nav className="space-y-1 flex-1 text-sm font-semibold">
          <Link href="/dashboard" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Dashboard</Link>
          <Link href="/dashboard/servers" className="block px-3 py-2 rounded-lg text-panel-muted hover:bg-panel-border/50">Servers</Link>
          <Link href="/dashboard/account" className="block px-3 py-2 rounded-lg bg-panel-accent/20 text-panel-accent border-2 border-panel-accent/40">Account</Link>
        </nav>
      </aside>
      <main className="flex-1 p-8">
        <h1 className="text-2xl font-black mb-4">Account</h1>
        <div className="neo-card p-6 max-w-md">
          <div className="text-xs font-bold text-panel-muted uppercase">Email</div>
          <div className="font-semibold mt-1">{email}</div>
        </div>
      </main>
    </div>
  );
}
