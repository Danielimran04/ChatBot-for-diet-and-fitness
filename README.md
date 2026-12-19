# GoFit · Gym Bro

Chatbot fitness dan pemakanan dengan reminder gym melalui emel.

**Baru dalam projek ni?** Panduan penuh ada dalam `PANDUAN-PROJEK.md` (disimpan di laptop pemilik sahaja): penerangan setiap folder dan fail, deploy, database dan cara ubah sesuatu.

| Bahagian | Teknologi | Lokasi |
|---|---|---|
| Frontend | React + TypeScript + Vite + GSAP | `frontend/` (dibina ke `frontend/dist/`) |
| Backend | Vercel Function | `api/index.js` → `backend/src/app.js` |
| Database | Neon Postgres | `backend/database/schema.sql` |
| AI | Groq | `backend/src/ai/` |
| Emel | Gmail SMTP | `backend/src/email/mail.js` |
| Hosting | Vercel (https://gofit-gymbro.vercel.app) | `vercel.json` |

## Jalankan di laptop

```powershell
npm install
Copy-Item backend\.env.example .env   # kalau .env belum ada, kemudian isi API_KEY
npm run dev
```

Buka http://127.0.0.1:3000. Hanya `API_KEY` (Groq) diperlukan untuk chat. Tanpa `DATABASE_URL`, app guna database tempatan di `backend/.data/`. Tanpa `GMAIL_USER`, emel dicetak di terminal.

## Arahan

| Arahan | Fungsi |
|---|---|
| `npm run dev` | Jalankan website penuh di laptop |
| `npm run dev:ui` | Edit frontend dengan hot reload (hidupkan `npm run dev` juga) |
| `npm run typecheck` | Semak ralat TypeScript |
| `npm test` | Test backend |
| `npm run test:browser` | Test UI dalam Firefox: fungsi, 11 saiz skrin, mod gelap |
| `npm run db:setup` | Cipta table di Neon |
| `npm run deploy` | Deploy ke Vercel production |

## Kredit

Rupa dan animasi homepage berdasarkan *Fuelplate Recipes Template* oleh Kedhareswer Naidu (lesen MIT, lihat `frontend/src/components/landing/NOTICE-fuelplate-template.txt`). Gambar dari Unsplash.
