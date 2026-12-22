export default function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="neo-card p-8 max-w-lg text-center">
        <h1 className="text-xl font-black mb-2">Unauthorized</h1>
        <p className="text-panel-muted text-sm">Akun ini tidak diizinkan mengakses panel.</p>
      </div>
    </div>
  );
}
