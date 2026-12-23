import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Shared material helpers for designer-toy glossy vinyl / metal / glass feel
function vinyl(color, roughness = 0.24, metalness = 0.05) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
  });
}

function metal(color, roughness = 0.18, metalness = 0.9) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.4,
    clearcoatRoughness: 0.1,
  });
}

function glow(color, intensity = 1.6) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.1,
  });
}

function glass(color, opacity = 0.42) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.65,
    transparent: true,
    opacity,
    ior: 1.45,
    thickness: 0.4,
    clearcoat: 1.0,
  });
}

function holo(color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.12,
    metalness: 0.85,
    iridescence: 1.0,
    iridescenceIOR: 1.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
}

function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Normalize model so its bottom sits at y = 0 and max dimension fits ~1.75
function finalizeToy(group, animFn = null, targetSize = 1.75) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  const scale = targetSize / maxDim;

  const wrapper = new THREE.Group();
  group.scale.setScalar(scale);
  group.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(group);
  wrapper.userData.animate = animFn;
  return wrapper;
}

// ========================
// SERIES 1: RETRO TECH
// ========================
function buildCassette() {
  const g = new THREE.Group();
  addMesh(g, new RoundedBoxGeometry(1.7, 1.08, 0.24, 4, 0.06), vinyl(0x2b2d42));
  addMesh(g, new RoundedBoxGeometry(1.5, 0.64, 0.255, 3, 0.03), vinyl(0xf8f3e6, 0.35), [0, 0.1, 0]);
  // Coral stripe
  addMesh(g, new THREE.BoxGeometry(1.5, 0.14, 0.262), vinyl(0xff4d6d), [0, 0.34, 0]);
  addMesh(g, new THREE.BoxGeometry(1.5, 0.07, 0.262), vinyl(0xffb703), [0, 0.22, 0]);
  // Window
  addMesh(g, new RoundedBoxGeometry(0.92, 0.3, 0.268, 2, 0.02), vinyl(0x161722), [0, 0.02, 0]);
  // Two spinning tape reels
  const reelL = addMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.28, 12), vinyl(0xffffff), [-0.28, 0.02, 0], [Math.PI / 2, 0, 0]);
  const reelR = addMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.28, 12), vinyl(0xffffff), [0.28, 0.02, 0], [Math.PI / 2, 0, 0]);
  // Spokes on reels
  for (const r of [reelL, reelR]) {
    addMesh(r, new THREE.BoxGeometry(0.18, 0.3, 0.04), vinyl(0xff4d6d));
    addMesh(r, new THREE.BoxGeometry(0.04, 0.3, 0.18), vinyl(0xff4d6d));
  }
  // Bottom trapezoid bump
  addMesh(g, new RoundedBoxGeometry(1.1, 0.22, 0.28, 2, 0.03), vinyl(0x3b3e57), [0, -0.43, 0]);
  return finalizeToy(g, (t) => {
    reelL.rotation.y = t * 2.4;
    reelR.rotation.y = t * 2.4;
  });
}

function buildFloppy() {
  const g = new THREE.Group();
  addMesh(g, new RoundedBoxGeometry(1.35, 1.4, 0.14, 3, 0.04), vinyl(0x3a86ff));
  // Metal shutter
  const shutter = addMesh(g, new RoundedBoxGeometry(0.62, 0.46, 0.165, 2, 0.02), metal(0xe2e8f0), [0.1, 0.46, 0]);
  addMesh(shutter, new THREE.BoxGeometry(0.16, 0.3, 0.175), vinyl(0x1e293b), [0.12, 0, 0]);
  // Label
  addMesh(g, new RoundedBoxGeometry(0.98, 0.72, 0.155, 2, 0.02), vinyl(0xfffbeb, 0.4), [0, -0.28, 0]);
  addMesh(g, new THREE.BoxGeometry(0.98, 0.12, 0.16), vinyl(0xff006e), [0, 0.01, 0]);
  addMesh(g, new THREE.BoxGeometry(0.75, 0.03, 0.16), vinyl(0x94a3b8), [0, -0.22, 0]);
  addMesh(g, new THREE.BoxGeometry(0.62, 0.03, 0.16), vinyl(0x94a3b8), [0, -0.36, 0]);
  return finalizeToy(g, (t) => {
    shutter.position.x = 0.1 + Math.sin(t * 2.2) * 0.05;
  });
}

function buildGameboy() {
  const g = new THREE.Group();
  // Shell
  addMesh(g, new RoundedBoxGeometry(1.05, 1.62, 0.3, 4, 0.09), vinyl(0xeae6d7));
  // Screen bezel
  addMesh(g, new RoundedBoxGeometry(0.86, 0.68, 0.05, 3, 0.04), vinyl(0x5c6070), [0, 0.34, 0.14]);
  // Glowing green LCD
  const screen = addMesh(g, new THREE.BoxGeometry(0.64, 0.5, 0.04), glow(0x8be252, 0.9), [0, 0.34, 0.155]);
  // Tiny pixel heart / sprite on screen
  const sprite = addMesh(g, new THREE.BoxGeometry(0.14, 0.14, 0.02), vinyl(0x1e3a1e), [0, 0.34, 0.18]);
  // Power LED
  addMesh(g, new THREE.SphereGeometry(0.03, 10, 10), glow(0xff2a55, 2.2), [-0.36, 0.42, 0.17]);
  // D-pad
  addMesh(g, new RoundedBoxGeometry(0.28, 0.09, 0.08, 2, 0.02), vinyl(0x22222b), [-0.26, -0.26, 0.16]);
  addMesh(g, new RoundedBoxGeometry(0.09, 0.28, 0.08, 2, 0.02), vinyl(0x22222b), [-0.26, -0.26, 0.16]);
  // A/B buttons
  addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16), vinyl(0xc9184a), [0.28, -0.2, 0.16], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16), vinyl(0xc9184a), [0.1, -0.32, 0.16], [Math.PI / 2, 0, 0]);
  // Start / select
  addMesh(g, new RoundedBoxGeometry(0.14, 0.04, 0.05, 2, 0.01), vinyl(0x6c757d), [-0.08, -0.58, 0.16], [0, 0, 0.35]);
  addMesh(g, new RoundedBoxGeometry(0.14, 0.04, 0.05, 2, 0.01), vinyl(0x6c757d), [0.1, -0.58, 0.16], [0, 0, 0.35]);
  return finalizeToy(g, (t) => {
    sprite.position.x = Math.sin(t * 3.5) * 0.15;
    sprite.position.y = 0.34 + Math.abs(Math.sin(t * 7)) * 0.09;
    screen.material.emissiveIntensity = 0.8 + Math.sin(t * 4) * 0.15;
  });
}

function buildArcade() {
  const g = new THREE.Group();
  // Base deck
  addMesh(g, new RoundedBoxGeometry(1.5, 0.42, 1.05, 4, 0.08), vinyl(0x242038), [0, 0.21, 0]);
  addMesh(g, new RoundedBoxGeometry(1.38, 0.06, 0.92, 3, 0.02), vinyl(0x3a0ca3), [0, 0.43, 0]);
  // Neon trim
  addMesh(g, new THREE.BoxGeometry(1.52, 0.05, 1.07), glow(0x00f5d4, 1.4), [0, 0.32, 0]);
  // Joystick pivot
  const stickPivot = new THREE.Group();
  stickPivot.position.set(-0.36, 0.45, 0.05);
  addMesh(stickPivot, new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20), vinyl(0x111118), [0, 0.02, 0]);
  addMesh(stickPivot, new THREE.CylinderGeometry(0.04, 0.04, 0.42, 12), metal(0xe2e8f0), [0, 0.24, 0]);
  addMesh(stickPivot, new THREE.SphereGeometry(0.17, 20, 20), vinyl(0xff006e, 0.12), [0, 0.48, 0]);
  g.add(stickPivot);
  // 6 arcade buttons
  const btnColors = [0xffbe0b, 0xff006e, 0x3a86ff, 0x00f5d4, 0xfb5607, 0x8338ec];
  const btns = [];
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const b = addMesh(
      g,
      new THREE.CylinderGeometry(0.1, 0.11, 0.09, 18),
      vinyl(btnColors[i], 0.15),
      [0.08 + col * 0.23, 0.48, -0.14 + row * 0.26]
    );
    btns.push(b);
  }
  return finalizeToy(g, (t) => {
    stickPivot.rotation.z = Math.sin(t * 3.2) * 0.22;
    stickPivot.rotation.x = Math.cos(t * 2.4) * 0.18;
    btns.forEach((b, i) => {
      b.position.y = 0.48 - Math.max(0, Math.sin(t * 5 + i * 1.1)) * 0.03;
    });
  });
}

function buildCRT() {
  const g = new THREE.Group();
  // Retro TV cabinet
  addMesh(g, new RoundedBoxGeometry(1.42, 1.18, 1.05, 4, 0.12), vinyl(0xff9f1c));
  // Back tube bulge
  addMesh(g, new RoundedBoxGeometry(0.95, 0.8, 0.45, 3, 0.1), vinyl(0xe07a16), [0, 0, -0.55]);
  // Inner bezel
  addMesh(g, new RoundedBoxGeometry(0.98, 0.86, 0.08, 3, 0.06), vinyl(0x22223b), [-0.14, 0.02, 0.51]);
  // Rainbow color bars screen
  const barColors = [0xffffff, 0xffbe0b, 0x00f5d4, 0x2ec4b6, 0xff006e, 0x3a86ff];
  const bars = [];
  barColors.forEach((c, i) => {
    const b = addMesh(
      g,
      new THREE.BoxGeometry(0.135, 0.68, 0.04),
      glow(c, 1.15),
      [-0.475 + i * 0.135, 0.02, 0.54]
    );
    bars.push(b);
  });
  // Tuning dials
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), metal(0xf8fafc), [0.52, 0.26, 0.53], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), metal(0xf8fafc), [0.52, -0.02, 0.53], [Math.PI / 2, 0, 0]);
  // Rabbit ear antennas
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.03, 0.72, 8), metal(0xdbeafe), [-0.22, 0.86, 0], [0, 0, 0.48]);
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.03, 0.72, 8), metal(0xdbeafe), [0.22, 0.86, 0], [0, 0, -0.48]);
  const tipL = addMesh(g, new THREE.SphereGeometry(0.06, 12, 12), glow(0xff006e, 2), [-0.4, 1.18, 0]);
  const tipR = addMesh(g, new THREE.SphereGeometry(0.06, 12, 12), glow(0x00f5d4, 2), [0.4, 1.18, 0]);
  // Little feet
  for (const x of [-0.48, 0.48]) {
    for (const z of [-0.34, 0.34]) {
      addMesh(g, new THREE.CylinderGeometry(0.07, 0.05, 0.14, 12), vinyl(0x22223b), [x, -0.64, z]);
    }
  }
  return finalizeToy(g, (t) => {
    bars.forEach((b, i) => {
      b.material.emissiveIntensity = 0.9 + Math.sin(t * 5 + i * 0.8) * 0.35;
    });
    tipL.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
    tipR.scale.setScalar(1 + Math.cos(t * 6) * 0.15);
  });
}

function buildGoldenBot() {
  const g = new THREE.Group();
  const goldMat = holo(0xffd166);
  // Robo-dog body
  addMesh(g, new RoundedBoxGeometry(0.95, 0.52, 0.56, 4, 0.12), goldMat, [0, 0.62, 0]);
  // Glowing neon heart core on chest
  const core = addMesh(g, new THREE.OctahedronGeometry(0.17, 0), glow(0xff006e, 2.4), [0.48, 0.64, 0]);
  // Head
  const head = new THREE.Group();
  head.position.set(0.45, 1.05, 0);
  addMesh(head, new RoundedBoxGeometry(0.56, 0.46, 0.52, 4, 0.1), goldMat);
  // Visor screen
  addMesh(head, new RoundedBoxGeometry(0.1, 0.22, 0.42, 2, 0.03), vinyl(0x111122), [0.26, 0.03, 0]);
  // Glowing cyan eyes
  addMesh(head, new THREE.SphereGeometry(0.055, 12, 12), glow(0x00f5d4, 2.5), [0.3, 0.05, -0.1]);
  addMesh(head, new THREE.SphereGeometry(0.055, 12, 12), glow(0x00f5d4, 2.5), [0.3, 0.05, 0.1]);
  // Floppy mecha ears
  addMesh(head, new RoundedBoxGeometry(0.14, 0.34, 0.12, 2, 0.04), holo(0xff2e93), [-0.04, 0.24, -0.28], [0.25, 0, 0]);
  addMesh(head, new RoundedBoxGeometry(0.14, 0.34, 0.12, 2, 0.04), holo(0xff2e93), [-0.04, 0.24, 0.28], [-0.25, 0, 0]);
  g.add(head);
  // 4 chunky legs
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.18, 0.18]) {
      addMesh(g, new RoundedBoxGeometry(0.2, 0.45, 0.2, 3, 0.06), goldMat, [x, 0.22, z]);
    }
  }
  // Wagging tail
  const tail = addMesh(g, new THREE.CylinderGeometry(0.04, 0.06, 0.38, 10), glow(0x00f5d4, 1.8), [-0.56, 0.88, 0], [0, 0, 0.6]);
  // Floating halo ring
  const halo = addMesh(g, new THREE.TorusGeometry(0.45, 0.035, 12, 32), glow(0xffbe0b, 2.0), [0.1, 1.52, 0], [Math.PI / 2, 0, 0]);
  return finalizeToy(g, (t) => {
    head.rotation.z = Math.sin(t * 2.5) * 0.08;
    tail.rotation.x = Math.sin(t * 9) * 0.35;
    core.rotation.y = t * 3;
    halo.position.y = 1.52 + Math.sin(t * 3) * 0.06;
    halo.rotation.z = t * 1.2;
  });
}

// ========================
// SERIES 2: DEEP SEA
// ========================
function buildPearl() {
  const g = new THREE.Group();
  const shellMat = vinyl(0xffb5c2, 0.22);
  // Bottom shell
  addMesh(g, new THREE.SphereGeometry(0.75, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), shellMat, [0, 0.45, 0], [0, 0, 0], [1, 0.55, 0.9]);
  // Top shell lid (hinged open)
  const lid = new THREE.Group();
  lid.position.set(0, 0.45, -0.58);
  addMesh(lid, new THREE.SphereGeometry(0.75, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat, [0, 0, 0.58], [0, 0, 0], [1, 0.55, 0.9]);
  lid.rotation.x = -0.78;
  g.add(lid);
  // Glowing luminous pearl
  const pearl = addMesh(g, new THREE.SphereGeometry(0.32, 24, 24), holo(0xffffff), [0, 0.56, 0.06]);
  return finalizeToy(g, (t) => {
    lid.rotation.x = -0.75 + Math.sin(t * 2.0) * 0.12;
    pearl.position.y = 0.56 + Math.sin(t * 3.0) * 0.04;
  });
}

function buildCoral() {
  const g = new THREE.Group();
  // Rock base
  addMesh(g, new THREE.DodecahedronGeometry(0.62, 1), vinyl(0x334155, 0.55), [0, 0.28, 0], [0, 0, 0], [1.2, 0.45, 1.1]);
  // Colorful coral branches
  const branches = [
    { c: 0xff5d8f, p: [0, 0.72, 0], r: [0, 0, 0], h: 0.9, rad: 0.12 },
    { c: 0xff87ab, p: [-0.28, 0.65, 0.15], r: [0.2, 0, 0.42], h: 0.75, rad: 0.1 },
    { c: 0x00f5d4, p: [0.3, 0.62, -0.1], r: [-0.15, 0, -0.45], h: 0.7, rad: 0.095 },
    { c: 0xffbe0b, p: [0.1, 0.55, 0.3], r: [0.45, 0, -0.15], h: 0.6, rad: 0.085 },
    { c: 0x9b5de5, p: [-0.15, 0.58, -0.28], r: [-0.42, 0, 0.2], h: 0.65, rad: 0.09 },
  ];
  const tips = [];
  branches.forEach((b) => {
    addMesh(g, new THREE.CapsuleGeometry(b.rad, b.h, 8, 16), vinyl(b.c, 0.25), b.p, b.r);
    const tip = addMesh(g, new THREE.SphereGeometry(b.rad * 0.75, 12, 12), glow(b.c, 1.4), [b.p[0] * 1.4, b.p[1] + b.h * 0.55, b.p[2] * 1.4]);
    tips.push(tip);
  });
  return finalizeToy(g, (t) => {
    tips.forEach((tip, i) => {
      tip.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.14);
    });
  });
}

function buildSubmarine() {
  const g = new THREE.Group();
  // Yellow capsule hull
  addMesh(g, new THREE.CapsuleGeometry(0.48, 0.78, 12, 24), vinyl(0xffbe0b, 0.18), [0, 0.55, 0], [0, 0, Math.PI / 2]);
  // Conning tower + periscope
  addMesh(g, new THREE.CylinderGeometry(0.22, 0.26, 0.4, 20), vinyl(0xffbe0b, 0.18), [0.05, 1.05, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.36, 12), metal(0xe2e8f0), [0.05, 1.38, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12), metal(0xe2e8f0), [0.14, 1.52, 0], [0, 0, Math.PI / 2]);
  // Portholes
  for (const x of [-0.25, 0.15, 0.48]) {
    addMesh(g, new THREE.TorusGeometry(0.13, 0.035, 10, 20), metal(0xd97706), [x, 0.58, 0.46]);
    addMesh(g, new THREE.CircleGeometry(0.11, 16), glow(0x38bdf8, 1.5), [x, 0.58, 0.47]);
    addMesh(g, new THREE.TorusGeometry(0.13, 0.035, 10, 20), metal(0xd97706), [x, 0.58, -0.46]);
    addMesh(g, new THREE.CircleGeometry(0.11, 16), glow(0x38bdf8, 1.5), [x, 0.58, -0.47], [0, Math.PI, 0]);
  }
  // Spinning rear propeller
  const prop = new THREE.Group();
  prop.position.set(-0.92, 0.55, 0);
  addMesh(prop, new THREE.SphereGeometry(0.1, 12, 12), metal(0xf97316));
  addMesh(prop, new THREE.BoxGeometry(0.05, 0.52, 0.12), metal(0xf97316));
  addMesh(prop, new THREE.BoxGeometry(0.05, 0.12, 0.52), metal(0xf97316));
  g.add(prop);
  return finalizeToy(g, (t) => {
    prop.rotation.x = t * 7.5;
  });
}

function buildJellyfish() {
  const g = new THREE.Group();
  // Translucent dome
  const dome = addMesh(g, new THREE.SphereGeometry(0.62, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), glass(0x00f5d4, 0.65), [0, 1.02, 0]);
  // Glowing inner core
  const core = addMesh(g, new THREE.SphereGeometry(0.32, 18, 18), glow(0xff006e, 2.0), [0, 1.04, 0]);
  // Frilly rim
  addMesh(g, new THREE.TorusGeometry(0.58, 0.07, 10, 28), glow(0x00f5d4, 1.4), [0, 0.88, 0], [Math.PI / 2, 0, 0]);
  // Hanging tentacles
  const tentacles = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const tx = Math.cos(angle) * 0.34;
    const tz = Math.sin(angle) * 0.34;
    const tent = addMesh(g, new THREE.CapsuleGeometry(0.045, 0.72, 6, 12), glow(i % 2 === 0 ? 0x00f5d4 : 0xc084fc, 1.5), [tx, 0.42, tz]);
    tentacles.push(tent);
  }
  return finalizeToy(g, (t) => {
    const pulse = 1 + Math.sin(t * 3.5) * 0.08;
    dome.scale.set(pulse, 1 / pulse, pulse);
    core.material.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.5;
    tentacles.forEach((tn, i) => {
      tn.rotation.z = Math.sin(t * 3.5 + i) * 0.16;
      tn.rotation.x = Math.cos(t * 3.0 + i) * 0.16;
    });
  });
}

function buildNautilus() {
  const g = new THREE.Group();
  // Fibonacci-like spiral shell built from progressive spheres/cylinders
  const brass = metal(0xf59e0b, 0.2, 0.88);
  const cream = vinyl(0xfef3c7, 0.25);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.44;
    const rad = 0.08 + i * 0.032;
    const dist = 0.05 + i * 0.042;
    addMesh(g, new THREE.SphereGeometry(rad, 16, 16), i % 2 === 0 ? brass : cream, [Math.cos(a) * dist, Math.sin(a) * dist + 0.7, 0]);
  }
  // Exposed spinning clockwork gear
  const gear = new THREE.Group();
  gear.position.set(0.05, 0.7, 0.36);
  addMesh(gear, new THREE.TorusGeometry(0.24, 0.05, 10, 20), metal(0x38bdf8, 0.15, 0.9));
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    addMesh(gear, new THREE.BoxGeometry(0.08, 0.12, 0.08), metal(0x38bdf8), [Math.cos(ang) * 0.28, Math.sin(ang) * 0.28, 0], [0, 0, ang]);
  }
  g.add(gear);
  return finalizeToy(g, (t) => {
    gear.rotation.z = -t * 2.2;
  });
}

function buildLeviathan() {
  const g = new THREE.Group();
  const bodyMat = holo(0x3b0764);
  // Chubby anglerfish designer toy body
  addMesh(g, new THREE.SphereGeometry(0.68, 24, 24), bodyMat, [0, 0.72, 0], [0, 0, 0], [1.15, 0.95, 0.92]);
  // Cute fierce golden crown on top
  const crown = addMesh(g, new THREE.CylinderGeometry(0.26, 0.2, 0.22, 6), metal(0xffbe0b, 0.12, 0.95), [0, 1.44, 0]);
  // Glowing lantern rod & star lure
  const rod = new THREE.Group();
  rod.position.set(0.35, 1.25, 0);
  addMesh(rod, new THREE.TorusGeometry(0.36, 0.03, 8, 20, Math.PI * 0.85), metal(0xffbe0b), [0.22, -0.05, 0], [0, 0, 0.25]);
  const lure = addMesh(rod, new THREE.OctahedronGeometry(0.16, 0), glow(0x00f5d4, 2.8), [0.56, 0.04, 0]);
  g.add(rod);
  // Big glowing eyes
  addMesh(g, new THREE.SphereGeometry(0.13, 16, 16), glow(0xffbe0b, 2.2), [0.52, 0.88, 0.34]);
  addMesh(g, new THREE.SphereGeometry(0.13, 16, 16), glow(0xffbe0b, 2.2), [0.52, 0.88, -0.34]);
  // Fins & tail
  const tail = addMesh(g, new THREE.ConeGeometry(0.36, 0.5, 4), holo(0xff006e), [-0.88, 0.72, 0], [0, 0, -Math.PI / 2]);
  return finalizeToy(g, (t) => {
    lure.rotation.y = t * 4;
    lure.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
    tail.rotation.y = Math.sin(t * 5) * 0.3;
    crown.position.y = 1.44 + Math.sin(t * 3) * 0.04;
  });
}

// ========================
// SERIES 3: COSMIC RELICS
// ========================
function buildMeteor() {
  const g = new THREE.Group();
  addMesh(g, new THREE.DodecahedronGeometry(0.68, 0), vinyl(0x334155, 0.65), [0, 0.65, 0]);
  const crystalPositions = [
    [0.15, 1.15, 0.1, 0.2, 0, -0.25, 0.55],
    [-0.32, 0.98, 0.22, 0.3, 0.4, 0.45, 0.48],
    [0.35, 0.85, -0.25, -0.35, 0, -0.5, 0.42],
    [-0.1, 1.05, -0.35, -0.45, 0, 0.15, 0.5],
  ];
  const crystals = [];
  crystalPositions.forEach(([x, y, z, rx, ry, rz, h], i) => {
    const c = addMesh(g, new THREE.ConeGeometry(0.16, h, 6), glow(i % 2 === 0 ? 0xa855f7 : 0x38bdf8, 1.7), [x, y, z], [rx, ry, rz]);
    crystals.push(c);
  });
  return finalizeToy(g, (t) => {
    crystals.forEach((c, i) => {
      c.material.emissiveIntensity = 1.4 + Math.sin(t * 4 + i) * 0.5;
    });
  });
}

function buildSatellite() {
  const g = new THREE.Group();
  // Gold foil body
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.32, 0.56, 8), metal(0xfbbf24, 0.22, 0.9), [0, 0.78, 0]);
  // Dish
  addMesh(g, new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), metal(0xe2e8f0), [0, 1.14, 0], [Math.PI, 0, 0]);
  const beacon = addMesh(g, new THREE.SphereGeometry(0.06, 12, 12), glow(0xff006e, 2.5), [0, 1.24, 0]);
  // Solar panels
  const wings = new THREE.Group();
  wings.position.set(0, 0.78, 0);
  addMesh(wings, new THREE.BoxGeometry(0.82, 0.34, 0.04), vinyl(0x1d4ed8, 0.15, 0.5), [-0.74, 0, 0]);
  addMesh(wings, new THREE.BoxGeometry(0.82, 0.34, 0.04), vinyl(0x1d4ed8, 0.15, 0.5), [0.74, 0, 0]);
  g.add(wings);
  return finalizeToy(g, (t) => {
    wings.rotation.x = Math.sin(t * 2) * 0.35;
    beacon.scale.setScalar(1 + Math.sin(t * 8) * 0.25);
  });
}

function buildRocket() {
  const g = new THREE.Group();
  // Silver fuselage
  addMesh(g, new THREE.CapsuleGeometry(0.36, 0.72, 12, 24), metal(0xf1f5f9, 0.16, 0.75), [0, 0.92, 0]);
  // Red nose cone
  addMesh(g, new THREE.ConeGeometry(0.34, 0.46, 24), vinyl(0xef4444, 0.18), [0, 1.56, 0]);
  // Porthole
  addMesh(g, new THREE.TorusGeometry(0.15, 0.04, 10, 20), metal(0x94a3b8), [0, 1.02, 0.35]);
  addMesh(g, new THREE.CircleGeometry(0.13, 18), glow(0x38bdf8, 1.6), [0, 1.02, 0.36]);
  // 3 fins
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addMesh(g, new THREE.BoxGeometry(0.08, 0.46, 0.36), vinyl(0xef4444), [Math.sin(a) * 0.4, 0.44, Math.cos(a) * 0.4], [0, a, 0]);
  }
  // Thruster flame
  const flame = addMesh(g, new THREE.ConeGeometry(0.22, 0.48, 16), glow(0xff9f1c, 2.5), [0, 0.26, 0], [Math.PI, 0, 0]);
  return finalizeToy(g, (t) => {
    flame.scale.y = 0.85 + Math.sin(t * 22) * 0.25;
  });
}

function buildHelmet() {
  const g = new THREE.Group();
  // White glossy helmet shell
  addMesh(g, new THREE.SphereGeometry(0.72, 28, 28), vinyl(0xf8fafc, 0.14), [0, 0.78, 0]);
  // Golden reflective visor
  addMesh(g, new THREE.SphereGeometry(0.62, 24, 20, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.22, Math.PI * 0.48), metal(0xffb703, 0.06, 0.96), [0, 0.8, 0.16]);
  // Neck ring
  addMesh(g, new THREE.TorusGeometry(0.52, 0.09, 12, 28), metal(0x64748b), [0, 0.14, 0], [Math.PI / 2, 0, 0]);
  // Side comms pods
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16), vinyl(0xef4444), [-0.72, 0.78, 0], [0, 0, Math.PI / 2]);
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16), vinyl(0x3b82f6), [0.72, 0.78, 0], [0, 0, Math.PI / 2]);
  // Small glowing antenna
  const dot = addMesh(g, new THREE.SphereGeometry(0.06, 12, 12), glow(0x00f5d4, 2.4), [0.74, 1.18, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), metal(0xcbd5e1), [0.74, 0.98, 0]);
  return finalizeToy(g, (t) => {
    dot.material.emissiveIntensity = 1.6 + Math.sin(t * 6) * 0.8;
  });
}

function buildUFO() {
  const g = new THREE.Group();
  // Tractor beam cone underneath
  const beam = addMesh(g, new THREE.ConeGeometry(0.55, 0.85, 24, 1, true), glass(0x00f5d4, 0.32), [0, 0.44, 0]);
  // Saucer disc
  addMesh(g, new THREE.CylinderGeometry(0.52, 0.88, 0.24, 28), metal(0xcbd5e1, 0.15, 0.9), [0, 0.95, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.88, 0.52, 0.18, 28), metal(0x94a3b8, 0.2, 0.9), [0, 0.74, 0]);
  // Glass cockpit dome
  addMesh(g, new THREE.SphereGeometry(0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), glass(0x38bdf8, 0.55), [0, 1.05, 0]);
  // Cute tiny alien head inside
  addMesh(g, new THREE.SphereGeometry(0.18, 16, 16), vinyl(0x84cc16), [0, 1.2, 0]);
  // Rim neon lights
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const l = addMesh(g, new THREE.SphereGeometry(0.07, 10, 10), glow(i % 2 === 0 ? 0xff006e : 0x00f5d4, 2.2), [Math.cos(a) * 0.86, 0.84, Math.sin(a) * 0.86]);
    lights.push(l);
  }
  return finalizeToy(g, (t) => {
    beam.rotation.y = t * 1.5;
    lights.forEach((l, i) => {
      l.material.emissiveIntensity = 1.2 + Math.sin(t * 8 + i * 0.9) * 1.1;
    });
  });
}

function buildBlackHole() {
  const g = new THREE.Group();
  // Pedestal base ring
  addMesh(g, new THREE.CylinderGeometry(0.42, 0.52, 0.16, 24), metal(0x1e1b4b, 0.2, 0.85), [0, 0.08, 0]);
  // Pure pitch-black singularity sphere
  addMesh(g, new THREE.SphereGeometry(0.36, 28, 28), new THREE.MeshBasicMaterial({ color: 0x030308 }), [0, 0.92, 0]);
  // Photon ring
  const photon = addMesh(g, new THREE.TorusGeometry(0.42, 0.035, 16, 48), glow(0xffbe0b, 2.6), [0, 0.92, 0]);
  // Tilted accretion disk
  const disk1 = addMesh(g, new THREE.TorusGeometry(0.68, 0.08, 16, 48), holo(0xff006e), [0, 0.92, 0], [1.22, 0.25, 0]);
  const disk2 = addMesh(g, new THREE.TorusGeometry(0.88, 0.04, 14, 48), glow(0x38bdf8, 2.0), [0, 0.92, 0], [1.22, 0.25, 0]);
  // Orbiting mini planets
  const orb = new THREE.Group();
  orb.position.set(0, 0.92, 0);
  addMesh(orb, new THREE.SphereGeometry(0.09, 14, 14), glow(0x00f5d4, 2.0), [0.95, 0.15, 0]);
  addMesh(orb, new THREE.SphereGeometry(0.07, 14, 14), glow(0xffbe0b, 2.0), [-0.85, -0.2, 0.35]);
  g.add(orb);
  return finalizeToy(g, (t) => {
    disk1.rotation.z = t * 1.8;
    disk2.rotation.z = -t * 1.2;
    photon.rotation.y = t * 1.5;
    orb.rotation.y = t * 2.2;
    orb.rotation.x = Math.sin(t * 1.3) * 0.25;
  });
}

// ========================
// SERIES 4: SWEET DELIGHTS
// ========================
function buildDonut() {
  const g = new THREE.Group();
  // Golden dough torus
  addMesh(g, new THREE.TorusGeometry(0.55, 0.26, 20, 36), vinyl(0xe09f56, 0.45), [0, 0.56, 0], [Math.PI / 2 - 0.32, 0, 0]);
  // Glossy strawberry icing
  addMesh(g, new THREE.TorusGeometry(0.55, 0.23, 18, 36), vinyl(0xff758f, 0.12), [0, 0.61, 0.02], [Math.PI / 2 - 0.32, 0, 0]);
  // Colorful sprinkles
  const spColors = [0xffbe0b, 0x00f5d4, 0xffffff, 0x3a86ff, 0xfb5607];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    addMesh(
      g,
      new THREE.CapsuleGeometry(0.028, 0.09, 4, 8),
      vinyl(spColors[i % spColors.length], 0.15),
      [Math.cos(a) * 0.56, 0.78 + Math.sin(a) * 0.16, Math.sin(a) * 0.52],
      [i, a, i * 0.7]
    );
  }
  return finalizeToy(g);
}

function buildBoba() {
  const g = new THREE.Group();
  // Clear cup
  addMesh(g, new THREE.CylinderGeometry(0.46, 0.34, 1.05, 24), glass(0xfff1e6, 0.45), [0, 0.54, 0]);
  // Milk tea liquid
  addMesh(g, new THREE.CylinderGeometry(0.41, 0.31, 0.85, 24), vinyl(0xd4a373, 0.2), [0, 0.46, 0]);
  // Boba pearls at bottom
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addMesh(g, new THREE.SphereGeometry(0.085, 12, 12), vinyl(0x23192d, 0.12), [Math.cos(a) * 0.22, 0.12 + (i % 2) * 0.1, Math.sin(a) * 0.22]);
  }
  // Dome lid
  addMesh(g, new THREE.SphereGeometry(0.46, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), glass(0xffffff, 0.42), [0, 1.06, 0]);
  // Thick pink straw
  addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.72, 16), vinyl(0xff4d6d, 0.18), [0.1, 1.32, 0], [0, 0, -0.18]);
  return finalizeToy(g);
}

function buildMacaron() {
  const g = new THREE.Group();
  const layers = [
    { y: 0.22, shell: 0xff8fab, cream: 0xfff0f3 },
    { y: 0.68, shell: 0x80ed99, cream: 0xf0fff4 },
    { y: 1.14, shell: 0x90e0ef, cream: 0xffffff },
  ];
  layers.forEach((l, i) => {
    const r = 0.52 - i * 0.06;
    addMesh(g, new THREE.CylinderGeometry(r, r, 0.14, 24), vinyl(l.shell, 0.22), [0, l.y - 0.1, 0]);
    addMesh(g, new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.1, 24), vinyl(l.cream, 0.35), [0, l.y, 0]);
    addMesh(g, new THREE.CylinderGeometry(r, r, 0.14, 24), vinyl(l.shell, 0.22), [0, l.y + 0.1, 0]);
  });
  return finalizeToy(g);
}

function buildCake() {
  const g = new THREE.Group();
  // Sponge cake cylinder
  addMesh(g, new THREE.CylinderGeometry(0.62, 0.64, 0.72, 28), vinyl(0xfff1d0, 0.35), [0, 0.36, 0]);
  // Strawberry jam middle stripe
  addMesh(g, new THREE.CylinderGeometry(0.635, 0.635, 0.12, 28), vinyl(0xff4d6d, 0.15), [0, 0.36, 0]);
  // Glossy white cream top
  addMesh(g, new THREE.CylinderGeometry(0.65, 0.65, 0.14, 28), vinyl(0xffffff, 0.12), [0, 0.72, 0]);
  // Cream puffs ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(g, new THREE.SphereGeometry(0.13, 14, 14), vinyl(0xffffff, 0.18), [Math.cos(a) * 0.46, 0.84, Math.sin(a) * 0.46]);
  }
  // Hero ruby strawberry on top
  addMesh(g, new THREE.ConeGeometry(0.24, 0.42, 18), vinyl(0xe63946, 0.1), [0, 1.04, 0], [Math.PI, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.04, 0.08, 6), vinyl(0x2a9d8f), [0, 1.24, 0]);
  return finalizeToy(g);
}

function buildParfait() {
  const g = new THREE.Group();
  // Crystal pedestal glass
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.36, 0.1, 20), glass(0xe0f2fe, 0.65), [0, 0.05, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 0.32, 16), glass(0xe0f2fe, 0.65), [0, 0.24, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.52, 0.24, 0.66, 24), glass(0xe0f2fe, 0.5), [0, 0.72, 0]);
  // Ice cream scoops
  addMesh(g, new THREE.SphereGeometry(0.34, 20, 20), vinyl(0xffb5c2, 0.25), [-0.12, 1.06, 0.08]);
  addMesh(g, new THREE.SphereGeometry(0.32, 20, 20), vinyl(0x98f5e1, 0.25), [0.16, 1.12, -0.06]);
  addMesh(g, new THREE.SphereGeometry(0.28, 20, 20), vinyl(0xfff3b0, 0.25), [0, 1.34, 0]);
  // Wafer stick
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.68, 12), vinyl(0xd4a373), [0.26, 1.38, 0.1], [0, 0, -0.35]);
  // Glowing neon cherry
  const cherry = addMesh(g, new THREE.SphereGeometry(0.13, 16, 16), glow(0xff0054, 1.7), [0, 1.66, 0]);
  return finalizeToy(g, (t) => {
    cherry.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
  });
}

function buildCrownTart() {
  const g = new THREE.Group();
  // Golden fluted tart base
  addMesh(g, new THREE.CylinderGeometry(0.68, 0.56, 0.34, 18), vinyl(0xe9a84c, 0.3), [0, 0.17, 0]);
  // Fluffy soufflé dome with holographic caramel glaze
  addMesh(g, new THREE.CylinderGeometry(0.58, 0.6, 0.52, 24), vinyl(0xfff3b0, 0.28), [0, 0.58, 0]);
  addMesh(g, new THREE.SphereGeometry(0.58, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), holo(0xffb703), [0, 0.82, 0]);
  // Orbiting sugar stars
  const stars = new THREE.Group();
  stars.position.set(0, 1.05, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(stars, new THREE.OctahedronGeometry(0.09, 0), glow(i % 2 === 0 ? 0xffbe0b : 0xff2e93, 2.2), [Math.cos(a) * 0.76, Math.sin(i * 1.5) * 0.14, Math.sin(a) * 0.76]);
  }
  g.add(stars);
  // Floating golden crown on top
  const crown = new THREE.Group();
  crown.position.set(0, 1.48, 0);
  addMesh(crown, new THREE.CylinderGeometry(0.32, 0.24, 0.28, 6), metal(0xffd166, 0.1, 0.96));
  addMesh(crown, new THREE.SphereGeometry(0.08, 12, 12), glow(0xff006e, 2.4), [0, 0.18, 0]);
  g.add(crown);
  return finalizeToy(g, (t) => {
    stars.rotation.y = t * 1.6;
    crown.position.y = 1.48 + Math.sin(t * 3.2) * 0.07;
    crown.rotation.y = -t * 1.1;
  });
}

const BUILDERS = {
  retro_cassette: buildCassette,
  retro_floppy: buildFloppy,
  retro_gameboy: buildGameboy,
  retro_arcade: buildArcade,
  retro_crt: buildCRT,
  retro_golden_bot: buildGoldenBot,

  sea_pearl: buildPearl,
  sea_coral: buildCoral,
  sea_sub: buildSubmarine,
  sea_jelly: buildJellyfish,
  sea_nautilus: buildNautilus,
  sea_leviathan: buildLeviathan,

  space_meteor: buildMeteor,
  space_satellite: buildSatellite,
  space_rocket: buildRocket,
  space_helmet: buildHelmet,
  space_ufo: buildUFO,
  space_blackhole: buildBlackHole,

  sweet_donut: buildDonut,
  sweet_boba: buildBoba,
  sweet_macaron: buildMacaron,
  sweet_cake: buildCake,
  sweet_parfait: buildParfait,
  sweet_crown_tart: buildCrownTart,
};

function applyVariantFinish(root, variantId) {
  if (!variantId || variantId === 'standard') return root;

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const oldMat = obj.material;
    const baseColor = oldMat.color ? oldMat.color.clone() : new THREE.Color(0xffffff);
    const hsl = {};
    baseColor.getHSL(hsl);

    if (variantId === 'jelly') {
      // Translucent candy-resin jelly finish preserving each part's hue
      const boosted = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s + 0.22), Math.max(0.45, Math.min(0.75, hsl.l + 0.1)));
      obj.material = new THREE.MeshPhysicalMaterial({
        color: boosted,
        roughness: 0.08,
        metalness: 0.02,
        transmission: 0.68,
        transparent: true,
        opacity: 0.78,
        ior: 1.48,
        thickness: 0.6,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: boosted,
        emissiveIntensity: 0.14,
      });
    } else if (variantId === 'glow') {
      // Phosphorescent neon bio-luminescent glow-in-the-dark vinyl
      const isDarkAccent = hsl.l < 0.25;
      const glowHue = isDarkAccent ? 0x0f2e3a : hsl.h > 0.45 && hsl.h < 0.85 ? 0x38bdf8 : 0x34f5b5;
      obj.material = new THREE.MeshPhysicalMaterial({
        color: glowHue,
        emissive: glowHue,
        emissiveIntensity: isDarkAccent ? 0.35 : 1.08,
        roughness: 0.22,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      });
    } else if (variantId === 'chrome_gold') {
      // Mirror-polished 24K electroplated chrome gold with dark obsidian-bronze accents
      const isAccent = hsl.l < 0.24;
      obj.material = new THREE.MeshPhysicalMaterial({
        color: isAccent ? 0x4a3510 : 0xffd54f,
        roughness: isAccent ? 0.22 : 0.09,
        metalness: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        iridescence: isAccent ? 0.15 : 0.38,
        iridescenceIOR: 1.3,
        emissive: isAccent ? 0x000000 : 0x4a3200,
        emissiveIntensity: isAccent ? 0 : 0.22,
      });
    }
  });

  return root;
}

export function createItemModel(itemId, variantId = 'standard') {
  const fn = BUILDERS[itemId] || buildGameboy;
  const model = fn();
  return applyVariantFinish(model, variantId);
}
