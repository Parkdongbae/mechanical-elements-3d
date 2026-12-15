// 전시대 fuels: 연료가 바뀌는 배 — 중유 → LNG → 메탄올 → 암모니아. 연료를 고르면 굴뚝에서 나오는 것(알갱이 종류)이 바뀐다.
// 인도한 배(메탄올 컨테이너선, S20)와 명명식까지 한 배(암모니아 가스운반선 2척, S21)는 표시를 달리한다. 「타고 나서 나오는 것이 달라요」 수준으로만.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { buildShip, type ShipModel } from './ships';
import { tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const FUEL_SIZE = 1.25;
export const FUEL_H = 0.85;

type Kind = 'co2' | 'water' | 'soot' | 'sox' | 'n2' | 'nox';
const KINDS: Kind[] = ['co2', 'water', 'soot', 'sox', 'n2', 'nox'];
const COLORS: Record<Kind, number> = { co2: 0x7d8794, water: 0x7fd3ff, soot: 0x2a2d31, sox: 0xd4cf3a, n2: 0xa6b8ff, nox: 0xe8863a };
const SIZES: Record<Kind, number> = { co2: 0.1, water: 0.085, soot: 0.12, sox: 0.09, n2: 0.075, nox: 0.09 };
const COMP: Record<Kind, number>[] = [
  { co2: 0.35, water: 0.25, soot: 0.22, sox: 0.18, n2: 0, nox: 0 },
  { co2: 0.5, water: 0.5, soot: 0, sox: 0, n2: 0, nox: 0 },
  { co2: 0.45, water: 0.55, soot: 0, sox: 0, n2: 0, nox: 0 },
  { co2: 0, water: 0.5, soot: 0, sox: 0, n2: 0.35, nox: 0.15 }
];
const NP = 110;

export interface FuelDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
}

export function buildFuels(kit: HallKit): FuelDisplay {
  const g = new THREE.Group();
  const L = 2.0;
  // 바다 접시 + 배(연료에 따라 배 모양이 바뀐다: 중유 유조선 / LNG·암모니아 가스운반선 / 메탄올 컨테이너선)
  const sea = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.16, 0.1, 48), new THREE.MeshStandardMaterial({ color: 0x2b84b8, roughness: 0.2, metalness: 0.15 }));
  sea.position.y = 0.05;
  g.add(sea);
  const ships = (['tanker', 'lng', 'container'] as const).map((k) => {
    const m = buildShip(k, L, 0.5);
    m.group.position.set(-0.03, 0.1 - m.waterY, 0);
    m.group.visible = false;
    g.add(m.group);
    return m;
  });
  const shipOf = [0, 1, 2, 1];
  let cur = ships[0]!;
  const showShip = (i: number): void => {
    cur = ships[shipOf[i]!]!;
    ships.forEach((s) => (s.group.visible = s === cur));
  };
  showShip(0);
  // 연기 알갱이
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NP * 3);
  const col = new Float32Array(NP * 3);
  const size = new Float32Array(NP);
  const alpha = new Float32Array(NP);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
      void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = max(1.0, aSize * uScale / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard; float a = (1.0 - smoothstep(0.25, 0.5, d)) * vA; gl_FragColor = vec4(vC, a); }`,
    vertexColors: true
  });
  const pts = new THREE.Points(geo, smokeMat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  g.add(pts);

  const sz2 = new THREE.Vector2();
  const age = new Float32Array(NP).fill(-1);
  const vel = new Float32Array(NP * 3);
  const life = new Float32Array(NP);
  const st = { fuel: 0, acc: 0, idle: true, idleT: 0 };
  const tmp = new THREE.Color();
  let seed = 5;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (): Kind => {
    const w = COMP[st.fuel]!;
    let r = rnd();
    for (const k of KINDS) {
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'co2';
  };
  const emit = (): void => {
    for (let n = 0; n < NP; n++) {
      if (age[n]! >= 0) continue;
      const k = pick();
      age[n] = 0;
      life[n] = 2.6 + rnd() * 1.2;
      pos[n * 3] = cur.group.position.x + cur.funnelX + (rnd() - 0.5) * 0.04;
      pos[n * 3 + 1] = cur.group.position.y + cur.height + 0.02;
      pos[n * 3 + 2] = (rnd() - 0.5) * 0.04;
      vel[n * 3] = 0.05 + rnd() * 0.06;
      vel[n * 3 + 1] = 0.26 + rnd() * 0.12;
      vel[n * 3 + 2] = (rnd() - 0.5) * 0.06;
      tmp.set(COLORS[k]);
      col[n * 3] = tmp.r;
      col[n * 3 + 1] = tmp.g;
      col[n * 3 + 2] = tmp.b;
      size[n] = SIZES[k];
      return;
    }
  };
  const setFuel = (i: number): void => {
    st.fuel = i;
    showShip(i);
  };
  const update = (dt: number): void => {
    if (st.idle) {
      st.idleT += dt;
      if (st.idleT > 6) {
        st.idleT = 0;
        setFuel((st.fuel + 1) % 4);
      }
    }
    st.acc += dt;
    while (st.acc > 0.05) {
      st.acc -= 0.05;
      emit();
    }
    for (let n = 0; n < NP; n++) {
      if (age[n]! < 0) {
        alpha[n] = 0;
        continue;
      }
      age[n] = age[n]! + dt;
      const u = age[n]! / life[n]!;
      if (u >= 1) {
        age[n] = -1;
        alpha[n] = 0;
        continue;
      }
      pos[n * 3] = pos[n * 3]! + vel[n * 3]! * dt;
      pos[n * 3 + 1] = pos[n * 3 + 1]! + vel[n * 3 + 1]! * dt;
      pos[n * 3 + 2] = pos[n * 3 + 2]! + vel[n * 3 + 2]! * dt;
      vel[n * 3 + 1] = vel[n * 3 + 1]! * (1 - 0.15 * dt);
      alpha[n] = Math.min(1, u * 8) * (1 - u) * 0.95;
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.getAttribute('color').needsUpdate = true;
    geo.getAttribute('aSize').needsUpdate = true;
    geo.getAttribute('aAlpha').needsUpdate = true;
    kit.renderer.getSize(sz2);
    const h = sz2.y;
    smokeMat.uniforms.uScale!.value = (h * 0.5) / Math.tan((kit.camera.fov * Math.PI) / 360);
  };
  const exp = new FuelExperience(g, () => cur, st, setFuel);
  return { object: g, experience: exp, update };
}

class FuelExperience implements Experience {
  private tags = new THREE.Group();
  private badge: HTMLElement | null = null;
  private legend: HTMLElement | null = null;
  private seg: ReturnType<ExperienceCtx['panel']['choices']> | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private note: HTMLElement | null = null;
  private nameTag: THREE.Sprite | null = null;

  constructor(
    private obj: THREE.Group,
    private ship: () => ShipModel,
    private st: { fuel: number; idle: boolean; idleT: number },
    private setFuel: (i: number) => void
  ) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.fuels;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    this.st.idle = false;
    this.seg = x.panel.choices([...T.names], (i) => this.pick(i), this.st.fuel);
    this.card = x.panel.card();
    this.badge = document.createElement('div');
    this.badge.style.cssText = 'margin:8px 0;font-weight:800;font-size:13px;display:none';
    x.panel.body.appendChild(this.badge);
    const lt = x.panel.text(T.outTitle, 'mk-exp-note');
    void lt;
    this.legend = document.createElement('div');
    this.legend.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 8px';
    x.panel.body.appendChild(this.legend);
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.dual);
    x.panel.text(T.common, 'mk-exp-note');
    x.panel.text(T.simple, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const wp = this.obj.localToWorld(new THREE.Vector3(0, 0.1, 0));
    x.focus({ pos: [wp.x + 0.9, wp.y + 1.5, wp.z + 3.0], target: [wp.x + 0.05, wp.y + 0.55, wp.z] }, 1.0);
    x.setOrbitLimits(1.8, 6);
    this.pick(this.st.fuel, true);
  }

  private pick(i: number, first = false): void {
    const T = NOW.fuels;
    this.setFuel(i);
    this.seg?.set(i);
    this.card?.set(T.names[i]!, T.sub[i]!, '');
    if (!first) sfx('blip', 0.6);
    if (this.badge) {
      const k = T.badgeKind[i]!;
      this.badge.style.display = k ? 'block' : 'none';
      this.badge.innerHTML = '';
      if (k) {
        const chip = document.createElement('span');
        chip.textContent = k;
        chip.style.cssText = `display:inline-block;padding:3px 10px;border-radius:99px;margin-right:8px;color:#0c1824;background:${i === 2 ? '#52d6a0' : '#f3c64d'}`;
        const t = document.createElement('span');
        t.textContent = T.badge[i]!;
        t.style.fontWeight = '600';
        this.badge.append(chip, t);
      }
    }
    if (this.legend) {
      this.legend.innerHTML = '';
      for (const key of T.outs[i]!) {
        const chip = document.createElement('span');
        chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700';
        const dot = document.createElement('i');
        dot.style.cssText = `width:12px;height:12px;border-radius:50%;background:#${COLORS[key as Kind].toString(16).padStart(6, '0')};box-shadow:0 0 0 1px rgba(255,255,255,.45)`;
        chip.append(dot, (T.out as Record<string, string>)[key]!);
        this.legend.appendChild(chip);
      }
    }
    if (this.note) this.note.textContent = T.outNote[i]!;
    if (this.nameTag) {
      this.tags.remove(this.nameTag);
      disposeTree(this.nameTag);
    }
    const t = tag(T.names[i]!, 0.13);
    const sh = this.ship();
    const p = this.obj.localToWorld(new THREE.Vector3(sh.group.position.x + sh.funnelX - 0.55, sh.group.position.y + sh.height + 0.1, 0));
    t.position.copy(p);
    this.tags.add(t);
    this.nameTag = t;
  }

  update(): void {}

  exit(): void {
    this.st.idle = true;
    this.st.idleT = 0;
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.nameTag = null;
  }
}
