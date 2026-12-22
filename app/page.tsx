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
        { y: 40, opacity: 0, scale: 0.96 },
        { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: "power3.out" }
      );
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div
        ref={cardRef}
        className="w-full max-w-md neo-card p-8"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-panel-accent text-white text-2xl font-black border-3 border-black shadow-neo mb-4">
            P
          </div>
          <h1 className="text-2xl font-black tracking-tight">Pterodactyl Panel</h1>
          <p className="text-panel-muted text-sm mt-1">Free · Supabase + GitHub Actions</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-panel-muted mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-panel-accent transition"
              placeholder="email@contoh.com"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-panel-muted mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-panel-accent transition"
              placeholder="minimal 6 karakter"
            />
          </div>
          {error && (
            <div className="text-red-400 text-sm bg-red-400/10 border-2 border-red-400/30 rounded-lg px-3 py-2 font-medium">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full neo-btn bg-panel-accent text-white rounded-lg py-2.5 text-sm"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>
        <p className="text-center text-xs text-panel-muted mt-6">
          Akses privat. Buat akun admin lewat Supabase Dashboard.
        </p>
      </div>
    </div>
  );
}
