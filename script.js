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
  mostraAnteprima("home", dati);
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

// ---------- AVVIO: IL BODY INDICA QUALE PAGINA CARICARE ----------
async function avvia() {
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
  }
}
// ---------- ANTEPRIME: GLI STESSI DATI DELLE PAGINE ----------
function datiAnteprima(pagina, etichette) {
  const box = document.getElementById("dati-slot-" + pagina);
  if (!box) return;
  box.replaceChildren();
  for (const testo of etichette) {
    const etichetta = document.createElement("span");
    etichetta.textContent = testo;
    box.appendChild(etichetta);
  }
}

function voceAnteprima(contenitore, riga, principale, secondario) {
  const voce = document.createElement("div");
  voce.className = "voce-anteprima";
  campo(voce, "small", riga, secondario);
  campo(voce, "strong", riga, principale);
  contenitore.appendChild(voce);
  return voce;
}

function miniatureAnteprima(contenitore, righe) {
  const miniature = document.createElement("div");
  miniature.className = "miniature-anteprima";
  for (const riga of righe.slice(0, 3)) {
    const miniatura = document.createElement("div");
    if (eEsempio(riga, "immagine")) miniatura.className = "foto-esempio";
    mostraImmagine(miniatura, riga, riga.titolo);
    campo(miniatura, "span", riga, "titolo");
    miniature.appendChild(miniatura);
  }
  contenitore.appendChild(miniature);
}

function mostraAnteprima(pagina, dati, livello) {
  const box = document.getElementById("anteprima-" + pagina);
  if (!box) return;
  box.replaceChildren();
  if (pagina === "home") {
    const persona = dati.find(riga => riga.sezione === "presentazione");
    if (persona) {
      const profilo = document.createElement("div");
      profilo.className = "profilo-anteprima";
      if (eEsempio(persona, "immagine")) profilo.classList.add("foto-esempio");
      mostraImmagine(profilo, persona, "Presentazione");
      voceAnteprima(profilo, persona, "titolo", "sottotitolo");
      box.appendChild(profilo);
    }
    const passioni = dati.filter(riga => riga.sezione === "passione");
    miniatureAnteprima(box, passioni);
    datiAnteprima(pagina, [passioni.length + " passioni", dati.filter(riga => riga.sezione === "competenza").length + " competenze"]);
  }
  if (pagina === "cv") {
    const formazione = dati.filter(riga => riga.sezione === "istruzione");
    for (const riga of formazione.slice(-2).reverse()) voceAnteprima(box, riga, "titolo", "periodo");
    const lingue = dati.find(riga => riga.sezione === "dati" && riga.titolo.toLowerCase() === "lingue");
    if (lingue) campo(box, "p", lingue, "testo", "lingue-anteprima");
    datiAnteprima(pagina, [formazione.length + " percorsi", dati.filter(riga => riga.sezione === "esperienza").length + " esperienze"]);
  }
  if (pagina === "stage" && dati.length) {
    const azienda = document.createElement("div");
    azienda.className = "profilo-anteprima azienda-anteprima";
    mostraImmagine(azienda, dati[0], dati[0].azienda);
    voceAnteprima(azienda, dati[0], "azienda", "periodo");
    box.appendChild(azienda);
    campo(box, "p", dati[0], "ruolo", "ruolo-anteprima");
    if (dati[1]) voceAnteprima(box, dati[1], "azienda", "periodo");
    datiAnteprima(pagina, [dati.length + " schede stage", "Esperienze in azienda"]);
  }
  if (pagina === "extra") {
    const schede = dati.filter(riga => riga.sezione === "scheda");
    miniatureAnteprima(box, schede);
    if (schede[0]) campo(box, "p", schede[0], "descrizione", "estratto-anteprima");
    datiAnteprima(pagina, [schede.length + " progetti e passioni", "Spazio personale"]);
  }
  if (pagina === "gioco") {
    const impostazioni = {};
    for (const riga of dati) impostazioni[riga.impostazione] = riga.valore;
    const titolo = dati.find(riga => riga.impostazione === "titolo");
    if (titolo) campo(box, "strong", titolo, "valore", "titolo-anteprima");
    const griglia = preparaGriglia(livello);
    const colori = leggiColoriGioco(impostazioni);
    const canvas = document.createElement("canvas");
    canvas.className = "livello-anteprima";
    canvas.width = griglia[0].length * 10;
    canvas.height = griglia.length * 10;
    canvas.setAttribute("aria-label", "Anteprima del livello letto da Google Fogli");
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = colori.sfondo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    griglia.forEach((riga, y) => riga.forEach((simbolo, x) => {
      if (simbolo === "#") { ctx.fillStyle = colori.piattaforme; ctx.fillRect(x * 10, y * 10, 10, 10); }
      if (simbolo === "P") { ctx.fillStyle = colori.giocatore; ctx.fillRect(x * 10 + 2, y * 10 + 2, 6, 8); }
      if (simbolo === "O") { ctx.fillStyle = colori.monete; ctx.beginPath(); ctx.arc(x * 10 + 5, y * 10 + 5, 2, 0, Math.PI * 2); ctx.fill(); }
      if (simbolo === "^") { ctx.fillStyle = colori.ostacoli; ctx.beginPath(); ctx.moveTo(x * 10, y * 10 + 10); ctx.lineTo(x * 10 + 5, y * 10 + 3); ctx.lineTo(x * 10 + 10, y * 10 + 10); ctx.fill(); }
      if (simbolo === "F") { ctx.fillStyle = colori.bandiera; ctx.fillRect(x * 10 + 2, y * 10, 6, 5); ctx.fillRect(x * 10 + 2, y * 10, 1, 10); }
    }));
    box.appendChild(canvas);
    datiAnteprima(pagina, [griglia[0].length + " × " + griglia.length + " caselle", griglia.flat().filter(cella => cella === "O").length + " monete"]);
  }
  if (!box.children.length) box.textContent = "Nessun contenuto da mostrare.";
}

function caricaAnteprime() {
  function erroreAnteprima(pagina) {
    const box = document.getElementById("anteprima-" + pagina);
    box.textContent = "Anteprima non disponibile. Apri il modulo per vedere il dettaglio.";
  }
  // Home usa i dati già caricati da mostraHome, senza una seconda richiesta.
  for (const tab of ["CV", "Stage", "Extra"]) {
    leggiFoglio(tab).then(dati => mostraAnteprima(tab.toLowerCase(), dati)).catch(() => erroreAnteprima(tab.toLowerCase()));
  }
  Promise.all([leggiFoglio("Gioco"), scaricaCSV("Livello")])
    .then(([dati, livello]) => mostraAnteprima("gioco", dati, livello))
    .catch(() => erroreAnteprima("gioco"));
}

// ---------- PANNELLO 3D ----------
function preparaInterfaccia() {
  if (new URLSearchParams(location.search).get("modulo") === "1") {
    document.body.classList.add("vista-modulo");
    return;
  }
  const pannello = document.getElementById("pannello");
  if (!pannello) return;
  pannello.hidden = false;
  document.body.classList.add("pannello-attivo");
  const scena = document.getElementById("scena-cilindro");
  const palcoscenico = pannello.querySelector(".palcoscenico");
  const cilindro = document.getElementById("cilindro");
  const slot = Array.from(cilindro.querySelectorAll(".slot"));
  const selettori = Array.from(pannello.querySelectorAll("[data-indice]"));
  const finestra = document.getElementById("finestra-modulo");
  const contenuto = document.getElementById("contenuto-modulo");
  const pocoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const passo = 360 / slot.length;
  let selezionato = 0, angolo = 0, transizione = null, slotPuntato = null;
  let ultimoTempo = 0, ripresaAutomatica = performance.now() + 1200, ultimaRotella = 0;
  let trascinamento = null, ignoraClickFino = 0;
  let slotAperto = null, aperturaInCorso = false, chiusuraInCorso = false;

  function aggiornaStato() {
    const stato = document.getElementById("stato-rotazione");
    if (trascinamento?.mosso) stato.textContent = "ROTAZIONE MANUALE";
    else if (transizione) stato.textContent = "ALLINEAMENTO DEL MODULO";
    else if (slotPuntato || finestra.open || pocoMovimento) stato.textContent = "PANNELLO IN PAUSA";
    else stato.textContent = "ROTAZIONE AUTOMATICA";
  }

  function aggiornaSelezione() {
    slot.forEach((elemento, indice) => {
      const attivo = indice === selezionato;
      elemento.classList.toggle("slot-centrale", attivo);
      elemento.querySelector(".slot-fondo span").textContent = attivo ? "APRI MODULO" : "SELEZIONA";
      elemento.setAttribute("aria-label", (attivo ? "Apri " : "Seleziona ") + elemento.querySelector("h2").textContent);
    });
    selettori.forEach((bottone, indice) => bottone.setAttribute("aria-pressed", String(indice === selezionato)));
    document.getElementById("indice-attivo").textContent = String(selezionato + 1).padStart(2, "0");
    document.getElementById("nome-slot-attivo").textContent = slot[selezionato].querySelector("h2").textContent;
  }

  function disegnaCilindro() {
    cilindro.style.setProperty("--rotazione", angolo + "deg");
    slot.forEach((elemento, indice) => {
      const posizione = ((angolo + indice * passo) % 360 + 540) % 360 - 180;
      elemento.style.setProperty("--torsione", -posizione * 0.52 + "deg");
      elemento.classList.toggle("slot-posteriore", Math.abs(posizione) > 112);
      elemento.tabIndex = Math.abs(posizione) > 112 ? -1 : 0;
    });
    if (!transizione) {
      const centrale = ((Math.round(-angolo / passo) % slot.length) + slot.length) % slot.length;
      if (centrale !== selezionato) { selezionato = centrale; aggiornaSelezione(); }
    }
  }

  function seleziona(indice) {
    if (finestra.open || trascinamento) return;
    indice = ((indice % slot.length) + slot.length) % slot.length;
    const distanza = ((-indice * passo - angolo) % 360 + 540) % 360 - 180;
    ripresaAutomatica = performance.now() + 2200;
    selezionato = indice;
    if (pocoMovimento || Math.abs(distanza) < 0.04) {
      angolo += distanza;
      transizione = null;
      pannello.classList.remove("in-selezione");
      disegnaCilindro();
    } else {
      transizione = { da: angolo, a: angolo + distanza, inizio: performance.now(), durata: 580 };
      pannello.classList.add("in-selezione");
    }
    aggiornaSelezione();
    aggiornaStato();
  }

  function anima(tempo) {
    const intervallo = ultimoTempo ? Math.min(tempo - ultimoTempo, 50) : 0;
    ultimoTempo = tempo;
    if (transizione) {
      const progresso = Math.min(1, (tempo - transizione.inizio) / transizione.durata);
      const curva = (1 - Math.cos(progresso * Math.PI)) / 2;
      angolo = transizione.da + (transizione.a - transizione.da) * curva;
      disegnaCilindro();
      if (progresso === 1) {
        transizione = null;
        pannello.classList.remove("in-selezione");
        ripresaAutomatica = tempo + 1400;
        aggiornaStato();
      }
    } else if (!trascinamento && !slotPuntato && !finestra.open && !pocoMovimento && tempo >= ripresaAutomatica) {
      // Il movimento dipende dal tempo, quindi è uguale su schermi diversi.
      angolo -= intervallo * 0.007;
      disegnaCilindro();
    }
    requestAnimationFrame(anima);
  }

  slot.forEach((elemento, indice) => {
    elemento.addEventListener("pointerenter", () => { slotPuntato = elemento; aggiornaStato(); });
    elemento.addEventListener("pointerleave", () => {
      if (slotPuntato === elemento) slotPuntato = null;
      aggiornaStato();
    });
    elemento.addEventListener("focus", () => {
      if (!trascinamento && !aperturaInCorso && !chiusuraInCorso) seleziona(indice);
    });
    elemento.addEventListener("dragstart", evento => evento.preventDefault());
    elemento.addEventListener("click", evento => {
      if (evento.button > 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
      evento.preventDefault();
      if (performance.now() < ignoraClickFino) return;
      if (indice !== selezionato) { seleziona(indice); return; }
      apriModulo(elemento);
    });
  });

  // Il tasto sinistro gira davvero il cilindro; al rilascio riallineo una scheda.
  palcoscenico.addEventListener("pointerdown", evento => {
    if (evento.button !== 0 || finestra.open) return;
    transizione = null;
    pannello.classList.remove("in-selezione");
    trascinamento = { id: evento.pointerId, x: evento.clientX, angolo, indice: selezionato, mosso: false };
  });
  window.addEventListener("pointermove", evento => {
    if (!trascinamento || evento.pointerId !== trascinamento.id) return;
    const distanza = evento.clientX - trascinamento.x;
    if (Math.abs(distanza) > 6) {
      trascinamento.mosso = true;
      palcoscenico.classList.add("trascinando");
      if (!palcoscenico.hasPointerCapture(evento.pointerId)) palcoscenico.setPointerCapture(evento.pointerId);
      angolo = trascinamento.angolo + distanza * 0.24;
      disegnaCilindro();
      aggiornaStato();
      evento.preventDefault();
    }
  });
  function terminaTrascinamento(evento) {
    if (!trascinamento || (evento?.pointerId !== undefined && evento.pointerId !== trascinamento.id)) return;
    const gesto = trascinamento;
    trascinamento = null;
    palcoscenico.classList.remove("trascinando");
    if (palcoscenico.hasPointerCapture(gesto.id)) palcoscenico.releasePointerCapture(gesto.id);
    if (gesto.mosso) {
      ignoraClickFino = performance.now() + 400;
      const spostamento = angolo - gesto.angolo;
      let indice = Math.round(-angolo / passo);
      if (Math.round(-gesto.angolo / passo) === indice && Math.abs(spostamento) > 10) indice += spostamento < 0 ? 1 : -1;
      seleziona(indice);
    }
    aggiornaStato();
  }
  window.addEventListener("pointerup", terminaTrascinamento);
  window.addEventListener("pointercancel", terminaTrascinamento);
  window.addEventListener("blur", () => terminaTrascinamento());

  scena.addEventListener("wheel", evento => {
    const direzione = evento.deltaY || evento.deltaX;
    if (!direzione) return;
    evento.preventDefault();
    if (transizione || performance.now() - ultimaRotella < 700) return;
    ultimaRotella = performance.now();
    seleziona(selezionato + Math.sign(direzione));
  }, { passive: false });
  scena.addEventListener("keydown", evento => {
    if (!["ArrowLeft", "ArrowRight"].includes(evento.key)) return;
    evento.preventDefault();
    seleziona(selezionato + (evento.key === "ArrowRight" ? 1 : -1));
  });
  document.getElementById("ruota-sinistra").addEventListener("click", () => seleziona(selezionato - 1));
  document.getElementById("ruota-destra").addEventListener("click", () => seleziona(selezionato + 1));
  selettori.forEach(bottone => bottone.addEventListener("click", () => seleziona(Number(bottone.dataset.indice))));

  // La copia mostra la vera scheda durante lo zoom, comprese le sue anteprime.
  function preparaZoomScheda(elemento) {
    const superficie = elemento.querySelector(".slot-superficie");
    const partenza = superficie.getBoundingClientRect();
    const arrivo = finestra.getBoundingClientRect();
    const copia = document.createElement("div");
    copia.className = "slot scheda-transizione slot-centrale";
    copia.setAttribute("aria-hidden", "true");
    copia.setAttribute("inert", "");
    copia.style.left = partenza.left + "px";
    copia.style.top = partenza.top + "px";
    copia.style.width = partenza.width + "px";
    copia.style.height = partenza.height + "px";
    const faccia = superficie.cloneNode(true);
    // Evito di duplicare gli identificatori usati dal caricamento dei dati.
    faccia.querySelectorAll("[id]").forEach(nodo => nodo.removeAttribute("id"));
    copia.appendChild(faccia);
    const originali = superficie.querySelectorAll("canvas");
    faccia.querySelectorAll("canvas").forEach((canvas, indice) => {
      canvas.getContext("2d")?.drawImage(originali[indice], 0, 0);
    });
    document.body.appendChild(copia);
    const x = arrivo.left - partenza.left;
    const y = arrivo.top - partenza.top;
    const trasformazione = "translate(" + x + "px, " + y + "px) scale(" + arrivo.width / partenza.width + ", " + arrivo.height / partenza.height + ")";
    return { copia, trasformazione };
  }

  async function apriModulo(elemento) {
    if (finestra.open || aperturaInCorso || chiusuraInCorso || trascinamento) return;
    aperturaInCorso = true;
    transizione = null;
    pannello.classList.remove("in-selezione");
    slotAperto = elemento;
    const titolo = elemento.querySelector("h2").textContent;
    document.getElementById("titolo-modulo").textContent = titolo;
    contenuto.title = "Contenuto del modulo " + titolo;
    finestra.setAttribute("aria-busy", "true");
    const url = new URL(elemento.href);
    url.searchParams.set("modulo", "1");
    url.searchParams.set("v", "zoom-schede-4");
    contenuto.src = url.href;
    // Il cilindro rimane fermo finché il modulo è aperto.
    finestra.classList.add("in-trasformazione");
    finestra.showModal();
    const zoom = preparaZoomScheda(elemento);
    elemento.classList.add("slot-nascosto");
    const crescita = zoom.copia.animate(
      [{ transform: "none" }, { transform: zoom.trasformazione }],
      { duration: pocoMovimento ? 0 : 520, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }
    );
    aggiornaStato();
    await crescita.finished;
    finestra.classList.remove("in-trasformazione");
    await finestra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: pocoMovimento ? 0 : 100 }).finished;
    zoom.copia.remove();
    aperturaInCorso = false;
  }

  contenuto.addEventListener("load", () => {
    finestra.setAttribute("aria-busy", "false");
    try {
      contenuto.contentDocument.addEventListener("keydown", evento => {
        if (evento.key === "Escape") chiudiModulo();
      });
    } catch { /* Il progetto mostra soltanto le proprie pagine. */ }
  });

  async function chiudiModulo() {
    if (!finestra.open || aperturaInCorso || chiusuraInCorso) return;
    chiusuraInCorso = true;
    const zoom = preparaZoomScheda(slotAperto);
    zoom.copia.style.transform = zoom.trasformazione;
    const dissolvenza = finestra.animate([{ opacity: 1 }, { opacity: 0 }], { duration: pocoMovimento ? 0 : 100, fill: "forwards" });
    await dissolvenza.finished;
    finestra.classList.add("in-trasformazione");
    dissolvenza.cancel();
    const ritorno = zoom.copia.animate(
      [{ transform: zoom.trasformazione }, { transform: "none" }],
      { duration: pocoMovimento ? 0 : 430, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" }
    );
    await ritorno.finished;
    slotAperto.classList.remove("slot-nascosto");
    finestra.close();
    finestra.classList.remove("in-trasformazione");
    zoom.copia.remove();
    contenuto.removeAttribute("src");
    chiusuraInCorso = false;
    ripresaAutomatica = performance.now() + 1200;
    aggiornaStato();
  }
  document.getElementById("chiudi-modulo").addEventListener("click", chiudiModulo);
  finestra.addEventListener("cancel", evento => { evento.preventDefault(); chiudiModulo(); });
  aggiornaSelezione();
  disegnaCilindro();
  aggiornaStato();
  caricaAnteprime();
  requestAnimationFrame(anima);
}

window.addEventListener("DOMContentLoaded", preparaInterfaccia);
avvia();
