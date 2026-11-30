# ZZZ Guess Who — Guida di Manutenzione e Aggiornamento

Web app statica per giocare a *Guess Who* con i personaggi di **Zenless Zone Zero**.

## Struttura dei File
```text
├── index.html      # Struttura pagina e menu a tendina
├── style.css       # Stile grafico e layout griglia
├── script.js       # Logica di gioco, filtri e mappatura attributi speciali
├── agents.json     # Database dei personaggi (file principale da aggiornare)
├── README.md       # Questo file di istruzioni
└── img/            # Cartella con le icone dei personaggi (formato .webp)
```

---

## Metodo 1: Aggiornamento Automatico (Scraping dalla Wiki)

Ideale quando escono più personaggi o vuoi rigenerare da zero tutto il database e scaricare le nuove icone in blocco.

1. Apri nel browser la pagina: `https://zenless-zone-zero.fandom.com/wiki/Agent`
2. Premi **F12** (oppure `Ctrl + Shift + I`) e vai nella scheda **Console**.
   *(Se il browser blocca l'incolla per sicurezza, digita `allow pasting` nella console e premi Invio).*

### Step 1 — Genera il nuovo `agents.json`
Incolla questo script nella Console e premi **Invio**. Estrae tutti gli Agenti giocabili + Belle e Wise e **copia automaticamente il JSON completo negli appunti**:

```javascript
(() => {
  const protagonists = [
    { id: "belle", name: "Belle", faction: "Random Play", attribute: "Nessuno", specialty: "Protagonista", rank: "Protagonist", image: "img/belle.webp" },
    { id: "wise", name: "Wise", faction: "Random Play", attribute: "Nessuno", specialty: "Protagonista", rank: "Protagonist", image: "img/wise.webp" }
  ];

  const tables = [...document.querySelectorAll('table.article-table, table.wikitable')];
  const agentTable = tables.find(t => t.innerText.includes('Alexandrina Sebastiane'));
  if (!agentTable) {
    console.error('Tabella Agenti non trovata.');
    return;
  }

  const rows = [...agentTable.querySelectorAll('tbody tr')].filter(tr => tr.querySelectorAll('td').length >= 7);
  const playable = rows.map(tr => {
    const tds = tr.querySelectorAll('td');
    const name = tds[1].innerText.trim();
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '');

    const rankAlt = tds[2].querySelector('img')?.alt || tds[2].innerText;
    const rankMatch = rankAlt.match(/\b[SA]\b/);
    const rank = rankMatch ? rankMatch[0] : 'S';

    const attrRaw = tds[3].innerText.trim() || tds[3].querySelector('a')?.title || tds[3].querySelector('img')?.alt || '';
    const attribute = attrRaw.replace(/^(Icon|Attribute)\s*/i, '').trim();

    const specRaw = tds[4].innerText.trim() || tds[4].querySelector('a')?.title || tds[4].querySelector('img')?.alt || '';
    const specialty = specRaw.replace(/^(Icon|Specialty)\s*/i, '').trim();

    const factionLinks = [...tds[6].querySelectorAll('a')];
    const faction = (factionLinks.length ? factionLinks[factionLinks.length - 1].innerText : tds[6].innerText).trim();

    return {
      id,
      name,
      faction,
      attribute,
      specialty,
      rank,
      image: `img/${id}.webp`
    };
  });

  const fullList = [...protagonists, ...playable];
  const json = JSON.stringify(fullList, null, 2);
  if (typeof copy === 'function') copy(json);
  console.log(`Estratti ${fullList.length} personaggi (copiati negli appunti):`, json);
})();
```

* Apri `agents.json` nella repository su GitHub, cancella tutto il vecchio contenuto, incolla (`Ctrl + V`) e fai **Commit changes**.

### Step 2 — Scarica tutte le immagini `.webp`
Nella stessa Console della Wiki, incolla questo secondo script e premi **Invio** (clicca **Consenti** se il browser chiede il permesso per download multipli):

```javascript
(async () => {
  const cleanWikiaUrl = (imgEl) => {
    if (!imgEl) return null;
    const raw = imgEl.getAttribute('data-src') || imgEl.getAttribute('src') || '';
    if (!raw || raw.startsWith('data:')) return null;
    const base = raw.split('/revision/')[0].split('?')[0];
    return `${base}/revision/latest/scale-to-width-down/250?format=webp`;
  };

  const findProtagonistImg = (name) => {
    const img = document.querySelector(`#mw-content-text a[title="${name}"] img`);
    return cleanWikiaUrl(img);
  };

  const queue = [
    { id: 'belle', url: findProtagonistImg('Belle') },
    { id: 'wise', url: findProtagonistImg('Wise') }
  ];

  const tables = [...document.querySelectorAll('table.article-table, table.wikitable')];
  const agentTable = tables.find(t => t.innerText.includes('Alexandrina Sebastiane'));
  if (!agentTable) {
    console.error('Tabella Agenti non trovata.');
    return;
  }

  const rows = [...agentTable.querySelectorAll('tbody tr')].filter(tr => tr.querySelectorAll('td').length >= 7);
  for (const tr of rows) {
    const tds = tr.querySelectorAll('td');
    const name = tds[1].innerText.trim();
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const url = cleanWikiaUrl(tds[0].querySelector('img'));
    queue.push({ id, url });
  }

  console.log(`Avvio download di ${queue.length} icone...`);

  for (let i = 0; i < queue.length; i++) {
    const { id, url } = queue[i];
    if (!url) {
      console.warn(`[${i + 1}/${queue.length}] Immagine non trovata per: ${id}`);
      continue;
    }

    try {
      let res = await fetch(url);
      if (!res.ok) res = await fetch(url.split('/revision/')[0]);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${id}.webp`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      console.log(`[${i + 1}/${queue.length}] Scaricato: ${id}.webp`);
    } catch (err) {
      console.error(`[${i + 1}/${queue.length}] Errore su ${id}:`, err);
    }

    await new Promise(r => setTimeout(r, 350));
  }

  console.log('Download completato.');
})();
```

* Apri la cartella `img/` su GitHub, clicca **Add file → Upload files**, trascina i nuovi file `.webp` scaricati (GitHub sovrascrive o aggiunge solo quelli nuovi) e fai **Commit changes**.

---

## Metodo 2: Aggiunta Manuale (1 o 2 Agenti singoli)

### 1. Carica l'icona in `img/`
* Salva l'immagine dell'Agente rinominandola **tutto in minuscolo senza spazi né simboli** (es. `nomeagente.webp`).
* Caricala dentro la cartella `img/` su GitHub.

### 2. Aggiungi la stringa in `agents.json`
Apri `agents.json`, vai in fondo prima della parentesi quadra chiusa `]`, metti una **virgola `,`** dopo l'ultimo blocco `}` esistente e incolla questa stringa compilata:

```json
  {
    "id": "nomeagente",
    "name": "Nome Completo Agente",
    "faction": "Nome Fazione",
    "attribute": "Fire",
    "specialty": "Attack",
    "rank": "S",
    "image": "img/nomeagente.webp"
  }
```

* **`id`**: deve coincidere con il nome del file in `img/` (senza `.webp`).
* **`attribute`**: `Physical`, `Fire`, `Ice`, `Electric`, `Ether`, `Wind` oppure gli attributi speciali (`Frost`, `Auric Ink`, `Honed Edge`, `Lumiflux`).
* **`rank`**: `"S"`, `"A"` oppure `"Protagonist"`.
* **Nota JSON**: Non mettere nessuna virgola dopo l'ultimo blocco prima della `]` finale.

---

## Gestione Nuovi Attributi Speciali (in `script.js`)

Gli attributi speciali attuali sono già mappati in `script.js` (`Auric Ink` → `Ether`, `Frost` → `Ice`, `Honed Edge` → `Physical`, `Lumiflux` → tutti).

Se HoYoverse dovesse introdurre un **nuovo attributo speciale**, apri `script.js`, cerca la funzione `normalizeAttribute(attr)` in alto e aggiungi una riga `if`:

```javascript
function normalizeAttribute(attr) {
  if (!attr) return attr;
  const lower = attr.toLowerCase();
  if (lower === 'auric ink') return 'Ether';
  if (lower === 'frost') return 'Ice';
  if (lower === 'honed edge') return 'Physical';
  // Esempio per un futuro attributo speciale:
  // if (lower === 'nome nuovo attributo') return 'Attributo Base';
  return attr;
}
```
