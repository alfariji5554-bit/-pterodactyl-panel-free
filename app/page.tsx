"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import gsap from "gsap";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { y: 36, opacity: 0, scale: 0.97 },
        { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: "power3.out" }
      );
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen min-h-[100dvh] flex items-center justify-center p-4 bg-panel-bg">
      <div ref={cardRef} className="w-full max-w-md neo-card p-7">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-panel-accent text-white text-2xl font-black border-2 border-black shadow-neo mb-4">
            S
          </div>
          <h1 className="text-2xl font-black tracking-tight">Savaar Panel</h1>
          <p className="text-panel-muted text-sm mt-1 font-medium">
            Free · Supabase + GitHub Actions
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-panel-muted mb-1.5 uppercase tracking-wide">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-panel-bg border-2 border-panel-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-panel-accent transition"
              placeholder="email@contoh.com"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-panel-muted mb-1.5 uppercase tracking-wide">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-panel-bg border-2 border-panel-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-panel-accent transition"
              placeholder="minimal 6 karakter"
            />
          </div>
          {error && (
            <div className="text-panel-danger text-sm bg-panel-danger/10 border-2 border-panel-danger/30 rounded-xl px-3 py-2 font-medium">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full neo-btn bg-panel-accent text-white rounded-xl py-3 text-sm"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>
        <p className="text-center text-[11px] text-panel-muted mt-6 font-medium">
          Akses privat · Buat user di Supabase Auth
        </p>
      </div>
    </div>
  );
}
