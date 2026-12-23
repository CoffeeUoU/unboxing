import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Create a crisp canvas texture for the "?" blind-box front seal
function createQuestionBadgeTexture(bgHex, accentHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#' + bgHex.toString(16).padStart(6, '0');
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#' + accentHex.toString(16).padStart(6, '0');
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 156px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.rings = [];
    this.pillars = [];

    this.shardGeo = new THREE.BoxGeometry(0.14, 0.14, 0.06);
    this.sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
    this.confettiGeo = new THREE.PlaneGeometry(0.14, 0.08);
  }

  spawnImpactBurst(pos, colorHex, count = 18, isSlash = false) {
    const color = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const isSpark = i % 2 === 0;
      const mat = new THREE.MeshStandardMaterial({
        color: isSpark ? color : 0xffffff,
        emissive: color,
        emissiveIntensity: isSpark ? 2.4 : 0.6,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(isSpark ? this.sparkGeo : this.shardGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(0.6 + Math.random() * 0.9);
      this.scene.add(mesh);

      const speed = (isSlash ? 5.5 : 4.2) + Math.random() * 5.0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed * 0.85 + 2.2,
        Math.sin(phi) * Math.sin(theta) * speed
      );

      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        life: 0.55 + Math.random() * 0.45,
        maxLife: 0.9,
        gravity: 15,
        bounce: 0.48,
      });
    }

    // Shockwave ring
    this.spawnRing(pos, colorHex, isSlash ? 2.4 : 1.7, 0.32);
  }

  spawnRing(pos, colorHex, targetScale = 3.2, duration = 0.45, horizontal = false) {
    const geo = new THREE.RingGeometry(0.32, 0.44, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    if (horizontal) {
      mesh.rotation.x = -Math.PI / 2;
    } else {
      mesh.lookAt(0, 2.3, 6.2);
    }
    this.scene.add(mesh);
    this.rings.push({
      mesh,
      age: 0,
      duration,
      targetScale,
    });
  }

  spawnExplosionCelebration(rarityId, colorHex) {
    const count = rarityId === 'mythic' ? 95 : rarityId === 'legendary' ? 75 : rarityId === 'epic' ? 52 : 34;
    const palette =
      rarityId === 'mythic'
        ? [0xff2e93, 0xffbe0b, 0x00f5d4, 0x38bdf8, 0xc084fc]
        : rarityId === 'legendary'
        ? [0xfbbf24, 0xfef08a, 0xf97316, 0xffffff]
        : [colorHex, 0xffffff, 0xffe5ec];

    // Ground shockwaves
    this.spawnRing(new THREE.Vector3(0, 0.16, 0), colorHex, 5.8, 0.65, true);
    if (rarityId === 'legendary' || rarityId === 'mythic') {
      this.spawnRing(new THREE.Vector3(0, 0.18, 0), 0xffffff, 7.6, 0.85, true);
    }

    // Light pillar beam
    const pillarGeo = new THREE.CylinderGeometry(0.85, 1.35, 12, 24, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: rarityId === 'mythic' || rarityId === 'legendary' ? 0.58 : 0.32,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(0, 6.0, 0);
    this.scene.add(pillar);
    this.pillars.push({ mesh: pillar, age: 0, duration: rarityId === 'mythic' ? 1.5 : 1.0 });

    // Confetti & glowing stars fountain
    for (let i = 0; i < count; i++) {
      const c = palette[i % palette.length];
      const isStar = i % 3 === 0;
      const mat = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: isStar ? 2.2 : 0.7,
        side: THREE.DoubleSide,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(isStar ? this.sparkGeo : this.confettiGeo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 0.6,
        0.95 + Math.random() * 0.6,
        (Math.random() - 0.5) * 0.6
      );
      mesh.scale.setScalar(0.8 + Math.random() * 1.1);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const horiz = 1.6 + Math.random() * 5.2;
      const vel = new THREE.Vector3(
        Math.cos(angle) * horiz,
        4.2 + Math.random() * 6.5,
        Math.sin(angle) * horiz
      );

      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 1.4 + Math.random() * 1.3,
        maxLife: 2.6,
        gravity: isStar ? 7.5 : 5.2,
        bounce: 0.35,
        drag: isStar ? 0.99 : 0.975,
      });
    }
  }

  update(dt) {
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      if (p.drag) {
        p.vel.x *= p.drag;
        p.vel.z *= p.drag;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;

      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vel.y = Math.abs(p.vel.y) * p.bounce;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }

      if (p.life < 0.35) {
        p.mesh.scale.multiplyScalar(0.92);
      }
    }

    // Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const t = r.age / r.duration;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(1 + ease * r.targetScale);
      r.mesh.material.opacity = (1 - t) * 0.9;
    }

    // Light pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      pl.age += dt;
      const t = pl.age / pl.duration;
      if (t >= 1) {
        this.scene.remove(pl.mesh);
        pl.mesh.geometry.dispose();
        pl.mesh.material.dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const s = 1 + t * 0.85;
      pl.mesh.scale.set(s, 1, s);
      pl.mesh.material.opacity = (1 - t) * 0.55;
    }
  }
}

// Toy Mallet that swings in briefly on click smash
export class ToyHammer {
  constructor(scene) {
    this.group = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 1.3, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xf4a261, roughness: 0.3, clearcoat: 0.4 })
    );
    handle.position.y = 0.65;
    this.group.add(handle);

    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.68, 20),
      new THREE.MeshPhysicalMaterial({ color: 0xff4d6d, roughness: 0.18, clearcoat: 0.85 })
    );
    head.rotation.z = Math.PI / 2;
    head.position.y = 1.25;
    this.group.add(head);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, metalness: 0.8, roughness: 0.2 });
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 10, 20), rimMat);
    rimL.rotation.y = Math.PI / 2;
    rimL.position.set(-0.34, 1.25, 0);
    this.group.add(rimL);
    const rimR = rimL.clone();
    rimR.position.x = 0.34;
    this.group.add(rimR);

    this.group.visible = false;
    scene.add(this.group);

    this.timer = 0;
    this.duration = 0.22;
    this.side = 1;
  }

  swing(targetPos) {
    this.side *= -1;
    this.timer = this.duration;
    this.group.visible = true;
    this.group.position.set(targetPos.x + this.side * 1.1, targetPos.y + 0.35, targetPos.z + 0.5);
    this.group.rotation.set(0, this.side > 0 ? -0.35 : 0.35, 0);
  }

  update(dt) {
    if (this.timer <= 0) return;
    this.timer -= dt;
    const p = 1 - Math.max(0, this.timer / this.duration);
    // Fast downward snap then rebound
    const swingAngle = p < 0.38
      ? THREE.MathUtils.lerp(-0.9, 0.95, p / 0.38)
      : THREE.MathUtils.lerp(0.95, 0.35, (p - 0.38) / 0.62);
    this.group.rotation.z = this.side * swingAngle;
    if (this.timer <= 0) {
      this.group.visible = false;
    }
  }
}

// Separable 3D Blind Box with squash/stretch, cracks, fakeout, and shatter physics
export class BlindBox {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.panels = [];
    this.debrisPanels = [];
    this.crackLines = [];
    this.coreMesh = null;
    this.coreLight = null;
    this.hitCollider = null;

    // Spring physics for squash & recoil
    this.scaleVel = new THREE.Vector3();
    this.rotOffset = new THREE.Vector3();
    this.rotVel = new THREE.Vector3();
    this.dropY = 0;
    this.dropVel = 0;
    this.flashTimer = 0;
    this.shakeIntensity = 0;
    this.energyColor = new THREE.Color(0x8ecae6);
    this.progress = 0;
    this.isIntact = false;
  }

  spawn(seriesConfig, initialGlowHex) {
    this.clearIntact();
    this.isIntact = true;
    this.progress = 0;
    this.shakeIntensity = 0;
    this.energyColor.setHex(initialGlowHex);

    const size = 1.65;
    const half = size / 2;
    const thick = 0.09;

    const panelMat = new THREE.MeshPhysicalMaterial({
      color: seriesConfig.boxColor,
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: seriesConfig.boxAccent,
      roughness: 0.2,
      metalness: 0.15,
      clearcoat: 0.8,
    });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: seriesConfig.ribbonColor,
      roughness: 0.28,
      metalness: 0.2,
      clearcoat: 0.5,
    });

    const faceDefs = [
      { pos: [0, 0, half], rot: [0, 0, 0], dir: [0, 0.25, 1] }, // front
      { pos: [0, 0, -half], rot: [0, Math.PI, 0], dir: [0, 0.25, -1] }, // back
      { pos: [half, 0, 0], rot: [0, Math.PI / 2, 0], dir: [1, 0.25, 0] }, // right
      { pos: [-half, 0, 0], rot: [0, -Math.PI / 2, 0], dir: [-1, 0.25, 0] }, // left
      { pos: [0, half, 0], rot: [-Math.PI / 2, 0, 0], dir: [0, 1.35, 0.1] }, // top lid
      { pos: [0, -half, 0], rot: [Math.PI / 2, 0, 0], dir: [0, 0.1, 0] }, // bottom
    ];

    const badgeTex = createQuestionBadgeTexture(seriesConfig.boxAccent, seriesConfig.ribbonColor);
    const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true });

    faceDefs.forEach((f, idx) => {
      const panelGroup = new THREE.Group();
      panelGroup.position.set(f.pos[0], f.pos[1], f.pos[2]);
      panelGroup.rotation.set(f.rot[0], f.rot[1], f.rot[2]);
      panelGroup.userData.basePos = new THREE.Vector3(...f.pos);
      panelGroup.userData.dir = new THREE.Vector3(...f.dir).normalize();

      const plate = new THREE.Mesh(
        new RoundedBoxGeometry(size, size, thick, 3, 0.03),
        panelMat.clone()
      );
      plate.castShadow = true;
      plate.receiveShadow = true;
      panelGroup.add(plate);

      // Decorative ribbon strips
      const stripV = new THREE.Mesh(new THREE.BoxGeometry(0.28, size + 0.02, thick + 0.02), ribbonMat);
      panelGroup.add(stripV);
      if (idx === 4) {
        // Cross ribbon + cute bow loops on top lid
        const stripH = new THREE.Mesh(new THREE.BoxGeometry(size + 0.02, 0.28, thick + 0.02), ribbonMat);
        panelGroup.add(stripH);
        const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 10, 20), accentMat);
        bow1.position.set(-0.2, 0, 0.16);
        bow1.rotation.y = 0.4;
        panelGroup.add(bow1);
        const bow2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 10, 20), accentMat);
        bow2.position.set(0.2, 0, 0.16);
        bow2.rotation.y = -0.4;
        panelGroup.add(bow2);
      }

      // Front "?" designer badge
      if (idx === 0) {
        const badge = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), badgeMat);
        badge.position.z = thick / 2 + 0.015;
        panelGroup.add(badge);
      }

      // Side accent stripes
      if (idx === 2 || idx === 3) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(size * 0.72, 0.18, thick + 0.018), accentMat);
        bar.position.y = -0.42;
        panelGroup.add(bar);
      }

      this.root.add(panelGroup);
      this.panels.push(panelGroup);
    });

    // Inner glowing energy core (peeks through widening seams!)
    const coreMat = new THREE.MeshBasicMaterial({ color: this.energyColor });
    this.coreMesh = new THREE.Mesh(new THREE.BoxGeometry(size * 0.88, size * 0.88, size * 0.88), coreMat);
    this.coreMesh.scale.setScalar(0.85);
    this.root.add(this.coreMesh);

    this.coreLight = new THREE.PointLight(this.energyColor, 0, 6);
    this.root.add(this.coreLight);

    // Invisible raycast hitbox
    this.hitCollider = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.15, size * 1.15, size * 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.root.add(this.hitCollider);

    // Drop-in start position
    this.dropY = 4.6;
    this.dropVel = 0;
    this.root.position.set(0, 0.95 + this.dropY, 0);
    this.root.scale.set(0.85, 1.25, 0.85);
    this.rotOffset.set(0, 0, 0);
    this.rotVel.set(0, 0, 0);
  }

  setEnergyColor(hex) {
    this.energyColor.setHex(hex);
    if (this.coreMesh) this.coreMesh.material.color.copy(this.energyColor);
    if (this.coreLight) this.coreLight.color.copy(this.energyColor);
  }

  applyHit(progress, hitPoint, isSlash = false) {
    this.progress = progress;
    this.flashTimer = 0.085;
    this.shakeIntensity = 0.05 + progress * 0.11;

    // Squash & stretch impulse
    if (isSlash) {
      this.root.scale.set(1.16, 0.88, 1.14);
      this.rotVel.y += (Math.random() > 0.5 ? 1 : -1) * 9.5;
      this.rotVel.z += (Math.random() - 0.5) * 6.5;
    } else {
      this.root.scale.set(1.24, 0.72, 1.24);
      const localX = hitPoint ? hitPoint.x : 0;
      this.rotVel.z -= localX * 4.5 + (Math.random() - 0.5) * 3.0;
      this.rotVel.x += 3.8;
    }
  }

  shatter() {
    if (!this.isIntact) return;
    this.isIntact = false;

    const worldOrigin = new THREE.Vector3();
    this.root.getWorldPosition(worldOrigin);

    // Detach each panel into physics debris
    for (const p of this.panels) {
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      p.getWorldPosition(wp);
      p.getWorldQuaternion(wq);
      this.root.remove(p);
      this.scene.add(p);
      p.position.copy(wp);
      p.quaternion.copy(wq);

      // Reset any hit-flash emissive so shattered panels look crisp
      const plate = p.children[0];
      if (plate && plate.material) {
        plate.material.emissiveIntensity = 0;
      }

      const dir = p.userData.dir.clone();
      const speed = 5.5 + Math.random() * 4.2;
      const vel = dir.multiplyScalar(speed);
      vel.y += 2.6 + Math.random() * 2.4;
      vel.x += (Math.random() - 0.5) * 2.2;
      vel.z += (Math.random() - 0.5) * 2.2;

      this.debrisPanels.push({
        mesh: p,
        vel,
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11
        ),
        life: 2.0,
      });
    }
    this.panels = [];

    if (this.coreMesh) {
      this.root.remove(this.coreMesh);
      this.coreMesh.geometry.dispose();
      this.coreMesh.material.dispose();
      this.coreMesh = null;
    }
    if (this.coreLight) {
      this.root.remove(this.coreLight);
      this.coreLight = null;
    }
    if (this.hitCollider) {
      this.root.remove(this.hitCollider);
      this.hitCollider.geometry.dispose();
      this.hitCollider.material.dispose();
      this.hitCollider = null;
    }
  }

  clearIntact() {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.panels = [];
    this.coreMesh = null;
    this.coreLight = null;
    this.hitCollider = null;
    this.isIntact = false;
  }

  update(dt, elapsed, isFakeout = false) {
    // Update shattered box panels with bounce physics
    for (let i = this.debrisPanels.length - 1; i >= 0; i--) {
      const d = this.debrisPanels[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debrisPanels.splice(i, 1);
        continue;
      }
      d.vel.y -= 17 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      if (d.mesh.position.y < 0.12) {
        d.mesh.position.y = 0.12;
        d.vel.y = Math.abs(d.vel.y) * 0.42;
        d.vel.x *= 0.74;
        d.vel.z *= 0.74;
        d.rotVel.multiplyScalar(0.75);
      }

      if (d.life < 0.45) {
        d.mesh.scale.multiplyScalar(0.9);
      }
    }

    if (!this.isIntact) return;

    // Drop-in gravity & bounce
    if (this.dropY > 0 || this.dropVel !== 0) {
      this.dropVel -= 28 * dt;
      this.dropY += this.dropVel * dt;
      if (this.dropY <= 0) {
        this.dropY = 0;
        if (Math.abs(this.dropVel) > 2.2) {
          this.dropVel = -this.dropVel * 0.32;
          this.root.scale.set(1.22, 0.78, 1.22);
        } else {
          this.dropVel = 0;
        }
      }
    }

    // Spring scale back to (1,1,1)
    const k = 140;
    const damp = 12;
    this.scaleVel.x += ((1 - this.root.scale.x) * k - this.scaleVel.x * damp) * dt;
    this.scaleVel.y += ((1 - this.root.scale.y) * k - this.scaleVel.y * damp) * dt;
    this.scaleVel.z += ((1 - this.root.scale.z) * k - this.scaleVel.z * damp) * dt;
    this.root.scale.addScaledVector(this.scaleVel, dt);

    // Spring rotation recoil back to 0
    this.rotVel.x += (-this.rotOffset.x * 110 - this.rotVel.x * 10) * dt;
    this.rotVel.y += (-this.rotOffset.y * 110 - this.rotVel.y * 10) * dt;
    this.rotVel.z += (-this.rotOffset.z * 110 - this.rotVel.z * 10) * dt;
    this.rotOffset.addScaledVector(this.rotVel, dt);

    // Gentle idle float + escalating tremor
    const jitterAmt = isFakeout ? 0.14 : this.progress * 0.045 + this.shakeIntensity;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.35);
    const jx = (Math.random() - 0.5) * jitterAmt;
    const jy = (Math.random() - 0.5) * jitterAmt;
    const jz = (Math.random() - 0.5) * jitterAmt;

    const hoverY = this.dropY === 0 ? Math.sin(elapsed * 2.6) * 0.06 : 0;
    this.root.position.set(jx, 0.96 + this.dropY + hoverY + jy, jz);
    this.root.rotation.set(
      this.rotOffset.x,
      Math.sin(elapsed * 1.1) * 0.16 + this.rotOffset.y,
      this.rotOffset.z
    );

    // Expand panels slightly as cracks widen, revealing glowing inner core
    const bulge = isFakeout ? 0.14 + Math.sin(elapsed * 40) * 0.03 : this.progress * 0.085;
    for (const p of this.panels) {
      p.position.copy(p.userData.basePos).addScaledVector(p.userData.dir, bulge);
      const plate = p.children[0];
      if (plate && plate.material) {
        if (this.flashTimer > 0) {
          plate.material.emissive.setHex(0xffffff);
          plate.material.emissiveIntensity = 0.65;
        } else if (isFakeout) {
          plate.material.emissive.copy(this.energyColor);
          plate.material.emissiveIntensity = 0.35 + Math.sin(elapsed * 32) * 0.25;
        } else {
          plate.material.emissive.copy(this.energyColor);
          plate.material.emissiveIntensity = this.progress * 0.16;
        }
      }
    }
    if (this.flashTimer > 0) this.flashTimer -= dt;

    if (this.coreMesh) {
      const pulse = 0.88 + this.progress * 0.14 + (isFakeout ? 0.08 * Math.sin(elapsed * 35) : 0);
      this.coreMesh.scale.setScalar(pulse);
    }
    if (this.coreLight) {
      this.coreLight.intensity = isFakeout ? 8.0 : this.progress * 4.5;
    }
  }
}
