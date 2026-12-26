import { getRuntimeContext } from "@/lib/runtime/auth";
import { cancelRuntimeRuns } from "@/lib/runtime/github-control";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = await getRuntimeContext();
  if (context.response) return context.response;

  let body: { serverId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }
  const serverId = body.serverId?.trim();
  if (!serverId || !/^[0-9a-f-]{16,64}$/i.test(serverId)) {
    return Response.json({ error: "serverId tidak valid." }, { status: 400 });
  }

  const { data: server, error } = await context.supabase
    .from("servers")
    .select("id, name, owner_id")
    .eq("id", serverId)
    .eq("owner_id", context.user!.id)
    .single();
  if (error || !server) {
    return Response.json({ error: "Server tidak ditemukan atau bukan milik akun ini." }, { status: 404 });
  }

  // STOP MANUAL: status stopped dulu supaya continuation tidak dispatch
  await context.supabase
    .from("servers")
    .update({ status: "stopped", updated_at: new Date().toISOString() })
    .eq("id", server.id)
    .eq("owner_id", context.user!.id);

  let cancelled = 0;
  try {
    cancelled = await cancelRuntimeRuns(server.id);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Gagal cancel workflow";
    return Response.json({
      ok: true,
      status: "stopped",
      cancelled: 0,
      warning: message,
      message:
        "Status di-set stopped (continuation tidak akan jalan). Cancel workflow gagal: " + message,
    });
  }

  return Response.json({
    ok: true,
    status: "stopped",
    cancelled,
    message:
      "STOP MANUAL: status stopped + " +
      cancelled +
      " workflow run dibatalkan. Tidak ada auto-continue sampai Start lagi.",
  });
}
