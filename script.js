const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB
let xhrs = [];

document.getElementById("uploadForm").onsubmit = async (e) => {
  e.preventDefault();

  const fileInput = e.target.querySelector('input[type="file"]');
  const file = fileInput.files[0];
  if (!file) return;

  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const filename = Date.now() + "-" + file.name;
  const progressFill = document.getElementById("progressBarFill");
  const timeDisplay = document.getElementById("timeDisplay");
  const cancelBtn = document.getElementById("cancelBtn");
  const fileInfo = document.getElementById("fileInfo");
  const uploadBtn = document.getElementById("uploadBtn");

  fileInfo.innerText = `📁 File: ${file.name} (${formatBytes(file.size)})`;
  document.getElementById("progressBar").style.display = "block";
  cancelBtn.style.display = "inline";
  uploadBtn.disabled = true;
  uploadBtn.innerText = "Processing...";

  let uploaded = 0;
  let startTime = Date.now();
  xhrs = [];

  try {
    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(file.size, start + CHUNK_SIZE);
      const chunk = file.slice(start, end);

      const formData = new FormData();
      formData.append("chunk", chunk);
      formData.append("filename", filename);
      formData.append("index", i);
      formData.append("total", totalChunks);

      // ✅ Asynchronous XMLHttpRequest wrapped in a Promise
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/upload-chunk", true);
        xhr.onload = () => resolve();
        xhr.onerror = () => reject("❌ Upload failed at chunk " + i);
        xhr.send(formData);
        xhrs.push(xhr);
      });

      uploaded += chunk.size;
      const percent = (uploaded / file.size) * 100;
      progressFill.style.width = percent + "%";

      const elapsed = (Date.now() - startTime) / 1000;
      const speed = uploaded / elapsed;
      const remaining = (file.size - uploaded) / speed;

      timeDisplay.innerText =
        `📤 Uploaded chunk ${i + 1} / ${totalChunks} | ` +
        `📈 ${formatSpeed(speed)} | ⏳ ${formatTime(remaining)}`;
    }

    // Merge request
    const mergeForm = new FormData();
    mergeForm.append("filename", filename);

    const mergeRes = await fetch("/merge", {
      method: "POST",
      body: mergeForm,
    });

    const result = await mergeRes.json();
    document.getElementById("codeDisplay").innerText = `✅ Share this code: ${result.code}`;
  } catch (err) {
    timeDisplay.innerText = typeof err === "string" ? err : "❌ Upload failed.";
  }

  resetUI();
};

document.getElementById("cancelBtn").onclick = () => {
  xhrs.forEach(xhr => xhr.abort());
  xhrs = [];
  document.getElementById("timeDisplay").innerText = "❌ Upload canceled.";
  resetUI();
};

function resetUI() {
  document.getElementById("progressBar").style.display = "none";
  document.getElementById("progressBarFill").style.width = "0%";
  document.getElementById("cancelBtn").style.display = "none";
  document.getElementById("timeDisplay").innerText = "";
  document.getElementById("uploadBtn").disabled = false;
  document.getElementById("uploadBtn").innerText = "Upload";
}

function formatBytes(bytes) {
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  if (bytes === 0) return "0 B";
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

function formatSpeed(bytesPerSecond) {
  return `${(bytesPerSecond / 1024 / 1024).toFixed(2)} MB/s`;
}

function formatTime(seconds) {
  seconds = Math.floor(seconds);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

function downloadFile() {
  const code = document.getElementById("codeInput").value.trim();
  if (code) {
    window.location.href = `/download/${code}`;
  }
}
