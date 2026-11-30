import { createDialogController } from './dialogs.js';
import { BIOME_ORDER, BIOMES, RARITIES, getStageLabel } from './config.js';
import { SIZE_TIERS, SPECIES_LIST, SPECIES_MAP, SPECIES_BY_PLANET, SPECIES_BY_FAMILY, getCreatureImageUrls } from './catalog.js';

const DISCOVERY_MILESTONES = [20, 40, 60, 80, 100];

const STORAGE_KEY = 'roadmap_planet_sticker_v4';

function createDefaultState() {
  const now = Date.now();
  // Starter planet already has Flag 1 checked (20%) with 2 cute walking stickers so user immediately sees them strolling!
  return {
    activeId: 'planet-starter-1',
    planets: [
      {
        id: 'planet-starter-1',
        title: '我的第一個計畫',
        biome: 'emerald',
        flags: [
          { id: 'f-1', text: '建立專案', done: true },
          { id: 'f-2', text: '框架設計', done: false },
          { id: 'f-3', text: '核心開發', done: false },
          { id: 'f-4', text: '測試除錯', done: false },
          { id: 'f-5', text: '發布上線', done: false }
        ],
        triggeredMilestones: [20],
        creatures: [
          { uid: 'starter-cr-1', speciesId: 'emerald-2', isShiny: false, spawnedAt: now },
          { uid: 'starter-cr-2', speciesId: 'emerald-1', isShiny: false, spawnedAt: now + 1 }
        ],
        createdAt: now
      }
    ],
    bestiary: {
      'emerald-2': { discovered: true, shinyDiscovered: false, count: 1, firstSeen: now },
      'emerald-1': { discovered: true, shinyDiscovered: false, count: 1, firstSeen: now }
    }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.planets) || parsed.planets.length === 0) {
      return createDefaultState();
    }
    if (!parsed.bestiary || typeof parsed.bestiary !== 'object') parsed.bestiary = {};
    parsed.planets.forEach(p => {
      if (!Array.isArray(p.flags)) p.flags = [];
      if (!Array.isArray(p.triggeredMilestones)) p.triggeredMilestones = [];
      if (!Array.isArray(p.creatures)) p.creatures = [];
      if (!BIOMES[p.biome]) p.biome = 'emerald';
    });
    if (!parsed.planets.some(p => p.id === parsed.activeId)) {
      parsed.activeId = parsed.planets[0].id;
    }
    return parsed;
  } catch (err) {
    console.warn('LocalStorage load failed, using default state:', err);
    return createDefaultState();
  }
}

let appState = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (err) {
    console.warn('LocalStorage save failed:', err);
  }
}

function getActivePlanet() {
  return appState.planets.find(p => p.id === appState.activeId) || appState.planets[0];
}

function getPlanetProgress(planet) {
  const flags = planet.flags || [];
  if (flags.length === 0) return 0;
  const doneCount = flags.filter(f => f.done).length;
  return Math.round((doneCount / flags.length) * 100);
}

function getDiscoveredCount() {
  return Object.keys(appState.bestiary).filter(id => appState.bestiary[id] && appState.bestiary[id].discovered).length;
}

function getShinyDiscoveredCount() {
  return Object.keys(appState.bestiary).filter(id => appState.bestiary[id] && appState.bestiary[id].shinyDiscovered).length;
}

function isBiomeUnlocked(biomeId) {
  const b = BIOMES[biomeId];
  if (!b) return false;
  return getDiscoveredCount() >= b.unlockCount;
}

function getUnlockedBiomesCount() {
  return BIOME_ORDER.filter(id => isBiomeUnlocked(id)).length;
}

/* =========================================================================
 * 5. 20% MILESTONE SPAWNING, RARITY WEIGHTS, SHINY RATE & 100% GUARANTEE
 * ========================================================================= */
function pickWeightedSpecies(pool) {
  let totalWeight = 0;
  for (const sp of pool) totalWeight += RARITIES[sp.rarity].weight;
  let roll = Math.random() * totalWeight;
  for (const sp of pool) {
    roll -= RARITIES[sp.rarity].weight;
    if (roll <= 0) return sp;
  }
  return pool[pool.length - 1];
}

function registerCreatureDiscovery(planet, species, isShiny) {
  const prevEntry = appState.bestiary[species.id];
  const isNew = !prevEntry || !prevEntry.discovered;
  const isNewShiny = isShiny && (!prevEntry || !prevEntry.shinyDiscovered);

  if (!prevEntry) {
    appState.bestiary[species.id] = {
      discovered: true,
      shinyDiscovered: isShiny,
      count: 1,
      firstSeen: Date.now()
    };
  } else {
    prevEntry.discovered = true;
    prevEntry.count = (prevEntry.count || 0) + 1;
    if (isShiny) prevEntry.shinyDiscovered = true;
  }

  const instance = {
    uid: `${planet.id}-creature-${planet.creatures.length + 1}`,
    speciesId: species.id,
    isShiny,
    spawnedAt: Date.now()
  };
  planet.creatures.push(instance);

  return { species, isShiny, isNew, isNewShiny, instance };
}

function processMilestonesForPlanet(planet, advanceRegularMilestones = false) {
  const currentPct = getPlanetProgress(planet);
  const newlyCrossed = advanceRegularMilestones
    ? DISCOVERY_MILESTONES.filter(m => currentPct >= m && !planet.triggeredMilestones.includes(m))
    : [];
  const speciesInBiome = SPECIES_BY_PLANET[planet.biome];
  const newSizedSpecies = speciesInBiome.filter(species => {
    const milestone = SIZE_TIERS[species.sizeTier].milestone;
    return milestone !== undefined && currentPct >= milestone &&
      !planet.creatures.some(creature => creature.speciesId === species.id);
  });
  if (!newlyCrossed.length && !newSizedSpecies.length) return null;

  const prevDiscoveredTotal = getDiscoveredCount();
  const regularPool = speciesInBiome.filter(species => species.sizeTier === 'standard');
  const discover = (species, milestone) => ({
    ...registerCreatureDiscovery(planet, species, Math.random() < 0.2),
    milestone
  });
  const allSpawns = newSizedSpecies.reverse().map(species => discover(species, SIZE_TIERS[species.sizeTier].milestone));

  for (const m of newlyCrossed) {
    planet.triggeredMilestones.push(m);
    // 80% for 1 creature, 20% for 2 creatures
    const spawnCount = Math.random() < 0.8 ? 1 : 2;

    for (let i = 0; i < spawnCount; i++) {
      let pool = regularPool;
      if (m === 100 && i === 0) {
        const undiscovered = regularPool.filter(species => !appState.bestiary[species.id]?.discovered);
        if (undiscovered.length) pool = undiscovered;
      }
      allSpawns.push(discover(pickWeightedSpecies(pool), m));
    }
  }

  const nextDiscoveredTotal = getDiscoveredCount();
  const newlyUnlockedBiomes = BIOME_ORDER
    .map(id => BIOMES[id])
    .filter(b => b.unlockCount > prevDiscoveredTotal && b.unlockCount <= nextDiscoveredTotal);

  return {
    crossedMilestones: [...new Set(allSpawns.map(spawn => spawn.milestone))].sort((a, b) => a - b),
    spawns: allSpawns,
    newlyUnlockedBiomes
  };
}

const homeView = document.getElementById('home-view');
const planetView = document.getElementById('planet-view');
const planetStage = document.getElementById('planet-stage');
const elPills = document.getElementById('planet-pills');
const scenePreview = document.getElementById('scene-preview');
const sceneMessage = document.getElementById('scene-message');
const zoomOut = document.getElementById('btn-zoom-out');
const zoomReset = document.getElementById('btn-zoom-reset');
const zoomIn = document.getElementById('btn-zoom-in');

let planetScene;
let sceneLoad;
let zoomState;
const dialogController = createDialogController(syncSceneVisibility);
const elHudTitle = document.getElementById('hud-title');
const elHudPercent = document.getElementById('hud-percent');
const elHudCount = document.getElementById('hud-count');
const elHudStage = document.getElementById('hud-stage-badge');
const elHudBiomeDot = document.getElementById('hud-biome-dot');
const elHudBiomeName = document.getElementById('hud-biome-name');
const elHudProgressBar = document.getElementById('hud-progress-bar');
const elHudInhabitants = document.getElementById('hud-inhabitants-badge');
const elHudNextMilestone = document.getElementById('hud-next-milestone');
const elFlagList = document.getElementById('flag-list');

let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-text').textContent = msg;
  toast.style.opacity = '1';
  toast.style.transform = 'translate(-50%, 0)';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translate(-50%, -8px)';
  }, 2300);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function creatureImageAttrs(species, isShiny) {
  const [primary, ...fallbacks] = getCreatureImageUrls(species, isShiny);
  return `src="${escapeHtml(primary)}" data-creature-fallback="${escapeHtml(fallbacks.join(' '))}" decoding="async"`;
}

function sizeBadge(species) {
  if (species.sizeTier === 'standard') return '';
  return `<span class="creature-size-badge" data-tier="${species.sizeTier}">${SIZE_TIERS[species.sizeTier].label}</span>`;
}

function formatSize(cm) {
  return cm >= 100 ? `${cm / 100} 公尺` : `${cm} 公分`;
}

document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.dataset.creatureFallback) return;
  const [next, ...remaining] = image.dataset.creatureFallback.split(' ');
  image.dataset.creatureFallback = remaining.join(' ');
  image.src = next;
}, true);

function renderHeaderStats() {
  const count = `${getDiscoveredCount()}/${SPECIES_LIST.length}`;
  document.getElementById('home-bestiary-count').textContent = count;
  document.getElementById('header-bestiary-count').textContent = count;
}

function planetHash(id) {
  return `#planet/${encodeURIComponent(id)}`;
}

function clearPlanetHash() {
  history.replaceState(history.state, '', location.pathname + location.search);
}

function planetFromHash() {
  if (!location.hash.startsWith('#planet/')) return;
  try {
    const id = decodeURIComponent(location.hash.slice('#planet/'.length));
    return appState.planets.find(planet => planet.id === id);
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
  }
}

function getBiomePreview(biomeId) {
  return new URL(`../assets/planets/${biomeId}.webp`, import.meta.url).href;
}

function renderPlanetIndex() {
  document.getElementById('home-planet-count').textContent = `${appState.planets.length} 顆星球`;
  const list = document.getElementById('home-planet-list');
  list.replaceChildren(...appState.planets.map(planet => {
    const biome = BIOMES[planet.biome];
    const progress = getPlanetProgress(planet);
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = planetHash(planet.id);
    link.className = 'atlas-card';
    link.dataset.planetId = planet.id;
    link.style.setProperty('--card-accent', biome.accentHex);
    link.style.setProperty('--card-glow', biome.accentGlow);
    link.innerHTML = `
      <img class="atlas-card-preview" src="${getBiomePreview(biome.id)}" alt="" width="68" height="68" loading="lazy" />
      <span class="atlas-card-info">
        <span class="atlas-card-biome">${biome.name}</span>
        <span class="atlas-card-title">${escapeHtml(planet.title)}</span>
        <span class="atlas-card-progress">
          <span class="atlas-card-progress-track" aria-hidden="true"><span style="width: ${progress}%;"></span></span>
          <span aria-label="進度 ${progress}%">${progress}%</span>
        </span>
      </span>
      <span class="atlas-card-arrow" aria-hidden="true">›</span>
    `;
    item.append(link);
    return item;
  }));
}

function renderPills() {
  const previousScroll = elPills.scrollLeft;
  elPills.replaceChildren(...appState.planets.map(planet => {
    const biome = BIOMES[planet.biome];
    const link = document.createElement('a');
    link.href = planetHash(planet.id);
    link.className = 'detail-pill';
    link.style.setProperty('--pill-accent', biome.accentHex);
    if (planet.id === appState.activeId) link.setAttribute('aria-current', 'page');
    link.innerHTML = `
      <span class="w-2 h-2 rounded-full shrink-0 ${biome.dotClass}"></span>
      <span class="truncate">${escapeHtml(planet.title)}</span>
      <span class="text-[11px] font-bold tabular-nums">${getPlanetProgress(planet)}%</span>
    `;
    return link;
  }));
  elPills.scrollLeft = previousScroll;
}

function updateZoomControls() {
  const ready = ['ready', 'compatible'].includes(planetStage.dataset.scene) && zoomState;
  zoomOut.disabled = !ready || zoomState.atMin;
  zoomReset.disabled = !ready;
  zoomIn.disabled = !ready || zoomState.atMax;
  document.getElementById('zoom-percent').textContent = `${zoomState?.percent ?? 100}%`;
}

function setSceneStatus(status) {
  planetStage.dataset.scene = status;
  sceneMessage.textContent = status === 'failed' ? '星球載入失敗，請重新載入頁面。' : '載入星球…';
  const touchHint = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const hint = touchHint ? '拖曳旋轉 · 雙指縮放' : '拖曳或方向鍵旋轉 · 滾輪縮放';
  document.getElementById('scene-hint').textContent = status === 'compatible' ? `相容模式 · ${hint}` : hint;
  updateZoomControls();
}

function syncSceneVisibility(scene = planetScene) {
  if (!scene) return;
  if (planetView.hidden || document.querySelector('.modal-backdrop.active')) scene.hide();
  else scene.show();
}

function attachPlanetScene(scene) {
  try {
    if (!planetView.hidden) {
      const planet = getActivePlanet();
      scene.setPlanet(planet, getPlanetProgress(planet));
      syncSceneVisibility(scene);
    }
    planetScene = scene;
  } catch (error) {
    scene.dispose();
    throw error;
  }
}

function switchToCompatibleScene(error) {
  console.warn('3D planet rendering failed:', error);
  planetScene?.dispose();
  planetScene = undefined;
  loadPlanetScene(true);
}

function loadPlanetScene(compatibleOnly = false) {
  if (sceneLoad) return;
  setSceneStatus('loading');
  const options = {
    stage: planetStage,
    onStatus: setSceneStatus,
    onZoom: value => {
      zoomState = value;
      updateZoomControls();
    }
  };
  sceneLoad = (async () => {
    if (!compatibleOnly) {
      try {
        // Pages can serve older cached modules until their cache expires.
        const { createPlanetScene } = await import('./planet-scene.js?v=design-ux-1');
        attachPlanetScene(createPlanetScene({
          ...options, canvas: document.getElementById('planet-canvas'), onFailure: switchToCompatibleScene
        }));
        return;
      } catch (error) {
        console.warn('3D planet startup failed:', error);
      }
    }
    const { createCanvasPlanetScene } = await import('./planet-canvas.js?v=design-ux-1');
    attachPlanetScene(createCanvasPlanetScene({
      ...options, canvas: document.getElementById('planet-compat-canvas')
    }));
  })().catch(error => {
    console.warn('Planet compatibility mode failed:', error);
    setSceneStatus('failed');
  }).finally(() => {
    sceneLoad = undefined;
  });
}

function renderRoute(moveFocus = false) {
  if (moveFocus) {
    dialogController.closeAll();
    pendingUnlockedBiomes = [];
    openBestiaryAfterUnlock = false;
  }
  const returningPlanetId = planetView.hidden ? null : appState.activeId;
  const planet = planetFromHash();
  homeView.hidden = Boolean(planet);
  planetView.hidden = !planet;

  if (planet) {
    const discoveries = processMilestonesForPlanet(planet);
    const switched = appState.activeId !== planet.id;
    appState.activeId = planet.id;
    if (switched || discoveries) saveState();
    renderPills();
    renderActiveHud();
    if (planetScene) syncSceneVisibility();
    else loadPlanetScene();
    if (moveFocus) {
      planetView.scrollTop = 0;
      elHudTitle.focus({ preventScroll: true });
    }
    if (discoveries) openDiscoveryModal(discoveries);
  } else {
    if (location.hash.startsWith('#planet/')) clearPlanetHash();
    planetScene?.hide();
    renderHeaderStats();
    renderPlanetIndex();
    if (moveFocus) {
      const card = returningPlanetId && Array.from(document.querySelectorAll('#home-planet-list a'))
        .find(link => link.dataset.planetId === returningPlanetId);
      (card || document.getElementById('home-heading')).focus();
    }
  }
}

function renderActiveHud(justToggledFlagId = null) {
  const planet = getActivePlanet();
  const biome = BIOMES[planet.biome] || BIOMES.emerald;
  const flags = planet.flags || [];
  const doneCount = flags.filter(f => f.done).length;
  const pct = getPlanetProgress(planet);

  const preview = getBiomePreview(biome.id);
  if (scenePreview.src !== preview) scenePreview.src = preview;
  try {
    planetScene?.setPlanet(planet, pct);
  } catch (error) {
    if (planetStage.dataset.scene === 'compatible') {
      console.warn('Planet compatibility mode failed:', error);
      planetScene?.dispose();
      planetScene = undefined;
      setSceneStatus('failed');
    } else {
      switchToCompatibleScene(error);
    }
  }

  document.documentElement.style.setProperty('--accent', biome.accentHex);
  document.documentElement.style.setProperty('--accent-glow', biome.accentGlow);
  elHudStage.style.backgroundColor = biome.badgeBg;
  elHudStage.style.borderColor = biome.badgeBorder;
  elHudStage.style.color = biome.badgeText;
  elHudBiomeDot.className = `w-2.5 h-2.5 rounded-full shrink-0 shadow ${biome.dotClass}`;

  elHudTitle.textContent = planet.title;
  elHudBiomeName.textContent = biome.name;
  elHudPercent.textContent = pct;
  elHudCount.textContent = `${doneCount} / ${flags.length} 階段`;
  elHudStage.textContent = getStageLabel(pct);
  elHudProgressBar.style.width = `${pct}%`;

  const creatureCount = (planet.creatures || []).length;
  elHudInhabitants.textContent = `漫步生物 ${creatureCount} 隻`;

  const unclaimed = DISCOVERY_MILESTONES.find(m => !planet.triggeredMilestones.includes(m));
  if (unclaimed === undefined) {
    elHudNextMilestone.textContent = '生物里程碑已全數達成';
  } else {
    const diff = Math.max(0, unclaimed - pct);
    elHudNextMilestone.textContent = diff > 0
      ? `距下次生物出現還差 ${diff}%`
      : `達成 ${unclaimed}% 即將出現生物`;
  }

  renderHeaderStats();
  renderFlagList(planet, biome, justToggledFlagId);
}

function savePlanetChanges(planet, { advanceMilestones = false, toggledFlagId, focusFlagIndex } = {}) {
  const discoveries = processMilestonesForPlanet(planet, advanceMilestones);
  saveState();
  renderPills();
  renderActiveHud(toggledFlagId);
  elFlagList.children[focusFlagIndex]?.querySelector('button').focus({ preventScroll: true });
  if (discoveries) openDiscoveryModal(discoveries);
}

function renderFlagList(planet, biome, justToggledFlagId) {
  const flags = planet.flags || [];
  elFlagList.innerHTML = '';

  if (flags.length === 0) {
    elFlagList.innerHTML = `<li class="text-center py-6 text-xs text-slate-400">請在下方新增第一個階段 Flag！</li>`;
    return;
  }

  flags.forEach((flag, idx) => {
    const li = document.createElement('li');
    li.className = flag.done
      ? 'group flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/[0.06] border border-white/15 transition'
      : 'group flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-slate-900/45 border border-white/10 hover:border-white/20 transition';

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.setAttribute('aria-pressed', String(flag.done));
    checkBtn.className = 'flex items-center gap-2.5 flex-1 min-w-0 text-left';
    const popClass = justToggledFlagId === flag.id ? 'animate-check' : '';

    checkBtn.innerHTML = `
      <span
        class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition ${popClass}"
        style="${flag.done
          ? `background-color: ${biome.accentHex}; border-color: ${biome.accentHex}; color: #020617; box-shadow: 0 0 12px ${biome.accentGlow};`
          : 'background-color: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.25); color: transparent;'}"
      >
        <svg class="w-4 h-4 stroke-[3]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </span>
      <span class="text-xs font-bold text-slate-400 shrink-0 tabular-nums w-5">${idx + 1}.</span>
      <span class="flag-label text-xs sm:text-sm font-medium ${flag.done ? 'line-through text-slate-400' : 'text-slate-100'}">
        ${escapeHtml(flag.text)}
      </span>
    `;

    checkBtn.addEventListener('click', () => {
      flag.done = !flag.done;
      savePlanetChanges(planet, { advanceMilestones: flag.done, toggledFlagId: flag.id, focusFlagIndex: idx });
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition shrink-0';
    delBtn.setAttribute('aria-label', `刪除階段「${flag.text}」`);
    delBtn.innerHTML = `
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    `;
    delBtn.addEventListener('click', () => {
      if (planet.flags.length <= 1) {
        showToast('至少需保留 1 個階段 Flag');
        return;
      }
      planet.flags = planet.flags.filter(f => f.id !== flag.id);
      savePlanetChanges(planet, { focusFlagIndex: Math.min(idx, planet.flags.length - 1) });
      showToast('已刪除階段 Flag');
    });

    li.appendChild(checkBtn);
    li.appendChild(delBtn);
    elFlagList.appendChild(li);
  });
}

/* =========================================================================
 * 8. DISCOVERY CELEBRATION & BIOME UNLOCK MODALS
 * ========================================================================= */
const modalDiscovery = document.getElementById('modal-discovery');
const modalBiomeUnlock = document.getElementById('modal-biome-unlock');
let pendingUnlockedBiomes = [];
let lastDiscoveredSpeciesId = null;

function openDiscoveryModal(event) {
  const maxM = Math.max(...event.crossedMilestones);
  document.getElementById('discovery-milestone-label').textContent =
    maxM === 100 ? '星球完成 100%・滿盈天堂保底獎勵！' : `進度推進突破 ${event.crossedMilestones.map(m => m + '%').join(' / ')}！`;
  document.getElementById('discovery-heading').textContent =
    event.spawns.length > 1 ? `一次發現了 ${event.spawns.length} 隻漫步生物！` : '發現新的漫步生物！';

  const container = document.getElementById('discovery-cards');
  container.innerHTML = '';
  pendingUnlockedBiomes = event.newlyUnlockedBiomes || [];
  lastDiscoveredSpeciesId = event.spawns[0]?.species?.id || null;

  event.spawns.forEach((item, idx) => {
    const sp = item.species;
    const rar = RARITIES[sp.rarity];
    const imageAttrs = creatureImageAttrs(sp, item.isShiny);

    const card = document.createElement('div');
    card.style.animationDelay = `${idx * 100}ms`;
    card.className = `animate-pop-in rounded-2xl p-3.5 border text-left flex items-center gap-3.5 ${
      item.isShiny
        ? 'bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-purple-500/20 border-amber-300/50'
        : 'bg-white/[0.06] border-white/15'
    }`;

    card.innerHTML = `
      <div class="w-20 h-20 shrink-0 rounded-2xl bg-slate-950/60 p-1.5 border border-white/10 flex items-center justify-center">
        <img ${imageAttrs} alt="${escapeHtml(sp.name)}" class="w-full h-full object-contain ${item.isShiny ? 'shiny-glow' : ''}" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap mb-1">
          ${item.isNew ? '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-400 text-slate-950">NEW! 初次發現</span>' : ''}
          ${item.isShiny ? '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-300 text-slate-950">✨ 色違種</span>' : ''}
          <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold border" style="color:${rar.color}; background:${rar.bg}; border-color:${rar.border};">${rar.label}</span>
          ${sizeBadge(sp)}
        </div>
        <div class="text-base font-extrabold text-white truncate">${escapeHtml(sp.name)}</div>
        <div class="text-[11px] text-slate-400 mt-0.5">${sp.code}・${escapeHtml(sp.family)}</div>
      </div>
    `;
    container.appendChild(card);
  });

  dialogController.open(modalDiscovery);
}

function closeDiscoveryModal(openBestiaryAfter = false) {
  dialogController.close(modalDiscovery);

  if (pendingUnlockedBiomes.length > 0) {
    const unlocked = [...pendingUnlockedBiomes];
    pendingUnlockedBiomes = [];
    openBiomeUnlockModal(unlocked, openBestiaryAfter);
  } else if (openBestiaryAfter) {
    openBestiaryModal();
    if (lastDiscoveredSpeciesId) openCreatureDetailModal(lastDiscoveredSpeciesId);
  }
}

let openBestiaryAfterUnlock = false;
function openBiomeUnlockModal(biomes, thenBestiary = false) {
  openBestiaryAfterUnlock = thenBestiary;
  const list = document.getElementById('unlock-biome-list');
  list.innerHTML = '';
  biomes.forEach(b => {
    const div = document.createElement('div');
    div.className = 'p-3 rounded-2xl bg-white/10 border border-white/20 flex items-center gap-3 text-left';
    div.innerHTML = `
      <span class="w-8 h-8 rounded-full shrink-0 ${b.dotClass}" style="box-shadow: 0 0 16px ${b.accentGlow};"></span>
      <div>
        <div class="text-sm font-bold text-white">${escapeHtml(b.name)} <span class="text-xs font-normal text-slate-300">(${b.enName})</span></div>
        <div class="text-[11px] text-slate-300">${escapeHtml(b.desc)}</div>
      </div>
    `;
    list.appendChild(div);
  });
  dialogController.open(modalBiomeUnlock);
}

/* =========================================================================
 * 9. CREATE / EDIT PLANET MODAL (8 BIOMES + LOCK INDICATORS + FLAG BUILDER)
 * ========================================================================= */
const modalPlanet = document.getElementById('modal-planet');
const modalPlanetTitle = document.getElementById('modal-planet-title');
const inputPlanetName = document.getElementById('planet-name-input');
const biomePicker = document.getElementById('biome-picker');
const draftFlagsContainer = document.getElementById('draft-flags-container');
const draftFlagCount = document.getElementById('draft-flag-count');
const btnSubmitPlanet = document.getElementById('btn-submit-planet-modal');
const modalConfirmDelete = document.getElementById('modal-confirm-delete');

let modalMode = 'create';
let selectedBiomeId = 'emerald';
let draftFlags = [];

function renderBiomePicker() {
  const discovered = getDiscoveredCount();
  document.getElementById('modal-biome-unlock-summary').textContent = `已解鎖 ${getUnlockedBiomesCount()} / 8`;
  biomePicker.innerHTML = '';

  BIOME_ORDER.forEach(id => {
    const b = BIOMES[id];
    const unlocked = isBiomeUnlocked(id);
    const isSel = b.id === selectedBiomeId;
    const btn = document.createElement('button');
    btn.type = 'button';

    if (unlocked) {
      btn.className = isSel
        ? 'relative flex flex-col gap-1 p-2.5 rounded-2xl border-2 border-white bg-white/15 text-left transition active:scale-95'
        : 'relative flex flex-col gap-1 p-2.5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 text-left transition active:scale-95';
      btn.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="w-3.5 h-3.5 rounded-full shrink-0 ${b.dotClass}" style="box-shadow: 0 0 10px ${b.accentGlow};"></span>
          <span class="text-xs font-bold text-white truncate">${b.name}</span>
        </div>
        <span class="text-[10px] text-slate-400 truncate">${b.desc}</span>
      `;
      btn.addEventListener('click', () => {
        selectedBiomeId = b.id;
        renderBiomePicker();
      });
    } else {
      btn.className = 'relative flex flex-col gap-1 p-2.5 rounded-2xl border border-white/5 bg-slate-950/70 opacity-65 text-left cursor-not-allowed';
      btn.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="w-3 h-3 rounded-full shrink-0 ${b.dotClass} opacity-40"></span>
            <span class="text-xs font-bold text-slate-400 truncate">${b.name}</span>
          </div>
          <svg class="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <span class="text-[10px] text-amber-300/90 font-medium">圖鑑解鎖 ${b.unlockCount} 種開放 (${discovered}/${b.unlockCount})</span>
      `;
      btn.addEventListener('click', () => {
        showToast(`還差 ${b.unlockCount - discovered} 種生物即可解鎖「${b.name}」`);
      });
    }
    biomePicker.appendChild(btn);
  });
}

function renderDraftFlags() {
  draftFlagsContainer.innerHTML = '';
  draftFlagCount.textContent = `${draftFlags.length} 個階段`;

  draftFlags.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-1.5';
    row.innerHTML = `
      <span class="w-6 text-center text-xs font-bold text-slate-400 shrink-0 tabular-nums">${index + 1}.</span>
      <input
        type="text"
        maxlength="40"
        value="${escapeHtml(item.text)}"
        placeholder="輸入第 ${index + 1} 階段目標..."
        class="draft-flag-input flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900/80 border border-white/15 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
      />
      <button type="button" class="btn-move-up p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 disabled:opacity-25 shrink-0" ${index === 0 ? 'disabled' : ''} aria-label="上移">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 15l7-7 7 7" /></svg>
      </button>
      <button type="button" class="btn-move-down p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 disabled:opacity-25 shrink-0" ${index === draftFlags.length - 1 ? 'disabled' : ''} aria-label="下移">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 9l-7 7-7-7" /></svg>
      </button>
      <button type="button" class="btn-remove-draft p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 disabled:opacity-25 shrink-0" ${draftFlags.length <= 1 ? 'disabled' : ''} aria-label="刪除">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    `;

    row.querySelector('.draft-flag-input').addEventListener('input', (e) => { item.text = e.target.value; });
    row.querySelector('.btn-move-up').addEventListener('click', () => {
      if (index === 0) return;
      [draftFlags[index - 1], draftFlags[index]] = [draftFlags[index], draftFlags[index - 1]];
      renderDraftFlags();
    });
    row.querySelector('.btn-move-down').addEventListener('click', () => {
      if (index === draftFlags.length - 1) return;
      [draftFlags[index + 1], draftFlags[index]] = [draftFlags[index], draftFlags[index + 1]];
      renderDraftFlags();
    });
    row.querySelector('.btn-remove-draft').addEventListener('click', () => {
      if (draftFlags.length <= 1) return;
      draftFlags.splice(index, 1);
      renderDraftFlags();
    });
    draftFlagsContainer.appendChild(row);
  });
}

function openPlanetModal(mode) {
  modalMode = mode;
  if (mode === 'create') {
    modalPlanetTitle.textContent = '新建目標星球';
    btnSubmitPlanet.textContent = '建立星球';
    inputPlanetName.value = '';
    selectedBiomeId = 'emerald';
    draftFlags = [
      { id: 'f-' + Date.now() + '-1', text: '建立專案', done: false },
      { id: 'f-' + Date.now() + '-2', text: '框架設計', done: false },
      { id: 'f-' + Date.now() + '-3', text: '核心實作', done: false },
      { id: 'f-' + Date.now() + '-4', text: '測試除錯', done: false },
      { id: 'f-' + Date.now() + '-5', text: '發布上線', done: false }
    ];
  } else {
    const p = getActivePlanet();
    modalPlanetTitle.textContent = '編輯星球與階段';
    btnSubmitPlanet.textContent = '儲存變更';
    inputPlanetName.value = p.title;
    selectedBiomeId = p.biome || 'emerald';
    draftFlags = (p.flags || []).map(f => ({ ...f }));
    if (draftFlags.length === 0) draftFlags.push({ id: 'f-' + Date.now(), text: '', done: false });
  }
  renderBiomePicker();
  renderDraftFlags();
  dialogController.open(modalPlanet);
}

/* =========================================================================
 * 10. ALIEN BESTIARY UI + DETAIL SHEET (SCALE RULER, SHINY TOGGLE, SUBSPECIES)
 * ========================================================================= */
const modalBestiary = document.getElementById('modal-bestiary');
const modalCreatureDetail = document.getElementById('modal-creature-detail');

let bestiaryFilterPlanet = 'all';
let bestiaryFilterRarity = 'all';
let bestiaryFilterSize = 'all';
let bestiaryShinyOnly = false;
const sizeFilters = document.getElementById('bestiary-size-filters');

for (const [id, tier] of Object.entries({ all: { label: '全部體型' }, ...SIZE_TIERS })) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'size-filter';
  button.dataset.size = id;
  button.textContent = tier.label;
  button.addEventListener('click', () => {
    bestiaryFilterSize = id;
    renderBestiary();
  });
  sizeFilters.append(button);
}

function openBestiaryModal() {
  renderBestiary();
  dialogController.open(modalBestiary);
}

function renderBestiary() {
  const totalFound = getDiscoveredCount();
  const totalShiny = getShinyDiscoveredCount();
  document.getElementById('bestiary-total-badge').textContent = `${totalFound} / ${SPECIES_LIST.length}`;
  document.getElementById('bestiary-sub-stats').textContent = `色違種已收錄 ${totalShiny} / ${SPECIES_LIST.length}・點擊已發現生物查看比例尺與亞種`;

  const tabsEl = document.getElementById('bestiary-planet-tabs');
  tabsEl.innerHTML = '';

  const makeTab = (id, label, countText, isComplete, dotClass) => {
    const active = bestiaryFilterPlanet === id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.className = active
      ? 'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-slate-950 shadow transition'
      : 'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/10 text-slate-300 hover:bg-white/15 transition';
    btn.innerHTML = `
      ${dotClass ? `<span class="w-2 h-2 rounded-full ${dotClass}"></span>` : ''}
      <span>${label}</span>
      <span class="text-[10px] opacity-80 tabular-nums">${countText}</span>
      ${isComplete ? '<span title="本星域圖鑑完成">👑</span>' : ''}
    `;
    btn.addEventListener('click', () => {
      bestiaryFilterPlanet = id;
      renderBestiary();
      tabsEl.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    tabsEl.appendChild(btn);
  };

  makeTab('all', '全部', `${totalFound}/${SPECIES_LIST.length}`, totalFound === SPECIES_LIST.length, null);
  BIOME_ORDER.forEach(bid => {
    const b = BIOMES[bid];
    const pool = SPECIES_BY_PLANET[bid];
    const found = pool.filter(sp => appState.bestiary[sp.id]?.discovered).length;
    makeTab(bid, b.name, `${found}/${pool.length}`, found === pool.length, b.dotClass);
  });

  const rarEl = document.getElementById('bestiary-rarity-filters');
  rarEl.innerHTML = '';
  const rarOptions = [
    { id: 'all', label: '全部稀有度' },
    RARITIES.common, RARITIES.uncommon, RARITIES.rare, RARITIES.endangered
  ];
  rarOptions.forEach(opt => {
    const active = bestiaryFilterRarity === opt.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.className = active
      ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/40 transition'
      : 'px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/5 text-slate-400 border border-white/10 hover:text-white transition';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      bestiaryFilterRarity = opt.id;
      renderBestiary();
      rarEl.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    rarEl.appendChild(btn);
  });

  const btnShinyOnly = document.getElementById('btn-filter-shiny-only');
  btnShinyOnly.setAttribute('aria-pressed', String(bestiaryShinyOnly));
  btnShinyOnly.className = bestiaryShinyOnly
    ? 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-amber-300 bg-amber-400/25 text-amber-200 transition flex items-center gap-1'
    : 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 transition flex items-center gap-1';

  for (const button of sizeFilters.children) {
    button.setAttribute('aria-pressed', String(button.dataset.size === bestiaryFilterSize));
  }

  const grid = document.getElementById('bestiary-grid');
  grid.innerHTML = '';

  const filtered = SPECIES_LIST.filter(sp => {
    if (bestiaryFilterPlanet !== 'all' && sp.planet !== bestiaryFilterPlanet) return false;
    if (bestiaryFilterRarity !== 'all' && sp.rarity !== bestiaryFilterRarity) return false;
    if (bestiaryFilterSize !== 'all' && sp.sizeTier !== bestiaryFilterSize) return false;
    if (bestiaryShinyOnly && !appState.bestiary[sp.id]?.shinyDiscovered) return false;
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 text-xs text-slate-400">沒有符合條件的外星生物</div>`;
    return;
  }

  filtered.forEach(sp => {
    const entry = appState.bestiary[sp.id];
    const discovered = Boolean(entry && entry.discovered);
    const hasShiny = Boolean(entry && entry.shinyDiscovered);
    const rar = RARITIES[sp.rarity];
    const biome = BIOMES[sp.planet];
    const imageAttrs = creatureImageAttrs(sp, bestiaryShinyOnly && hasShiny);
    const tier = SIZE_TIERS[sp.sizeTier];

    const card = document.createElement('button');
    card.type = 'button';
    card.className = discovered
      ? 'relative flex flex-col items-center p-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 transition active:scale-95 text-center'
      : 'relative flex flex-col items-center p-2.5 rounded-2xl bg-slate-950/60 border border-white/5 text-center opacity-75';

    card.innerHTML = `
      <div class="w-full flex items-center justify-between mb-1">
        <span class="w-2 h-2 rounded-full" style="background:${rar.color};" title="${rar.label}"></span>
        <span class="text-[9px] font-mono text-slate-400">${sp.code}</span>
        <span class="text-[11px] leading-none">${hasShiny ? '✨' : ''}</span>
      </div>
      <div class="w-16 h-16 my-0.5 flex items-center justify-center">
        <img ${imageAttrs} loading="lazy" alt="${discovered ? escapeHtml(sp.name) : '未知生物'}" class="w-full h-full object-contain ${discovered ? '' : 'silhouette-img'}" />
      </div>
      <div class="text-xs font-bold truncate w-full mt-1 ${discovered ? 'text-white' : 'text-slate-500'}">
        ${discovered ? escapeHtml(sp.name) : '???'}
      </div>
      <div class="text-[10px] flex items-center justify-center gap-1 w-full text-slate-400 mt-0.5">
        <span class="truncate">${discovered ? rar.label : biome.name}</span>
        ${sizeBadge(sp)}
      </div>
    `;

    if (discovered) {
      card.addEventListener('click', () => openCreatureDetailModal(sp.id, bestiaryShinyOnly && hasShiny));
    } else {
      card.addEventListener('click', () => {
        showToast(tier.milestone === undefined
          ? `尚未發現：棲息於「${biome.name}」（${rar.label}）`
          : `在「${biome.name}」的星球達成 ${tier.milestone}% 進度時出現`);
      });
    }
    grid.appendChild(card);
  });
}

/* --- Visual Scale Ruler comparing creature height (cm) vs 170cm human --- */
function renderScaleComparisonHTML(species, isShiny) {
  const humanCm = 170;
  const maxCm = Math.max(humanCm, species.sizeCm) * 1.15;
  const chartH = 92;

  const humanPx = Math.max(20, (humanCm / maxCm) * chartH);
  const creaturePx = Math.max(16, (species.sizeCm / maxCm) * chartH);
  const imageAttrs = creatureImageAttrs(species, isShiny);

  const sizeLabel = species.sizeCm >= 100
    ? `${(species.sizeCm / 100).toFixed(2)} m`
    : `${species.sizeCm} cm`;

  return `
    <div class="relative w-full h-36 bg-slate-950/60 rounded-2xl border border-white/10 overflow-hidden px-4 py-2">
      <!-- Ruler lines -->
      <div class="absolute left-3 right-3 border-b border-white/20" style="bottom: 24px;"></div>
      <div class="absolute left-3 right-3 border-b border-dashed border-slate-500/40" style="bottom: ${24 + humanPx}px;">
        <span class="text-[9px] text-slate-400">170cm</span>
      </div>
      <div class="absolute left-3 right-3 border-b border-dashed border-emerald-400/50 text-right" style="bottom: ${24 + creaturePx}px;">
        <span class="text-[9px] font-bold text-emerald-300">${sizeLabel}</span>
      </div>

      <!-- Silhouettes side-by-side -->
      <div class="relative h-full flex items-end justify-around pb-4">
        <!-- Human 170cm -->
        <div class="flex flex-col items-center">
          <svg viewBox="0 0 30 100" style="height: ${humanPx}px;" class="w-auto text-slate-400/80" fill="currentColor">
            <circle cx="15" cy="11" r="8"/>
            <path d="M5 24 C5 20, 25 20, 25 24 L27 56 L22 56 L21 36 L20 62 L23 98 L16 98 L15 68 L14 98 L7 98 L10 62 L9 36 L8 56 L3 56 Z"/>
          </svg>
          <span class="text-[10px] text-slate-400 font-semibold mt-1">人類 170 cm</span>
        </div>

        <!-- Creature Sticker at exact proportional height -->
        <div class="flex flex-col items-center">
          <img ${imageAttrs} alt="${escapeHtml(species.name)}" style="height: ${creaturePx}px;" class="w-auto max-w-[112px] object-contain" />
          <span class="text-[10px] text-emerald-300 font-bold mt-1">${escapeHtml(species.name)} ${sizeLabel}</span>
        </div>
      </div>
    </div>
  `;
}

function renderSizeTierComparison(species, reference) {
  const entries = [
    { name: reference.name, sizeCm: reference.sizeCm, kind: 'reference' },
    { name: '人類', sizeCm: 170, kind: 'human' },
    { name: species.name, sizeCm: species.sizeCm, kind: species.sizeTier }
  ];
  const longest = Math.max(...entries.map(entry => entry.sizeCm));
  const { multiplier } = SIZE_TIERS[species.sizeTier];
  return `
    <div class="size-comparison">
      <p>體長為${escapeHtml(reference.name)}的 <strong>${multiplier} 倍</strong></p>
      <ul>
        ${entries.map(entry => `
          <li>
            <span>${escapeHtml(entry.name)}</span>
            <span class="size-comparison-length">${formatSize(entry.sizeCm)}</span>
            <span class="size-comparison-track" aria-hidden="true">
              <span data-kind="${entry.kind}" style="width: ${entry.sizeCm / longest * 100}%"></span>
            </span>
          </li>
        `).join('')}
      </ul>
    </div>
  `;
}

let detailViewingShiny = false;
function openCreatureDetailModal(speciesId, showShinyInitial = false) {
  const sp = SPECIES_MAP[speciesId];
  if (!sp) return;
  const entry = appState.bestiary[speciesId];
  if (!entry || !entry.discovered) return;

  detailViewingShiny = showShinyInitial && entry.shinyDiscovered;
  renderCreatureDetailPanel(sp, entry);
  dialogController.open(modalCreatureDetail);
}

function renderCreatureDetailPanel(sp, entry) {
  const biome = BIOMES[sp.planet];
  const rar = RARITIES[sp.rarity];
  const hasShiny = Boolean(entry.shinyDiscovered);
  const cousins = (SPECIES_BY_FAMILY[sp.family] || []).filter(c => c.id !== sp.id);
  const sizeReference = SPECIES_MAP[sp.sizeReferenceId];
  const sizeText = formatSize(sp.sizeCm);
  const weightText = sp.weightKg >= 1000 ? `${sp.weightKg / 1000} 公噸` : `${sp.weightKg} kg`;
  const imageAttrs = creatureImageAttrs(sp, detailViewingShiny);

  const panel = document.getElementById('creature-detail-panel');
  panel.innerHTML = `
    <!-- Header -->
    <div class="flex items-start justify-between gap-2 mb-3 shrink-0">
      <div>
        <div class="flex items-center gap-1.5 flex-wrap mb-1">
          <span class="text-[11px] font-mono font-bold text-slate-400">${sp.code}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border" style="color:${rar.color}; background:${rar.bg}; border-color:${rar.border};">${rar.label}</span>
          ${sizeBadge(sp)}
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-200">
            <span class="w-1.5 h-1.5 rounded-full ${biome.dotClass}"></span>
            ${biome.name}
          </span>
        </div>
        <h3 id="creature-detail-heading" class="text-xl font-extrabold text-white flex items-center gap-1.5">
          <span>${escapeHtml(sp.name)}</span>
          ${detailViewingShiny ? '<span class="text-sm text-amber-300">✨ 色違種</span>' : ''}
        </h3>
      </div>
      <button id="btn-close-detail" data-dialog-initial data-dialog-dismiss type="button" class="p-2 rounded-full bg-white/10 hover:bg-white/15 text-slate-300" aria-label="關閉">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <div class="flex-1 overflow-y-auto thin-scroll space-y-3.5 pr-1">
      <!-- Large 2D Sticker Showcase + Normal/Shiny Toggle -->
      <div class="relative rounded-3xl p-4 bg-gradient-to-b from-slate-900/90 to-slate-950/90 border ${detailViewingShiny ? 'border-amber-300/50' : 'border-white/15'} flex flex-col items-center">
        <div class="w-36 h-36 flex items-center justify-center">
          <img ${imageAttrs} alt="${escapeHtml(sp.name)}" class="w-full h-full object-contain ${detailViewingShiny && !hasShiny ? 'silhouette-img' : (detailViewingShiny ? 'shiny-glow' : '')}" />
        </div>

        <div class="mt-3 flex items-center gap-1.5 p-1 rounded-full bg-white/10 border border-white/10">
          <button id="btn-toggle-normal" aria-pressed="${!detailViewingShiny}" type="button" class="px-3.5 py-1 rounded-full text-xs font-bold transition ${!detailViewingShiny ? 'bg-white text-slate-950 shadow' : 'text-slate-300 hover:text-white'}">
            一般種
          </button>
          <button id="btn-toggle-shiny" aria-pressed="${detailViewingShiny}" type="button" class="px-3.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1 ${detailViewingShiny ? 'bg-amber-300 text-slate-950 shadow' : 'text-amber-200/80 hover:text-amber-200'}">
            <span>✨ 色違種</span>
            ${hasShiny ? '' : '<span class="text-[10px] opacity-75">🔒</span>'}
          </button>
        </div>
      </div>

      <!-- Dedicated Shiny Variant Column -->
      <div class="rounded-2xl p-3 border ${hasShiny ? 'bg-amber-500/10 border-amber-300/35' : 'bg-white/[0.04] border-white/10'}">
        <div class="flex items-center justify-between mb-1">
          <span class="text-xs font-bold text-amber-300 flex items-center gap-1">✨ 色違種變異（出現率 20%）</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${hasShiny ? 'bg-amber-300 text-slate-950' : 'bg-white/10 text-slate-400'}">
            ${hasShiny ? '已收錄 ✨' : '尚未發現'}
          </span>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">
          ${hasShiny ? escapeHtml(sp.shinyDesc) : '發現此生物的色違變異個體後，將解鎖專屬色違貼紙外觀與變異紀錄。'}
        </p>
      </div>

      <!-- Basic Info Grid -->
      <div class="grid grid-cols-3 gap-2">
        <div class="rounded-2xl p-2.5 bg-white/[0.05] border border-white/10 text-center">
          <div class="text-[10px] text-slate-400">體長 / 體高</div>
          <div class="text-xs font-bold text-white mt-0.5">${sizeText}</div>
        </div>
        <div class="rounded-2xl p-2.5 bg-white/[0.05] border border-white/10 text-center">
          <div class="text-[10px] text-slate-400">平均體重</div>
          <div class="text-xs font-bold text-white mt-0.5">${weightText}</div>
        </div>
        <div class="rounded-2xl p-2.5 bg-white/[0.05] border border-white/10 text-center">
          <div class="text-[10px] text-slate-400">遭遇次數</div>
          <div class="text-xs font-bold text-emerald-300 mt-0.5 tabular-nums">${entry.count || 1} 次</div>
        </div>
      </div>

      <!-- Ecology & Lore -->
      <div class="rounded-2xl p-3 bg-white/[0.05] border border-white/10 space-y-1.5">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-400">食性與習性</span>
          <span class="font-semibold text-slate-100">${escapeHtml(sp.diet)}</span>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed pt-1 border-t border-white/10">
          ${escapeHtml(sp.lore)}
        </p>
      </div>

      <!-- Visual Scale Ruler -->
      <div>
        <div class="text-xs font-bold text-slate-300 mb-1.5">比例尺對照</div>
        ${sizeReference ? renderSizeTierComparison(sp, sizeReference) : renderScaleComparisonHTML(sp, detailViewingShiny && hasShiny)}
      </div>

      <!-- Cross-Planet Subspecies Family -->
      <div class="rounded-2xl p-3 bg-white/[0.05] border border-white/10">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold text-slate-200">同家族生物</span>
          <span class="text-[11px] font-semibold text-sky-300">${escapeHtml(sp.family)}</span>
        </div>
        <div id="detail-cousins" class="flex flex-wrap gap-1.5"></div>
      </div>
    </div>
  `;

  const cousinsEl = panel.querySelector('#detail-cousins');
  cousins.forEach(c => {
    const cFound = Boolean(appState.bestiary[c.id]?.discovered);
    const cBiome = BIOMES[c.planet];
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = cFound
      ? 'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition'
      : 'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/70 text-slate-500 border border-white/5';
    chip.innerHTML = `
      <span class="w-1.5 h-1.5 rounded-full ${cBiome.dotClass}"></span>
      <span>${cFound ? escapeHtml(c.name) : '???'}</span>
      <span class="text-[10px] opacity-70">(${cBiome.name})</span>
    `;
    if (cFound) {
      chip.addEventListener('click', () => openCreatureDetailModal(c.id));
    } else {
      chip.addEventListener('click', () => showToast(`此亞種棲息於「${cBiome.name}」，尚未發現`));
    }
    cousinsEl.appendChild(chip);
  });

  panel.querySelector('#btn-close-detail').addEventListener('click', () => {
    dialogController.close(modalCreatureDetail);
  });
  panel.querySelector('#btn-toggle-normal').addEventListener('click', () => {
    detailViewingShiny = false;
    renderCreatureDetailPanel(sp, entry);
    panel.querySelector('#btn-toggle-normal').focus({ preventScroll: true });
  });
  panel.querySelector('#btn-toggle-shiny').addEventListener('click', () => {
    detailViewingShiny = true;
    renderCreatureDetailPanel(sp, entry);
    panel.querySelector('#btn-toggle-shiny').focus({ preventScroll: true });
  });
}

/* =========================================================================
 * 11. UI EVENT BINDINGS
 * ========================================================================= */
function bindUiEvents() {
  // Keep browser zoom gestures from scaling the application in Safari and on trackpads.
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, event => event.preventDefault(), { passive: false });
  }
  document.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) event.preventDefault();
  }, { passive: false });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.isComposing
        && ['+', '=', '-'].includes(event.key)) event.preventDefault();
  });

  // Quick add flag
  document.getElementById('form-quick-flag').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('input-quick-flag');
    const text = input.value.trim();
    if (!text) return;
    const planet = getActivePlanet();
    planet.flags.push({
      id: 'f-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      text,
      done: false
    });
    input.value = '';
    saveState();
    renderPills();
    renderActiveHud();
    elFlagList.scrollTop = elFlagList.scrollHeight;
    showToast('已新增階段 Flag');
  });

  // Create / Edit Planet Modal
  document.getElementById('btn-home-create').addEventListener('click', () => openPlanetModal('create'));
  document.getElementById('btn-open-create').addEventListener('click', () => openPlanetModal('create'));
  document.getElementById('btn-edit-planet').addEventListener('click', () => openPlanetModal('edit'));
  document.getElementById('btn-close-planet-modal').addEventListener('click', () => dialogController.close(modalPlanet));
  document.getElementById('btn-cancel-planet-modal').addEventListener('click', () => dialogController.close(modalPlanet));
  modalPlanet.addEventListener('click', (e) => { if (e.target === modalPlanet) dialogController.close(modalPlanet); });

  document.getElementById('btn-add-draft-flag').addEventListener('click', () => {
    draftFlags.push({ id: 'f-' + Date.now() + '-' + Math.floor(Math.random() * 1000), text: '', done: false });
    renderDraftFlags();
    const inputs = draftFlagsContainer.querySelectorAll('.draft-flag-input');
    if (inputs.length > 0) inputs[inputs.length - 1].focus();
  });

  document.getElementById('form-planet').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = inputPlanetName.value.trim();
    if (!title) { showToast('請輸入星球名稱'); return; }

    const validFlags = draftFlags.map(f => ({ ...f, text: f.text.trim() })).filter(f => f.text.length > 0);
    if (validFlags.length === 0) { showToast('請至少填寫 1 個階段 Flag'); return; }

    if (!isBiomeUnlocked(selectedBiomeId)) {
      showToast('請選擇已解鎖的星域');
      return;
    }

    if (modalMode === 'create') {
      const newPlanet = {
        id: 'planet-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        title,
        biome: selectedBiomeId,
        flags: validFlags,
        triggeredMilestones: [],
        creatures: [],
        createdAt: Date.now()
      };
      appState.planets.unshift(newPlanet);
      saveState();
      dialogController.close(modalPlanet);
      location.hash = planetHash(newPlanet.id);
      showToast(`已建立「${title}」（${BIOMES[selectedBiomeId].name}）`);
    } else {
      const p = getActivePlanet();
      p.title = title;
      p.biome = selectedBiomeId;
      p.flags = validFlags;
      dialogController.close(modalPlanet);
      savePlanetChanges(p);
      showToast('已更新星球與階段');
    }
  });

  // Bestiary Modal
  document.getElementById('btn-home-bestiary').addEventListener('click', openBestiaryModal);
  document.getElementById('btn-open-bestiary').addEventListener('click', openBestiaryModal);
  document.getElementById('btn-close-bestiary').addEventListener('click', () => dialogController.close(modalBestiary));
  modalBestiary.addEventListener('click', (e) => { if (e.target === modalBestiary) dialogController.close(modalBestiary); });

  document.getElementById('btn-filter-shiny-only').addEventListener('click', () => {
    bestiaryShinyOnly = !bestiaryShinyOnly;
    renderBestiary();
  });

  modalCreatureDetail.addEventListener('click', (e) => {
    if (e.target === modalCreatureDetail) dialogController.close(modalCreatureDetail);
  });

  // Discovery & Unlock Modals
  document.getElementById('btn-discovery-close').addEventListener('click', () => closeDiscoveryModal(false));
  document.getElementById('btn-discovery-bestiary').addEventListener('click', () => closeDiscoveryModal(true));
  document.getElementById('btn-close-biome-unlock').addEventListener('click', () => {
    dialogController.close(modalBiomeUnlock);
    if (openBestiaryAfterUnlock) {
      openBestiaryAfterUnlock = false;
      openBestiaryModal();
      if (lastDiscoveredSpeciesId) openCreatureDetailModal(lastDiscoveredSpeciesId);
    }
  });

  // Delete Planet Modal
  document.getElementById('btn-delete-planet').addEventListener('click', () => {
    const p = getActivePlanet();
    document.getElementById('delete-confirm-desc').textContent =
      appState.planets.length <= 1
        ? `刪除「${p.title}」後會自動建立一顆新星球，已收集的外星生物圖鑑不會遺失。`
        : `確定要刪除「${p.title}」嗎？已收集的外星生物圖鑑仍會保留。`;
    dialogController.open(modalConfirmDelete);
  });
  document.getElementById('btn-cancel-delete').addEventListener('click', () => dialogController.close(modalConfirmDelete));
  modalConfirmDelete.addEventListener('click', (e) => { if (e.target === modalConfirmDelete) dialogController.close(modalConfirmDelete); });
  document.getElementById('btn-confirm-delete').addEventListener('click', () => {
    const targetId = appState.activeId;
    appState.planets = appState.planets.filter(p => p.id !== targetId);
    if (appState.planets.length === 0) {
      appState.planets.push({
        id: 'planet-' + Date.now(),
        title: '我的新目標星球',
        biome: 'emerald',
        flags: [{ id: 'f-' + Date.now() + '-1', text: '設定第一個階段目標', done: false }],
        triggeredMilestones: [],
        creatures: [],
        createdAt: Date.now()
      });
    }
    appState.activeId = appState.planets[0].id;
    saveState();
    dialogController.close(modalConfirmDelete);
    clearPlanetHash();
    renderRoute(true);
    showToast('已刪除星球');
  });
}

zoomOut.addEventListener('click', () => planetScene?.zoomBy(0.8));
zoomReset.addEventListener('click', () => planetScene?.resetZoom());
zoomIn.addEventListener('click', () => planetScene?.zoomBy(1.25));

bindUiEvents();
window.addEventListener('hashchange', () => renderRoute(true));
renderRoute();
