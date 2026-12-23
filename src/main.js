import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { AudioEngine } from './audio.js';
import {
  RARITIES,
  VARIANTS,
  SERIES,
  ITEMS,
  getItemById,
  getSeriesById,
  rollItem,
  rollVariant,
  formatSerial,
} from './catalog.js';
import { createItemModel } from './models.js';
import { BlindBox, EffectsManager, ToyHammer } from './box.js';
import { DisplayShelf, LED_THEMES, SLOTS_PER_CABINET, CABINET_COUNT } from './shelf.js';

// ========================
// Persistence (localStorage) + Instance Migration
// ========================
const SAVE_KEY = 'unbox_3d_save_v1';
function createEmptyShelves() {
  return Array.from({ length: CABINET_COUNT }, () => Array(SLOTS_PER_CABINET).fill(null));
}
function makeUid() {
  return 'toy_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}
function loadSave() {
  let data = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (_) {}

  if (!data) {
    return {
      owned: {},
      instances: [],
      serialCounters: {},
      totalOpens: 0,
      pity: 0,
      shelves: createEmptyShelves(),
      shelfTheme: LED_THEMES[0].id,
    };
  }

  if (!Array.isArray(data.shelves) || data.shelves.length !== CABINET_COUNT) {
    data.shelves = createEmptyShelves();
  }
  if (!data.shelfTheme) data.shelfTheme = LED_THEMES[0].id;
  if (!data.serialCounters) data.serialCounters = {};

  // Migrate legacy owned counts into individual instances with serial numbers
  if (!Array.isArray(data.instances)) {
    data.instances = [];
    for (const [itemId, count] of Object.entries(data.owned || {})) {
      const n = Math.max(0, Number(count) || 0);
      for (let i = 0; i < n; i++) {
        const serial = (data.serialCounters[itemId] || 0) + 1;
        data.serialCounters[itemId] = serial;
        data.instances.push({
          uid: makeUid(),
          itemId,
          variant: 'standard',
          serial,
          obtainedAt: Date.now(),
        });
      }
    }
  }

  // Migrate legacy shelf slots storing raw itemId -> instance uid
  for (let c = 0; c < data.shelves.length; c++) {
    for (let s = 0; s < SLOTS_PER_CABINET; s++) {
      const val = data.shelves[c][s];
      if (!val) continue;
      const byUid = data.instances.find((inst) => inst.uid === val);
      if (!byUid) {
        const byItem = data.instances.find((inst) => inst.itemId === val);
        data.shelves[c][s] = byItem ? byItem.uid : null;
      }
    }
  }

  return data;
}

function getInstanceByUid(uid) {
  if (!uid) return null;
  return saveData.instances.find((inst) => inst.uid === uid) || null;
}

function resolveCabinetLayout(cabIdx) {
  return saveData.shelves[cabIdx].map((uid) => getInstanceByUid(uid));
}
function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (_) {}
}

const saveData = loadSave();
const audio = new AudioEngine();

// ========================
// Three.js Scene & Renderer
// ========================
const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#151224');
scene.fog = new THREE.FogExp2('#151224', 0.042);

// Studio environment reflections (glossy designer-toy highlights!)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
const DEFAULT_CAM_POS = new THREE.Vector3(0, 2.35, 6.0);
const INSPECT_CAM_POS = new THREE.Vector3(0, 1.85, 4.35);
const SHELF_CAM_POS = new THREE.Vector3(0, 3.05, 8.9);
const SHELF_CAM_TARGET = new THREE.Vector3(0, 2.75, 0);
camera.position.copy(DEFAULT_CAM_POS);

// Post-processing Bloom
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26, // crisp selective glow only on emissive elements
  0.42,
  1.18
);
composer.addPass(bloomPass);

// OrbitControls for 360° toy inspection
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.05, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 2.3;
controls.maxDistance = 7.6;
controls.maxPolarAngle = Math.PI * 0.49;
controls.enabled = false;
controls.autoRotate = true;
controls.autoRotateSpeed = 2.1;
controls.addEventListener('start', () => {
  camLerpActive = false;
});

// ========================
// Studio Lighting & Pedestal
// ========================
const ambient = new THREE.AmbientLight(0xffffff, 0.28);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
keyLight.position.set(4.5, 8.5, 5.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 25;
keyLight.shadow.bias = -0.0008;
scene.add(keyLight);

const rimLight = new THREE.SpotLight(0x38bdf8, 4.5, 18, Math.PI / 3, 0.5, 1);
rimLight.position.set(-4.2, 5.5, -4.5);
scene.add(rimLight);

const fillLight = new THREE.PointLight(0xff4d6d, 1.8, 14);
fillLight.position.set(3.8, 2.2, -2.5);
scene.add(fillLight);

// Studio Floor
const floorGeo = new THREE.CircleGeometry(22, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x161425,
  roughness: 0.82,
  metalness: 0.05,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Turntable Pedestal
const pedestalGroup = new THREE.Group();
const pedBase = new THREE.Mesh(
  new THREE.CylinderGeometry(1.55, 1.72, 0.16, 48),
  new THREE.MeshPhysicalMaterial({
    color: 0x222036,
    roughness: 0.2,
    metalness: 0.65,
    clearcoat: 0.85,
  })
);
pedBase.position.y = 0.08;
pedBase.receiveShadow = true;
pedestalGroup.add(pedBase);

const pedRingMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x38bdf8,
  emissiveIntensity: 1.7,
  roughness: 0.2,
});
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.54, 0.032, 12, 64), pedRingMat);
pedRing.rotation.x = Math.PI / 2;
pedRing.position.y = 0.165;
pedestalGroup.add(pedRing);

// Floating rarity halo behind toy in inspect mode
const inspectHaloMat = new THREE.MeshBasicMaterial({
  color: 0xfbbf24,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const inspectHalo = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.24, 48), inspectHaloMat);
inspectHalo.position.set(0, 1.05, -0.8);
scene.add(inspectHalo);

scene.add(pedestalGroup);

// ========================
// Game Entities & State
// ========================
const effects = new EffectsManager(scene);
const hammer = new ToyHammer(scene);
const blindBox = new BlindBox(scene);
const displayShelf = new DisplayShelf(scene);
displayShelf.setTheme(saveData.shelfTheme);

let currentSeriesId = SERIES[0].id;
let gameState = 'BOX_READY'; // 'BOX_READY' | 'FAKEOUT' | 'INSPECT' | 'SHELF'
let currentCabinetIdx = 0;
let selectedSlotIdx = -1;
let inspectingInstance = null;
let pendingItem = null;
let pendingVariant = 'standard';
let hits = 0;
let maxHits = 4;
let willFakeout = false;
let fakeoutTimer = 0;
let hitstopTimer = 0;
let camShake = 0;

// Active 3D toy on turntable
let activeToy = null;
let toyDropY = 0;
let toyDropVel = 0;
let toyPopSpin = 0;
let toyScaleSpring = new THREE.Vector3(1, 1, 1);
let toyScaleVel = new THREE.Vector3();

// Smooth camera target interpolation
let camLerpActive = false;
let camTargetPos = DEFAULT_CAM_POS.clone();

// ========================
// 2D Slash Canvas Overlay
// ========================
const slashCanvas = document.getElementById('slash-canvas');
const sCtx = slashCanvas.getContext('2d');
let slashPoints = [];

function resizeSlashCanvas() {
  slashCanvas.width = window.innerWidth;
  slashCanvas.height = window.innerHeight;
}
resizeSlashCanvas();

function drawSlashTrail(dt) {
  sCtx.clearRect(0, 0, slashCanvas.width, slashCanvas.height);
  for (let i = slashPoints.length - 1; i >= 0; i--) {
    slashPoints[i].life -= dt * 4.5;
    if (slashPoints[i].life <= 0) slashPoints.splice(i, 1);
  }
  if (slashPoints.length < 2) return;

  sCtx.lineCap = 'round';
  sCtx.lineJoin = 'round';
  for (let i = 1; i < slashPoints.length; i++) {
    const p0 = slashPoints[i - 1];
    const p1 = slashPoints[i];
    const alpha = Math.max(0, p1.life);
    sCtx.beginPath();
    sCtx.moveTo(p0.x, p0.y);
    sCtx.lineTo(p1.x, p1.y);
    sCtx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
    sCtx.lineWidth = Math.max(1, alpha * 11);
    sCtx.shadowBlur = 18;
    sCtx.shadowColor = p1.color || '#38bdf8';
    sCtx.stroke();
  }
  sCtx.shadowBlur = 0;
}

// ========================
// DOM Elements
// ========================
const seriesNavEl = document.getElementById('series-nav');
const pityCountEl = document.getElementById('pity-count');
const collectionCountEl = document.getElementById('collection-count');
const unboxHudEl = document.getElementById('unbox-hud');
const currentSeriesTagEl = document.getElementById('current-series-tag');
const currentSeriesDescEl = document.getElementById('current-series-desc');
const crackSegmentsEl = document.getElementById('crack-segments');
const fakeoutBannerEl = document.getElementById('fakeout-banner');
const screenFlashEl = document.getElementById('screen-flash');
const floatingLayerEl = document.getElementById('floating-text-layer');

const inspectCardEl = document.getElementById('inspect-card');
const inspectRarityEl = document.getElementById('inspect-rarity');
const inspectNewEl = document.getElementById('inspect-new');
const inspectOwnedEl = document.getElementById('inspect-owned');
const inspectStarsEl = document.getElementById('inspect-stars');
const inspectNameEl = document.getElementById('inspect-name');
const inspectSerialEl = document.getElementById('inspect-serial');
const inspectVariantEl = document.getElementById('inspect-variant');
const inspectCopiesEl = document.getElementById('inspect-copies');
const inspectSeriesEl = document.getElementById('inspect-series');
const inspectFlavorEl = document.getElementById('inspect-flavor');
const btnNextBox = document.getElementById('btn-next-box');
const btnPutOnShelf = document.getElementById('btn-put-on-shelf');
const btnAutoRotate = document.getElementById('btn-autorotate');
const btnMute = document.getElementById('btn-mute');
const btnCollection = document.getElementById('btn-collection');
const btnShelfMode = document.getElementById('btn-shelf-mode');
const shelfModeLabelEl = document.getElementById('shelf-mode-label');

const shelfHudEl = document.getElementById('shelf-hud');
const btnCab0 = document.getElementById('btn-cab-0');
const btnCab1 = document.getElementById('btn-cab-1');
const ledThemePillsEl = document.getElementById('led-theme-pills');
const btnShelfAutofill = document.getElementById('btn-shelf-autofill');
const btnShelfResetCam = document.getElementById('btn-shelf-reset-cam');
const btnShelfClear = document.getElementById('btn-shelf-clear');

const slotDrawerEl = document.getElementById('slot-drawer');
const slotDrawerTitleEl = document.getElementById('slot-drawer-title');
const slotDrawerSubEl = document.getElementById('slot-drawer-sub');
const btnCloseSlotDrawer = document.getElementById('btn-close-slot-drawer');
const slotCurrentBoxEl = document.getElementById('slot-current-box');
const slotCurRarityEl = document.getElementById('slot-cur-rarity');
const slotCurNameEl = document.getElementById('slot-cur-name');
const slotCurSerialEl = document.getElementById('slot-cur-serial');
const slotCurVariantEl = document.getElementById('slot-cur-variant');
const btnSlotInspect = document.getElementById('btn-slot-inspect');
const btnSlotPoke = document.getElementById('btn-slot-poke');
const btnSlotRemove = document.getElementById('btn-slot-remove');
const slotPickerListEl = document.getElementById('slot-picker-list');

const modalEl = document.getElementById('collection-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnResetSave = document.getElementById('btn-reset-save');
const modalProgressTextEl = document.getElementById('modal-progress-text');
const modalTotalOpensEl = document.getElementById('modal-total-opens');
const modalTabsEl = document.getElementById('modal-tabs');
const galleryGridEl = document.getElementById('gallery-grid');

let activeGalleryFilter = 'all';

// ========================
// UI Helpers
// ========================
function spawnFloatingText(text, x, y, color = '#ffffff') {
  const el = document.createElement('div');
  el.className = 'float-pop';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  floatingLayerEl.appendChild(el);
  setTimeout(() => el.remove(), 750);
}

function triggerScreenFlash(color = '#ffffff', opacity = 0.72) {
  screenFlashEl.style.background = `radial-gradient(circle, ${color}, rgba(255,255,255,0.2))`;
  screenFlashEl.style.opacity = String(opacity);
  requestAnimationFrame(() => {
    setTimeout(() => {
      screenFlashEl.style.opacity = '0';
    }, 65);
  });
}

function updateStatsUI() {
  const uniqueCount = Object.keys(saveData.owned).length;
  collectionCountEl.textContent = `${uniqueCount}/${ITEMS.length}`;
  pityCountEl.textContent = `${saveData.pity}/20`;
}

function renderSeriesNav() {
  seriesNavEl.innerHTML = '';
  SERIES.forEach((s) => {
    const btn = document.createElement('button');
    btn.className = `series-btn ${s.id === currentSeriesId ? 'active' : ''}`;
    btn.innerHTML = `<span>${s.icon}</span><span>${s.name}</span>`;
    btn.addEventListener('click', () => {
      if (currentSeriesId === s.id && gameState === 'BOX_READY') return;
      audio.playClick(680);
      currentSeriesId = s.id;
      renderSeriesNav();
      startNewBox();
    });
    seriesNavEl.appendChild(btn);
  });
}

function renderCrackSegments(filledCount, totalCount, color) {
  crackSegmentsEl.innerHTML = '';
  for (let i = 0; i < totalCount; i++) {
    const seg = document.createElement('div');
    seg.className = `crack-seg ${i < filledCount ? 'filled' : ''}`;
    if (i < filledCount) {
      seg.style.setProperty('--seg-color', color);
    }
    crackSegmentsEl.appendChild(seg);
  }
}

// ========================
// Core Unboxing Loop
// ========================
function clearActiveToy() {
  if (activeToy) {
    scene.remove(activeToy);
    activeToy = null;
  }
  inspectHaloMat.opacity = 0;
}

function startNewBox() {
  clearActiveToy();
  displayShelf.setVisible(false);
  pedestalGroup.visible = true;
  shelfHudEl.classList.add('hidden');
  slotDrawerEl.classList.add('hidden');
  seriesNavEl.classList.remove('hidden');
  btnShelfMode.classList.remove('active');
  shelfModeLabelEl.textContent = '🏛️ 展示柜';
  selectedSlotIdx = -1;
  displayShelf.setSelectedSlot(-1);

  const series = getSeriesById(currentSeriesId);

  // Update studio mood tint
  scene.background.set(series.bgTint);
  scene.fog.color.set(series.bgTint);
  pedRingMat.color.setHex(series.boxAccent);
  pedRingMat.emissive.setHex(series.boxAccent);
  rimLight.color.setHex(series.boxAccent);

  // Roll hidden prize + finish variant
  pendingItem = rollItem(currentSeriesId, saveData.pity);
  pendingVariant = rollVariant();
  const rarity = RARITIES[pendingItem.rarity];

  hits = 0;
  maxHits = rarity.hitsRequired;
  // High rarity or Chrome Gold variant has a thrilling chance of "Fakeout Upgrade"!
  willFakeout =
    (rarity.id === 'legendary' || rarity.id === 'mythic' || pendingVariant === 'chrome_gold') &&
    Math.random() < 0.65;
  const teaseHex = willFakeout ? RARITIES.epic.hex : rarity.hex;

  blindBox.spawn(series, teaseHex);
  gameState = 'BOX_READY';

  // Camera back to unboxing framing
  controls.enabled = false;
  controls.enablePan = false;
  controls.minDistance = 2.3;
  controls.maxDistance = 7.6;
  controls.target.set(0, 1.05, 0);
  camTargetPos.copy(DEFAULT_CAM_POS);
  camLerpActive = true;
  canvas.classList.remove('inspect-cursor');

  // Update HUD
  currentSeriesTagEl.textContent = `${series.icon} ${series.name}系列`;
  currentSeriesDescEl.textContent = series.desc;
  renderCrackSegments(0, maxHits, willFakeout ? RARITIES.epic.color : rarity.color);
  unboxHudEl.classList.remove('hidden');
  inspectCardEl.classList.add('hidden');
  fakeoutBannerEl.classList.add('hidden');
}

function hitBox(hitWorldPos, screenX, screenY, isSlash = false) {
  if (gameState !== 'BOX_READY' || !blindBox.isIntact) return;

  hits++;
  const rarity = RARITIES[pendingItem.rarity];
  const progress = Math.min(1, hits / maxHits);
  const displayRarity = willFakeout ? RARITIES.epic : rarity;

  audio.playImpact(hits, maxHits, isSlash);
  blindBox.applyHit(progress, hitWorldPos, isSlash);

  if (!isSlash) {
    hammer.swing(hitWorldPos || new THREE.Vector3(0, 1.0, 0));
  }

  effects.spawnImpactBurst(
    hitWorldPos || new THREE.Vector3(0, 1.0, 0.7),
    displayRarity.hex,
    isSlash ? 22 : 16,
    isSlash
  );

  camShake = Math.min(0.45, 0.12 + progress * 0.16);
  renderCrackSegments(hits, maxHits, displayRarity.color);

  const words = isSlash ? ['SLASH!', '斩开!', '切裂!'] : ['BAM!', 'SMASH!', 'CRACK!', '嘭!'];
  const label = hits >= maxHits ? 'BREAK!!' : words[Math.floor(Math.random() * words.length)];
  spawnFloatingText(label, screenX, screenY, displayRarity.color);

  if (hits >= maxHits) {
    if (willFakeout) {
      triggerFakeoutSequence();
    } else {
      shatterAndReveal();
    }
  }
}

function triggerFakeoutSequence() {
  gameState = 'FAKEOUT';
  fakeoutTimer = 0.82;
  const trueRarity = RARITIES[pendingItem.rarity];

  audio.playFakeout();
  blindBox.setEnergyColor(trueRarity.hex);
  pedRingMat.color.setHex(trueRarity.hex);
  pedRingMat.emissive.setHex(trueRarity.hex);
  rimLight.color.setHex(trueRarity.hex);

  renderCrackSegments(maxHits, maxHits, trueRarity.color);
  fakeoutBannerEl.classList.remove('hidden');
  effects.spawnImpactBurst(new THREE.Vector3(0, 1.1, 0), trueRarity.hex, 36, true);
  camShake = 0.25;

  // Dramatic zoom-in
  camTargetPos.set(0, 2.0, 4.4);
  camLerpActive = true;
}

function shatterAndReveal() {
  gameState = 'INSPECT';
  fakeoutBannerEl.classList.add('hidden');
  unboxHudEl.classList.add('hidden');

  const item = pendingItem;
  const variantId = pendingVariant || 'standard';
  const variant = VARIANTS[variantId];
  const rarity = RARITIES[item.rarity];
  const wasNew = !saveData.owned[item.id];

  // Mint unique collectible instance with sequential serial number
  const nextSerial = (saveData.serialCounters[item.id] || 0) + 1;
  saveData.serialCounters[item.id] = nextSerial;
  const newInstance = {
    uid: makeUid(),
    itemId: item.id,
    variant: variantId,
    serial: nextSerial,
    obtainedAt: Date.now(),
  };
  saveData.instances.push(newInstance);

  // Update save & pity
  saveData.owned[item.id] = (saveData.owned[item.id] || 0) + 1;
  saveData.totalOpens += 1;
  if (rarity.id === 'legendary' || rarity.id === 'mythic') {
    saveData.pity = 0;
  } else {
    saveData.pity += 1;
  }
  persistSave(saveData);
  updateStatsUI();

  // Hitstop & explosive juice!
  const isSpecialVariant = variantId !== 'standard';
  hitstopTimer = rarity.id === 'mythic' || variantId === 'chrome_gold' ? 0.095 : rarity.id === 'legendary' ? 0.075 : 0.045;
  camShake = rarity.id === 'mythic' || variantId === 'chrome_gold' ? 0.58 : rarity.id === 'legendary' ? 0.45 : 0.28;
  triggerScreenFlash(variantId === 'chrome_gold' ? '#fde047' : rarity.color, rarity.id === 'mythic' ? 0.88 : 0.65);

  audio.playExplode(variantId === 'chrome_gold' && rarity.stars < 4 ? 'legendary' : rarity.id);
  blindBox.shatter();
  effects.spawnExplosionCelebration(
    variantId === 'chrome_gold' && rarity.stars < 4 ? 'legendary' : rarity.id,
    variantId === 'chrome_gold' ? 0xfde047 : rarity.hex
  );

  if (isSpecialVariant) {
    spawnFloatingText(
      `${variant.icon} ${variant.label}变异！${formatSerial(nextSerial)}`,
      window.innerWidth * 0.5,
      window.innerHeight * 0.24,
      variant.color
    );
  }

  // Spawn 3D collectible with joyful launch & bounce
  presentToyInInspectMode(newInstance, wasNew, true);
}

function presentToyInInspectMode(instanceOrItem, isNew = false, popLaunch = false) {
  clearActiveToy();
  blindBox.clearIntact();
  displayShelf.setVisible(false);
  pedestalGroup.visible = true;
  shelfHudEl.classList.add('hidden');
  slotDrawerEl.classList.add('hidden');
  seriesNavEl.classList.remove('hidden');
  btnShelfMode.classList.remove('active');
  shelfModeLabelEl.textContent = '🏛️ 展示柜';

  gameState = 'INSPECT';

  // Normalize input to an instance object
  let inst = instanceOrItem;
  if (!inst.itemId) {
    // Passed a raw catalog item: pick best owned instance
    const matching = saveData.instances
      .filter((i) => i.itemId === inst.id)
      .sort((a, b) => VARIANTS[b.variant].rank - VARIANTS[a.variant].rank || b.serial - a.serial);
    inst = matching[0] || { uid: null, itemId: inst.id, variant: 'standard', serial: 1 };
  }
  inspectingInstance = inst;

  const item = getItemById(inst.itemId);
  const variant = VARIANTS[inst.variant] || VARIANTS.standard;
  const rarity = RARITIES[item.rarity];
  const series = getSeriesById(item.series);

  // Stage glow matches variant/rarity
  const stageHex = inst.variant === 'chrome_gold' ? 0xfde047 : inst.variant === 'glow' ? 0x34d399 : rarity.hex;
  pedRingMat.color.setHex(stageHex);
  pedRingMat.emissive.setHex(stageHex);
  rimLight.color.setHex(stageHex);
  inspectHaloMat.color.setHex(stageHex);
  inspectHaloMat.opacity = rarity.id === 'mythic' || rarity.id === 'legendary' || inst.variant !== 'standard' ? 0.55 : 0.28;

  activeToy = createItemModel(item.id, inst.variant);
  scene.add(activeToy);

  if (popLaunch) {
    toyDropY = 1.6;
    toyDropVel = 4.6;
    toyPopSpin = Math.PI * 3.5;
    toyScaleSpring.set(0.35, 1.55, 0.35);
    toyScaleVel.set(0, 0, 0);
  } else {
    toyDropY = 0;
    toyDropVel = 0;
    toyPopSpin = 0;
    toyScaleSpring.set(0.7, 1.25, 0.7);
    toyScaleVel.set(0, 0, 0);
  }
  activeToy.position.set(0, 0.16 + toyDropY, 0);

  // Enable 360° OrbitControls
  camTargetPos.copy(INSPECT_CAM_POS);
  camLerpActive = true;
  controls.enablePan = false;
  controls.minDistance = 2.3;
  controls.maxDistance = 7.6;
  controls.target.set(0, 1.05, 0);
  controls.enabled = true;
  canvas.classList.add('inspect-cursor');

  // Populate Inspect Card UI
  unboxHudEl.classList.add('hidden');
  inspectCardEl.classList.remove('hidden');

  inspectRarityEl.textContent = `${rarity.en} · ${rarity.label}`;
  inspectRarityEl.style.background =
    rarity.id === 'mythic'
      ? 'linear-gradient(90deg, #ff2e93, #fbbf24, #00f5d4)'
      : rarity.color;
  inspectStarsEl.textContent = '★'.repeat(rarity.stars);
  inspectStarsEl.style.color = rarity.color;
  inspectNameEl.textContent = item.name;
  inspectSerialEl.textContent = formatSerial(inst.serial);
  inspectVariantEl.textContent = `${variant.icon ? variant.icon + ' ' : ''}${variant.label}`;
  inspectVariantEl.style.background = variant.badgeBg;
  inspectVariantEl.style.color = variant.textColor;
  inspectSeriesEl.textContent = `${series.icon} ${series.name}`;
  inspectFlavorEl.textContent = item.flavor;
  inspectOwnedEl.textContent = `已拥有 ×${saveData.owned[item.id] || 1}`;
  if (isNew) {
    inspectNewEl.classList.remove('hidden');
  } else {
    inspectNewEl.classList.add('hidden');
  }

  // Render quick switcher chips if user owns multiple copies of this item
  const copies = saveData.instances
    .filter((i) => i.itemId === item.id)
    .sort((a, b) => VARIANTS[b.variant].rank - VARIANTS[a.variant].rank || a.serial - b.serial);
  if (copies.length > 1) {
    inspectCopiesEl.innerHTML = '';
    copies.slice(0, 8).forEach((cp) => {
      const v = VARIANTS[cp.variant] || VARIANTS.standard;
      const chip = document.createElement('button');
      chip.className = `copy-chip ${cp.uid === inst.uid ? 'active' : ''}`;
      chip.textContent = `${v.icon || ''}${v.short} #${String(cp.serial).padStart(4, '0')}`;
      chip.addEventListener('click', () => {
        if (cp.uid === inspectingInstance?.uid) return;
        audio.playClick(700);
        presentToyInInspectMode(cp, false, false);
      });
      inspectCopiesEl.appendChild(chip);
    });
    inspectCopiesEl.classList.remove('hidden');
  } else {
    inspectCopiesEl.classList.add('hidden');
  }

  btnAutoRotate.classList.toggle('active', controls.autoRotate);
}

// ========================
// 3D Showcase Shelf Mode
// ========================
function renderLedThemePills() {
  ledThemePillsEl.innerHTML = '';
  LED_THEMES.forEach((t) => {
    const b = document.createElement('button');
    b.className = `shelf-pill ${saveData.shelfTheme === t.id ? 'active' : ''}`;
    b.textContent = t.name;
    b.addEventListener('click', () => {
      audio.playClick(660);
      saveData.shelfTheme = t.id;
      persistSave(saveData);
      const theme = displayShelf.setTheme(t.id);
      scene.background.set(theme.bg);
      scene.fog.color.set(theme.bg);
      rimLight.color.setHex(theme.accentHex);
      renderLedThemePills();
    });
    ledThemePillsEl.appendChild(b);
  });
}

function enterShelfMode(focusSlotIndex = -1) {
  clearActiveToy();
  blindBox.clearIntact();
  pedestalGroup.visible = false;
  displayShelf.setVisible(true);
  gameState = 'SHELF';

  const theme = displayShelf.setTheme(saveData.shelfTheme);
  scene.background.set(theme.bg);
  scene.fog.color.set(theme.bg);
  rimLight.color.setHex(theme.accentHex);

  displayShelf.loadLayout(resolveCabinetLayout(currentCabinetIdx));

  // UI visibility
  unboxHudEl.classList.add('hidden');
  inspectCardEl.classList.add('hidden');
  fakeoutBannerEl.classList.add('hidden');
  seriesNavEl.classList.add('hidden');
  shelfHudEl.classList.remove('hidden');
  btnShelfMode.classList.add('active');
  shelfModeLabelEl.textContent = '🎁 返回开箱';
  btnCab0.classList.toggle('active', currentCabinetIdx === 0);
  btnCab1.classList.toggle('active', currentCabinetIdx === 1);
  renderLedThemePills();

  // Shelf free-orbit camera
  controls.enabled = true;
  controls.autoRotate = false;
  controls.enablePan = true;
  controls.minDistance = 3.2;
  controls.maxDistance = 13.5;
  controls.target.copy(SHELF_CAM_TARGET);
  camTargetPos.copy(SHELF_CAM_POS);
  camLerpActive = true;
  canvas.classList.add('inspect-cursor');

  if (focusSlotIndex >= 0) {
    openSlotDrawer(focusSlotIndex);
  } else {
    closeSlotDrawer();
  }
}

function openSlotDrawer(slotIndex) {
  selectedSlotIdx = slotIndex;
  displayShelf.setSelectedSlot(slotIndex);

  const cabLetter = currentCabinetIdx === 0 ? 'A' : 'B';
  const curUid = saveData.shelves[currentCabinetIdx][slotIndex];
  const curInst = getInstanceByUid(curUid);
  slotDrawerTitleEl.textContent = `展柜 ${cabLetter} · 展位 #${slotIndex + 1}`;

  if (curInst) {
    const item = getItemById(curInst.itemId);
    const rarity = RARITIES[item.rarity];
    const variant = VARIANTS[curInst.variant] || VARIANTS.standard;
    slotDrawerSubEl.textContent = `当前陈列：${item.name}`;
    slotCurrentBoxEl.classList.remove('hidden');
    slotCurRarityEl.textContent = rarity.label;
    slotCurRarityEl.style.background =
      rarity.id === 'mythic' ? 'linear-gradient(90deg, #ff2e93, #fbbf24, #00f5d4)' : rarity.color;
    slotCurNameEl.textContent = item.name;
    slotCurSerialEl.textContent = formatSerial(curInst.serial);
    slotCurVariantEl.textContent = `${variant.icon ? variant.icon + ' ' : ''}${variant.label}`;
    slotCurVariantEl.style.background = variant.badgeBg;
    slotCurVariantEl.style.color = variant.textColor;
  } else {
    slotDrawerSubEl.textContent = '空展位 · 点击下方已解锁手办即可摆放';
    slotCurrentBoxEl.classList.add('hidden');
  }

  // Render individual collected instances sorted by Variant prestige -> Rarity -> Serial
  const rarityRank = { mythic: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
  const sortedInstances = [...saveData.instances].sort((a, b) => {
    const vDiff = (VARIANTS[b.variant]?.rank || 0) - (VARIANTS[a.variant]?.rank || 0);
    if (vDiff !== 0) return vDiff;
    const rDiff = rarityRank[getItemById(b.itemId).rarity] - rarityRank[getItemById(a.itemId).rarity];
    if (rDiff !== 0) return rDiff;
    return a.serial - b.serial;
  });

  slotPickerListEl.innerHTML = '';
  if (sortedInstances.length === 0) {
    slotPickerListEl.innerHTML = `
      <div class="picker-empty">
        <div>还没有收集到手办哦！<br/>快去开几个盲盒再回来布置展示柜吧 ✨</div>
        <button class="btn-primary" id="btn-go-unbox-from-shelf">🎁 去开盲盒</button>
      </div>
    `;
    const goBtn = document.getElementById('btn-go-unbox-from-shelf');
    if (goBtn) goBtn.addEventListener('click', () => startNewBox());
  } else {
    sortedInstances.forEach((inst) => {
      const item = getItemById(inst.itemId);
      const rarity = RARITIES[item.rarity];
      const variant = VARIANTS[inst.variant] || VARIANTS.standard;
      const series = getSeriesById(item.series);
      const isHere = curUid === inst.uid;
      const row = document.createElement('div');
      row.className = `picker-row ${isHere ? 'current' : ''}`;
      row.innerHTML = `
        <div class="picker-row-left">
          <div class="picker-row-name">${item.name} <span class="serial-tag small">${formatSerial(inst.serial)}</span></div>
          <div class="picker-row-meta">${series.icon} ${series.name} · ${rarity.label}</div>
        </div>
        <span class="variant-pill small" style="background:${variant.badgeBg};color:${variant.textColor}">
          ${isHere ? '已摆在此' : `${variant.icon ? variant.icon + ' ' : ''}${variant.short}`}
        </span>
      `;
      row.addEventListener('click', () => {
        placeItemOnSlot(slotIndex, inst.uid);
      });
      slotPickerListEl.appendChild(row);
    });
  }

  slotDrawerEl.classList.remove('hidden');
}

function closeSlotDrawer() {
  selectedSlotIdx = -1;
  displayShelf.setSelectedSlot(-1);
  slotDrawerEl.classList.add('hidden');
}

function placeItemOnSlot(slotIndex, instanceUid) {
  saveData.shelves[currentCabinetIdx][slotIndex] = instanceUid;
  persistSave(saveData);
  const inst = getInstanceByUid(instanceUid);
  displayShelf.setSlotItem(slotIndex, inst, true);
  audio.playBounce();
  if (inst) {
    const rarity = RARITIES[getItemById(inst.itemId).rarity];
    const hex = inst.variant === 'chrome_gold' ? 0xfde047 : inst.variant === 'glow' ? 0x34d399 : rarity.hex;
    effects.spawnImpactBurst(displayShelf.getSlotWorldPosition(slotIndex), hex, 14, false);
  }
  openSlotDrawer(slotIndex);
}

function autoFillCurrentCabinet() {
  const rarityRank = { mythic: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
  const sorted = [...saveData.instances].sort((a, b) => {
    const vDiff = (VARIANTS[b.variant]?.rank || 0) - (VARIANTS[a.variant]?.rank || 0);
    if (vDiff !== 0) return vDiff;
    return rarityRank[getItemById(b.itemId).rarity] - rarityRank[getItemById(a.itemId).rarity];
  });
  if (sorted.length === 0) {
    spawnFloatingText('先去开几个盲盒吧！', window.innerWidth / 2, window.innerHeight * 0.45, '#fbbf24');
    return;
  }

  // Prioritize unplaced instances first
  const placedUids = new Set(saveData.shelves.flat().filter(Boolean));
  const candidates = sorted.filter((i) => !placedUids.has(i.uid));

  const layout = saveData.shelves[currentCabinetIdx];
  let idx = 0;
  let placedCount = 0;
  for (let s = 0; s < SLOTS_PER_CABINET; s++) {
    if (!layout[s] && idx < candidates.length) {
      const inst = candidates[idx++];
      layout[s] = inst.uid;
      displayShelf.setSlotItem(s, inst, true);
      placedCount++;
    }
  }
  if (placedCount > 0) {
    persistSave(saveData);
    audio.playExplode('rare');
    spawnFloatingText(`✨ 已自动上架 ${placedCount} 款手办！`, window.innerWidth / 2, window.innerHeight * 0.35, '#00f5d4');
    if (selectedSlotIdx >= 0) openSlotDrawer(selectedSlotIdx);
  } else {
    spawnFloatingText('没有更多未上架的手办啦！', window.innerWidth / 2, window.innerHeight * 0.35, '#fbbf24');
  }
}

// ========================
// Pointer: Smash Click, Swipe Slash & 360° Poke
// ========================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

let isPointerDown = false;
let pointerDownPos = { x: 0, y: 0 };
let lastSlashTime = 0;
let didSlashDuringDrag = false;

function getRayHit(clientX, clientY, targetObj) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  return raycaster.intersectObject(targetObj, true);
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  isPointerDown = true;
  didSlashDuringDrag = false;
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointermove', (e) => {
  // Hover highlight on 3D shelf slots
  if (gameState === 'SHELF') {
    if (!isPointerDown) {
      const hitsArr = getRayHit(e.clientX, e.clientY, displayShelf.group);
      const slotHit = hitsArr.find((h) => h.object.userData.slotIndex !== undefined);
      displayShelf.setHoveredSlot(slotHit ? slotHit.object.userData.slotIndex : -1);
    }
    return;
  }

  if (!isPointerDown || gameState !== 'BOX_READY' || !blindBox.hitCollider) return;

  const dx = e.clientX - pointerDownPos.x;
  const dy = e.clientY - pointerDownPos.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 14) {
    const color = pendingItem
      ? (willFakeout ? RARITIES.epic.color : RARITIES[pendingItem.rarity].color)
      : '#38bdf8';
    slashPoints.push({ x: e.clientX, y: e.clientY, life: 1.0, color });

    const now = performance.now();
    if (now - lastSlashTime > 170) {
      const hitsArr = getRayHit(e.clientX, e.clientY, blindBox.hitCollider);
      if (hitsArr.length > 0) {
        lastSlashTime = now;
        didSlashDuringDrag = true;
        hitBox(hitsArr[0].point, e.clientX, e.clientY, true);
      }
    }
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!isPointerDown) return;
  isPointerDown = false;

  const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);

  if (gameState === 'BOX_READY' && !didSlashDuringDrag && moveDist < 22) {
    // Direct smash click!
    const hitsArr = blindBox.hitCollider ? getRayHit(e.clientX, e.clientY, blindBox.hitCollider) : [];
    const hitPt = hitsArr.length > 0 ? hitsArr[0].point : new THREE.Vector3(0, 1.05, 0.75);
    hitBox(hitPt, e.clientX, e.clientY, false);
  } else if (gameState === 'INSPECT' && activeToy && moveDist < 8) {
    // Poke-to-bounce in 360° inspect mode!
    const hitsArr = getRayHit(e.clientX, e.clientY, activeToy);
    if (hitsArr.length > 0) {
      audio.playPoke();
      toyScaleSpring.set(1.22, 0.78, 1.22);
      effects.spawnImpactBurst(hitsArr[0].point, 0xffffff, 8, false);
    }
  } else if (gameState === 'SHELF' && moveDist < 10) {
    // Click a cubby slot on the 3D display shelf
    const hitsArr = getRayHit(e.clientX, e.clientY, displayShelf.group);
    const slotHit = hitsArr.find((h) => h.object.userData.slotIndex !== undefined);
    if (slotHit) {
      const sIdx = slotHit.object.userData.slotIndex;
      audio.playClick(680);
      displayShelf.pokeSlot(sIdx);
      openSlotDrawer(sIdx);
    }
  }
});

// Keyboard shortcuts: Space to smash or open next box
window.addEventListener('keydown', (e) => {
  if (!modalEl.classList.contains('hidden')) {
    if (e.key === 'Escape') modalEl.classList.add('hidden');
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (gameState === 'BOX_READY') {
      hitBox(
        new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.0, 0.7),
        window.innerWidth * 0.5 + (Math.random() - 0.5) * 90,
        window.innerHeight * 0.44 + (Math.random() - 0.5) * 50,
        false
      );
    } else if (gameState === 'INSPECT') {
      audio.playClick(720);
      startNewBox();
    }
  }
});

// ========================
// Buttons & Collection Gallery Modal
// ========================
btnNextBox.addEventListener('click', () => {
  audio.playClick(720);
  startNewBox();
});

btnPutOnShelf.addEventListener('click', () => {
  if (!inspectingInstance || !inspectingInstance.uid) return;
  audio.playClick(740);
  // Find first empty slot across cabinets, or fallback to slot 0 of current cabinet
  let targetCab = currentCabinetIdx;
  let targetSlot = saveData.shelves[targetCab].indexOf(null);
  if (targetSlot === -1) {
    for (let c = 0; c < CABINET_COUNT; c++) {
      const idx = saveData.shelves[c].indexOf(null);
      if (idx !== -1) {
        targetCab = c;
        targetSlot = idx;
        break;
      }
    }
  }
  currentCabinetIdx = targetCab;
  if (targetSlot !== -1) {
    saveData.shelves[currentCabinetIdx][targetSlot] = inspectingInstance.uid;
    persistSave(saveData);
    enterShelfMode(targetSlot);
    displayShelf.setSlotItem(targetSlot, inspectingInstance, true);
    audio.playBounce();
  } else {
    enterShelfMode(0);
    spawnFloatingText('展柜已满，点击任意格位即可替换！', window.innerWidth / 2, window.innerHeight * 0.28, '#fbbf24');
  }
});

btnShelfMode.addEventListener('click', () => {
  audio.playClick(680);
  if (gameState === 'SHELF') {
    startNewBox();
  } else {
    enterShelfMode();
  }
});

[btnCab0, btnCab1].forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    if (currentCabinetIdx === idx) return;
    audio.playClick(640);
    currentCabinetIdx = idx;
    btnCab0.classList.toggle('active', idx === 0);
    btnCab1.classList.toggle('active', idx === 1);
    displayShelf.loadLayout(resolveCabinetLayout(currentCabinetIdx));
    closeSlotDrawer();
  });
});

btnShelfAutofill.addEventListener('click', () => {
  autoFillCurrentCabinet();
});

btnShelfResetCam.addEventListener('click', () => {
  audio.playClick(600);
  controls.target.copy(SHELF_CAM_TARGET);
  camTargetPos.copy(SHELF_CAM_POS);
  camLerpActive = true;
});

btnShelfClear.addEventListener('click', () => {
  audio.playClick(480);
  saveData.shelves[currentCabinetIdx] = Array(SLOTS_PER_CABINET).fill(null);
  persistSave(saveData);
  displayShelf.loadLayout(resolveCabinetLayout(currentCabinetIdx));
  if (selectedSlotIdx >= 0) openSlotDrawer(selectedSlotIdx);
});

btnCloseSlotDrawer.addEventListener('click', () => {
  audio.playClick(520);
  closeSlotDrawer();
});

btnSlotInspect.addEventListener('click', () => {
  if (selectedSlotIdx < 0) return;
  const uid = saveData.shelves[currentCabinetIdx][selectedSlotIdx];
  const inst = getInstanceByUid(uid);
  if (!inst) return;
  audio.playClick(740);
  presentToyInInspectMode(inst, false, false);
});

btnSlotPoke.addEventListener('click', () => {
  if (selectedSlotIdx < 0) return;
  audio.playPoke();
  displayShelf.pokeSlot(selectedSlotIdx);
  effects.spawnImpactBurst(displayShelf.getSlotWorldPosition(selectedSlotIdx), 0xffffff, 10, false);
});

btnSlotRemove.addEventListener('click', () => {
  if (selectedSlotIdx < 0) return;
  audio.playClick(500);
  placeItemOnSlot(selectedSlotIdx, null);
});

btnAutoRotate.addEventListener('click', () => {
  audio.playClick(580);
  controls.autoRotate = !controls.autoRotate;
  btnAutoRotate.classList.toggle('active', controls.autoRotate);
});

btnMute.addEventListener('click', () => {
  const nextMuted = !audio.muted;
  audio.setMuted(nextMuted);
  btnMute.textContent = nextMuted ? '🔇' : '🔊';
  if (!nextMuted) audio.playClick(640);
});

function renderGalleryModal() {
  const uniqueCount = Object.keys(saveData.owned).length;
  modalProgressTextEl.textContent = `${uniqueCount} / ${ITEMS.length}`;
  modalTotalOpensEl.textContent = String(saveData.totalOpens);

  // Tabs
  modalTabsEl.innerHTML = '';
  const tabList = [{ id: 'all', label: `全部 (${uniqueCount}/${ITEMS.length})` }].concat(
    SERIES.map((s) => {
      const sItems = ITEMS.filter((it) => it.series === s.id);
      const ownedInS = sItems.filter((it) => saveData.owned[it.id]).length;
      return { id: s.id, label: `${s.icon} ${s.name} (${ownedInS}/${sItems.length})` };
    })
  );

  tabList.forEach((t) => {
    const b = document.createElement('button');
    b.className = `modal-tab ${activeGalleryFilter === t.id ? 'active' : ''}`;
    b.textContent = t.label;
    b.addEventListener('click', () => {
      audio.playClick(600);
      activeGalleryFilter = t.id;
      renderGalleryModal();
    });
    modalTabsEl.appendChild(b);
  });

  // Grid
  galleryGridEl.innerHTML = '';
  const list = activeGalleryFilter === 'all' ? ITEMS : ITEMS.filter((it) => it.series === activeGalleryFilter);

  list.forEach((item) => {
    const count = saveData.owned[item.id] || 0;
    const unlocked = count > 0;
    const rarity = RARITIES[item.rarity];
    const series = getSeriesById(item.series);

    const card = document.createElement('div');
    card.className = `gallery-item ${unlocked ? 'unlocked' : 'locked'}`;
    card.style.setProperty('--item-color', rarity.color);

    const badgeBg =
      rarity.id === 'mythic'
        ? 'linear-gradient(90deg, #ff2e93, #fbbf24, #00f5d4)'
        : rarity.color;

    const ownedVariants = new Set(
      saveData.instances.filter((i) => i.itemId === item.id).map((i) => i.variant)
    );
    const dotsHtml = Object.values(VARIANTS)
      .map((v) => {
        const has = ownedVariants.has(v.id);
        const style = has ? `style="background:${v.badgeBg};color:${v.textColor}"` : '';
        return `<span class="v-dot ${has ? 'owned' : ''}" ${style} title="${v.label}">${v.short}</span>`;
      })
      .join('');

    card.innerHTML = `
      <div class="g-top">
        <span class="g-rarity" style="background:${badgeBg}">${rarity.label}</span>
        <span class="g-count">${unlocked ? `×${count}` : '未解锁'}</span>
      </div>
      <div class="g-name">${unlocked ? item.name : '???'}</div>
      <div class="g-series">${series.icon} ${series.name}</div>
      ${unlocked ? `<div class="g-variant-dots">${dotsHtml}</div>` : ''}
      <div class="g-inspect-cta">${unlocked ? '🔍 点击 360° 把玩 →' : '开箱解锁'}</div>
    `;

    if (unlocked) {
      card.addEventListener('click', () => {
        audio.playClick(760);
        modalEl.classList.add('hidden');
        presentToyInInspectMode(item, false, false);
      });
    }
    galleryGridEl.appendChild(card);
  });
}

btnCollection.addEventListener('click', () => {
  audio.playClick(650);
  renderGalleryModal();
  modalEl.classList.remove('hidden');
});

btnCloseModal.addEventListener('click', () => {
  audio.playClick(520);
  modalEl.classList.add('hidden');
});

modalEl.addEventListener('click', (e) => {
  if (e.target === modalEl) {
    modalEl.classList.add('hidden');
  }
});

btnResetSave.addEventListener('click', () => {
  if (!confirm('确定要清空所有已收集的盲盒图鉴进度吗？')) return;
  saveData.owned = {};
  saveData.instances = [];
  saveData.serialCounters = {};
  saveData.totalOpens = 0;
  saveData.pity = 0;
  saveData.shelves = createEmptyShelves();
  persistSave(saveData);
  displayShelf.loadLayout(resolveCabinetLayout(currentCabinetIdx));
  updateStatsUI();
  renderGalleryModal();
});

// ========================
// Resize Handling
// ========================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  resizeSlashCanvas();
});

// ========================
// Main Render Loop
// ========================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  // Hitstop freeze frame for juicy impact!
  if (hitstopTimer > 0) {
    hitstopTimer -= rawDt;
    drawSlashTrail(rawDt);
    composer.render();
    return;
  }

  const dt = rawDt;

  // Fakeout countdown
  if (gameState === 'FAKEOUT') {
    fakeoutTimer -= dt;
    if (fakeoutTimer <= 0) {
      shatterAndReveal();
    }
  }

  // Update blind box, display shelf, hammer, particles
  blindBox.update(dt, elapsed, gameState === 'FAKEOUT');
  displayShelf.update(dt, elapsed);
  hammer.update(dt);
  effects.update(dt);
  drawSlashTrail(dt);

  // Update active 3D toy in 360° Inspect Mode
  if (activeToy) {
    // Launch gravity & turntable landing bounce
    if (toyDropY > 0 || toyDropVel !== 0) {
      toyDropVel -= 22 * dt;
      toyDropY += toyDropVel * dt;
      if (toyDropY <= 0) {
        toyDropY = 0;
        if (Math.abs(toyDropVel) > 1.8) {
          toyDropVel = -toyDropVel * 0.36;
          toyScaleSpring.set(1.24, 0.76, 1.24);
          audio.playBounce();
        } else {
          toyDropVel = 0;
        }
      }
    }

    if (toyPopSpin > 0.01) {
      const step = toyPopSpin * Math.min(1, dt * 6.5);
      activeToy.rotation.y += step;
      toyPopSpin -= step;
    }

    // Spring squash & stretch
    const k = 150;
    const damp = 13;
    toyScaleVel.x += ((1 - toyScaleSpring.x) * k - toyScaleVel.x * damp) * dt;
    toyScaleVel.y += ((1 - toyScaleSpring.y) * k - toyScaleVel.y * damp) * dt;
    toyScaleVel.z += ((1 - toyScaleSpring.z) * k - toyScaleVel.z * damp) * dt;
    toyScaleSpring.addScaledVector(toyScaleVel, dt);
    activeToy.scale.copy(toyScaleSpring);

    const idleFloat = toyDropY === 0 ? Math.sin(elapsed * 2.2) * 0.035 : 0;
    activeToy.position.y = 0.16 + toyDropY + idleFloat;

    if (typeof activeToy.userData.animate === 'function') {
      activeToy.userData.animate(elapsed, dt);
    }

    inspectHalo.rotation.z = elapsed * 0.45;
  }

  // Smooth camera transition
  if (camLerpActive) {
    camera.position.lerp(camTargetPos, Math.min(1, dt * 6.5));
    if (camera.position.distanceTo(camTargetPos) < 0.06) {
      camLerpActive = false;
    }
  }

  if (controls.enabled) {
    controls.update();
  } else {
    camera.lookAt(0, 1.05, 0);
  }

  // Camera shake
  if (camShake > 0.002) {
    camera.position.x += (Math.random() - 0.5) * camShake;
    camera.position.y += (Math.random() - 0.5) * camShake;
    camShake = Math.max(0, camShake - dt * 1.45);
  }

  composer.render();
}

// Init
updateStatsUI();
renderSeriesNav();
startNewBox();
animate();
