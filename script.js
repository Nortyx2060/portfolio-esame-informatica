// Un solo documento Google e un tab per ogni pagina. L'ID resta invariato.
const ID_FOGLIO = "1IxgKrVoTP86rT9Ef6wdsmF7xWVp5WCf37i9ucR5rYNs";
const COLONNE = {
  Home: ["sezione", "titolo", "sottotitolo", "testo", "immagine", "livello"],
  CV: ["sezione", "titolo", "sottotitolo", "periodo", "testo"],
  Stage: ["azienda", "luogo", "immagine", "settore", "attivita", "relazione"],
  Extra: ["sezione", "titolo", "descrizione", "immagine", "link", "categoria"],
  Gioco: ["impostazione", "valore"]
};

// ---------- LETTURA DEL CSV ----------
// Il CSV usa virgole per separare le celle e virgolette per racchiudere i testi.
function leggiCSV(testo) {
  const righe = [];
  let riga = [], cella = "", traVirgolette = false;
  for (let i = 0; i < testo.length; i++) {
    const carattere = testo[i];
    if (carattere === '"') {
      if (traVirgolette && testo[i + 1] === '"') {
        cella += '"';
        i++;
      } else {
        traVirgolette = !traVirgolette;
      }
    } else if (carattere === "," && !traVirgolette) {
      riga.push(cella);
      cella = "";
    } else if (carattere === "\n" && !traVirgolette) {
      riga.push(cella);
      righe.push(riga);
      riga = [];
      cella = "";
    } else if (carattere !== "\r") {
      cella += carattere;
    }
  }
  if (traVirgolette) throw new Error("Il CSV contiene virgolette non chiuse.");
  riga.push(cella);
  righe.push(riga);
  // Tolgo solo le righe vuote alla fine: quelle interne servono nella griglia.
  while (righe.length && righe[righe.length - 1].every(c => !c.trim())) righe.pop();
  return righe;
}

async function scaricaCSV(nomeTab) {
  const url = "https://docs.google.com/spreadsheets/d/" + ID_FOGLIO +
    "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(nomeTab);
  const risposta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!risposta.ok) throw new Error(nomeTab + ": errore HTTP " + risposta.status);
  const testo = await risposta.text();
  if (/^\s*</.test(testo)) throw new Error(nomeTab + ": il link restituisce HTML, non CSV.");
  return leggiCSV(testo);
}

// La prima riga diventa l'elenco delle proprietà di ogni oggetto.
async function leggiFoglio(nomeTab) {
  const righe = await scaricaCSV(nomeTab);
  if (!righe.length) throw new Error(nomeTab + ": manca la riga di intestazione.");
  const intestazioni = righe[0].map(cella => cella.trim());
  for (const nome of COLONNE[nomeTab]) {
    if (!intestazioni.includes(nome)) throw new Error(nomeTab + ": manca la colonna " + nome);
  }
  return righe.slice(1).filter(riga => riga.some(cella => cella.trim())).map(riga => {
    const oggetto = {};
    intestazioni.forEach((nome, posizione) => { oggetto[nome] = (riga[posizione] || "").trim(); });
    return oggetto;
  });
}

// ---------- ELEMENTI COMUNI ----------
function eEsempio(riga, nomeCampo) {
  return (riga.esempio || "").split(";").map(nome => nome.trim()).includes(nomeCampo);
}

// La classe verde viene applicata soltanto ai campi indicati in esempio.
function campo(contenitore, tag, riga, nomeCampo, classe = "") {
  const valore = riga[nomeCampo];
  if (!valore) return null;
  const elemento = document.createElement(tag);
  elemento.textContent = valore;
  if (classe) elemento.className = classe;
  if (eEsempio(riga, nomeCampo)) elemento.classList.add("esempio");
  contenitore.appendChild(elemento);
  return elemento;
}

function testoPagina(id, riga, nomeCampo) {
  const elemento = document.getElementById(id);
  elemento.textContent = riga[nomeCampo] || "";
  elemento.hidden = !riga[nomeCampo];
  elemento.classList.toggle("esempio", eEsempio(riga, nomeCampo));
}

// Accetto solo nomi di file nella cartella img, senza percorsi esterni.
function percorsoImmagine(nome) {
  return /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|gif|svg)$/i.test(nome || "") ? "img/" + nome : "";
}

function mostraImmagine(contenitore, riga, descrizione) {
  const percorso = percorsoImmagine(riga.immagine);
  if (!percorso) return;
  const figura = document.createElement("figure");
  const immagine = document.createElement("img");
  immagine.alt = descrizione || "Immagine illustrativa";
  immagine.loading = "lazy";
  immagine.src = percorso;
  immagine.addEventListener("error", () => { figura.hidden = true; });
  figura.appendChild(immagine);
  if (eEsempio(riga, "immagine")) {
    const didascalia = document.createElement("figcaption");
    didascalia.className = "esempio";
    didascalia.textContent = "Immagine da sostituire";
    figura.appendChild(didascalia);
  }
  contenitore.appendChild(figura);
}

function linkSicuro(testo) {
  try {
    const url = new URL(testo);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch { return ""; }
}

function creaCard(riga, descrizione, categoria) {
  const card = document.createElement("article");
  card.className = "card";
  mostraImmagine(card, riga, riga.titolo);
  const corpo = document.createElement("div");
  corpo.className = "card-corpo";
  if (categoria) campo(corpo, "span", riga, categoria, "etichetta");
  campo(corpo, "h3", riga, "titolo");
  campo(corpo, "p", riga, descrizione);
  const url = linkSicuro(riga.link);
  if (url) {
    const link = document.createElement("a");
    link.textContent = "Apri";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "pulsante secondario";
    if (eEsempio(riga, "link")) link.classList.add("esempio");
    corpo.appendChild(link);
  }
  card.appendChild(corpo);
  return card;
}

function mostraContatti(home) {
  const presentazione = home.find(riga => riga.sezione === "presentazione");
  if (presentazione) testoPagina("firma", presentazione, "titolo");
  const contatti = document.getElementById("contatti");
  for (const riga of home.filter(riga => riga.sezione === "contatto")) {
    // Il sito pubblico mostra solo la città e l'email scolastica.
    if (riga.titolo === "Città") campo(contatti, "p", riga, "testo");
    if (riga.titolo === "Email" && /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(riga.testo)) {
      const p = document.createElement("p");
      const email = campo(p, "a", riga, "testo");
      email.href = "mailto:" + riga.testo;
      contatti.appendChild(p);
    }
    if (riga.titolo === "Scuola") {
      const scuola = document.getElementById("scuola");
      mostraImmagine(scuola, riga, riga.testo);
      campo(scuola, "p", riga, "testo");
    }
  }
}

// ---------- HOME ----------
function mostraHome(dati) {
  const presentazione = dati.find(riga => riga.sezione === "presentazione");
  if (presentazione) {
    const nomePannello = document.getElementById("nome-pannello");
    if (nomePannello) nomePannello.textContent = presentazione.titolo || "Portfolio personale";
    // Il primo nome e il resto del nome usano due dimensioni diverse.
    const nome = document.getElementById("nome");
    const parole = (presentazione.titolo || "").split(" ");
    const primoNome = document.createElement("span");
    primoNome.className = "nome-primo";
    primoNome.textContent = parole[0];
    const restoNome = document.createElement("span");
    restoNome.className = "nome-resto";
    restoNome.textContent = " " + parole.slice(1).join(" ");
    nome.append(primoNome, restoNome);
    if (eEsempio(presentazione, "titolo")) nome.classList.add("esempio");
    testoPagina("qualifica", presentazione, "sottotitolo");
    testoPagina("presentazione-testo", presentazione, "testo");
    mostraImmagine(document.getElementById("ritratto"), presentazione, "Immagine di presentazione");
  }
  const passioni = dati.filter(riga => riga.sezione === "passione").slice(0, 3);
  for (const riga of passioni) document.getElementById("lista-passioni").appendChild(creaCard(riga, "testo"));
  for (const riga of dati.filter(riga => riga.sezione === "competenza")) {
    const blocco = document.createElement("div");
    blocco.className = "competenza";
    const etichetta = document.createElement("div");
    etichetta.className = "competenza-testo";
    campo(etichetta, "span", riga, "titolo");
    // Il valore resta sempre compreso tra 0 e 100.
    const livello = Math.max(0, Math.min(100, Number(riga.livello) || 0));
    const percentuale = document.createElement("span");
    percentuale.textContent = livello + "%";
    if (eEsempio(riga, "livello")) percentuale.className = "esempio";
    etichetta.appendChild(percentuale);
    const barra = document.createElement("progress");
    barra.max = 100;
    barra.value = livello;
    barra.setAttribute("aria-label", riga.titolo || "Competenza");
    blocco.append(etichetta, barra);
    document.getElementById("lista-competenze").appendChild(blocco);
  }
  aggiornaCruscotto("home", dati);
  return presentazione ? 1 : 0;
}

// ---------- CV ----------
function mostraCV(dati) {
  let conteggio = 0;
  for (const riga of dati) {
    if (riga.sezione === "dati") {
      if (!riga.titolo && !riga.testo) continue;
      const voce = document.createElement("div");
      voce.className = "dato";
      campo(voce, "dt", riga, "titolo");
      campo(voce, "dd", riga, "testo");
      document.getElementById("lista-dati").appendChild(voce);
    } else if (riga.sezione === "istruzione" || riga.sezione === "esperienza") {
      if (![riga.titolo, riga.sottotitolo, riga.periodo, riga.testo].some(Boolean)) continue;
      const voce = document.createElement("article");
      voce.className = "voce-cv";
      campo(voce, "p", riga, "periodo", "periodo");
      campo(voce, "h3", riga, "titolo");
      campo(voce, "p", riga, "sottotitolo");
      campo(voce, "p", riga, "testo");
      document.getElementById("lista-" + riga.sezione).appendChild(voce);
    } else { continue; }
    conteggio++;
  }
  return conteggio;
}

// ---------- STAGE ----------
function elenco(contenitore, riga, nomeCampo) {
  if (!riga[nomeCampo]) return;
  const lista = document.createElement("ul");
  for (const testo of riga[nomeCampo].split(";").map(t => t.trim()).filter(Boolean)) {
    const voce = document.createElement("li");
    voce.textContent = testo;
    if (eEsempio(riga, nomeCampo)) voce.className = "esempio";
    lista.appendChild(voce);
  }
  contenitore.appendChild(lista);
}

function mostraStage(dati) {
  for (const riga of dati) {
    const blocco = document.createElement("article");
    blocco.className = "stage";
    if (/in programma/i.test(riga.periodo || "")) blocco.classList.add("stage-futuro");
    const scheda = document.createElement("div");
    scheda.className = "stage-scheda";
    mostraImmagine(scheda, riga, riga.azienda);
    const info = document.createElement("div");
    campo(info, "span", riga, "periodo", "etichetta");
    campo(info, "h2", riga, "azienda");
    for (const nome of ["luogo", "settore", "ruolo"]) campo(info, "p", riga, nome);
    if (riga.attivita) {
      const titolo = document.createElement("h3");
      titolo.textContent = "Di cosa si occupa";
      info.appendChild(titolo);
      elenco(info, riga, "attivita");
    }
    if (riga.competenze) {
      const titolo = document.createElement("h3");
      titolo.textContent = "Competenze";
      info.appendChild(titolo);
      elenco(info, riga, "competenze");
    }
    scheda.appendChild(info);
    blocco.appendChild(scheda);
    if (riga.relazione) {
      const relazione = document.createElement("div");
      relazione.className = "relazione";
      const titolo = document.createElement("h3");
      titolo.textContent = "Relazione";
      relazione.appendChild(titolo);
      campo(relazione, "p", riga, "relazione");
      blocco.appendChild(relazione);
    }
    document.getElementById("lista-stage").appendChild(blocco);
  }
  return dati.length;
}

// ---------- EXTRA ----------
function mostraExtra(dati) {
  const pagina = dati.find(riga => riga.sezione === "pagina");
  if (pagina) {
    testoPagina("titolo-extra", pagina, "titolo");
    testoPagina("introduzione-extra", pagina, "descrizione");
  }
  const schede = dati.filter(riga => riga.sezione === "scheda");
  for (const riga of schede) document.getElementById("lista-extra").appendChild(creaCard(riga, "descrizione", "categoria"));
  return pagina || schede.length ? 1 : 0;
}

// ---------- GIOCO: IMPOSTAZIONI E LIVELLO ----------
const CASELLA = 32;
let partita = null;
const comandi = { sinistra: false, destra: false, salto: false };

function numeroGioco(impostazioni, nome, riserva, minimo, massimo) {
  const valore = Number(impostazioni[nome]);
  return impostazioni[nome] !== "" && Number.isFinite(valore) ? Math.max(minimo, Math.min(massimo, valore)) : riserva;
}

// P e F devono essere una sola volta e dentro il bordo.
function preparaGriglia(righe) {
  const colonne = Math.max(0, ...righe.map(riga => riga.length));
  if (righe.length < 3 || colonne < 3 || righe.length > 30 || colonne > 60) throw new Error("Livello: usa una griglia da 3×3 a 60×30 caselle.");
  const griglia = righe.map((riga, y) => Array.from({ length: colonne }, (_, x) => {
    if (x === 0 || y === 0 || x === colonne - 1 || y === righe.length - 1) return "#";
    const simbolo = (riga[x] || "").replace(/\s/g, "").toUpperCase();
    return ["#", "O", "^", "P", "F"].includes(simbolo) ? simbolo : "";
  }));
  const simboli = griglia.flat();
  if (simboli.filter(s => s === "P").length !== 1 || simboli.filter(s => s === "F").length !== 1) throw new Error("Livello: inserisci una sola P e una sola F, dentro il bordo.");
  return griglia;
}

function leggiColoriGioco(impostazioni) {
  const base = { sfondo: "#0b1425", giocatore: "#68a5ff", piattaforme: "#2c466e", monete: "#ffd166", ostacoli: "#fb7185", bandiera: "#6ee7b7" };
  const colori = {};
  for (const nome of Object.keys(base)) colori[nome] = CSS.supports("color", impostazioni[nome] || "") ? impostazioni[nome] : base[nome];
  return colori;
}

function mostraGioco(dati, righe) {
  const impostazioni = {};
  for (const riga of dati) impostazioni[riga.impostazione] = riga.valore;
  const titolo = dati.find(riga => riga.impostazione === "titolo") || { valore: "Il mio gioco" };
  const istruzioni = dati.find(riga => riga.impostazione === "istruzioni") || { valore: "Frecce per muoverti e spazio per saltare. Raggiungi la bandiera." };
  if (!titolo.valore) titolo.valore = "Il mio gioco";
  if (!istruzioni.valore) istruzioni.valore = "Frecce per muoverti e spazio per saltare. Raggiungi la bandiera.";
  testoPagina("titolo-gioco", titolo, "valore");
  testoPagina("istruzioni-gioco", istruzioni, "valore");
  const canvas = document.getElementById("gioco");
  const contesto = canvas.getContext("2d");
  if (!contesto) throw new Error("Il browser non supporta il canvas.");
  const griglia = preparaGriglia(righe);
  canvas.width = griglia[0].length * CASELLA;
  canvas.height = griglia.length * CASELLA;
  const colori = leggiColoriGioco(impostazioni);
  partita = {
    canvas, contesto, griglia, colori, monete: [], ostacoli: [],
    velocita: numeroGioco(impostazioni, "velocita", 4, 2, 8),
    salto: numeroGioco(impostazioni, "salto", 12, 8, 16),
    gravita: numeroGioco(impostazioni, "gravita", 6, 3, 10) / 10,
    viteIniziali: Math.round(numeroGioco(impostazioni, "vite", 3, 1, 9)),
    immagine: null, tempo: null, accumulatore: 0
  };
  griglia.forEach((riga, y) => riga.forEach((simbolo, x) => {
    if (simbolo === "P") partita.partenza = { x: x * CASELLA + 5, y: (y + 1) * CASELLA - 28 };
    if (simbolo === "F") partita.bandiera = { x: x * CASELLA, y: y * CASELLA, w: 32, h: 32 };
    if (simbolo === "O") partita.monete.push({ x: x * CASELLA + 8, y: y * CASELLA + 8, w: 16, h: 16, presa: false });
    if (simbolo === "^") partita.ostacoli.push({ x: x * CASELLA, y: y * CASELLA + 18, w: 32, h: 14 });
  }));
  const personaggio = percorsoImmagine(impostazioni.personaggio);
  if (personaggio) {
    const immagine = new Image();
    immagine.onload = () => { partita.immagine = immagine; };
    immagine.src = personaggio;
  }
  collegaComandi();
  ricomincia();
  document.getElementById("area-gioco").hidden = false;
  disegnaGioco();
  requestAnimationFrame(cicloGioco);
  return 1;
}

function riposizionaGiocatore() {
  partita.giocatore = { ...partita.partenza, w: 22, h: 28, vy: 0, terra: false };
  const prova = { ...partita.giocatore, y: partita.giocatore.y + 1 };
  partita.giocatore.terra = toccaMuro(prova);
}

function azzeraComandi() { comandi.sinistra = false; comandi.destra = false; comandi.salto = false; }
function ricomincia() {
  if (!partita) return;
  partita.vite = partita.viteIniziali;
  partita.raccolte = 0;
  partita.stato = "gioco";
  partita.monete.forEach(moneta => { moneta.presa = false; });
  riposizionaGiocatore();
  azzeraComandi();
  aggiornaStato();
}

// I tasti bloccano lo scorrimento solo quando si usa l'area del gioco.
function collegaComandi() {
  const area = document.getElementById("area-gioco");
  area.addEventListener("keydown", evento => {
    const tasto = evento.key.toLowerCase();
    if (!["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w", "enter"].includes(tasto)) return;
    evento.preventDefault();
    if (["arrowleft", "a"].includes(tasto)) comandi.sinistra = true;
    if (["arrowright", "d"].includes(tasto)) comandi.destra = true;
    if (["arrowup", " ", "w"].includes(tasto) && !evento.repeat) comandi.salto = true;
    if (tasto === "enter") ricomincia();
  });
  area.addEventListener("keyup", evento => {
    const tasto = evento.key.toLowerCase();
    if (["arrowleft", "a"].includes(tasto)) comandi.sinistra = false;
    if (["arrowright", "d"].includes(tasto)) comandi.destra = false;
  });
  partita.canvas.addEventListener("pointerdown", () => { partita.canvas.focus(); });
  document.getElementById("ricomincia").addEventListener("click", ricomincia);
  window.addEventListener("blur", azzeraComandi);
  area.addEventListener("focusout", evento => { if (!area.contains(evento.relatedTarget)) azzeraComandi(); });
  document.addEventListener("visibilitychange", () => { azzeraComandi(); partita.tempo = null; partita.accumulatore = 0; });
}

// ---------- GIOCO: MOVIMENTO E COLLISIONI ----------
function toccaMuro(rettangolo) {
  const sinistra = Math.floor(rettangolo.x / CASELLA);
  const destra = Math.floor((rettangolo.x + rettangolo.w - .001) / CASELLA);
  const alto = Math.floor(rettangolo.y / CASELLA);
  const basso = Math.floor((rettangolo.y + rettangolo.h - .001) / CASELLA);
  for (let y = alto; y <= basso; y++) {
    for (let x = sinistra; x <= destra; x++) {
      if (!partita.griglia[y] || x < 0 || x >= partita.griglia[0].length || partita.griglia[y][x] === "#") return true;
    }
  }
  return false;
}

// Passi di massimo un pixel impediscono di attraversare le piattaforme.
function muoviAsse(quantita, asse) {
  const giocatore = partita.giocatore;
  let restante = Math.abs(quantita);
  while (restante > .0001) {
    const passo = Math.min(1, restante) * Math.sign(quantita);
    giocatore[asse] += passo;
    if (toccaMuro(giocatore)) {
      giocatore[asse] -= passo;
      if (asse === "y") {
        if (quantita > 0) giocatore.terra = true;
        giocatore.vy = 0;
      }
      break;
    }
    restante -= Math.abs(passo);
  }
}

function siToccano(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

function aggiornaGioco() {
  if (partita.stato !== "gioco") return;
  const giocatore = partita.giocatore;
  const direzione = Number(comandi.destra) - Number(comandi.sinistra);
  if (comandi.salto && giocatore.terra) giocatore.vy = -partita.salto;
  comandi.salto = false;
  muoviAsse(direzione * partita.velocita, "x");
  giocatore.vy = Math.min(16, giocatore.vy + partita.gravita);
  giocatore.terra = false;
  muoviAsse(giocatore.vy, "y");
  for (const moneta of partita.monete) {
    if (!moneta.presa && siToccano(giocatore, moneta)) {
      moneta.presa = true;
      partita.raccolte++;
      aggiornaStato();
    }
  }
  if (partita.ostacoli.some(ostacolo => siToccano(giocatore, ostacolo))) {
    partita.vite--;
    if (partita.vite === 0) partita.stato = "perso";
    else riposizionaGiocatore();
    aggiornaStato();
    return;
  }
  if (siToccano(giocatore, partita.bandiera)) { partita.stato = "vinto"; aggiornaStato(); }
}

function aggiornaStato() {
  let messaggio = "Monete: " + partita.raccolte + " / " + partita.monete.length + " · Vite: " + partita.vite;
  if (partita.stato === "vinto") messaggio += " · Hai vinto! Premi Invio per rigiocare.";
  if (partita.stato === "perso") messaggio += " · Game over. Premi Invio per rigiocare.";
  document.getElementById("stato").textContent = messaggio;
}

// ---------- GIOCO: DISEGNO E TEMPO ----------
function disegnaGioco() {
  const p = partita, ctx = p.contesto;
  ctx.fillStyle = p.colori.sfondo;
  ctx.fillRect(0, 0, p.canvas.width, p.canvas.height);
  p.griglia.forEach((riga, y) => riga.forEach((simbolo, x) => {
    const px = x * CASELLA, py = y * CASELLA;
    if (simbolo === "#") {
      ctx.fillStyle = p.colori.piattaforme;
      ctx.fillRect(px, py, 32, 32);
      ctx.fillStyle = "#ffffff24";
      ctx.fillRect(px + 1, py + 1, 30, 3);
    }
    if (simbolo === "^") {
      ctx.fillStyle = p.colori.ostacoli;
      ctx.beginPath(); ctx.moveTo(px, py + 32); ctx.lineTo(px + 16, py + 8); ctx.lineTo(px + 32, py + 32); ctx.fill();
    }
    if (simbolo === "F") {
      ctx.fillStyle = "#cadcf3"; ctx.fillRect(px + 7, py + 2, 3, 30);
      ctx.fillStyle = p.colori.bandiera; ctx.fillRect(px + 10, py + 2, 19, 13);
    }
  }));
  ctx.fillStyle = p.colori.monete;
  for (const moneta of p.monete.filter(m => !m.presa)) {
    ctx.beginPath(); ctx.arc(moneta.x + 8, moneta.y + 8, 7, 0, Math.PI * 2); ctx.fill();
  }
  const g = p.giocatore;
  if (p.immagine) ctx.drawImage(p.immagine, g.x, g.y, g.w, g.h);
  else {
    ctx.fillStyle = p.colori.giocatore; ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = "#09111f"; ctx.fillRect(g.x + 5, g.y + 7, 4, 4); ctx.fillRect(g.x + 14, g.y + 7, 4, 4);
  }
  if (p.stato !== "gioco") {
    ctx.fillStyle = "#07101de8"; ctx.fillRect(0, 0, p.canvas.width, p.canvas.height);
    ctx.textAlign = "center"; ctx.fillStyle = "#e8eef8"; ctx.font = "bold 34px Arial";
    ctx.fillText(p.stato === "vinto" ? "Hai vinto!" : "Game over", p.canvas.width / 2, p.canvas.height / 2 - 20);
    ctx.font = "18px Arial";
    ctx.fillText("Monete: " + p.raccolte + " / " + p.monete.length, p.canvas.width / 2, p.canvas.height / 2 + 15);
    ctx.fillText("Premi Invio o Ricomincia", p.canvas.width / 2, p.canvas.height / 2 + 46);
  }
}

// Ogni aggiornamento rappresenta 1/60 di secondo, anche su schermi più veloci.
function cicloGioco(tempo) {
  if (document.body.classList?.contains("anteprima-pagina")) {
    partita.tempo = null;
    partita.accumulatore = 0;
    partita.inPausa = true;
    return;
  }
  if (partita.tempo === null) partita.tempo = tempo;
  partita.accumulatore += Math.min(tempo - partita.tempo, 100);
  partita.tempo = tempo;
  while (partita.accumulatore >= 1000 / 60) {
    aggiornaGioco();
    partita.accumulatore -= 1000 / 60;
  }
  disegnaGioco();
  requestAnimationFrame(cicloGioco);
}

// Con file:// le regole del browser possono bloccare dati e comunicazione tra pagine.
function aperturaDaFile() {
  return typeof location !== "undefined" && location.protocol === "file:";
}

function mostraGuidaLocale() {
  const guida = document.createElement("main");
  guida.className = "guida-avvio-locale";
  const etichetta = document.createElement("p");
  etichetta.className = "occhiello";
  etichetta.textContent = "AVVIO DEL PORTFOLIO";
  const titolo = document.createElement("h1");
  titolo.textContent = "Apri il sito dal suo avvio locale.";
  const spiegazione = document.createElement("p");
  spiegazione.textContent = "Hai aperto un file HTML con un doppio clic. Questa modalità usa file:// e può bloccare Google Fogli e le schede del sito.";
  const passi = document.createElement("ol");
  for (const testo of [
    "Torna nella cartella del progetto.",
    "Fai doppio clic su AVVIA_SITO.cmd: apre il sito tramite un server locale.",
    "Lascia aperta la finestra del server mentre usi il portfolio."
  ]) {
    const passo = document.createElement("li");
    passo.textContent = testo;
    passi.appendChild(passo);
  }
  const nota = document.createElement("p");
  nota.className = "nota";
  nota.textContent = "Serve Internet per leggere Google Fogli. Puoi anche aprire index.html da Visual Studio Code con Live Server.";
  guida.append(etichetta, titolo, spiegazione, passi, nota);
  document.title = "Come avviare il portfolio";
  document.body.className = "apertura-da-file";
  document.body.replaceChildren(guida);
}

// ---------- AVVIO: IL BODY INDICA QUALE PAGINA CARICARE ----------
async function avvia() {
  if (aperturaDaFile()) return;
  const stato = document.getElementById("stato-caricamento");
  const home = leggiFoglio("Home");
  home.then(mostraContatti).catch(() => { document.getElementById("errore-contatti").hidden = false; });
  try {
    const pagina = document.body.dataset.pagina;
    const tab = { home: "Home", cv: "CV", stage: "Stage", extra: "Extra", gioco: "Gioco" }[pagina];
    const dati = pagina === "home" ? await home : await leggiFoglio(tab);
    document.getElementById("avviso-esempi").hidden = !dati.some(riga => riga.esempio);
    let elementi = 0;
    if (pagina === "home") elementi = mostraHome(dati);
    if (pagina === "cv") elementi = mostraCV(dati);
    if (pagina === "stage") elementi = mostraStage(dati);
    if (pagina === "extra") elementi = mostraExtra(dati);
    // Livello non passa da leggiFoglio: non ha una riga di intestazione.
    if (pagina === "gioco") elementi = mostraGioco(dati, await scaricaCSV("Livello"));
    stato.hidden = elementi > 0;
    if (!elementi) stato.textContent = "Non ci sono ancora contenuti da mostrare in questo tab.";
    avvisaConsole(dati);
  } catch (errore) {
    stato.hidden = true;
    const messaggio = document.getElementById("messaggio-errore");
    messaggio.textContent = "Non riesco a caricare questa pagina. Controlla nell'ordine: foglio pubblicato o condiviso pubblicamente, link del tab corretto, formato CSV e intestazioni uguali al codice. Poi ricarica. Dettaglio: " + errore.message;
    messaggio.hidden = false;
    const errorePannello = document.getElementById("errore-pannello");
    if (errorePannello) {
      errorePannello.textContent = "Non riesco a leggere Google Fogli. Puoi aprire i moduli per vedere il dettaglio dell'errore e riprovare ricaricando la pagina.";
      errorePannello.hidden = false;
    }
    console.error(errore);
    avvisaConsole([], true);
  }
}
// ---------- DATI DEL CRUSCOTTO ----------
function scriviConsole(id, testo) {
  const elemento = document.getElementById(id);
  if (elemento && elemento.textContent !== testo) elemento.textContent = testo;
}

function aggiornaCruscotto(pagina, dati) {
  if (pagina === "home") {
    const persona = dati.find(riga => riga.sezione === "presentazione");
    if (persona) {
      scriviConsole("nome-pannello", persona.titolo);
      scriviConsole("qualifica-pannello", persona.sottotitolo);
    }
    const competenze = dati.filter(riga => riga.sezione === "competenza");
    scriviConsole("conteggio-competenze", String(competenze.length).padStart(2, "0"));
    const lista = document.getElementById("competenze-console");
    if (lista) {
      lista.replaceChildren();
      for (const riga of competenze.slice(0, 4)) {
        const blocco = document.createElement("div");
        campo(blocco, "span", riga, "titolo");
        const barra = document.createElement("progress");
        barra.max = 100;
        barra.value = Math.max(0, Math.min(100, Number(riga.livello) || 0));
        barra.setAttribute("aria-label", riga.titolo || "Competenza");
        blocco.appendChild(barra);
        lista.appendChild(blocco);
      }
    }
    // Due righe facoltative nel tab Home alimentano le foto degli ologrammi.
    dati.filter(riga => riga.sezione === "ologramma").slice(0, 2).forEach((riga, indice) => {
      const box = document.getElementById("foto-ologramma-" + (indice + 1));
      if (box && percorsoImmagine(riga.immagine)) {
        box.replaceChildren();
        mostraImmagine(box, riga, riga.testo || riga.titolo);
      }
      if (riga.titolo) scriviConsole("titolo-foto-" + (indice + 1), riga.titolo);
    });
    scriviConsole("dati-slot-home", competenze.length + " competenze / " + dati.filter(r => r.sezione === "passione").length + " passioni");
  }
  if (pagina === "cv") {
    const scuole = dati.filter(riga => riga.sezione === "istruzione");
    if (scuole.length) scriviConsole("scuola-console", scuole[scuole.length - 1].titolo);
    scriviConsole("dati-slot-cv", scuole.length + " percorsi / " + dati.filter(r => r.sezione === "esperienza").length + " esperienze");
  }
  if (pagina === "stage") {
    scriviConsole("conteggio-stage", String(dati.length).padStart(2, "0"));
    const futuro = dati.find(riga => /in programma/i.test(riga.periodo || ""));
    scriviConsole("prossima-esperienza", futuro ? futuro.azienda + " / " + futuro.periodo : "Le esperienze raccontate nel mio portfolio.");
    scriviConsole("dati-slot-stage", dati.length + " schede / esperienze e prossime tappe");
  }
  if (pagina === "extra") {
    const totale = dati.filter(riga => riga.sezione === "scheda").length;
    scriviConsole("conteggio-progetti", String(totale).padStart(2, "0"));
    scriviConsole("dati-slot-extra", totale + " progetti da scoprire");
  }
  if (pagina === "gioco") {
    scriviConsole("dati-slot-gioco", dati.find(riga => riga.impostazione === "titolo")?.valore || "Platform interattivo");
  }
}

// Le pagine comunicano solo con la console dello stesso sito.
function avvisaConsole(dati, errore = false) {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ tipo: "portfolio-dati", pagina: document.body.dataset.pagina, dati, errore }, location.origin);
  }
}

// Il giro automatico va verso angoli decrescenti: torno all'ultimo multiplo superato.
function ultimoAllineamento(angolo) {
  return Math.ceil(angolo / 72) * 72;
}

// Il ritorno conserva la velocità iniziale e arriva fermo, senza frenate brusche.
function angoloRitorno(movimento, progresso) {
  const t = Math.max(0, Math.min(1, progresso));
  const curva = t * t * t * (10 + t * (-15 + 6 * t));
  const inerzia = t * Math.pow(1 - t, 3) * (1 + 3 * t);
  return movimento.da + (movimento.a - movimento.da) * curva +
    movimento.velocita * movimento.durata * inerzia;
}

// ---------- TEMA: SCURO, CHIARO O SISTEMA ----------
function preparaTema(incorporata) {
  const sistema = window.matchMedia("(prefers-color-scheme: dark)");
  let preferenza = "scuro";
  try { preferenza = localStorage.getItem("portfolio-tema") || "scuro"; } catch { /* Il tema funziona anche senza memoria locale. */ }
  const nomi = ["scuro", "chiaro", "sistema"];
  let menu = null, pulsante = null;
  function applica(valore, salva = false) {
    preferenza = nomi.includes(valore) ? valore : "scuro";
    document.documentElement.dataset.tema = preferenza === "sistema" ? (sistema.matches ? "scuro" : "chiaro") : preferenza;
    document.documentElement.style.colorScheme = document.documentElement.dataset.tema === "scuro" ? "dark" : "light";
    if (salva) {
      try { localStorage.setItem("portfolio-tema", preferenza); } catch { /* Preferenza valida per questa visita. */ }
    }
    if (menu) menu.querySelectorAll("button").forEach(voce => voce.setAttribute("aria-pressed", voce.dataset.tema === preferenza));
    if (pulsante) pulsante.setAttribute("aria-label", "Cambia tema, attuale: " + preferenza);
    document.querySelectorAll(".pagina-reale").forEach(frame => {
      if (frame.contentWindow) frame.contentWindow.postMessage({ tipo: "portfolio-tema", valore: preferenza }, location.origin);
    });
  }
  if (!incorporata) {
    const contenitore = document.createElement("div");
    contenitore.className = "selettore-tema";
    pulsante = document.createElement("button");
    pulsante.className = "pulsante-tema";
    pulsante.textContent = "◐  Tema";
    pulsante.setAttribute("aria-expanded", "false");
    pulsante.setAttribute("aria-controls", "menu-tema");
    menu = document.createElement("div");
    menu.id = "menu-tema";
    menu.hidden = true;
    menu.setAttribute("aria-label", "Tema del sito");
    for (const nome of nomi) {
      const voce = document.createElement("button");
      voce.type = "button";
      voce.dataset.tema = nome;
      voce.textContent = { scuro: "◑  Scuro", chiaro: "☼  Chiaro", sistema: "▣  Sistema" }[nome];
      voce.addEventListener("click", () => { applica(nome, true); chiudiMenu(); pulsante.focus(); });
      menu.appendChild(voce);
    }
    function chiudiMenu() { menu.hidden = true; pulsante.setAttribute("aria-expanded", "false"); }
    pulsante.addEventListener("click", () => {
      menu.hidden = !menu.hidden;
      pulsante.setAttribute("aria-expanded", !menu.hidden);
      if (!menu.hidden) menu.querySelector("button[aria-pressed='true']").focus();
    });
    document.addEventListener("pointerdown", evento => { if (!contenitore.contains(evento.target)) chiudiMenu(); });
    document.addEventListener("keydown", evento => {
      if (evento.key === "Escape" && !menu.hidden) { evento.stopImmediatePropagation(); chiudiMenu(); pulsante.focus(); }
    });
    contenitore.append(pulsante, menu);
    document.body.appendChild(contenitore);
  }
  applica(preferenza);
  requestAnimationFrame(() => document.documentElement.classList.add("tema-pronto"));
  sistema.addEventListener("change", () => applica(preferenza));
  window.addEventListener("storage", evento => { if (evento.key === "portfolio-tema") applica(evento.newValue); });
  return applica;
}

// ---------- PAGINE INCORPORATE E AVVIO DELLA CONSOLE ----------
function preparaInterfaccia() {
  if (aperturaDaFile()) { mostraGuidaLocale(); return; }
  const parametri = new URLSearchParams(location.search);
  const incorporata = parametri.get("modulo") === "1";
  const applicaTema = preparaTema(incorporata);
  const movimentoRidotto = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (incorporata) {
    document.body.classList.add("vista-modulo", "anteprima-pagina");
    window.addEventListener("message", evento => {
      if (evento.origin !== location.origin || evento.source !== window.parent) return;
      const messaggio = evento.data;
      if (messaggio?.tipo === "portfolio-tema") applicaTema(messaggio.valore);
      if (messaggio?.tipo === "portfolio-vista") {
        document.body.classList.toggle("anteprima-pagina", !messaggio.aperto);
        if (partita) {
          azzeraComandi();
          if (messaggio.aperto && partita.inPausa) {
            partita.inPausa = false;
            partita.tempo = null;
            requestAnimationFrame(cicloGioco);
          }
        }
      }
    });
    document.addEventListener("keydown", evento => {
      if (evento.key === "Escape") window.parent.postMessage({ tipo: "portfolio-chiudi" }, location.origin);
    });
    return;
  }
  const pannello = document.getElementById("pannello");
  if (!pannello) return;
  document.body.classList.add("vista-pannello");
  pannello.hidden = false;
  const schede = Array.from(pannello.querySelectorAll(".slot"));
  const frames = schede.map(scheda => scheda.querySelector(".pagina-reale"));
  const scena = document.getElementById("scena-cilindro");
  const selettori = Array.from(pannello.querySelectorAll("[data-indice]"));
  const fondale = document.getElementById("fondale-modulo");
  let angolo = 0, selezionata = 0, sopraScheda = false, trascinamento = null;
  let scorrimento = null, aperta = null, animazioneZoom = null, inTransizione = false;
  let ignoraClic = 0, ultimoTempo = null, dissolvenza = null, velocitaAngolare = 0;

  function comunica(frame, tipo, valori = {}) {
    frame.contentWindow?.postMessage({ tipo, ...valori }, location.origin);
  }
  function circolare(numero) { return ((numero % schede.length) + schede.length) % schede.length; }
  function angoloBreve(numero) { return ((numero + 180) % 360 + 360) % 360 - 180; }
  function aggiornaSelezione() {
    selezionata = circolare(Math.round(-angolo / 72));
    selettori.forEach((bottone, indice) => {
      const valore = String(indice === selezionata);
      if (bottone.getAttribute("aria-pressed") !== valore) bottone.setAttribute("aria-pressed", valore);
    });
    scriviConsole("indice-attivo", String(selezionata + 1).padStart(2, "0") + " / 05");
  }
  function disegnaCilindro() {
    const raggio = Math.min(650, scena.clientWidth * .30);
    const prospettiva = 1500;
    schede.forEach((scheda, indice) => {
      if (scheda === aperta) return;
      const gradi = angoloBreve(angolo + indice * 72);
      const radianti = gradi * Math.PI / 180;
      const profondita = raggio * (Math.cos(radianti) - 1);
      const scala = prospettiva / (prospettiva - profondita);
      const x = Math.sin(radianti) * raggio * scala;
      const y = -(1 - Math.cos(radianti)) * 100;
      // Anche le schede posteriori guardano verso chi osserva.
      scheda.style.transform = "translate(-50%, -50%) translate3d(" + x + "px," + y + "px,0) perspective(1200px) rotateY(" + Math.sin(radianti) * 32 + "deg) rotateX(-3deg) scale(" + scala + ")";
      scheda.style.zIndex = Math.round(300 + Math.cos(radianti) * 150);
      scheda.style.setProperty("--luce-scheda", .52 + (Math.cos(radianti) + 1) * .24);
      scheda.classList.toggle("scheda-centrale", Math.abs(gradi) < 36);
      scheda.classList.toggle("scheda-posteriore", Math.abs(gradi) > 100);
      scheda.tabIndex = Math.abs(gradi) < 100 ? 0 : -1;
    });
    aggiornaSelezione();
  }
  function seleziona(indice) {
    if (aperta || inTransizione) return;
    const destinazione = angolo + angoloBreve(-circolare(indice) * 72 - angolo);
    scorrimento = { tipo: "selezione", da: angolo, a: destinazione, inizio: performance.now(), durata: movimentoRidotto.matches ? 1 : 440 };
  }
  function aggiornaPassaggio(sopra, ritorna = true) {
    if (aperta || trascinamento) return;
    const entrata = sopra && !sopraScheda;
    sopraScheda = sopra;
    if (!sopra && scorrimento?.tipo === "ritorno") scorrimento = null;
    if (entrata && ritorna && scorrimento?.tipo !== "selezione") {
      const destinazione = ultimoAllineamento(angolo);
      // Un percorso più lungo ha più tempo: il ritorno non scatta verso il centro.
      const durata = Math.max(560, Math.min(1100, 520 + Math.abs(destinazione - angolo) * 8));
      scorrimento = { tipo: "ritorno", da: angolo, a: destinazione, velocita: velocitaAngolare,
        inizio: performance.now(), durata: movimentoRidotto.matches ? 1 : durata };
    }
    pannello.classList.toggle("rotazione-in-pausa", sopra);
  }
  function mostraFondale(visibile) {
    if (visibile) fondale.hidden = false;
    const stile = getComputedStyle(fondale);
    const partenza = { opacity: stile.opacity, backdropFilter: stile.backdropFilter };
    dissolvenza?.cancel();
    const arrivo = { opacity: visibile ? 1 : 0, backdropFilter: visibile ? "blur(4px)" : "blur(0px)" };
    Object.assign(fondale.style, arrivo);
    const effetto = fondale.animate([partenza, arrivo], {
      duration: movimentoRidotto.matches ? 1 : 230, easing: "ease-out"
    });
    dissolvenza = effetto;
    effetto.onfinish = () => {
      if (dissolvenza !== effetto) return;
      effetto.cancel();
      dissolvenza = null;
      if (!visibile) fondale.hidden = true;
    };
  }
  function rettangoloAperto() {
    return { left: innerWidth / 2, top: innerHeight / 2, width: Math.min(1740, innerWidth - 64), height: innerHeight - 64,
      transform: "translate(-50%, -50%) translate3d(0px,0px,0) perspective(1200px) rotateY(0deg) rotateX(0deg) scale(1)" };
  }
  function posizioneNormale(scheda) {
    const area = scena.getBoundingClientRect();
    return { left: area.left + area.width / 2, top: area.top + area.height * .48,
      width: scheda.offsetWidth, height: scheda.offsetHeight, transform: scheda.style.transform };
  }
  function stileRettangolo(rettangolo) {
    return { left: rettangolo.left + "px", top: rettangolo.top + "px", width: rettangolo.width + "px",
      height: rettangolo.height + "px", transform: rettangolo.transform };
  }
  function rettangoloCorrente(scheda) {
    const stile = getComputedStyle(scheda);
    return { left: parseFloat(stile.left), top: parseFloat(stile.top),
      width: parseFloat(stile.width), height: parseFloat(stile.height), transform: stile.transform };
  }
  function animaScheda(scheda, da, a, finita, chiusura = false) {
    inTransizione = true;
    const partenza = stileRettangolo(da), arrivo = stileRettangolo(a);
    // Interrompo la vecchia animazione dopo averne letto la posizione visibile.
    animazioneZoom?.cancel();
    Object.assign(scheda.style, arrivo);
    const animazione = scheda.animate([partenza, arrivo], {
      duration: movimentoRidotto.matches ? 1 : chiusura ? 430 : 520,
      easing: chiusura ? "cubic-bezier(.3,0,.2,1)" : "cubic-bezier(.2,.8,.2,1)", fill: "both"
    });
    animazioneZoom = animazione;
    animazione.onfinish = () => {
      if (animazioneZoom !== animazione) return;
      animazione.cancel();
      animazioneZoom = null;
      inTransizione = false;
      finita();
    };
  }
  let posizioneRitorno = null;
  function apriModulo(scheda) {
    if (aperta || inTransizione || performance.now() < ignoraClic) return;
    scorrimento = null;
    posizioneRitorno = posizioneNormale(scheda);
    aperta = scheda;
    scheda.classList.add("modulo-aperto");
    scheda.setAttribute("role", "dialog");
    scheda.setAttribute("aria-modal", "true");
    scheda.tabIndex = -1;
    scheda.style.zIndex = "3000";
    scheda.querySelector(".chiudi-scheda").hidden = false;
    mostraFondale(true);
    pannello.classList.add("modulo-attivo");
    document.body.classList.add("modulo-in-vista");
    frames.forEach(frame => {
      const attiva = frame === scheda.querySelector("iframe");
      frame.setAttribute("aria-hidden", !attiva);
      frame.tabIndex = attiva ? 0 : -1;
      if (attiva) comunica(frame, "portfolio-vista", { aperto: true });
    });
    schede.forEach(altra => { if (altra !== aperta) altra.inert = true; });
    pannello.querySelector(".barra-sistema").inert = true;
    pannello.querySelector(".controlli-pannello").inert = true;
    selettori.forEach(bottone => bottone.disabled = true);
    animaScheda(scheda, posizioneRitorno, rettangoloAperto(), () => scheda.querySelector(".chiudi-scheda").focus({ preventScroll: true }));
  }
  function chiudiModulo() {
    if (!aperta || aperta.classList.contains("in-chiusura")) return;
    const scheda = aperta, frame = scheda.querySelector("iframe");
    // Anche durante l'apertura, la riduzione parte dal punto già raggiunto.
    const attuale = rettangoloCorrente(scheda);
    comunica(frame, "portfolio-vista", { aperto: false });
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    scheda.classList.add("in-chiusura");
    pannello.classList.remove("modulo-attivo");
    mostraFondale(false);
    animaScheda(scheda, attuale, posizioneRitorno, () => {
      scheda.classList.remove("modulo-aperto", "in-chiusura");
      scheda.removeAttribute("role");
      scheda.removeAttribute("aria-modal");
      ["left", "top", "width", "height"].forEach(nome => scheda.style.removeProperty(nome));
      scheda.querySelector(".chiudi-scheda").hidden = true;
      aperta = null;
      pannello.classList.remove("modulo-attivo");
      document.body.classList.remove("modulo-in-vista");
      schede.forEach(altra => { altra.inert = false; });
      pannello.querySelector(".barra-sistema").inert = false;
      pannello.querySelector(".controlli-pannello").inert = false;
      selettori.forEach(bottone => bottone.disabled = false);
      sopraScheda = false;
      aggiornaPassaggio(schede.some(altra => altra.matches(":hover")), false);
      disegnaCilindro();
      scheda.focus({ preventScroll: true });
    }, true);
  }
  fondale.addEventListener("click", chiudiModulo);

  // La larghezza interna resta 1440px: l'anteprima è la stessa pagina rimpicciolita.
  const osservatore = new ResizeObserver(voci => {
    for (const voce of voci) voce.target.parentElement.style.setProperty("--scala-pagina", voce.contentRect.width / 1440);
  });
  schede.forEach((scheda, indice) => {
    osservatore.observe(scheda.querySelector(".cornice-pagina"));
    scheda.addEventListener("click", evento => {
      if (evento.target.closest(".chiudi-scheda")) { chiudiModulo(); return; }
      if (!aperta) apriModulo(scheda);
    });
    scheda.addEventListener("keydown", evento => {
      if (evento.target === scheda && ["Enter", " "].includes(evento.key)) {
        evento.preventDefault(); apriModulo(scheda);
      }
    });
    frames[indice].addEventListener("load", () => {
      comunica(frames[indice], "portfolio-tema", { valore: (() => { try { return localStorage.getItem("portfolio-tema") || "scuro"; } catch { return "scuro"; } })() });
    });
  });
  scena.addEventListener("pointerover", evento => {
    if (evento.target.closest(".slot")) aggiornaPassaggio(true);
  });
  scena.addEventListener("pointerout", evento => {
    if (!evento.relatedTarget?.closest?.(".slot")) aggiornaPassaggio(false);
  });
  scena.addEventListener("pointerdown", evento => {
    if (evento.button !== 0 || aperta || !evento.target.closest(".slot")) return;
    trascinamento = { x: evento.clientX, angolo, mosso: false, id: evento.pointerId };
    scorrimento = null;
  });
  window.addEventListener("pointermove", evento => {
    if (!trascinamento || aperta) return;
    const distanza = evento.clientX - trascinamento.x;
    if (Math.abs(distanza) > 6 && !trascinamento.mosso) {
      trascinamento.mosso = true;
      scena.setPointerCapture(trascinamento.id);
      pannello.classList.add("trascinando");
    }
    if (trascinamento.mosso) { angolo = trascinamento.angolo + distanza * .24; disegnaCilindro(); }
  });
  function terminaTrascinamento() {
    if (!trascinamento) return;
    const mosso = trascinamento.mosso, id = trascinamento.id;
    trascinamento = null;
    if (scena.hasPointerCapture(id)) scena.releasePointerCapture(id);
    pannello.classList.remove("trascinando");
    if (mosso) { ignoraClic = performance.now() + 400; seleziona(Math.round(-angolo / 72)); }
  }
  window.addEventListener("pointerup", terminaTrascinamento);
  window.addEventListener("pointercancel", terminaTrascinamento);
  window.addEventListener("blur", terminaTrascinamento);
  let ultimaRotella = 0;
  scena.addEventListener("wheel", evento => {
    if (aperta) return;
    evento.preventDefault();
    if (performance.now() - ultimaRotella < 600) return;
    ultimaRotella = performance.now();
    seleziona(selezionata + (evento.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  selettori.forEach((bottone, indice) => bottone.addEventListener("click", () => seleziona(indice)));
  document.getElementById("ruota-sinistra").addEventListener("click", () => seleziona(selezionata - 1));
  document.getElementById("ruota-destra").addEventListener("click", () => seleziona(selezionata + 1));
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape") { chiudiModulo(); return; }
    if (aperta && evento.key === "Tab") {
      // Il focus resta tra l'uscita, la pagina e il pulsante Tema.
      if (evento.target === aperta && !evento.shiftKey) { evento.preventDefault(); aperta.querySelector(".chiudi-scheda").focus(); }
      return;
    }
    if (evento.target.closest(".selettore-tema") || aperta) return;
    if (evento.key === "ArrowLeft") { evento.preventDefault(); seleziona(selezionata - 1); }
    if (evento.key === "ArrowRight") { evento.preventDefault(); seleziona(selezionata + 1); }
  });
  window.addEventListener("resize", () => {
    if (!aperta) { disegnaCilindro(); return; }
    if (animazioneZoom) {
      animazioneZoom.finish();
      animazioneZoom.onfinish();
    }
    if (!aperta) { disegnaCilindro(); return; }
    // Rimisuro la posizione di ritorno nella nuova finestra, prima del disegno.
    const scheda = aperta;
    scheda.classList.remove("modulo-aperto");
    ["left", "top", "width", "height"].forEach(nome => scheda.style.removeProperty(nome));
    aperta = null;
    disegnaCilindro();
    posizioneRitorno = posizioneNormale(scheda);
    aperta = scheda;
    scheda.classList.add("modulo-aperto");
    scheda.style.zIndex = "3000";
    Object.assign(scheda.style, stileRettangolo(rettangoloAperto()));
  });
  function anima(tempo) {
    const trascorso = Math.min(32, ultimoTempo === null ? 0 : tempo - ultimoTempo);
    ultimoTempo = tempo;
    const angoloPrecedente = angolo;
    if (!aperta && !document.hidden && avvioTerminato) {
      if (scorrimento) {
        const t = Math.max(0, Math.min(1, (tempo - scorrimento.inizio) / scorrimento.durata));
        if (scorrimento.tipo === "ritorno") {
          angolo = angoloRitorno(scorrimento, t);
        } else {
          const curva = 1 - Math.pow(1 - t, 3);
          angolo = scorrimento.da + (scorrimento.a - scorrimento.da) * curva;
        }
        if (t === 1) scorrimento = null;
        disegnaCilindro();
      } else if (!sopraScheda && !trascinamento && !movimentoRidotto.matches) {
        angolo -= trascorso * .007;
        disegnaCilindro();
      }
    }
    if (trascorso > 0) velocitaAngolare = (angolo - angoloPrecedente) / trascorso;
    scriviConsole("stato-rotazione", aperta ? "MODULO APERTO" : trascinamento?.mosso ? "ESPLORAZIONE MANUALE" : sopraScheda ? "ROTAZIONE IN PAUSA" : "ROTAZIONE AUTOMATICA");
    requestAnimationFrame(anima);
  }

  // Avvio scenografico; l'interfaccia resta accessibile anche con un archivio offline.
  const avvio = document.getElementById("avvio-sistema");
  const archivi = new Set(), errori = new Set();
  const inizioAvvio = performance.now();
  let avvioTerminato = false;
  avvio.hidden = false;
  function terminaAvvio() {
    if (avvioTerminato) return;
    avvioTerminato = true;
    pannello.classList.remove("console-in-avvio");
    avvio.classList.add("avvio-terminato");
    setTimeout(() => { avvio.hidden = true; }, movimentoRidotto.matches ? 1 : 420);
  }
  function aggiornaAvvio() {
    if (avvioTerminato) return;
    const tempo = performance.now() - inizioAvvio;
    const percentuale = Math.min(97, Math.min(tempo / 34, 52) + archivi.size * 9);
    scriviConsole("percentuale-avvio", Math.round(percentuale) + "%");
    scriviConsole("archivi-avvio", archivi.size + " / 5 ARCHIVI");
    scriviConsole("stato-avvio", tempo < 600 ? "Preparazione della console…" : archivi.size < 5 ? "Lettura dei contenuti da Google Fogli…" : "Ologrammi pronti. Benvenuto.");
    document.getElementById("progresso-avvio").style.width = percentuale + "%";
    avvio.style.setProperty("--carica", percentuale);
    document.getElementById("traccia-avvio").setAttribute("aria-valuenow", Math.round(percentuale));
    avvio.querySelector("[data-fase='console']").classList.toggle("fase-pronta", tempo > 350);
    avvio.querySelector("[data-fase='archivi']").classList.toggle("fase-pronta", archivi.size === 5 && errori.size === 0);
    avvio.querySelector("[data-fase='pannelli']").classList.toggle("fase-pronta", archivi.size === 5 && tempo > 1000);
    if ((archivi.size === 5 && tempo > 1900) || tempo > 4300 || movimentoRidotto.matches) {
      scriviConsole("percentuale-avvio", "100%");
      document.getElementById("progresso-avvio").style.width = "100%";
      avvio.style.setProperty("--carica", 100);
      document.getElementById("traccia-avvio").setAttribute("aria-valuenow", "100");
      terminaAvvio();
    } else setTimeout(aggiornaAvvio, 100);
  }
  pannello.classList.add("console-in-avvio");
  document.getElementById("salta-avvio").addEventListener("click", terminaAvvio);
  window.addEventListener("message", evento => {
    if (evento.origin !== location.origin) return;
    const indice = frames.findIndex(frame => frame.contentWindow === evento.source);
    if (indice < 0) return;
    const messaggio = evento.data;
    if (messaggio?.tipo === "portfolio-chiudi" && frames[indice] === aperta?.querySelector("iframe")) chiudiModulo();
    if (messaggio?.tipo !== "portfolio-dati" || messaggio.pagina !== schede[indice].dataset.modulo || !Array.isArray(messaggio.dati)) return;
    archivi.add(indice);
    if (messaggio.errore) {
      errori.add(indice);
      schede[indice].querySelector(".stato-slot").textContent = "OFFLINE";
      scriviConsole("dati-slot-" + messaggio.pagina, "Apri per vedere il dettaglio dell'errore");
    } else aggiornaCruscotto(messaggio.pagina, messaggio.dati);
    scriviConsole("stato-archivi", errori.size ? errori.size + " archivi da ricaricare" : archivi.size + " / 5 archivi collegati");
  });
  frames.forEach(frame => { frame.src = frame.dataset.src; });
  function aggiornaOra() { scriviConsole("ora-console", new Date().toLocaleTimeString("it-IT", { hour12: false })); }
  aggiornaOra();
  setInterval(aggiornaOra, 1000);
  disegnaCilindro();
  aggiornaAvvio();
  requestAnimationFrame(anima);
}

window.addEventListener("DOMContentLoaded", preparaInterfaccia);
avvia();

