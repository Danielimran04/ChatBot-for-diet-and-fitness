# GoFit · Gym Bro

> **Arkib:** kod lama, tidak digunakan lagi. Jalankan semua arahan dari akar projek.

Frontend HTML/CSS/JavaScript dan API Cloudflare Worker dalam satu deployment. MongoDB menyimpan users, sessions dan chat history. Groq menjana balasan AI. `main.py` masih boleh digunakan untuk development FastAPI tempatan.

Deployment: https://gofit-gymbro.danielimranabubakar.workers.dev

Status deployment pertama: frontend dan backend diterbitkan, secret Groq dipasang. Database live masih memerlukan secret `MONGODB_URI` Atlas. Jangan gunakan URI localhost untuk production.

## Run locally

```powershell
npm install
Copy-Item .dev.vars.example .dev.vars
# Edit .dev.vars: masukkan API_KEY Groq dan MONGODB_URI sebenar.
npm run dev
```

Buka URL yang dipaparkan Wrangler (biasanya http://localhost:8787). MongoDB tempatan boleh menggunakan `mongodb://127.0.0.1:27017/`; database default `fitness_db`.

Untuk development Python: `pip install -r requirements.txt`, tetapkan `API_KEY` dan pilihan `MONGODB_URI` dalam `.env`, kemudian `python main.py`.

## Deploy frontend + backend ke Cloudflare

MongoDB Compass ialah aplikasi untuk melihat/mengurus database. Cloudflare tidak boleh mencapai MongoDB `localhost` di laptop anda. Gunakan MongoDB Atlas atau server MongoDB yang boleh dicapai Worker. Compass boleh sambung ke Atlas yang sama.

1. Cipta cluster Atlas dan database user khusus aplikasi dengan akses `readWrite` kepada `fitness_db`. Konfigurasikan Atlas Network Access untuk membenarkan sambungan Worker. IP keluar Worker berubah; pertimbangkan egress tetap jika memerlukan allowlist ketat. Jangan dedahkan URI/password dalam kod atau chat.
2. Salin URI Atlas dari **Connect → Drivers**. Gantikan password dengan nilai URL-encoded. Gunakan URI yang sama dalam Compass.
3. Login dan upload:

```powershell
npx wrangler login
npm run deploy
npx wrangler secret put MONGODB_URI
# Paste URI Atlas apabila diminta.
npx wrangler secret put API_KEY
# Paste API key Groq apabila diminta.
```

`npm run deploy` menerbitkan frontend dan backend bersama. Database dan AI hanya boleh digunakan selepas kedua-dua secret dipasang. `/api/health` melaporkan sama ada konfigurasi tersedia; ini bukan ujian sambungan database. Nama Worker: `gofit-gymbro`. URL deployment dicetak Wrangler. Model semasa `openai/gpt-oss-20b` dan nama database ditetapkan dalam `wrangler.jsonc`.

Jika secret sudah berada dalam `.env`, `node backend/legacy/cloudflare-worker/sync-secrets.mjs` menghantar secret kepada Wrangler melalui stdin tanpa mencetak nilainya. Script ini sengaja tidak menghantar URI localhost ke production.

Untuk pemindahan data sedia ada, export collection `users` dan `chat_history` melalui Compass, kemudian import ke `fitness_db` Atlas. Localhost dan Atlas ialah database berasingan: data tidak dipindahkan secara automatik.

Password akaun lama akan di-hash secara automatik selepas login pertama yang berjaya. Untuk menukar semua password lama dan menambah indexes sekali gus, backup database dahulu, kemudian jalankan pada database pilihan:

```powershell
# .env mesti mengandungi MONGODB_URI database yang hendak dimigrasi.
node --env-file=.env backend/legacy/cloudflare-worker/migrate-passwords.mjs
```

Script membuang medan plaintext `password` selepas menulis `password_hash`. Ia tidak memadam history. Unique indexes memerlukan username dan gabungan username/session_id sedia ada yang tidak berulang.

## Checks

```powershell
npm test
npm run check
npx playwright test
```

`npm test` memeriksa hashing, sesi, pengasingan history, validasi, dan kegagalan AI. `npm run check` membina semua assets dan menjalankan dry-run Wrangler. Browser tests menggunakan API mock untuk paparan dan interaksi, bukan sambungan Atlas/Groq sebenar.

API menggunakan cookie `HttpOnly`, `SameSite=Lax` dan `Secure` melalui HTTPS. Username pemilik history diambil daripada sesi server, bukan daripada input browser. API mengehadkan kadar login dan chat melalui MongoDB. `.env`, `.dev.vars`, backend dan dependency tidak disalin ke public assets.

Cloudflare references: [MongoDB connection](https://developers.cloudflare.com/workers/tutorials/connect-to-mongodb-atlas/), [Static Assets](https://developers.cloudflare.com/workers/static-assets/), [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
