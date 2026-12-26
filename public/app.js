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
const modeSelect = document.querySelector("#mode");
const customTalentBox = document.querySelector("#customTalentBox");
const talentInput = document.querySelector("#talentImage");
const talentPreview = document.querySelector("#talentPreview");
const talentCollectionEl = document.querySelector("#talentCollection");

const TALENT_STORAGE_KEY = "storyboard_ai_talent_collection_v1";
let selectedTalentFile = null;

function loadTalentCollection() {
  try {
    const raw = localStorage.getItem(TALENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTalentCollection(items) {
  try {
    localStorage.setItem(TALENT_STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    showStatus("Koleksi talent penuh di penyimpanan browser.", true);
  }
}

function dataUrlToFile(dataUrl, fileName, mimeType) {
  const arr = dataUrl.split(",");
  const bstr = atob(arr[1] || "");
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], fileName, { type: mimeType || "image/jpeg" });
}

function renderTalentCollection() {
  if (!talentCollectionEl) return;
  const items = loadTalentCollection();
  talentCollectionEl.innerHTML = "";

  if (!items.length) {
    talentCollectionEl.textContent = "Belum ada foto talent tersimpan.";
    return;
  }

  items.forEach((item, index) => {
    const wrap = document.createElement("div");
    wrap.className = "talent-item";

    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.className = "talent-pick";
    useBtn.title = `Pakai ${item.name}`;

    const img = document.createElement("img");
    img.src = item.dataUrl;
    img.alt = item.name || `Talent ${index + 1}`;

    const label = document.createElement("span");
    label.textContent = item.name || `Talent ${index + 1}`;

    useBtn.appendChild(img);
    useBtn.appendChild(label);
    useBtn.addEventListener("click", () => {
      selectedTalentFile = dataUrlToFile(item.dataUrl, item.name, item.type);
      if (talentInput) talentInput.value = "";
      if (talentPreview) {
        talentPreview.src = item.dataUrl;
        talentPreview.hidden = false;
      }
      showStatus(`Talent "${item.name}" dipilih dari koleksi.`, false, true);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "talent-del";
    delBtn.textContent = "×";
    delBtn.title = "Hapus dari koleksi";
    delBtn.addEventListener("click", () => {
      const next = items.filter((_, i) => i !== index);
      saveTalentCollection(next);
      renderTalentCollection();
    });

    wrap.appendChild(useBtn);
    wrap.appendChild(delBtn);
    talentCollectionEl.appendChild(wrap);
  });
}

function syncTalentModeUI() {
  if (!modeSelect || !customTalentBox) return;
  const isCustom = modeSelect.value === "custom_talent";
  customTalentBox.hidden = !isCustom;
  if (isCustom) {
    renderTalentCollection();
  }
}

if (modeSelect) {
  modeSelect.addEventListener("change", syncTalentModeUI);
  syncTalentModeUI();
}

if (talentInput) {
  talentInput.addEventListener("change", () => {
    const file = talentInput.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      showStatus("Ukuran foto talent melebihi 8 MB.", true);
      talentInput.value = "";
      return;
    }

    selectedTalentFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (talentPreview) {
        talentPreview.src = dataUrl;
        talentPreview.hidden = false;
      }
      const current = loadTalentCollection().filter((x) => x.name !== file.name);
      current.unshift({
        name: file.name,
        type: file.type || "image/jpeg",
        dataUrl,
      });
      saveTalentCollection(current);
      renderTalentCollection();
    };
    reader.readAsDataURL(file);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!fileInput.files?.[0]) return showStatus("Upload foto produk terlebih dahulu.", true);
  const data = new FormData(form);
  if (modeSelect?.value === "custom_talent") {
  const chosenTalent = talentInput?.files?.[0] || selectedTalentFile;
  if (!chosenTalent) {
    return showStatus("Upload foto talent sendiri atau pilih dari koleksi terlebih dahulu.", true);
  }
  data.set("talentImage", chosenTalent);
}

  button.disabled = true;
  button.textContent = "✦ SEDANG MEMBUAT 3 IDE...";
  showStatus("Gemini sedang menganalisis foto dan menyusun storyboard. Mohon tunggu.", false);
  resultSection.hidden = true;
  try {
    const response = await fetch("/api/generate", { method: "POST", body: data });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Permintaan gagal.");
    
latestText = payload.output;

resultBox.innerHTML = "";

const ideas = latestText.split(
  /(?=IDE\s*[1-3])/i
).filter(text => text.trim());

const productImage = preview.src;
const modelImage =
  talentPreview && !talentPreview.hidden
    ? talentPreview.src
    : "";

ideas.slice(0, 3).forEach((idea, index) => {
  const card = document.createElement("div");

  card.style.cssText =
    "background:white;padding:16px;margin:16px 0;border-radius:16px;border:1px solid #ddd;";

  const heading = document.createElement("h3");
  heading.textContent = `STORYBOARD IDE ${index + 1}`;

  const product = document.createElement("img");
  product.src = productImage;
  product.style.cssText =
    "width:100%;height:240px;object-fit:contain;background:#f2f2f2;border-radius:12px;";

  card.appendChild(heading);
  card.appendChild(product);

  if (modelImage) {
    const model = document.createElement("img");
    model.src = modelImage;
    model.style.cssText =
      "width:100%;height:240px;object-fit:cover;border-radius:12px;margin-top:10px;";
    card.appendChild(model);
  }

  const description = document.createElement("p");
  description.textContent = idea;
  description.style.cssText =
    "white-space:pre-wrap;line-height:1.6;font-size:14px;";

  card.appendChild(description);
  resultBox.appendChild(card);
});

resultSection.hidden = false;

showStatus(
  `Berhasil membuat ${Math.min(ideas.length, 3)} storyboard bergambar.`,
  false,
  true
);

resultSection.scrollIntoView({
  behavior: "smooth",
  block: "start"
});

  } catch (error) {
    showStatus(error.message || "Terjadi kesalahan. Coba lagi.", true);
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>✦</span> BUAT 3 IDE STORYBOARD";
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
