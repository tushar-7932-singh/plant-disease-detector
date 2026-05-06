/**
 * js/app.js
 * Handles image selection, drag-drop, API call to Flask backend,
 * and rendering of results + Grad-CAM heatmap.
 */

// ── Config ──────────────────────────────────────────────────────────────────
// Change this to your deployed backend URL when deploying to Vercel + a host
const API_BASE = "http://localhost:5000";

// ── DOM refs ─────────────────────────────────────────────────────────────────
const dropZone      = document.getElementById("dropZone");
const fileInput     = document.getElementById("fileInput");
const browseBtn     = document.getElementById("browseBtn");
const previewArea   = document.getElementById("previewArea");
const previewImg    = document.getElementById("previewImg");
const analyseBtn    = document.getElementById("analyseBtn");
const resetBtn      = document.getElementById("resetBtn");
const loader        = document.getElementById("loader");
const resultsGrid   = document.getElementById("results");
const badgeEl       = document.getElementById("badgeText");
const confEl        = document.getElementById("confidenceText");
const diseaseEl     = document.getElementById("diseaseText");
const probListEl    = document.getElementById("probList");
const originalImg   = document.getElementById("originalImg");
const gradcamImg    = document.getElementById("gradcamImg");
const errorBanner   = document.getElementById("errorBanner");
const errorText     = document.getElementById("errorText");

let selectedFile = null;

// ── File selection ────────────────────────────────────────────────────────────
browseBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", () => {
  if (fileInput.files.length > 0) handleFile(fileInput.files[0]);
});

// ── Drag and Drop ─────────────────────────────────────────────────────────────
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

// ── Handle file ───────────────────────────────────────────────────────────────
function handleFile(file) {
  const allowed = ["image/jpeg", "image/png"];
  if (!allowed.includes(file.type)) {
    showError("Only JPG and PNG images are supported.");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showError("File size exceeds 10 MB limit.");
    return;
  }

  selectedFile = file;
  hideError();
  hideResults();

  const reader = new FileReader();
  reader.onload = (e) => {
    previewImg.src = e.target.result;
    originalImg.src = e.target.result;
  };
  reader.readAsDataURL(file);

  dropZone.style.display = "none";
  previewArea.style.display = "flex";
}

// ── Reset ─────────────────────────────────────────────────────────────────────
resetBtn.addEventListener("click", () => {
  selectedFile = null;
  fileInput.value = "";
  previewArea.style.display = "none";
  dropZone.style.display = "block";
  hideResults();
  hideError();
});

// ── Analyse ───────────────────────────────────────────────────────────────────
analyseBtn.addEventListener("click", runAnalysis);

async function runAnalysis() {
  if (!selectedFile) return;

  // Show loader
  hideResults();
  hideError();
  loader.style.display = "flex";
  analyseBtn.disabled = true;
  analyseBtn.textContent = "Analysing…";

  try {
    const formData = new FormData();
    formData.append("image", selectedFile);

    const response = await fetch(`${API_BASE}/predict`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || `Server error: ${response.status}`);
    }

    const data = await response.json();
    renderResults(data);

  } catch (err) {
    showError(`Analysis failed: ${err.message}. Make sure the backend is running.`);
  } finally {
    loader.style.display = "none";
    analyseBtn.disabled = false;
    analyseBtn.textContent = "Analyse Leaf";
  }
}

// ── Render results ────────────────────────────────────────────────────────────
function renderResults(data) {
  const { predicted_class, confidence, all_probabilities, gradcam_image } = data;

  // Badge: healthy vs disease
  const isHealthy = predicted_class.toLowerCase().includes("healthy");
  badgeEl.textContent = isHealthy ? "Healthy" : "Disease Detected";
  badgeEl.className = "badge " + (isHealthy ? "healthy" : "disease");

  // Confidence %
  confEl.textContent = (confidence * 100).toFixed(1) + "%";

  // Disease name (replace underscores for display)
  diseaseEl.textContent = predicted_class.replace(/_/g, " ");

  // Probability bars (top-5)
  probListEl.innerHTML = "";
  const maxProb = Math.max(...Object.values(all_probabilities));
  Object.entries(all_probabilities).forEach(([label, prob]) => {
    const pct = (prob * 100).toFixed(1);
    const barWidth = ((prob / maxProb) * 100).toFixed(1);

    const item = document.createElement("div");
    item.className = "prob-item";
    item.innerHTML = `
      <div class="prob-label-row">
        <span>${label.replace(/_/g, " ")}</span>
        <span>${pct}%</span>
      </div>
      <div class="prob-bar-bg">
        <div class="prob-bar-fill" style="width: 0%;" data-width="${barWidth}%"></div>
      </div>`;
    probListEl.appendChild(item);
  });

  // Animate bars after paint
  requestAnimationFrame(() => {
    document.querySelectorAll(".prob-bar-fill").forEach((bar) => {
      bar.style.width = bar.dataset.width;
    });
  });

  // Grad-CAM image
  if (gradcam_image) {
    gradcamImg.src = gradcam_image;
    gradcamImg.style.display = "block";
  } else {
    gradcamImg.style.display = "none";
  }

  // Show results with animation
  resultsGrid.style.display = "grid";
  setTimeout(() => resultsGrid.classList.add("visible"), 50);
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function showError(msg) {
  errorText.textContent = msg;
  errorBanner.style.display = "flex";
}

function hideError() {
  errorBanner.style.display = "none";
}

function hideResults() {
  resultsGrid.style.display = "none";
  resultsGrid.classList.remove("visible");
}