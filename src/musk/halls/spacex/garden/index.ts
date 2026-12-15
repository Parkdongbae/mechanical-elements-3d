// 로켓 정원(PRD 4-2 A): 1/12 축척 로켓 일곱 대 + 1/12 사람 인형 + 이름 난간 + 아래에서 올려 비추는 조명.
// 받침(긴 단)은 x −24.6…−8.2, z −12.4…−7.6. 난간은 z −6.9.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import { buildRocket, type RocketId } from '../rockets';
import { TEXT } from '../data';
import { bakeInstances, light, type Ctx, type Zone } from '../tech/common';
import { gloss } from '../../../kit/mats';
import { FONT, css, wrapText } from '../../../kit/text';
import { lightPool } from '../../../kit/fx';

const S = 1 / 12;
const Z = -10;
const X0 = -24.6;
const X1 = -8.2;
const LINEUP: { id: RocketId; x: number }[] = [
  { id: 'falcon1', x: -23.4 },
  { id: 'falcon9', x: -21.6 },
  { id: 'falconHeavy', x: -19.4 },
  { id: 'dragon', x: -17.4 },
  { id: 'starship1', x: -14.8 },
  { id: 'starship2', x: -12.2 },
  { id: 'starship3', x: -9.6 }
];
const PLINTH_H = 0.35;

/** 1/12 사람 인형(키 1.7 m → 약 14 cm) */
function person(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const k = 1.7 * S;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(k * 0.13, k * 0.42, 4, 10), mat);
  body.position.y = k * 0.58;
  const head = new THREE.Mesh(new THREE.SphereGeometry(k * 0.075, 12, 10), mat);
  head.position.y = k * 0.93;
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(k * 0.05, k * 0.34, 3, 8), mat);
    leg.position.set(sx * k * 0.06, k * 0.22, 0);
    g.add(leg);
  }
  g.add(body, head);
  return g;
}

function railTexture(): THREE.CanvasTexture {
  const W = 4096;
  const H = 300;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#111723');
  bg.addColorStop(1, '#070a10');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = css(0x3f6fd8);
  g.fillRect(0, 0, W, 6);
  const k = W / (X1 - X0);
  // 왼쪽 끝: 축척 표시
  g.textBaseline = 'top';
  for (const r of LINEUP) {
    const cx = (r.x - X0) * k;
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = `900 66px ${FONT}`;
    g.fillText(TEXT.garden.names[r.id] ?? '', cx, 34);
    g.font = `500 32px ${FONT}`;
    g.fillStyle = '#aebbd0';
    const lines = wrapText(g, TEXT.garden.notes[r.id] ?? '', 520);
    lines.slice(0, 3).forEach((l, i) => g.fillText(l, cx, 120 + i * 42));
    // 위쪽 삼각 표시(로켓 쪽)
    g.fillStyle = css(0x5b8cff);
    g.beginPath();
    g.moveTo(cx - 16, 8);
    g.lineTo(cx + 16, 8);
    g.lineTo(cx, 24);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

class GardenExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  constructor(private heights: Record<string, number>, private marker: THREE.Mesh) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    x.panel.title(TEXT.garden.title, TEXT.garden.kicker);
    x.panel.text(TEXT.garden.desc.slice(0, 2));
    this.card = x.panel.card();
    x.panel.text(TEXT.garden.pick, 'mk-exp-note');
    x.panel.choices(
      LINEUP.map((r) => TEXT.garden.names[r.id] ?? r.id),
      (i) => this.pick(i),
      LINEUP.length - 1
    );
    x.panel.text(TEXT.garden.desc.slice(2), 'mk-exp-small');
    x.setOrbitLimits(2.5, 16);
    this.marker.visible = true;
    this.pick(LINEUP.length - 1, true);
  }
  private pick(i: number, first = false): void {
    const r = LINEUP[i]!;
    const h = this.heights[r.id] ?? 3;
    const d = Math.max(2.6, h * 0.95);
    this.x?.focus({ pos: [r.x + d * 0.35, PLINTH_H + h * 0.45 + 0.6, Z + d], target: [r.x, PLINTH_H + h * 0.48, Z] }, first ? 1.1 : 0.8);
    this.card?.set(TEXT.garden.names[r.id] ?? '', TEXT.garden.notes[r.id] ?? '', TEXT.garden.person);
    this.marker.position.set(r.x, PLINTH_H + 0.006, Z);
  }
  update(): void {}
  exit(): void {
    this.marker.visible = false;
    this.x = null;
  }
}

export function buildGarden(c: Ctx): Zone {
  const { kit, P, M } = c;
  // ── 긴 받침 단 ──
  const w = X1 - X0;
  const cx = (X0 + X1) / 2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, PLINTH_H, 4.8), M.plinth);
  base.position.set(cx, PLINTH_H / 2, Z);
  base.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, 4.7), M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(cx, PLINTH_H + 0.002, Z);
  top.receiveShadow = true;
  c.statics.add(base, top);
  for (const dz of [-2.4, 2.4]) {
    // 빛 줄 끝면이 받침 끝면과 한 평면이면 깜박인다 — 양 끝을 5 mm 씩 짧게
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, 0.025, 0.025), M.glow);
    strip.position.set(cx, PLINTH_H - 0.02, Z + dz * 1.002);
    c.statics.add(strip);
  }
  // 로켓마다 둥근 발사대 표시(빛 고리)
  const padMat = M.glowWhite;
  for (const r of LINEUP) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.62, 48), padMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(r.x, PLINTH_H + 0.004, Z);
    c.statics.add(ring);
  }
  kit.collider.addBox(cx, Z, w / 2 + 0.05, 2.45);

  // ── 로켓 ──
  const heights: Record<string, number> = {};
  const personMat = P.get('rk:white', () => gloss(0xf3f3ef, 0.3));
  for (const r of LINEUP) {
    const m = buildRocket(r.id, S);
    heights[r.id] = m.height;
    m.group.position.set(r.x, PLINTH_H, Z);
    bakeInstances(m.group);
    P.canon(m.group);
    c.statics.add(m.group);
    // 사람 인형(로켓 앞 오른쪽)
    const p = person(personMat);
    p.position.set(r.x + (r.id === 'falconHeavy' ? 0.75 : 0.55), PLINTH_H, Z + 0.7);
    p.rotation.y = 0.4;
    c.statics.add(p);
  }

  // ── 이름 난간(비스듬한 글자판) ──
  const railZ = -6.9;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, 0.3), M.plinth);
  rail.position.set(cx, 0.4, railZ);
  c.statics.add(rail);
  const tex = railTexture();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(w, (w * 300) / 4096),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.3 })
  );
  board.position.set(cx, 0.86, railZ + 0.05);
  board.rotation.x = -0.95;
  kit.root.add(board);
  kit.collider.addBox(cx, railZ, w / 2, 0.2);

  // ── 조명: 위에서 하나(그림자) + 아래에서 올려 비추는 세 개 ──
  light(c, [cx, 11.6, -3.5], [cx, 2.5, Z], { intensity: 900, angle: 0.62 });
  for (const x of [-21.5, -16.5, -11.2]) {
    light(c, [x, PLINTH_H + 0.15, Z + 2.2], [x + 0.3, 9.5, Z - 0.6], { color: 0xcfe0ff, intensity: 260, angle: 0.36, cone: 0.06 });
  }

  // 고른 로켓 아래 빛 고리(체험 중에만)
  const marker = lightPool(0.9, 0x8fc2ff, 0.9);
  marker.visible = false;
  kit.root.add(marker);

  kit.station({
    id: 'rocket-garden',
    title: TEXT.garden.title,
    pos: [cx, -6.0],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 6.5,
    bubbleY: 1.7,
    verb: TEXT.garden.verb,
    experience: new GardenExperience(heights, marker)
  });

  return { stations: 1, update() {}, dispose() {} };
}
