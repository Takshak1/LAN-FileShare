const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const os = require("os");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = 3000;

app.use(express.static("public"));

// Rate limiting — prevents brute-forcing the 6-digit download code
const uploadLimiter = rateLimit({ windowMs: 60_000, limit: 20, message: "Too many uploads, slow down." });
const downloadLimiter = rateLimit({ windowMs: 60_000, limit: 30, message: "Too many download attempts." });

const chunkDir = path.join(__dirname, "uploads/chunks");
const finalDir = path.join(__dirname, "uploads/final");
fs.mkdirSync(chunkDir, { recursive: true });
fs.mkdirSync(finalDir, { recursive: true });

const chunkUpload = multer({ dest: chunkDir });
const noFileUpload = multer().none();
const fileStore = new Map(); // 6-digit code → { path, filename }

//
// 📤 Upload single chunk
//
app.post("/upload-chunk", uploadLimiter, chunkUpload.single("chunk"), (req, res) => {
  const { filename, index } = req.body;
  if (!filename || index === undefined) return res.sendStatus(400);

  const chunkName = `${filename}.part${index}`;
  const chunkPath = path.join(chunkDir, chunkName);

  fs.rename(req.file.path, chunkPath, (err) => {
    if (err) {
      console.error("❌ Chunk save error:", err);
      return res.sendStatus(500);
    }
    res.sendStatus(200);
  });
});

//
// 🧩 Merge chunks into one file (streamed)
//
app.post("/merge", uploadLimiter, noFileUpload, async (req, res) => {
  const { filename } = req.body;
  if (!filename) return res.status(400).send("Missing filename");

  const finalPath = path.join(finalDir, filename);

  try {
    const partFiles = fs
      .readdirSync(chunkDir)
      .filter(f => f.startsWith(filename + ".part"))
      .sort((a, b) => {
        const aIndex = parseInt(a.split("part")[1]);
        const bIndex = parseInt(b.split("part")[1]);
        return aIndex - bIndex;
      });

    const writeStream = fs.createWriteStream(finalPath);

    // ✅ Stream each chunk into the final file
    for (const part of partFiles) {
      const partPath = path.join(chunkDir, part);
      await new Promise((resolve, reject) => {
        const readStream = fs.createReadStream(partPath);
        readStream.pipe(writeStream, { end: false });
        readStream.on("end", () => {
          fs.unlinkSync(partPath); // delete chunk
          resolve();
        });
        readStream.on("error", reject);
      });
    }

    writeStream.end();

    // ✅ Generate 6-digit code and track file
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    fileStore.set(code, { path: finalPath, filename });

    // ⏳ Auto-delete after 5 minutes
    setTimeout(() => {
      const entry = fileStore.get(code);
      if (entry) {
        fs.unlink(entry.path, () => {});
        fileStore.delete(code);
        console.log(`🗑️ Code ${code} expired and file deleted`);
      }
    }, 5 * 60 * 1000);

    console.log(`✅ File ready. Code: ${code}`);
    res.json({ code });

  } catch (err) {
    console.error("❌ Merge error:", err);
    res.status(500).send("Server error during merge");
  }
});

//
// 📥 Download file by code
//
app.get("/download/:code", downloadLimiter, (req, res) => {
  const entry = fileStore.get(req.params.code);
  if (!entry) return res.status(404).send("Invalid or expired code");

  const { path: filePath, filename } = entry;
  res.download(filePath, filename, (err) => {
    if (!err) {
      fs.unlink(filePath, () => {});
      fileStore.delete(req.params.code);
      console.log(`📦 ${filename} downloaded and deleted`);
    }
  });
});

//
// 📡 Show local LAN IP
//
function getLocalIP() {
  const nets = os.networkInterfaces();
  let fallbackIP = null;
  
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) {
        // Prioritize 10.x addresses (Wi-Fi)
        if (net.address.startsWith("10.")) return net.address;
        if (!fallbackIP) fallbackIP = net.address;
      }
    }
  }
  return fallbackIP || "localhost";
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 LAN File Share running at: http://${getLocalIP()}:${PORT}`);
});
