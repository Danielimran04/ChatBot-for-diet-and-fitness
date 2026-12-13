# GoFit · Gym Bro

Chatbot fitness dan pemakanan dengan reminder gym melalui emel.

| Bahagian | Teknologi |
|---|---|
| Frontend | HTML/CSS/JS dalam `templates/` dan `static/`, dibina ke `dist/` |
| Backend | Satu Vercel Function: `api/index.js` → `server/app.js` |
| Database | Neon Postgres (`db/schema.sql`) |
| AI | Groq `openai/gpt-oss-120b`, tukar ke `qwen/qwen3.8-27b` bila kena had (`server/groq.js`, `system_prompt.txt`) |
| Emel | Gmail SMTP (`server/mail.js`) |
| Automation | Vercel Schedules panggil `/api/cron/reminders` setiap 15 minit (`vercel.json`) |

## Run locally

```powershell
npm install
Copy-Item .env.example .env   # kalau .env belum ada
npm run dev
```

Buka http://127.0.0.1:3000. Hanya `API_KEY` (Groq) diperlukan untuk chat. Tanpa `DATABASE_URL`, app guna Postgres terbina dalam folder `.data/`. Tanpa `GMAIL_USER`, emel dan kod pengesahan dicetak di terminal. Scheduler tempatan jalan setiap minit.

## Deploy

1. **Gmail App Password.** Hidupkan 2-Step Verification pada akaun Gmail yang akan *menghantar* emel, kemudian cipta password di https://myaccount.google.com/apppasswords.
2. **Login dan cipta projek:** `npx vercel@latest login`, kemudian `npx vercel@latest link`.
3. **Neon.** Dalam projek Vercel, buka **Storage** dan tambah Neon dari Marketplace. Pilih region **Singapore**, sama dengan `sin1` dalam `vercel.json`. Ini memasang `DATABASE_URL` secara automatik.
4. **Environment Variables.** Dalam **Settings → Environment Variables** (Production), tambah `API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` dan `CRON_SECRET`. Jana `CRON_SECRET` dengan `node -e "console.log(crypto.randomUUID())"`.
5. **Cipta tables.** Salin `DATABASE_URL` dari Neon ke `.env`, kemudian `npm run db:setup`.
6. **Deploy:** `npm run deploy`.
7. **Semak:** `/api/health` patut memberi `"status":"configured"`. Ini semak tetapan wujud, bukan ujian sambungan.

Selepas menukar environment variable, deploy semula.

## Reminder

- Waktu semua ialah waktu Malaysia.
- **Weekly plan:** setiap hari ada nama sesi dan masa sendiri, atau ditanda Rest. Hari rehat simpan nama dan masa supaya senang dihidupkan semula.
- **Take a break:** pelan berhenti dari satu tarikh dan sambung sendiri pada hari pertama balik ke gym.
- **One-time sessions:** sesi untuk satu tarikh sahaja. Semua boleh diedit, dan edit tidak menghantar semula emel yang sudah dihantar untuk sesi yang sama.
- User mesti sahkan emel dengan kod 6 digit sebelum reminder boleh dibuat. Ini menghalang orang guna GoFit untuk spam inbox orang lain.
- Pada plan Vercel Hobby, scheduler jalan setiap 15 minit dan boleh lewat sehingga 15 minit. Pilihan paling singkat ialah 30 minit sebelum gym supaya emel tetap sampai sebelum sesi.
- Emel yang gagal dicuba semula pada pusingan berikutnya. Sesi yang dah lepas lebih sejam dilangkau.
- Vercel Schedules masih beta. Kalau perlu ganti, mana-mana scheduler boleh panggil `GET /api/cron/reminders` dengan header `Authorization: Bearer <CRON_SECRET>`. Jangan panggil setiap minit: Neon tak akan tidur dan had percuma 100 CU-jam sebulan akan habis.

## Checks

```powershell
npm test               # API dan reminder dengan Postgres sebenar (PGlite)
npm run test:browser   # UI dalam Firefox
```

## Backend lama

`worker/` (Cloudflare + MongoDB, lihat `worker/README.md`), `main.py` dan `wrangler.jsonc` tidak lagi digunakan. Form login sekarang menghantar ke `/api/login`, jadi frontend ini tidak serasi dengan kedua-duanya.
