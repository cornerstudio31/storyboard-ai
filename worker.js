
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const MODEL = "gemini-3.5-flash-lite";
    const MAX_SIZE = 8 * 1024 * 1024;
    const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

    // Mengubah file gambar menjadi format Gemini
    async function imageToPart(file) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";

      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(
          ...bytes.subarray(i, i + 8192)
        );
      }

      return {
        inline_data: {
          mime_type: file.type,
          data: btoa(binary)
        }
      };
    }

    // Pemeriksaan API
    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        apiKeyConfigured: Boolean(env.GEMINI_API_KEY),
        model: MODEL
      });
    }

    // Membuat 3 ide storyboard
    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { error: "Gemini API Key belum dipasang." },
            { status: 503 }
          );
        }

        const form = await request.formData();

        // Foto produk wajib
        const productFile = form.get("productImage");

        if (
          !productFile ||
          typeof productFile.arrayBuffer !== "function"
        ) {
          return Response.json(
            { error: "Silakan upload foto produk." },
            { status: 400 }
          );
        }

        if (productFile.size > MAX_SIZE) {
          return Response.json(
            { error: "Ukuran foto produk maksimal 8 MB." },
            { status: 400 }
          );
        }

        if (!ALLOWED.includes(productFile.type)) {
          return Response.json(
            { error: "Gunakan foto JPG, PNG, atau WEBP." },
            { status: 400 }
          );
        }

        const productName = String(
          form.get("productName") || ""
        ).slice(0, 180);

        const brand = String(
          form.get("brand") || "CORNER"
        ).slice(0, 60);

        const duration = String(
          form.get("duration") || "9"
        );

        const mode = String(
          form.get("mode") || "female"
        );

        const style = String(
          form.get("style") || "Iklan produk premium, realistis"
        ).slice(0, 300);

        if (!["8", "9", "15"].includes(duration)) {
          return Response.json(
            { error: "Durasi tidak valid." },
            { status: 400 }
          );
        }

        const validModes = [
          "female",
          "male",
          "couple",
          "no_model",
          "custom_talent"
        ];

        if (!validModes.includes(mode)) {
          return Response.json(
            { error: "Pilihan model tidak valid." },
            { status: 400 }
          );
        }

        // Mengambil maksimal 3 foto referensi talent
        let talentFiles = [];

        if (mode === "custom_talent") {
          talentFiles = [
            ...form.getAll("talentImages"),
            form.get("talentImageFront"),
            form.get("talentImageSide"),
            form.get("talentImageFullBody"),
            form.get("talentImage")
          ].filter(
            (file) =>
              file &&
              typeof file.arrayBuffer === "function" &&
              file.size > 0
          );

          // Batasi maksimal 3 foto
          talentFiles = talentFiles.slice(0, 3);

          if (talentFiles.length === 0) {
            return Response.json(
              {
                error:
                  "Upload minimal satu foto model sendiri."
              },
              { status: 400 }
            );
          }

          for (const talent of talentFiles) {
            if (talent.size > MAX_SIZE) {
              return Response.json(
                {
                  error:
                    "Setiap foto model maksimal 8 MB."
                },
                { status: 400 }
              );
            }

            if (!ALLOWED.includes(talent.type)) {
              return Response.json(
                {
                  error:
                    "Foto model harus JPG, PNG, atau WEBP."
                },
                { status: 400 }
              );
            }
          }
        }

        const modeLabels = {
          female: "Model perempuan",
          male: "Model laki-laki",
          couple: "Pasangan laki-laki dan perempuan",
          no_model: "Tanpa model manusia",
          custom_talent: "Model sesuai foto referensi pengguna"
        };

        const talentDescription = modeLabels[mode];

        const extraTalentNote =
          mode === "custom_talent"
            ? `
Gunakan seluruh foto referensi talent yang dilampirkan.
Foto-foto tersebut menunjukkan orang yang sama dari
sudut pandang berbeda.

Pertahankan identitas wajah, rambut, ciri penampilan,
dan pakaian model secara konsisten pada ketiga ide.
Jangan mengganti identitas model.
`
            : mode === "no_model"
            ? `
Jangan tampilkan manusia.
Fokus pada produk, detail, dan suasana.
`
            : `
Gunakan karakter model sesuai pilihan pengguna.
Pertahankan penampilan karakter dalam setiap scene.
`;

        const prompt = `
Kamu adalah creative director iklan profesional
untuk Shopee Affiliate dan TikTok Indonesia.

TUGAS:
Buat TEPAT 3 IDE STORYBOARD iklan berdasarkan
foto produk yang dilampirkan.

INFORMASI PRODUK:
Nama produk: ${productName || "Identifikasi dari foto"}
Brand: ${brand}
Durasi setiap video: ${duration} detik
Talent: ${talentDescription}
Gaya visual: ${style}
Format: Vertikal 9:16.

ATURAN TALENT:
${extraTalentNote}

ATURAN PRODUK:
- Pertahankan bentuk dan warna produk.
- Jangan mengubah desain produk.
- Jangan mengarang spesifikasi produk.
- Jangan menambahkan logo yang tidak ada.
- Produk harus terlihat jelas.

BUAT 3 KONSEP YANG BERBEDA.

SETIAP IDE HARUS BERISI:

1. Judul konsep iklan.
2. Hook yang menarik perhatian.
3. Scene 1, Scene 2, Scene 3, dan Scene 4.
4. Waktu setiap scene dengan total tepat ${duration} detik.
5. Deskripsi visual setiap scene.
6. Gerakan dan pose talent.
7. Gerakan kamera.
8. Teks promosi di layar.
9. Narasi Bahasa Indonesia.
10. Prompt gambar AI untuk setiap scene.
11. Prompt video AI lengkap.
12. Caption promosi.
13. Lima sampai sepuluh hashtag.
14. Teks cover video.

Pastikan ketiga ide memiliki konsep visual berbeda.
Gunakan bahasa promosi yang natural dan menarik.

Jangan mengarang harga, diskon, garansi,
atau klaim produk yang tidak diketahui.

FORMAT JAWABAN:

IDE 1
IDE 2
IDE 3

Jawab seluruhnya dalam Bahasa Indonesia.
`;

        // Memasukkan foto produk dan foto talent
        const parts = [
          { text: prompt },
          await imageToPart(productFile)
        ];

        for (const talent of talentFiles) {
          parts.push(await imageToPart(talent));
        }

        // Memanggil Gemini
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              contents: [
                {
                  parts
                }
              ],
              generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 8192
              }
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error:
                result.error?.message ||
                "Gemini gagal memproses permintaan."
            },
            { status: 502 }
          );
        }

        const output =
          result.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("\n") || "";

        if (!output.trim()) {
          return Response.json(
            {
              error: "Gemini tidak menghasilkan teks."
            },
            { status: 502 }
          );
        }

        return Response.json({
          success: true,
          output,
          model: MODEL,
          totalIdeas: 3,
          talentPhotos: talentFiles.length
        });

      } catch (error) {
        return Response.json(
          {
            error:
              error.message ||
              "Terjadi kesalahan pada server."
          },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
