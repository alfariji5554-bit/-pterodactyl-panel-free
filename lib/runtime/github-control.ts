/**
 * Start / Stop runtime di GitHub Actions.
 * Stop = set Supabase stopped + CANCEL semua workflow run aktif untuk server itu.
 * Habis 6 jam = job timeout natural → continuation cek status; kalau stopped, TIDAK dispatch.
 */

import { getGitHubConfig, githubRequest } from "@/lib/runtime/auth";

export async function dispatchRuntime(server: {
  id: string;
  name: string;
  startup_command?: string | null;
}) {
  const config = getGitHubConfig();
  if (!config) throw new Error("GITHUB_OWNER / GITHUB_REPO / GITHUB_TOKEN belum lengkap di Netlify");

  await githubRequest(
    `/actions/workflows/${encodeURIComponent(config.workflow)}/dispatches`,
    {
      method: "POST",
      body: JSON.stringify({
        ref: config.ref,
        inputs: {
          server_id: server.id,
          server_name: String(server.name).slice(0, 100),
          startup_command: String(server.startup_command || "node index.js").slice(0, 500),
        },
      }),
    }
  );
}

/**
 * Batalkan semua run runtime yang masih queued/in_progress untuk serverId.
 * run-name di workflow: runtime-${{ inputs.server_id }}
 */
export async function cancelRuntimeRuns(serverId: string): Promise<number> {
  const config = getGitHubConfig();
  if (!config) throw new Error("GitHub config belum lengkap");

  const targetName = `runtime-${serverId}`;
  let cancelled = 0;

  // Ambil runs terbaru
  const data = await githubRequest(
    `/actions/runs?per_page=30&event=workflow_dispatch`,
    { method: "GET" }
  );

  const runs: any[] = data?.workflow_runs || [];
  for (const run of runs) {
    const name = String(run.name || run.display_title || "");
    const status = String(run.status || "");
    if (!name.includes(targetName) && name !== targetName) continue;
    if (!["queued", "in_progress", "waiting", "requested", "pending"].includes(status)) {
      continue;
    }
    try {
      await githubRequest(`/actions/runs/${run.id}/cancel`, { method: "POST" });
      cancelled++;
    } catch (e) {
      console.error("cancel run failed", run.id, e);
    }
  }
  return cancelled;
}
