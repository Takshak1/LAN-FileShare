# LAN-FileShare

Share files instantly over a local network using a 6-digit code. No accounts, no cloud — works entirely on your LAN.

## How It Works

1. **Sender** opens the app, picks a file, and uploads it → receives a 6-digit code
2. **Receiver** on the same network opens the app, enters the code → file downloads immediately
3. Files auto-delete after download or after 5 minutes (whichever comes first)

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher

## Install & Run

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start
```

The terminal will print the LAN URL, e.g.:

```
🚀 LAN File Share running at: http://10.0.0.42:3000
```

Open that URL on **any device on the same Wi-Fi/network** — both sender and receiver use the same page.

## Project Structure

```
file-share-lan/
├── public/
│   ├── index.html      # UI (send + receive panels)
│   └── script.js       # Chunked upload logic, download trigger
├── uploads/
│   ├── chunks/         # Temporary chunk storage (auto-cleaned)
│   └── final/          # Assembled files (auto-deleted after transfer)
├── server.js           # Express server — upload, merge, download routes
├── package.json        # Direct dependencies only: express, multer, express-rate-limit
└── README.md
```

## Dependencies

| Package               | Purpose                                |
|-----------------------|----------------------------------------|
| `express`             | HTTP server and static serving         |
| `multer`              | Multipart file upload handling         |
| `express-rate-limit`  | Rate limiting (brute-force protection) |

Install everything with one command: `npm install`

## Notes

- Files are split into **10 MB chunks** client-side and reassembled on the server (handles large files without memory issues)
- The server listens on `0.0.0.0:3000` so it is reachable from any device on the network
- Codes expire in **5 minutes** — share promptly
- Rate limiting is applied: 20 uploads/min, 30 download attempts/min per IP
