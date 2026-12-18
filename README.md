# STORYBOARD AI – Affiliate Studio

Web app PWA sederhana untuk membuat 5 konsep storyboard Shopee Affiliate dengan Google Gemini API.

## Prasyarat
- Node.js 20 atau lebih baru
- API key Gemini dari Google AI Studio: https://aistudio.google.com/apikey

## Jalankan di komputer
1. Ekstrak ZIP.
2. Buka folder proyek di terminal.
3. Jalankan `npm install`.
4. Salin `.env.example` menjadi `.env`.
5. Isi `GEMINI_API_KEY` pada `.env`. Jangan kirim API key ke orang lain dan jangan masukkan ke file frontend.
6. Jalankan `npm start`.
7. Buka `http://localhost:3000`.

## Jalankan online agar bisa dibuka di Android
Deploy folder proyek ke layanan hosting Node.js yang mendukung environment variables (misalnya Render, Railway, atau VPS).
- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `GEMINI_API_KEY` = API key milik Anda
- Opsional: `GEMINI_MODEL` = `gemini-3.8-flash`
Setelah deploy, buka URL HTTPS di Chrome Android lalu pilih menu Chrome > Tambahkan ke layar utama / Install app.

## Catatan keamanan & batasan
- API key hanya berada di server pada environment variable.
- Endpoint dibatasi 8 permintaan per menit per IP sebagai perlindungan dasar.
- Maksimum upload 8 MB; hanya JPEG, PNG, WEBP.
- Foto dikirim ke Gemini untuk analisis. Jangan unggah data pribadi/sensitif.
- Ini starter MVP: belum memiliki login, database riwayat, pembayaran, atau pengelolaan pengguna. Tambahkan autentikasi dan pembatasan biaya sebelum dibuka untuk publik.
- Periksa ketersediaan model dan kebijakan harga/kuota pada akun Google AI Studio Anda. Akses model dan batas penggunaan dapat berbeda antar proyek/akun.

## Struktur
- `server.js`: backend Express dan panggilan Gemini
- `public/`: UI mobile/PWA
- `.env.example`: contoh konfigurasi rahasia
