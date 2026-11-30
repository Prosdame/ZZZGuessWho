let agents = [];
let eliminatedIds = new Set();
let lockedIds = new Set();
let secretAgentId = null;

const boardEl = document.getElementById('board');
const counterEl = document.getElementById('counter');
const secretContentEl = document.getElementById('secret-content');
const clearSecretBtn = document.getElementById('clear-secret-btn');
const filterFactionEl = document.getElementById('filter-faction');
const filterAttributeEl = document.getElementById('filter-attribute');
const filterSpecialtyEl = document.getElementById('filter-specialty');
const filterRankEl = document.getElementById('filter-rank');
const invertBtn = document.getElementById('invert-btn');
const resetBtn = document.getElementById('reset-btn');

function normalizeAttribute(attr) {
  if (!attr) return attr;
  const lower = attr.toLowerCase();
  if (lower === 'auric ink') return 'Ether';
  if (lower === 'frost') return 'Ice';
  if (lower === 'honed edge') return 'Physical';
  return attr;
}

function matchesAttributeFilter(agentAttr, selectedAttr) {
  if (!selectedAttr) return true;
  if (!agentAttr || agentAttr.toLowerCase() === 'nessuno') return false;
  if (agentAttr.toLowerCase() === 'lumiflux') return true;
  return normalizeAttribute(agentAttr) === selectedAttr;
}

async function init() {
  try {
    const response = await fetch('agents.json');
    if (!response.ok) throw new Error('Impossibile caricare agents.json');
    agents = await response.json();
    populateFilters();
    renderBoard();
  } catch (err) {
    boardEl.innerHTML = `<p style="padding:1rem;color:#ff6b6b;">Errore: ${err.message}</p>`;
  }
}

function populateFilters() {
  const factions = [...new Set(agents.map(a => a.faction).filter(Boolean))].sort();
  const attributes = [...new Set(
    agents
      .map(a => a.attribute)
      .filter(v => v && v.toLowerCase() !== 'nessuno' && v.toLowerCase() !== 'lumiflux')
      .map(normalizeAttribute)
  )].sort();
  const specialties = [...new Set(agents.map(a => a.specialty).filter(v => v && v !== 'Protagonista'))].sort();

  factions.forEach(faction => {
    const opt = document.createElement('option');
    opt.value = faction;
    opt.textContent = faction;
    filterFactionEl.appendChild(opt);
  });

  attributes.forEach(attr => {
    const opt = document.createElement('option');
    opt.value = attr;
    opt.textContent = attr;
    filterAttributeEl.appendChild(opt);
  });

  specialties.forEach(spec => {
    const opt = document.createElement('option');
    opt.value = spec;
    opt.textContent = spec;
    filterSpecialtyEl.appendChild(opt);
  });
}

function getFilteredAgents() {
  const fFaction = filterFactionEl.value;
  const fAttr = filterAttributeEl.value;
  const fSpec = filterSpecialtyEl.value;
  const fRank = filterRankEl.value;

  return agents.filter(agent => {
    if (fFaction && agent.faction !== fFaction) return false;
    if (!matchesAttributeFilter(agent.attribute, fAttr)) return false;
    if (fSpec && agent.specialty !== fSpec) return false;
    if (fRank && agent.rank !== fRank) return false;
    return true;
  });
}

function getInitials(name) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function formatMeta(agent) {
  if (agent.rank === 'Protagonist') {
    return `${agent.specialty} • ${agent.faction}`;
  }
  const parts = [agent.attribute, agent.specialty].filter(Boolean).join(' • ');
  return parts || agent.faction;
}

function toggleLock(id) {
  if (lockedIds.has(id)) {
    lockedIds.delete(id);
  } else {
    lockedIds.add(id);
    eliminatedIds.add(id);
  }
  renderBoard();
}

function renderBoard() {
  const visibleAgents = getFilteredAgents();
  boardEl.innerHTML = '';

  visibleAgents.forEach(agent => {
    const isLocked = lockedIds.has(agent.id);
    const isEliminated = eliminatedIds.has(agent.id);

    const card = document.createElement('div');
    card.className = 'card';
    if (isEliminated) card.classList.add('eliminated');
    if (isLocked) card.classList.add('locked');
    if (secretAgentId === agent.id) card.classList.add('is-secret');

    const imgWrap = document.createElement('div');
    imgWrap.className = 'card-img-wrap';

    const img = document.createElement('img');
    img.src = agent.image;
    img.alt = agent.name;
    img.loading = 'lazy';
    img.onerror = () => {
      img.remove();
      const fallback = document.createElement('div');
      fallback.className = 'img-fallback';
      fallback.textContent = getInitials(agent.name);
      imgWrap.appendChild(fallback);
    };

    const rankBadge = document.createElement('span');
    rankBadge.className = `rank-badge rank-${agent.rank}`;
    rankBadge.textContent = agent.rank === 'Protagonist' ? 'MC' : agent.rank;

    const pickBtn = document.createElement('button');
    pickBtn.className = 'pick-btn';
    pickBtn.title = 'Imposta come tuo Agente segreto';
    pickBtn.textContent = '★';
    pickBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setSecretAgent(agent.id);
    });

    const lockBtn = document.createElement('button');
    lockBtn.className = 'lock-btn';
    lockBtn.title = isLocked ? 'Sblocca carta' : 'Blocca in oscurato (esclusa da Inverti)';
    lockBtn.textContent = isLocked ? '🔒' : '🔓';
    lockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleLock(agent.id);
    });

    imgWrap.appendChild(img);
    imgWrap.appendChild(rankBadge);
    imgWrap.appendChild(pickBtn);
    imgWrap.appendChild(lockBtn);

    const info = document.createElement('div');
    info.className = 'card-info';
    const topMeta = formatMeta(agent);
    const subMeta = agent.rank === 'Protagonist' ? 'Phaethon' : agent.faction;

    info.innerHTML = `
      <div class="card-name" title="${agent.name}">${agent.name}</div>
      <div class="card-meta" title="${topMeta}">${topMeta}</div>
      <div class="card-meta" title="${subMeta}">${subMeta}</div>
    `;

    card.appendChild(imgWrap);
    card.appendChild(info);

    // Clic sinistro: elimina/ripristina carta (ignorato se bloccata)
    card.addEventListener('click', () => {
      if (lockedIds.has(agent.id)) return;
      if (eliminatedIds.has(agent.id)) {
        eliminatedIds.delete(agent.id);
      } else {
        eliminatedIds.add(agent.id);
      }
      renderBoard();
    });

    // Clic centrale (rotellina): blocca/sblocca in oscurato
    card.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        toggleLock(agent.id);
      }
    });

    // Tasto destro: seleziona come tuo personaggio segreto
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      setSecretAgent(agent.id);
    });

    boardEl.appendChild(card);
  });

  updateCounter();
}

function setSecretAgent(id) {
  secretAgentId = (secretAgentId === id) ? null : id;
  const agent = agents.find(a => a.id === secretAgentId);

  if (!agent) {
    secretContentEl.innerHTML = `<span class="secret-placeholder">Tasto destro (o ★) su una carta per sceglierlo</span>`;
    clearSecretBtn.classList.add('hidden');
  } else {
    secretContentEl.innerHTML = `
      <img src="${agent.image}" alt="${agent.name}" onerror="this.style.display='none'">
      <span>${agent.name} (${agent.faction})</span>
    `;
    clearSecretBtn.classList.remove('hidden');
  }

  renderBoard();
}

function updateCounter() {
  const activeCount = agents.length - eliminatedIds.size;
  const lockNote = lockedIds.size > 0 ? ` (${lockedIds.size} 🔒)` : '';
  counterEl.textContent = `Attivi: ${activeCount} / ${agents.length}${lockNote}`;
}

clearSecretBtn.addEventListener('click', () => setSecretAgent(null));

invertBtn.addEventListener('click', () => {
  agents.forEach(agent => {
    if (lockedIds.has(agent.id)) return;
    if (eliminatedIds.has(agent.id)) {
      eliminatedIds.delete(agent.id);
    } else {
      eliminatedIds.add(agent.id);
    }
  });
  renderBoard();
});

resetBtn.addEventListener('click', () => {
  eliminatedIds.clear();
  lockedIds.clear();
  filterFactionEl.value = '';
  filterAttributeEl.value = '';
  filterSpecialtyEl.value = '';
  filterRankEl.value = '';
  renderBoard();
});

filterFactionEl.addEventListener('change', renderBoard);
filterAttributeEl.addEventListener('change', renderBoard);
filterSpecialtyEl.addEventListener('change', renderBoard);
filterRankEl.addEventListener('change', renderBoard);

init();
