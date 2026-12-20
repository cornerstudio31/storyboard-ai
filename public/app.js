const form = document.querySelector("#generator");
const fileInput = document.querySelector("#productImage");
const preview = document.querySelector("#preview");
const uploadTitle = document.querySelector("#uploadTitle");
const uploadHint = document.querySelector("#uploadHint");
const button = document.querySelector("#generateBtn");
const statusBox = document.querySelector("#status");
const resultSection = document.querySelector("#resultSection");
const resultBox = document.querySelector("#result");
let latestText = "";

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    showStatus("Ukuran foto melebihi 8 MB. Pilih foto yang lebih kecil.", true);
    fileInput.value = "";
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  uploadTitle.textContent = file.name;
  uploadHint.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB`;
  statusBox.hidden = true;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!fileInput.files?.[0]) return showStatus("Upload foto produk terlebih dahulu.", true);
  const data = new FormData(form);
  button.disabled = true;
  button.textContent = "✦ SEDANG MEMBUAT 5 IDE...";
  showStatus("Gemini sedang menganalisis foto dan menyusun storyboard. Mohon tunggu.", false);
  resultSection.hidden = true;
  try {
    const response = await fetch("/api/generate", { method: "POST", body: data });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Permintaan gagal.");
    latestText = payload.output;
    resultBox.textContent = latestText;
    resultSection.hidden = false;
    showStatus(`Berhasil dibuat menggunakan ${payload.model}.`, false, true);
    resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showStatus(error.message || "Terjadi kesalahan. Coba lagi.", true);
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>✦</span> BUAT 5 IDE STORYBOARD";
  }
});

document.querySelector("#copyBtn").addEventListener("click", async () => {
  if (!latestText) return;
  try { await navigator.clipboard.writeText(latestText); showStatus("Hasil berhasil disalin.", false, true); }
  catch { showStatus("Clipboard tidak tersedia di browser ini.", true); }
});

document.querySelector("#downloadBtn").addEventListener("click", () => {
  const blob = new Blob([latestText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "storyboard-ai.txt"; a.click();
  URL.revokeObjectURL(url);
});

function showStatus(message, isError, isSuccess = false) {
  statusBox.textContent = message;
  statusBox.className = "status" + (isError ? " error" : isSuccess ? " success" : "");
  statusBox.hidden = false;
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
