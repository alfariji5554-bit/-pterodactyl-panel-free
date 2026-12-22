# Pterodactyl Panel Free v0.2

Panel Next.js: Netlify (UI) + Supabase (Auth/DB/Storage) + GitHub Actions (runner sementara).

## Batas runtime (penting)

GitHub-hosted runner **maksimal 6 jam per job** (bukan 10 jam). Free tier tidak mengizinkan job lebih lama.

Workflow v0.2:
1. Restore file dari Supabase Storage
2. Jalankan startup command (loop restart jika proses mati)
3. Sync file ke Supabase tiap ~45 detik
4. Saat job habis / di-stop → **langsung dispatch cycle berikutnya** (bukan sleep 5 jam)
5. File **tidak hilang** — semua di Supabase

Ini menghasilkan uptime mendekati 24/7 dengan jeda singkat antar cycle.

## Setup cepat

1. Supabase SQL Editor → jalankan `supabase/schema.sql`
2. GitHub → Settings → Secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
3. Netlify env: lihat tabel di bawah
4. Deploy dari repo ini
5. Login dengan user yang email-nya = `PANEL_ADMIN_EMAIL`

| Variable | Keterangan |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Anon key |
| PANEL_ADMIN_EMAIL | Email admin tunggal |
| GITHUB_OWNER | Username GitHub |
| GITHUB_REPO | Nama repo |
| GITHUB_TOKEN | PAT Actions read/write |
| GITHUB_WORKFLOW_FILE | runtime.yml |
| GITHUB_REF | main |

## Fitur UI v0.2

- Neobrutalism + animasi GSAP
- Console log realtime + input command (antrian UI; stdin runner terbatas)
- Files: folder path, upload ke folder aktif, extract ZIP tetap struktur, hapus, download
- Startup command
- Grafik alokasi CPU / RAM / Disk (dari setting server; metrik live proses butuh VPS)
- Menu mirip Pterodactyl: Console, Files, Startup, Settings, Network, Backups, Activity

## Catatan

Ini **bukan** Wings/Pterodactyl penuh. Runner = GitHub Actions. Jangan unggah kode yang tidak dipercaya.
