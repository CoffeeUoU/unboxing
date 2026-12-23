import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RARITIES, getItemById } from './catalog.js';
import { createItemModel } from './models.js';

export const SHELF_COLS = 4;
export const SHELF_ROWS = 3;
export const SLOTS_PER_CABINET = SHELF_COLS * SHELF_ROWS; // 12 slots per cabinet
export const CABINET_COUNT = 2; // 24 slots total

export const LED_THEMES = [
  { id: 'warm', name: '暖白展厅', stripHex: 0xfff3d6, accentHex: 0xfbbf24, bg: '#18141f' },
  { id: 'cyber', name: '赛博霓虹', stripHex: 0x00f5d4, accentHex: 0xff006e, bg: '#101324' },
  { id: 'dream', name: '樱花粉紫', stripHex: 0xff8fab, accentHex: 0xc084fc, bg: '#1f1222' },
  { id: 'ocean', name: '冰蓝深海', stripHex: 0x38bdf8, accentHex: 0x22d3ee, bg: '#0c1826' },
];

export class DisplayShelf {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.slots = []; // { index, pos, padRing, padMat, hitMesh, toyGroup, itemId, bounceVel, scaleY }
    this.ledStripMats = [];
    this.ledLights = [];
    this.selectedSlotIndex = -1;
    this.hoveredSlotIndex = -1;
    this.currentTheme = LED_THEMES[0];

    this._buildCabinet();
  }

  _buildCabinet() {
    const colSpacing = 1.65;
    const rowSpacing = 1.65;
    const width = colSpacing * SHELF_COLS + 0.7; // ~7.3
    const height = rowSpacing * SHELF_ROWS + 0.55; // ~5.5
    const depth = 1.65;

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e1d2b,
      roughness: 0.35,
      metalness: 0.55,
      clearcoat: 0.4,
    });

    const backWallMat = new THREE.MeshStandardMaterial({
      color: 0x151422,
      roughness: 0.75,
      metalness: 0.15,
    });

    const acrylicShelfMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.55,
      transparent: true,
      opacity: 0.38,
      clearcoat: 1.0,
    });

    const acrylicSideMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.1,
      metalness: 0.05,
      transmission: 0.72,
      transparent: true,
      opacity: 0.2,
      clearcoat: 1.0,
    });

    // Base plinth
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(width + 0.24, 0.28, depth + 0.22, 3, 0.05), frameMat);
    plinth.position.set(0, 0.14, 0);
    plinth.receiveShadow = true;
    this.group.add(plinth);

    // Top crown cap
    const topCap = new THREE.Mesh(new RoundedBoxGeometry(width + 0.24, 0.22, depth + 0.22, 3, 0.05), frameMat);
    topCap.position.set(0, height + 0.25, 0);
    this.group.add(topCap);

    // Back panel
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(width, height + 0.1, 0.12), backWallMat);
    backPanel.position.set(0, height / 2 + 0.22, -depth / 2 + 0.04);
    backPanel.receiveShadow = true;
    this.group.add(backPanel);

    // Subtle vertical divider ribs on back wall for gallery look
    for (let c = 1; c < SHELF_COLS; c++) {
      const x = -width / 2 + 0.35 + c * colSpacing;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.04, height, 0.08), frameMat);
      rib.position.set(x, height / 2 + 0.22, -depth / 2 + 0.1);
      this.group.add(rib);
    }

    // 4 sleek vertical corner pillars
    const pillarGeo = new THREE.BoxGeometry(0.14, height + 0.14, 0.14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(pillarGeo, frameMat);
        p.position.set(sx * (width / 2 + 0.02), height / 2 + 0.22, sz * (depth / 2));
        this.group.add(p);
      }
    }

    // Clear acrylic left & right walls
    const sideGeo = new THREE.BoxGeometry(0.05, height, depth - 0.1);
    const leftGlass = new THREE.Mesh(sideGeo, acrylicSideMat);
    leftGlass.position.set(-width / 2, height / 2 + 0.22, 0);
    this.group.add(leftGlass);
    const rightGlass = new THREE.Mesh(sideGeo, acrylicSideMat);
    rightGlass.position.set(width / 2, height / 2 + 0.22, 0);
    this.group.add(rightGlass);

    // Shelves + LED strips + 12 interactive slots (row 0 = top, row 2 = bottom)
    for (let r = 0; r < SHELF_ROWS; r++) {
      const shelfY = 0.28 + (SHELF_ROWS - 1 - r) * rowSpacing;

      // Acrylic shelf board (skip lowest since plinth serves as bottom)
      if (r < SHELF_ROWS - 1) {
        const board = new THREE.Mesh(new RoundedBoxGeometry(width - 0.08, 0.08, depth - 0.08, 2, 0.02), acrylicShelfMat);
        board.position.set(0, shelfY - 0.04, 0);
        board.receiveShadow = true;
        this.group.add(board);

        // Front metallic trim on each shelf
        const trim = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.055, 0.06), frameMat);
        trim.position.set(0, shelfY - 0.04, depth / 2 - 0.04);
        this.group.add(trim);
      }

      // LED light strip mounted along ceiling of each row
      const ledY = shelfY + rowSpacing - 0.12;
      const stripMat = new THREE.MeshStandardMaterial({
        color: this.currentTheme.stripHex,
        emissive: this.currentTheme.stripHex,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      this.ledStripMats.push(stripMat);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.35, 0.045, 0.06), stripMat);
      strip.position.set(0, ledY, depth / 2 - 0.22);
      this.group.add(strip);

      // Soft point light per shelf row so toys gleam nicely
      const rowLight = new THREE.PointLight(this.currentTheme.stripHex, 1.8, 7.5);
      rowLight.position.set(0, ledY - 0.18, 0.45);
      this.group.add(rowLight);
      this.ledLights.push(rowLight);

      // 4 Slots across this row
      for (let c = 0; c < SHELF_COLS; c++) {
        const index = r * SHELF_COLS + c;
        const x = (c - (SHELF_COLS - 1) / 2) * colSpacing;
        const z = 0.04;

        // Mini circular showcase pad
        const padBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.62, 0.06, 28),
          new THREE.MeshPhysicalMaterial({ color: 0x262538, roughness: 0.25, metalness: 0.5, clearcoat: 0.7 })
        );
        padBase.position.set(x, shelfY + 0.03, z);
        padBase.receiveShadow = true;
        this.group.add(padBase);

        const padMat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.45,
          roughness: 0.2,
        });
        const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 10, 32), padMat);
        padRing.rotation.x = Math.PI / 2;
        padRing.position.set(x, shelfY + 0.065, z);
        this.group.add(padRing);

        // Raycast hitbox covering the entire cubby space
        const hitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(colSpacing * 0.86, rowSpacing * 0.82, depth * 0.8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(x, shelfY + rowSpacing * 0.44, z);
        hitMesh.userData.slotIndex = index;
        this.group.add(hitMesh);

        this.slots.push({
          index,
          pos: new THREE.Vector3(x, shelfY + 0.06, z),
          padRing,
          padMat,
          hitMesh,
          toyGroup: null,
          slotKey: null,
          itemId: null,
          variant: 'standard',
          scaleSpring: new THREE.Vector3(1, 1, 1),
          scaleVel: new THREE.Vector3(0, 0, 0),
          dropY: 0,
          dropVel: 0,
        });
      }
    }
  }

  setTheme(themeId) {
    const found = LED_THEMES.find((t) => t.id === themeId) || LED_THEMES[0];
    this.currentTheme = found;
    this.ledStripMats.forEach((m) => {
      m.color.setHex(found.stripHex);
      m.emissive.setHex(found.stripHex);
    });
    this.ledLights.forEach((l) => l.color.setHex(found.stripHex));
    return found;
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  getHitMeshes() {
    return this.slots.map((s) => s.hitMesh);
  }

  loadLayout(slotEntries) {
    for (let i = 0; i < this.slots.length; i++) {
      const entry = slotEntries[i] || null;
      const key = entry ? `${entry.uid || entry.itemId}:${entry.variant || 'standard'}` : null;
      if (this.slots[i].slotKey !== key) {
        this.setSlotItem(i, entry, false);
      }
    }
  }

  setSlotItem(slotIndex, entry, animateDrop = true) {
    const slot = this.slots[slotIndex];
    if (!slot) return;

    if (slot.toyGroup) {
      this.group.remove(slot.toyGroup);
      slot.toyGroup = null;
    }

    if (!entry) {
      slot.slotKey = null;
      slot.itemId = null;
      slot.variant = 'standard';
      slot.padMat.color.setHex(0x64748b);
      slot.padMat.emissive.setHex(0x38bdf8);
      slot.padMat.emissiveIntensity = 0.35;
      return;
    }

    const itemId = typeof entry === 'string' ? entry : entry.itemId;
    const variant = typeof entry === 'string' ? 'standard' : (entry.variant || 'standard');
    const key = `${(typeof entry === 'object' && entry.uid) || itemId}:${variant}`;

    slot.slotKey = key;
    slot.itemId = itemId;
    slot.variant = variant;

    const item = getItemById(itemId);
    const rarity = RARITIES[item.rarity];

    const toy = createItemModel(itemId, variant);
    // Fit comfortably inside the shelf cubby (~1.05 height)
    const shelfScale = 0.64;
    const holder = new THREE.Group();
    toy.scale.setScalar(shelfScale);
    holder.add(toy);
    holder.userData.animate = toy.userData.animate;
    holder.position.copy(slot.pos);
    this.group.add(holder);

    slot.toyGroup = holder;
    const ringHex = variant === 'chrome_gold' ? 0xfde047 : variant === 'glow' ? 0x34d399 : rarity.hex;
    slot.padMat.color.setHex(ringHex);
    slot.padMat.emissive.setHex(ringHex);
    slot.padMat.emissiveIntensity = variant !== 'standard' ? 1.5 : 1.2;

    if (animateDrop) {
      slot.dropY = 0.65;
      slot.dropVel = 0;
      slot.scaleSpring.set(0.75, 1.32, 0.75);
      slot.scaleVel.set(0, 0, 0);
    } else {
      slot.dropY = 0;
      slot.dropVel = 0;
      slot.scaleSpring.set(1, 1, 1);
    }
  }

  pokeSlot(slotIndex) {
    const slot = this.slots[slotIndex];
    if (!slot || !slot.toyGroup) return;
    slot.scaleSpring.set(1.24, 0.76, 1.24);
  }

  setSelectedSlot(index) {
    this.selectedSlotIndex = index;
  }

  setHoveredSlot(index) {
    this.hoveredSlotIndex = index;
  }

  getSlotWorldPosition(index) {
    const slot = this.slots[index];
    if (!slot) return new THREE.Vector3(0, 2.5, 0);
    return slot.pos.clone().add(new THREE.Vector3(0, 0.55, 0));
  }

  update(dt, elapsed) {
    if (!this.group.visible) return;

    for (const slot of this.slots) {
      const isSelected = slot.index === this.selectedSlotIndex;
      const isHovered = slot.index === this.hoveredSlotIndex;

      // Pad ring highlight feedback
      if (isSelected) {
        slot.padMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 8) * 0.45;
        slot.padRing.scale.setScalar(1.06);
      } else if (isHovered) {
        slot.padMat.emissiveIntensity = slot.itemId ? 1.75 : 1.2;
        slot.padRing.scale.setScalar(1.04);
      } else {
        slot.padMat.emissiveIntensity = slot.itemId ? 1.15 : 0.28 + Math.sin(elapsed * 2 + slot.index) * 0.08;
        slot.padRing.scale.setScalar(1.0);
      }

      if (!slot.toyGroup) continue;

      // Drop bounce physics
      if (slot.dropY > 0 || slot.dropVel !== 0) {
        slot.dropVel -= 18 * dt;
        slot.dropY += slot.dropVel * dt;
        if (slot.dropY <= 0) {
          slot.dropY = 0;
          if (Math.abs(slot.dropVel) > 1.4) {
            slot.dropVel = -slot.dropVel * 0.34;
            slot.scaleSpring.set(1.22, 0.78, 1.22);
          } else {
            slot.dropVel = 0;
          }
        }
      }

      // Spring squash/stretch back to 1
      const k = 150;
      const damp = 13;
      slot.scaleVel.x += ((1 - slot.scaleSpring.x) * k - slot.scaleVel.x * damp) * dt;
      slot.scaleVel.y += ((1 - slot.scaleSpring.y) * k - slot.scaleVel.y * damp) * dt;
      slot.scaleVel.z += ((1 - slot.scaleSpring.z) * k - slot.scaleVel.z * damp) * dt;
      slot.scaleSpring.addScaledVector(slot.scaleVel, dt);
      slot.toyGroup.scale.copy(slot.scaleSpring);

      slot.toyGroup.position.set(slot.pos.x, slot.pos.y + slot.dropY, slot.pos.z);

      // Subtle slow turntable sway & individual toy animation
      slot.toyGroup.rotation.y = Math.sin(elapsed * 0.65 + slot.index * 0.7) * 0.32;
      if (typeof slot.toyGroup.userData.animate === 'function') {
        slot.toyGroup.userData.animate(elapsed + slot.index * 0.5, dt);
      }
    }
  }
}
