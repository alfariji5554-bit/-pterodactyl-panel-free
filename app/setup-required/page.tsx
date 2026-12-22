export default function SetupRequired() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="neo-card p-8 max-w-lg text-center">
        <h1 className="text-xl font-black mb-2">Setup required</h1>
        <p className="text-panel-muted text-sm">
          Set environment variable <code className="text-panel-accent">PANEL_ADMIN_EMAIL</code> di Netlify, lalu redeploy.
        </p>
      </div>
    </div>
  );
}
