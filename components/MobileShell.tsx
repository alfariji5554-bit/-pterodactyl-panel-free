"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Server, Wrench, User } from "lucide-react";
import { ReactNode } from "react";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: Home },
  { href: "/dashboard/servers", label: "Servers", icon: Server },
  { href: "/dashboard/tools", label: "Tools", icon: Wrench },
  { href: "/dashboard/account", label: "Profil", icon: User },
];

export function MobileShell({
  children,
  title,
  right,
  hideNav,
}: {
  children: ReactNode;
  title?: string;
  right?: ReactNode;
  hideNav?: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen min-h-[100dvh] bg-panel-bg text-panel-text flex flex-col">
      {/* Top glass bar */}
      <header className="glass-top sticky top-0 z-40 pt-safe">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-panel-accent border-2 border-black shadow-neo-sm flex items-center justify-center font-black text-sm shrink-0">
              S
            </div>
            <div className="min-w-0">
              <div className="font-black text-sm leading-tight truncate">
                {title || "Savaar Panel"}
              </div>
              <div className="text-[10px] text-panel-muted font-semibold tracking-wide">
                Pterodactyl Free
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">{right}</div>
        </div>
      </header>

      <main className={`flex-1 px-4 pt-4 ${hideNav ? "pb-6" : "pb-nav"}`}>{children}</main>

      {!hideNav && (
        <nav className="fixed bottom-0 inset-x-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="glass-nav rounded-2xl px-2 py-2 flex items-stretch justify-around max-w-lg mx-auto">
            {NAV.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-xl transition ${
                    active
                      ? "text-panel-accent bg-panel-accent/15"
                      : "text-panel-muted hover:text-panel-text"
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                  <span className="text-[10px] font-bold">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
