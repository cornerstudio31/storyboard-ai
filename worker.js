export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        apiKeyConfigured: Boolean(env.GEMINI_API_KEY),
        model: "gemini-3.8-flash"
      });
    }

    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { error: "Gemini API key belum dipasang." },
            { status: 503 }
          );
        }

        const form = await request.formData();
        const file = form.get("productImage");

        if (!file || typeof file.arrayBuffer !== "function") {
          return Response.json(
            { error: "Silakan upload foto produk." },
            { status: 400 }
          );
        }

        if (file.size > 8 * 1024 * 1024) {
          return Response.json(
            { error: "Ukuran foto maksimal 8 MB." },
            { status: 400 }
          );
        }

        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(file.type)) {
          return Response.json(
            { error: "Gunakan foto JPG, PNG, atau WEBP." },
            { status: 400 }
          );
        }

        const productName = String(form.get("productName") || "").slice(0, 180);
        const brand = String(form.get("brand") || "CORNER").slice(0, 60);
        const duration = String(form.get("duration") || "9");
        const mode = String(form.get("mode") || "female");
        const style = String(form.get("style") || "Iklan produk premium, realistis");

        if (!["8", "9", "15"].includes(duration)) {
          return Response.json({ error: "Durasi tidak valid." }, { status: 400 });
        }

        let talentPart = null;
        if (mode === "custom_talent") {
          const talentFile = form.get("talentImage");
          if (!talentFile || typeof talentFile.arrayBuffer !== "function") {
            return Response.json(
              { error: "Silakan upload foto talent sendiri atau pilih dari koleksi." },
              { status: 400 }
            );
          }

          if (talentFile.size > 8 * 1024 * 1024) {
            return Response.json(
              { error: "Ukuran foto talent maksimal 8 MB." },
              { status: 400 }
            );
          }

          if (!allowed.includes(talentFile.type)) {
            return Response.json(
              { error: "Gunakan foto talent JPG, PNG, atau WEBP." },
              { status: 400 }
            );
          }

          const talentBytes = new Uint8Array(await talentFile.arrayBuffer());
          let talentBinary = "";
          for (let i = 0; i < talentBytes.length; i += 8192) {
            talentBinary += String.fromCharCode(...talentBytes.subarray(i, i + 8192));
          }

          talentPart = {
            inline_data: {
              mime_type: talentFile.type,
              data: btoa(talentBinary)
            }
          };
        }

        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        }
        const imageBase64 = btoa(binary);

        const modeLabelMap = {
          female: "Perempuan",
          male: "Laki-laki",
          couple: "Pasangan",
          no_model: "Tanpa model (hanya produk, properti, dan latar)",
          custom_talent: "Mengikuti foto referensi talent yang dilampirkan"
        };
        const talentDescription = modeLabelMap[mode] || "Perempuan";

        const extraTalentNote =
          mode === "custom_talent"
            ? "Gambar kedua adalah foto referensi talent: jaga konsistensi wajah, penampilan, dan gaya talent sesuai foto tersebut di seluruh konsep."
            : mode === "no_model"
            ? "Jangan menampilkan manusia/talent; fokuskan visual pada produk, detail, dan suasana."
            : "";

        const prompt = `
Kamu adalah creative director iklan video pendek Shopee Affiliate Indonesia.
Buat TEPAT 5 konsep iklan berbeda berdasarkan foto produk.

Nama produk: ${productName || "Identifikasi dari foto"}
Brand: ${brand}
Durasi tiap video: ${duration} detik
Talent: ${talentDescription}
Gaya visual: ${style}
Format: vertikal 9:16.
${extraTalentNote}

Setiap ide harus memiliki:
1. Hook pembuka.
2. Urutan scene dengan waktu total tepat ${duration} detik.
3. Visual, aksi, dan gerakan kamera.
4. Teks layar.
5. Dialog atau voice-over Bahasa Indonesia.
6. Prompt video AI lengkap.
7. Caption Shopee, 5-10 hashtag, dan teks cover.

Jangan mengarang spesifikasi, harga, diskon, garansi, atau klaim produk.
Jawab dalam Bahasa Indonesia dengan judul IDE 1 sampai IDE 5.
`;

        const parts = [
          { text: prompt },
          {
            inline_data: {
              mime_type: file.type,
              data: imageBase64
            }
          }
        ];

        if (talentPart) {
          parts.push(talentPart);
        }

        const model = "gemini-3.5-flash-lite";

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts
                }
              ]
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            { error: result.error?.message || "Gemini gagal memproses foto." },
            { status: 502 }
          );
        }

        const output =
          result.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("\n") || "";

        if (!output.trim()) {
          return Response.json(
            { error: "Gemini tidak menghasilkan teks." },
            { status: 502 }
          );
        }

        return Response.json({ output, model });
      } catch (error) {
        return Response.json(
          { error: error.message || "Terjadi kesalahan server." },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
