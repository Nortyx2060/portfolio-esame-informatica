// Piccolo server locale: usa soltanto i moduli già inclusi in Node.js.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const radice = __dirname;
const pagine = new Set(["index.html", "cv.html", "stage.html", "extra.html", "gioco.html", "style.css", "script.js"]);
const tipi = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".txt": "text/plain" };
let porta = 5500;

const server = http.createServer((richiesta, risposta) => {
  if (!["GET", "HEAD"].includes(richiesta.method)) {
    risposta.writeHead(405, { Allow: "GET, HEAD" });
    risposta.end();
    return;
  }
  let nome;
  try { nome = decodeURIComponent(new URL(richiesta.url, "http://localhost").pathname).slice(1) || "index.html"; }
  catch { risposta.writeHead(400); risposta.end("Indirizzo non valido"); return; }
  const file = path.resolve(radice, nome);
  // Sono accessibili solo le pagine del sito e la cartella delle immagini.
  if ((!pagine.has(nome) && !/^img\/[a-z0-9._-]+$/i.test(nome)) || !file.startsWith(radice + path.sep)) {
    risposta.writeHead(404);
    risposta.end("File non trovato");
    return;
  }
  fs.readFile(file, (errore, contenuto) => {
    if (errore) { risposta.writeHead(404); risposta.end("File non trovato"); return; }
    const tipo = tipi[path.extname(file).toLowerCase()] || "application/octet-stream";
    risposta.writeHead(200, { "Content-Type": tipo + (tipo.startsWith("text/") ? "; charset=utf-8" : ""),
      "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    risposta.end(richiesta.method === "HEAD" ? undefined : contenuto);
  });
});

server.on("listening", () => {
  const indirizzo = "http://127.0.0.1:" + porta + "/";
  console.log("\nPORTFOLIO PER L'ESAME\n\nIl sito e' disponibile qui:\n" + indirizzo);
  console.log("\nLascia aperta questa finestra mentre usi il sito.\nPer fermare il server premi Ctrl+C o chiudi la finestra.\n");
  if (process.argv.includes("--apri")) {
    execFile("rundll32.exe", ["url.dll,FileProtocolHandler", indirizzo], { windowsHide: true }, errore => {
      if (errore) console.log("Apri manualmente nel browser l'indirizzo indicato sopra.");
    });
  }
});
server.on("error", errore => {
  if (errore.code === "EADDRINUSE" && porta < 5510) {
    porta++;
    server.listen(porta, "127.0.0.1");
  } else {
    console.error("Non riesco ad avviare il server: " + errore.message);
    process.exitCode = 1;
  }
});
// 127.0.0.1 rende il server raggiungibile soltanto da questo computer.
server.listen(porta, "127.0.0.1");
