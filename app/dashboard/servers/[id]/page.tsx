"use client";

import { useEffect, useState, use, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import JSZip from "jszip";
import gsap from "gsap";

type Server = {
  id: string;
  name: string;
  status: string;
  memory_mb: number;
  disk_mb: number;
  cpu_percent: number;
  startup_command: string | null;
};

type FileRow = {
  id?: number;
  path: string;
  name: string;
  is_directory: boolean;
  size_bytes: number;
  storage_path?: string;
};

type RuntimeLog = {
  id: number;
  log_level: string;
  message: string;
  created_at: string;
};

type Tab = "console" | "files" | "startup" | "settings" | "network" | "backups" | "activity";

function Gauge({ label, value, max, unit, color }: { label: string; value: number; max: number; unit: string; color: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div className="neo-card p-4">
      <div className="flex justify-between text-xs font-bold mb-2">
        <span className="text-panel-muted uppercase tracking-wide">{label}</span>
        <span className={color}>{value}{unit} / {max}{unit}</span>
      </div>
      <div className="h-3 bg-panel-bg border-2 border-panel-border rounded-full overflow-hidden">
        <div className={`h-full ${color.replace("text-", "bg-")} transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <div className="text-right text-[10px] text-panel-muted mt-1 font-mono">{pct}%</div>
    </div>
  );
}

export default function ServerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [server, setServer] = useState<Server | null>(null);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [tab, setTab] = useState<Tab>("console");
  const [startup, setStartup] = useState("node index.js");
  const [logs, setLogs] = useState<string[]>([]);
  const [runtimeLogs, setRuntimeLogs] = useState<RuntimeLog[]>([]);
  const [runtimeLogError, setRuntimeLogError] = useState<string | null>(null);
  const [runtimeLogLoading, setRuntimeLogLoading] = useState(true);
  const [runUrl, setRunUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [currentPath, setCurrentPath] = useState("/");
  const [cmd, setCmd] = useState("");
  const [mem, setMem] = useState(1024);
  const [disk, setDisk] = useState(5120);
  const [cpu, setCpu] = useState(100);
  const consoleEnd = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();

  function addLog(msg: string) {
    const time = new Date().toLocaleTimeString("id-ID");
    setLogs((prev) => [`[${time}] ${msg}`, ...prev].slice(0, 200));
  }

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/"); return; }
    const { data: s, error } = await supabase.from("servers").select("*").eq("id", id).single();
    if (error || !s) { router.push("/dashboard/servers"); return; }
    setServer(s);
    setStartup(s.startup_command || "node index.js");
    setMem(s.memory_mb); setDisk(s.disk_mb); setCpu(Number(s.cpu_percent));
    const { data: f } = await supabase.from("server_files").select("id, path, name, is_directory, size_bytes, storage_path").eq("server_id", id).order("name");
    setFiles(f || []);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    void load();
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/runtime/status?serverId=${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!response.ok || !active) return;
        const result = await response.json();
        if (result.status) setServer((c) => (c ? { ...c, status: result.status } : c));
        if (result.runUrl) setRunUrl(result.runUrl);
      } catch {}
    }, 8000);
    return () => { active = false; window.clearInterval(timer); };
  }, [id]);

  useEffect(() => {
    let active = true, lastId = 0, polling = false;
    setRuntimeLogs([]); setRuntimeLogError(null); setRuntimeLogLoading(true);
    async function poll() {
      if (polling || !active) return;
      polling = true;
      try {
        const q = new URLSearchParams({ serverId: id, after: String(lastId) });
        const response = await fetch(`/api/runtime/logs?${q}`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Gagal log");
        if (!active) return;
        const incoming: RuntimeLog[] = Array.isArray(result.logs) ? result.logs : [];
        if (incoming.length) {
          setRuntimeLogs((prev) => {
            const ids = new Set(prev.map((i) => i.id));
            return [...prev, ...incoming.filter((i) => !ids.has(i.id))].slice(-800);
          });
          const nums = incoming.map((i) => Number(i.id)).filter((v) => Number.isSafeInteger(v) && v > 0);
          if (nums.length) lastId = Math.max(lastId, ...nums);
        }
        if (Number.isSafeInteger(Number(result.lastId)) && Number(result.lastId) > lastId) lastId = Number(result.lastId);
        setRuntimeLogError(null);
      } catch (e) {
        if (active) setRuntimeLogError(e instanceof Error ? e.message : "Gagal log");
      } finally {
        if (active) setRuntimeLogLoading(false);
        polling = false;
      }
    }
    void poll();
    const timer = window.setInterval(() => void poll(), 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [id]);

  useEffect(() => {
    consoleEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [runtimeLogs.length]);

  async function runtimeAction(action: "start" | "stop") {
    if (!server) return;
    try {
      addLog(action === "start" ? "Start → GitHub Actions..." : "Stop...");
      const response = await fetch(`/api/runtime/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId: server.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal");
      addLog(result.message || "OK");
      if (result.runUrl) { setRunUrl(result.runUrl); addLog(result.runUrl); }
      await load();
    } catch (e) {
      const m = e instanceof Error ? e.message : "Error";
      addLog("ERROR: " + m);
      alert(m);
    }
  }

  async function handleRestart() {
    await runtimeAction("stop");
    await new Promise((r) => setTimeout(r, 1200));
    await runtimeAction("start");
  }

  async function saveStartup() {
    if (!server) return;
    const { error } = await supabase.from("servers").update({ startup_command: startup }).eq("id", server.id);
    if (error) alert(error.message);
    else { addLog("Startup saved: " + startup); setServer({ ...server, startup_command: startup }); }
  }

  async function saveSettings() {
    if (!server) return;
    const { error } = await supabase.from("servers").update({
      memory_mb: mem, disk_mb: disk, cpu_percent: cpu, updated_at: new Date().toISOString(),
    }).eq("id", server.id);
    if (error) alert(error.message);
    else { addLog("Settings saved"); await load(); }
  }

  function filesInPath() {
    const prefix = currentPath === "/" ? "/" : currentPath.replace(/\/?$/, "/");
    return files.filter((f) => {
      if (currentPath === "/") {
        const rest = f.path.replace(/^\//, "");
        return !rest.includes("/") || (f.is_directory && rest.split("/").length === 1);
      }
      if (!f.path.startsWith(prefix) && f.path !== currentPath.replace(/\/$/, "")) return false;
      const rel = f.path.slice(prefix.length);
      return rel && !rel.includes("/");
    });
  }

  // Also show virtual folders from nested paths
  function virtualFolders(): string[] {
    const prefix = currentPath === "/" ? "/" : currentPath.replace(/\/?$/, "/");
    const set = new Set<string>();
    for (const f of files) {
      if (!f.path.startsWith(prefix === "/" ? "/" : prefix) && prefix !== "/") continue;
      const rel = f.path.replace(/^\//, "");
      const base = currentPath === "/" ? rel : rel.slice(prefix.replace(/^\//, "").length);
      const parts = base.split("/").filter(Boolean);
      if (parts.length > 1) set.add(parts[0]);
    }
    return Array.from(set);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !server) return;
    if (file.size > 20 * 1024 * 1024) { alert("Maks 20 MB"); return; }
    setUploading(true);
    const rel = (currentPath === "/" ? "" : currentPath.replace(/^\//, "").replace(/\/?$/, "/")) + file.name;
    const storagePath = `${server.id}/${rel}`;
    const displayPath = "/" + rel;
    addLog(`Upload ${displayPath}...`);
    try {
      const { error: upErr } = await supabase.storage.from("server-files").upload(storagePath, file, { upsert: true });
      if (upErr) { addLog("Upload gagal: " + upErr.message); alert(upErr.message); return; }
      const { error: metaErr } = await supabase.from("server_files").upsert({
        server_id: server.id, path: displayPath, name: file.name, is_directory: false,
        size_bytes: file.size, storage_path: storagePath,
      }, { onConflict: "server_id,path" });
      if (metaErr) { addLog("Metadata gagal: " + metaErr.message); return; }
      addLog("Uploaded: " + displayPath);
      await load();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDownload(file: FileRow) {
    if (!server) return;
    const storagePath = file.storage_path || `${server.id}/${file.name}`;
    const { data, error } = await supabase.storage.from("server-files").download(storagePath);
    if (error || !data) { alert("Download gagal"); return; }
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    addLog("Downloaded: " + file.name);
  }

  async function handleExtract(file: FileRow) {
    if (!server || !file.name.toLowerCase().endsWith(".zip")) { alert("Hanya .zip"); return; }
    addLog(`Extract ${file.name}...`);
    const storagePath = file.storage_path || `${server.id}/${file.name}`;
    const { data, error } = await supabase.storage.from("server-files").download(storagePath);
    if (error || !data) { addLog("Extract gagal"); return; }
    try {
      const zip = await JSZip.loadAsync(data);
      let count = 0, totalBytes = 0;
      const baseDir = currentPath === "/" ? "" : currentPath.replace(/^\//, "").replace(/\/?$/, "/");
      for (const entryName of Object.keys(zip.files)) {
        const entry = zip.files[entryName];
        if (entry.dir) continue;
        const relativePath = (baseDir + entryName.replace(/\\/g, "/").replace(/^\/+/, "")).replace(/^\/+/, "");
        const parts = relativePath.split("/");
        if (!relativePath || parts.some((p) => !p || p === "." || p === "..")) throw new Error("Path tidak aman: " + entryName);
        const content = await entry.async("blob");
        totalBytes += content.size;
        if (content.size > 20 * 1024 * 1024 || totalBytes > 100 * 1024 * 1024) throw new Error("ZIP terlalu besar");
        const extractedStorage = `${server.id}/${relativePath}`;
        const { error: uErr } = await supabase.storage.from("server-files").upload(extractedStorage, content, { upsert: true });
        if (uErr) throw new Error(uErr.message);
        await supabase.from("server_files").upsert({
          server_id: server.id, path: "/" + relativePath, name: parts[parts.length - 1],
          is_directory: false, size_bytes: content.size, storage_path: extractedStorage,
        }, { onConflict: "server_id,path" });
        count++;
      }
      addLog(`Extract selesai: ${count} file (struktur folder dipertahankan di path saat ini)`);
      await load();
    } catch (err: unknown) {
      const m = err instanceof Error ? err.message : "Error";
      addLog("Extract error: " + m);
      alert(m);
    }
  }

  async function handleDeleteFile(file: FileRow) {
    if (!server || !confirm(`Hapus ${file.name}?`)) return;
    const storagePath = file.storage_path || `${server.id}/${file.name}`;
    await supabase.storage.from("server-files").remove([storagePath]);
    let q = supabase.from("server_files").delete();
    if (file.id) q = q.eq("id", file.id);
    else q = q.eq("server_id", server.id).eq("path", file.path);
    await q;
    addLog("Deleted: " + file.name);
    await load();
  }

  async function handleMove(file: FileRow) {
    if (!server) return;
    const dest = prompt("Pindah ke path (contoh: /folder/nama.ext)", file.path);
    if (!dest || dest === file.path) return;
    const clean = dest.startsWith("/") ? dest : "/" + dest;
    const newName = clean.split("/").filter(Boolean).pop() || file.name;
    const rel = clean.replace(/^\//, "");
    const newStorage = `${server.id}/${rel}`;
    // download + reupload
    const oldStorage = file.storage_path || `${server.id}/${file.name}`;
    const { data, error } = await supabase.storage.from("server-files").download(oldStorage);
    if (error || !data) { alert("Gagal baca file lama"); return; }
    const { error: up } = await supabase.storage.from("server-files").upload(newStorage, data, { upsert: true });
    if (up) { alert(up.message); return; }
    await supabase.storage.from("server-files").remove([oldStorage]);
    await supabase.from("server_files").delete().eq("server_id", server.id).eq("path", file.path);
    await supabase.from("server_files").upsert({
      server_id: server.id, path: clean, name: newName, is_directory: false,
      size_bytes: file.size_bytes, storage_path: newStorage,
    }, { onConflict: "server_id,path" });
    addLog(`Moved ${file.path} → ${clean}`);
    await load();
  }

  function sendCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!cmd.trim()) return;
    addLog(`$ ${cmd}`);
    // Catatan: stdin ke proses GHA tidak tersedia dari browser.
    // Command dicatat di activity log panel. Untuk stdin nyata butuh runner khusus.
    setRuntimeLogs((prev) => [
      ...prev,
      { id: Date.now(), log_level: "info", message: `[panel] command submitted: ${cmd}`, created_at: new Date().toISOString() },
    ]);
    setCmd("");
  }

  if (loading || !server) {
    return <div className="min-h-screen flex items-center justify-center text-panel-muted">Memuat server...</div>;
  }

  const isOnline = ["online", "starting", "queued"].includes(server.status);
  const usedDisk = Math.round(files.reduce((a, f) => a + (f.size_bytes || 0), 0) / (1024 * 1024));
  const tabs: Tab[] = ["console", "files", "startup", "settings", "network", "backups", "activity"];

  function logColor(level: string) {
    switch (level.toLowerCase()) {
      case "error": case "fatal": return "text-red-400";
      case "warning": case "warn": return "text-yellow-300";
      case "debug": return "text-panel-muted";
      default: return "text-green-400/90";
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-panel-bg text-white">
      <header className="bg-panel-card border-b-3 border-panel-border px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/dashboard/servers" className="text-panel-muted hover:text-white text-sm font-semibold shrink-0">← Servers</Link>
          <span className="font-black truncate">{server.name}</span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full border-2 shrink-0 ${
            isOnline ? "bg-green-500/20 text-green-400 border-green-500/40" : "bg-panel-border text-panel-muted border-panel-border"
          }`}>
            {isOnline && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5 pulse-dot" />}
            {server.status}
          </span>
        </div>
        <div className="flex gap-2 shrink-0">
          <button onClick={() => runtimeAction("start")} disabled={isOnline} className="neo-btn bg-green-600 text-white text-xs px-3 py-1.5 rounded-lg">Start</button>
          <button onClick={handleRestart} className="neo-btn bg-yellow-600 text-white text-xs px-3 py-1.5 rounded-lg">Restart</button>
          <button onClick={() => runtimeAction("stop")} disabled={server.status === "offline"} className="neo-btn bg-red-600 text-white text-xs px-3 py-1.5 rounded-lg">Stop</button>
        </div>
      </header>

      {/* Resource gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 border-b border-panel-border">
        <Gauge label="CPU alloc" value={isOnline ? Math.min(cpu, Math.round(cpu * 0.35)) : 0} max={cpu} unit="%" color="text-blue-400" />
        <Gauge label="Memory" value={isOnline ? Math.min(mem, Math.round(mem * 0.4)) : 0} max={mem} unit=" MB" color="text-purple-400" />
        <Gauge label="Disk used" value={usedDisk} max={disk} unit=" MB" color="text-emerald-400" />
      </div>
      <p className="px-4 pb-2 text-[10px] text-panel-muted">CPU/RAM gauge = alokasi + estimasi saat online (GitHub Actions tidak expose metrik proses live). Disk = total file di storage.</p>

      <div className="bg-panel-card border-b border-panel-border px-2 flex gap-0.5 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-2.5 text-xs font-bold capitalize whitespace-nowrap ${
            tab === t ? "text-panel-accent border-b-2 border-panel-accent" : "text-panel-muted hover:text-white"
          }`}>{t}</button>
        ))}
      </div>

      <main className="flex-1 p-4 overflow-auto">
        {tab === "console" && (
          <div className="space-y-3">
            <div className="bg-black rounded-xl border-2 border-panel-border h-[55vh] overflow-y-auto p-3 font-mono text-xs">
              <div className="flex justify-between mb-2 border-b border-panel-border pb-2 text-panel-muted">
                <span className="text-white font-bold">Console</span>
                <span>{runtimeLogLoading ? "Menghubungkan..." : runtimeLogError ? "Error" : "live · 2.5s"}</span>
              </div>
              {runtimeLogError && <div className="text-red-300 mb-2">{runtimeLogError}</div>}
              {runtimeLogs.length === 0 && !runtimeLogLoading && !runtimeLogError && (
                <div className="text-panel-muted py-4">Belum ada log. Tekan Start.</div>
              )}
              {runtimeLogs.map((l) => (
                <div key={l.id} className={`console-line ${logColor(l.log_level)}`}>
                  <span className="text-panel-muted mr-2">{new Date(l.created_at).toLocaleTimeString("id-ID")}</span>
                  {l.message}
                </div>
              ))}
              <div ref={consoleEnd} />
            </div>
            <form onSubmit={sendCommand} className="flex gap-2">
              <input value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder="Ketik command..." className="flex-1 bg-panel-card border-2 border-panel-border rounded-lg px-3 py-2 text-sm font-mono" />
              <button type="submit" className="neo-btn bg-panel-accent text-white text-sm px-4 py-2 rounded-lg">Send</button>
            </form>
            {runUrl && <a href={runUrl} target="_blank" rel="noreferrer" className="text-xs text-panel-accent underline">Buka GitHub Actions run →</a>}
            <p className="text-[10px] text-panel-muted">Command dari panel dicatat di log. Stdin langsung ke proses runner belum tersedia di model GitHub Actions.</p>
          </div>
        )}

        {tab === "files" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-xs font-mono text-panel-muted flex-1">
                Path:{" "}
                <button className="text-panel-accent font-bold" onClick={() => setCurrentPath("/")}>/</button>
                {currentPath !== "/" && currentPath.split("/").filter(Boolean).map((seg, i, arr) => {
                  const p = "/" + arr.slice(0, i + 1).join("/");
                  return <span key={p}> <button className="text-panel-accent" onClick={() => setCurrentPath(p)}>{seg}</button> /</span>;
                })}
              </div>
              <label className="neo-btn bg-panel-accent text-white text-xs px-3 py-1.5 rounded-lg cursor-pointer">
                {uploading ? "Uploading..." : "Upload"}
                <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>
            <div className="neo-card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-panel-bg text-panel-muted text-xs uppercase">
                  <tr><th className="text-left p-3">Name</th><th className="text-right p-3">Size</th><th className="text-right p-3">Actions</th></tr>
                </thead>
                <tbody>
                  {currentPath !== "/" && (
                    <tr className="border-t border-panel-border hover:bg-panel-bg/50">
                      <td className="p-3" colSpan={3}>
                        <button className="text-panel-accent font-semibold" onClick={() => {
                          const parts = currentPath.split("/").filter(Boolean);
                          parts.pop();
                          setCurrentPath(parts.length ? "/" + parts.join("/") : "/");
                        }}>../</button>
                      </td>
                    </tr>
                  )}
                  {virtualFolders().map((folder) => (
                    <tr key={"v-" + folder} className="border-t border-panel-border hover:bg-panel-bg/50">
                      <td className="p-3 font-semibold">
                        <button onClick={() => setCurrentPath((currentPath === "/" ? "/" : currentPath.replace(/\/?$/, "/")) + folder)} className="text-yellow-300">📁 {folder}</button>
                      </td>
                      <td className="p-3 text-right text-panel-muted">—</td>
                      <td className="p-3" />
                    </tr>
                  ))}
                  {filesInPath().map((f) => (
                    <tr key={f.path} className="border-t border-panel-border hover:bg-panel-bg/50">
                      <td className="p-3 font-medium">{f.is_directory ? "📁 " : "📄 "}{f.name}</td>
                      <td className="p-3 text-right text-panel-muted text-xs">{f.is_directory ? "—" : `${(f.size_bytes / 1024).toFixed(1)} KB`}</td>
                      <td className="p-3 text-right space-x-2 text-xs">
                        {!f.is_directory && (
                          <>
                            <button onClick={() => handleDownload(f)} className="text-panel-accent">DL</button>
                            {f.name.endsWith(".zip") && <button onClick={() => handleExtract(f)} className="text-green-400">Extract</button>}
                            <button onClick={() => handleMove(f)} className="text-yellow-300">Move</button>
                            <button onClick={() => handleDeleteFile(f)} className="text-red-400">Del</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filesInPath().length === 0 && virtualFolders().length === 0 && (
                    <tr><td colSpan={3} className="p-6 text-center text-panel-muted text-sm">Folder kosong</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "startup" && (
          <div className="neo-card p-5 max-w-2xl space-y-3">
            <h2 className="font-black">Startup Command</h2>
            <textarea value={startup} onChange={(e) => setStartup(e.target.value)} rows={4} className="w-full bg-panel-bg border-2 border-panel-border rounded-lg p-3 font-mono text-sm" />
            <button onClick={saveStartup} className="neo-btn bg-panel-accent text-white text-sm px-4 py-2 rounded-lg">Save</button>
          </div>
        )}

        {tab === "settings" && (
          <div className="neo-card p-5 max-w-lg space-y-4">
            <h2 className="font-black">Resource limits (alokasi panel)</h2>
            <label className="block text-xs font-bold text-panel-muted">Memory (MB)
              <input type="number" value={mem} onChange={(e) => setMem(Number(e.target.value))} className="w-full mt-1 bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-bold text-panel-muted">Disk (MB)
              <input type="number" value={disk} onChange={(e) => setDisk(Number(e.target.value))} className="w-full mt-1 bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-bold text-panel-muted">CPU (%)
              <input type="number" value={cpu} onChange={(e) => setCpu(Number(e.target.value))} className="w-full mt-1 bg-panel-bg border-2 border-panel-border rounded-lg px-3 py-2 text-sm" />
            </label>
            <button onClick={saveSettings} className="neo-btn bg-panel-accent text-white text-sm px-4 py-2 rounded-lg">Save settings</button>
          </div>
        )}

        {tab === "network" && (
          <div className="neo-card p-5 max-w-lg">
            <h2 className="font-black mb-2">Network</h2>
            <p className="text-sm text-panel-muted">GitHub Actions runner memakai IP dinamis GitHub. Tidak ada port publish tetap seperti Wings. Untuk bot (Discord/Telegram) outbound sudah cukup. Bind port inbound publik tidak tersedia di model ini.</p>
          </div>
        )}

        {tab === "backups" && (
          <div className="neo-card p-5 max-w-lg">
            <h2 className="font-black mb-2">Backups</h2>
            <p className="text-sm text-panel-muted mb-3">File server sudah tersimpan di Supabase Storage. Download ZIP manual dari tab Files, atau andalkan sync otomatis tiap cycle runtime.</p>
            <p className="text-xs text-panel-muted">Snapshot terjadwal penuh bisa ditambah nanti lewat job terpisah.</p>
          </div>
        )}

        {tab === "activity" && (
          <div className="neo-card p-4">
            <h2 className="font-black mb-3">Activity (panel)</h2>
            <div className="font-mono text-xs space-y-1 max-h-[50vh] overflow-y-auto">
              {logs.length === 0 && <div className="text-panel-muted">Belum ada aktivitas panel.</div>}
              {logs.map((l, i) => <div key={i} className="text-panel-muted">{l}</div>)}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
