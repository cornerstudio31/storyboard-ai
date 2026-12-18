import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";

const app = express();
const port = Number(process.env.PORT || 3000);
const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
const apiKey = process.env.GEMINI_API_KEY;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.static("public"));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: "draft-7", legacyHeaders: false }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype);
    cb(ok ? null : new Error("Gunakan foto JPG, PNG, atau WEBP."), ok);
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, apiKeyConfigured: Boolean(apiKey), model });
});

app.post("/api/generate", upload.single("productImage"), async (req, res) => {
  try {
    if (!apiKey) return res.status(503).json({ error: "API key belum dipasang di file .env pada server." });
    if (!req.file) return res.status(400).json({ error: "Silakan upload foto produk." });

    const {
      productName = "",
      brand = "CORNER",
      duration = "9",
      mode = "single",
      style = "Iklan produk premium, realistis, detail produk tajam"
    } = req.body;

    const allowedDurations = new Set(["8", "9", "15"]);
    if (!allowedDurations.has(String(duration))) {
      return res.status(400).json({ error: "Durasi harus 8, 9, atau 15 detik." });
    }
    if (String(productName).length > 180 || String(brand).length > 60 || String(style).length > 300) {
      return res.status(400).json({ error: "Ada isian yang terlalu panjang." });
    }

    const prompt = `
Kamu adalah creative director iklan video pendek untuk Shopee Affiliate Indonesia.
Buat TEPAT 5 konsep iklan yang berbeda berdasarkan foto produk yang dilampirkan.
Informasi:
- Nama produk: ${productName.trim() || "Identifikasi dari foto; jika tidak yakin, tulis 'produk pada foto'."}
- Branding/logo teks: ${brand}
- Durasi tiap video: ${duration} detik
- Mode talent: ${mode === "couple" ? "Couple Mode (dua talent, identitas konsisten)" : "Single Model (satu talent)"}
- Gaya visual: ${style}
- Format video: vertikal 9:16.
Aturan:
1. Foto adalah referensi utama. Jangan mengarang spesifikasi, bahan, kompatibilitas, klaim hasil, diskon, harga, atau garansi yang tidak terlihat/diinformasikan.
2. Bila detail produk tidak terbaca, nyatakan ketidakpastian dan gunakan deskripsi netral.
3. Setiap ide punya hook pembuka, urutan scene dengan rentang waktu yang totalnya tepat ${duration} detik, visual/aksi, gerakan kamera, teks layar, dialog/voice-over Indonesia.
4. Sertakan prompt video AI lengkap per ide, caption Shopee, 5-10 hashtag relevan, dan teks cover singkat.
5. Dialog natural, singkat, tidak berlebihan, cocok untuk video pendek. Hindari klaim palsu.
6. Pastikan brand "${brand}" ditulis tepat seperti itu dan jangan menambahkan logo merek lain.
Susun hasil dengan judul IDE 1 sampai IDE 5 dan heading yang mudah dibaca. Jawab dalam Bahasa Indonesia.
`;
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model,
      contents: [
        { text: prompt },
        {
          inlineData: {
            mimeType: req.file.mimetype,
            data: req.file.buffer.toString("base64")
          }
        }
      ]
    });

    const output = result.text || "";
    if (!output.trim()) return res.status(502).json({ error: "AI tidak mengembalikan teks. Coba lagi." });
    res.json({ output, model });
  } catch (error) {
    console.error("Gemini request failed:", error?.message || error);
    const message = error?.message || "Terjadi kesalahan saat menghubungi layanan AI.";
    res.status(500).json({ error: message.slice(0, 500) });
  }
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Permintaan tidak valid." });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Storyboard AI berjalan di http://localhost:${port}`);
});
