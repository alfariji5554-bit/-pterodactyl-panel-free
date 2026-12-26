"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { MobileShell } from "@/components/MobileShell";
import {
  User,
  Shield,
  Bell,
  Palette,
  Key,
  Info,
  LogOut,
  ChevronRight,
} from "lucide-react";

export default function AccountPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }
      setEmail(user.email ?? null);
      setLoading(false);
    })();
  }, [router, supabase]);

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const items = [
    { icon: User, label: "Informasi Akun", sub: email || "—" },
    { icon: Shield, label: "Keamanan", sub: "Password & session" },
    { icon: Palette, label: "Tema & Tampilan", sub: "Neobrutalism dark" },
    { icon: Bell, label: "Notifikasi", sub: "Telegram + panel" },
    { icon: Key, label: "API Access", sub: "GitHub + Supabase" },
    { icon: Info, label: "Tentang Panel", sub: "Ptero Free v0.3" },
  ];

  return (
    <MobileShell title="Profil">
      {loading ? (
        <div className="skeleton h-32" />
      ) : (
        <>
          <div className="flex flex-col items-center mb-6">
            <div className="w-20 h-20 rounded-full bg-panel-accent border-3 border-black shadow-neo flex items-center justify-center text-2xl font-black mb-3">
              {(email || "U")[0].toUpperCase()}
            </div>
            <h1 className="font-black text-lg">{email?.split("@")[0]}</h1>
            <p className="text-panel-muted text-xs font-semibold mt-0.5">
              Member · Admin
            </p>
          </div>

          <div className="neo-card divide-y-2 divide-panel-border overflow-hidden">
            {items.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 px-4 py-3.5"
              >
                <item.icon size={18} className="text-panel-accent shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold">{item.label}</div>
                  <div className="text-[11px] text-panel-muted truncate">
                    {item.sub}
                  </div>
                </div>
                <ChevronRight size={16} className="text-panel-muted" />
              </div>
            ))}
          </div>

          <button
            onClick={logout}
            className="neo-btn w-full mt-5 bg-panel-danger/20 text-panel-danger border-panel-danger/40 py-3 rounded-xl flex items-center justify-center gap-2 text-sm"
          >
            <LogOut size={16} /> Logout
          </button>
        </>
      )}
    </MobileShell>
  );
}
