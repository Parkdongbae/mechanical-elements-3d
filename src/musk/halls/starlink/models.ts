// 스타링크 관 모형: 위성(접히는 태양 전지판), 스타십 우주선 윗부분(위성 내보내는 문), 접시 안테나, 휴대폰, 집, 지상국.
// 로고 없이 실물의 특징(비례·구조)만 살린 코드 모형. 단위 m.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { darkMetal, emissive, gloss, heatTile, matte, stainless } from '../../kit/mats';
import { mergeStatic } from '../../kit/merge';
import { FONT } from '../../kit/text';

// ───────── 태양 전지 무늬 ─────────

let cellCanvas: HTMLCanvasElement | null = null;
function cellImage(): HTMLCanvasElement {
  if (cellCanvas) return cellCanvas;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 512, 256);
  gr.addColorStop(0, '#0b1a3c');
  gr.addColorStop(1, '#13285a');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 256);
  // 셀(작은 네모) + 은색 버스선
  const cw = 512 / 16;
  const ch = 256 / 8;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 16; x++) {
      const v = 18 + ((x * 7 + y * 13) % 5) * 3;
      g.fillStyle = `rgb(${v},${v + 22},${v + 70})`;
      g.fillRect(x * cw + 2, y * ch + 2, cw - 4, ch - 4);
      g.fillStyle = 'rgba(190,200,215,0.55)';
      g.fillRect(x * cw + 2, y * ch + ch / 2 - 0.5, cw - 4, 1);
    }
  g.strokeStyle = 'rgba(200,210,225,0.8)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 509, 253);
  cellCanvas = c;
  return c;
}

/** 태양 전지판 재질(새 텍스처) */
export function solarMat(): THREE.MeshStandardMaterial {
  const t = new THREE.CanvasTexture(cellImage());
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.22, emissive: 0x0a1a44, emissiveIntensity: 0.35 });
}

// ───────── 위성 ─────────

export interface SatModel {
  group: THREE.Group;
  /** 0 = 접힘(본체 위에 포개짐), 1 = 다 펼침 */
  setDeploy(k: number): void;
  /** 부품 자리(설명 표시용, group 좌표) */
  spots: THREE.Vector3[];
  /** 레이저 단자 빛 */
  lasers: THREE.Mesh[];
  thruster: THREE.Object3D;
}

/**
 * 스타링크형 위성: 납작한 본체(길이 L) + 한쪽으로 길게 펼쳐지는 아코디언 태양 전지판.
 * 본체 길이 방향 = x, 위(해를 보는 쪽) = +y, 안테나 면 = -y(땅을 봄).
 */
export function satellite(o: { L?: number; segs?: number; simple?: boolean } = {}): SatModel {
  const L = o.L ?? 1;
  const W = L * 0.58;
  const T = L * 0.09;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  if (o.simple) return simpleSat(g, L, W, T, o.segs ?? 4);
  // 본체: 은회색 판 + 위쪽 어두운 덮개 + 아래 위상 배열 안테나 4장
  const shell = new THREE.Mesh(new RoundedBoxGeometry(L, T, W, 3, T * 0.25), new THREE.MeshStandardMaterial({ color: 0xaeb6c0, metalness: 0.9, roughness: 0.32 }));
  body.add(shell);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, T * 0.08, W * 0.92), new THREE.MeshStandardMaterial({ color: 0x1c2027, metalness: 0.6, roughness: 0.5 }));
  lid.position.y = T / 2 + T * 0.03;
  body.add(lid);
  // 금박 단열 띠(옆면)
  const foil = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, T * 0.5, W * 1.006), new THREE.MeshStandardMaterial({ color: 0xc89a3a, metalness: 1, roughness: 0.38 }));
  body.add(foil);
  const antM = new THREE.MeshStandardMaterial({ color: 0x2e333b, metalness: 0.3, roughness: 0.55 });
  const spots: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(L * 0.2, T * 0.1, W * 0.7), antM);
    a.position.set(-L * 0.36 + i * L * 0.24, -T / 2 - T * 0.04, 0);
    body.add(a);
  }
  spots.push(new THREE.Vector3(L * 0.1, -T * 0.6, 0));
  // 레이저 통신 장치 3개(작은 원통 + 빛나는 렌즈)
  const lasers: THREE.Mesh[] = [];
  const lensM = emissive(0x40f0ff, 4);
  for (const [x, z] of [
    [-L * 0.32, W * 0.32],
    [-L * 0.32, -W * 0.32],
    [L * 0.05, W * 0.36]
  ] as const) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(T * 0.42, T * 0.5, T * 0.7, 18), darkMetal({ color: 0x3a3f46 }));
    can.position.set(x, -T / 2 - T * 0.35, z);
    body.add(can);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(T * 0.3, 18), lensM);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, -T / 2 - T * 0.71, z);
    body.add(lens);
    lasers.push(lens);
  }
  spots.push(new THREE.Vector3(-L * 0.32, -T * 1.1, W * 0.32));
  // 홀 추력기(이온 엔진) — 뒤쪽 끝
  const thruster = new THREE.Group();
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(T * 0.35, T * 0.45, T * 0.5, 18, 1, true), darkMetal({ color: 0x55595f }));
  nozzle.rotation.z = Math.PI / 2;
  thruster.add(nozzle);
  const ion = new THREE.Mesh(new THREE.CircleGeometry(T * 0.32, 18), emissive(0x7a8cff, 3));
  ion.rotation.y = -Math.PI / 2;
  ion.position.x = -T * 0.24;
  thruster.add(ion);
  thruster.position.set(-L / 2 - T * 0.2, 0, -W * 0.25);
  body.add(thruster);
  spots.push(new THREE.Vector3(0, T * 0.6, 0));

  // 태양 전지판: 본체 +x 끝 윗모서리 돛대에서 시작
  const segs = o.segs ?? 6;
  const PL = L * 0.92; // 한 장 길이
  const PW = W * 0.95;
  const PT = T * 0.12;
  const sm = solarMat();
  const frameM = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.7, roughness: 0.35 });
  const root = new THREE.Group();
  root.position.set(L / 2, T / 2 + PT / 2, 0);
  body.add(root);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(T * 0.12, T * 0.12, T * 0.9, 10), frameM);
  mast.rotation.z = Math.PI / 2;
  mast.position.set(T * 0.3, -PT / 2, 0);
  root.add(mast);
  const hinges: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  const arm = new THREE.Group();
  arm.position.x = T * 0.7;
  root.add(arm);
  parent = arm;
  for (let i = 0; i < segs; i++) {
    const h = new THREE.Group();
    // 경첩: 첫 장은 돛대 끝, 다음부터 앞 장의 끝. 위·아래 모서리 번갈아
    const top = i % 2 === 1;
    // 앞 장의 위·아래 면 끝(첫 장은 두께 가운데가 기준이라 반 두께)
    if (i > 0) h.position.set(PL, i === 1 ? PT / 2 : top ? PT : -PT, 0);
    parent.add(h);
    const p = new THREE.Mesh(new THREE.BoxGeometry(PL * 0.985, PT, PW), sm);
    p.position.set(PL / 2, i > 0 ? (top ? -PT / 2 : PT / 2) : 0, 0);
    h.add(p);
    hinges.push(h);
    parent = h;
  }
  spots.push(new THREE.Vector3(L / 2 + PL * 2, T * 0.6, 0));

  const setDeploy = (k: number): void => {
    // 1) 돛대가 전지판 묶음을 본체 위에서 옆으로 세워 내놓는다 2) 아코디언이 펴진다
    const k0 = smooth01(k / 0.3);
    const k1 = smooth01((k - 0.22) / 0.78);
    root.rotation.y = Math.PI * (1 - k0);
    root.position.y = T / 2 + PT / 2 + (1 - k0) * PT;
    const th = Math.PI * (1 - k1);
    hinges.forEach((h, i) => {
      if (i === 0) return;
      h.rotation.z = (i % 2 === 1 ? 1 : -1) * th * 0.995;
    });
  };
  setDeploy(1);
  // 본체의 움직이지 않는 부품은 재질별로 합친다(그리기 호출 줄이기). 렌즈 재질은 그대로라 빛 세기 바꾸기는 계속 된다
  mergeStatic(body, [root]);
  return { group: g, setDeploy, spots, lasers, thruster };
}

/** 멀리서 보는 작은 위성(그리기 호출 3개): 본체 + 펼친 전지판 한 줄 + 레이저 빛 */
function simpleSat(g: THREE.Group, L: number, W: number, T: number, segs: number): SatModel {
  const body = new THREE.Mesh(new RoundedBoxGeometry(L, T, W, 2, T * 0.25), new THREE.MeshStandardMaterial({ color: 0xaeb6c0, metalness: 0.9, roughness: 0.32 }));
  g.add(body);
  const PL = L * 0.92 * segs;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(PL, T * 0.12, W * 0.95), solarMat());
  const sm = panel.material as THREE.MeshStandardMaterial;
  sm.map!.repeat.set(segs, 1);
  sm.map!.wrapS = THREE.RepeatWrapping;
  panel.position.set(L / 2 + T * 0.7 + PL / 2, T / 2, 0);
  g.add(panel);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(T * 0.35, 10, 8), emissive(0x40f0ff, 4));
  lens.position.set(-L * 0.32, -T * 0.75, 0);
  g.add(lens);
  return { group: g, setDeploy: () => {}, spots: [], lasers: [lens], thruster: new THREE.Group() };
}

function smooth01(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** 납작한 위성 하나(스타십에서 나오는 V3 — 전지판 접힌 상태, 작게 단순하게) */
export function flatSat(L: number): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new RoundedBoxGeometry(L, L * 0.07, L * 0.55, 2, L * 0.015), new THREE.MeshStandardMaterial({ color: 0xa9b1bb, metalness: 0.9, roughness: 0.3 }));
  g.add(b);
  const top = new THREE.Mesh(new THREE.BoxGeometry(L * 0.94, L * 0.02, L * 0.5), solarMat());
  top.position.y = L * 0.045;
  g.add(top);
  return g;
}

// ───────── 스타십 우주선(윗부분) ─────────

export interface ShipModel {
  group: THREE.Group;
  /** 위성 내보내는 문(0 닫힘 ~ 1 열림) */
  setDoor(k: number): void;
  /** 문 앞(위성이 나오는 자리, group 좌표)과 나가는 방향 */
  doorPos: THREE.Vector3;
  doorDir: THREE.Vector3;
}

/**
 * 스타십 우주선: 지름 D, 길이 = D × 52/9(실물 비례). +y 가 코, 원점 = 엔진 쪽 끝 가운데.
 * 배 쪽(-z)은 검은 열 차폐 타일, 옆에 위성 내보내는 긴 문(+z 쪽 = 등).
 */
export function ship(D: number): ShipModel {
  const g = new THREE.Group();
  const R = D / 2;
  const Hs = (D * 52) / 9;
  const bodyH = Hs * 0.74;
  const st = stainless({ rough: 0.22 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bodyH, 64, 1, true), st);
  body.position.y = bodyH / 2;
  g.add(body);
  // 코(오자이브)
  const nose: THREE.Vector2[] = [];
  const NH = Hs - bodyH;
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const r = R * Math.sqrt(Math.max(0, 1 - Math.pow(k, 1.6))) * (1 - 0.08 * k);
    nose.push(new THREE.Vector2(Math.max(0.0005, r), bodyH + k * NH));
  }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(nose, 64), st));
  // 배 쪽 타일(반원통) + 코 타일
  const tileM = heatTile(10, 18);
  const tiles = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.004, R * 1.004, bodyH, 48, 1, true, Math.PI * 0.5, Math.PI), tileM);
  tiles.position.y = bodyH / 2;
  g.add(tiles);
  const noseT: THREE.Vector2[] = nose.map((p) => new THREE.Vector2(p.x * 1.004, p.y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(noseT, 48, Math.PI * 0.5, Math.PI), heatTile(6, 6)));
  // 용접선
  const seamM = darkMetal({ color: 0x9aa1a9, rough: 0.45 });
  for (let i = 1; i < 12; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.002, D * 0.0025, 4, 64), seamM);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = (i / 12) * bodyH;
    g.add(ring);
  }
  // 플랩: 뒤 2장(크게), 앞 2장(작게) — 배 쪽으로 살짝 치우쳐 붙는다
  const flapM = darkMetal({ color: 0x1e2126, rough: 0.5 });
  const flap = (y: number, len: number, w: number, side: number, tip = 0.6): void => {
    const s = new THREE.Shape();
    s.moveTo(0, -len / 2);
    s.lineTo(w, -len / 2 + len * 0.12);
    s.lineTo(w * tip + (1 - tip) * w * 0.6, len / 2);
    s.lineTo(0, len / 2);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D * 0.02, bevelEnabled: false }), flapM);
    m.geometry.translate(0, 0, -D * 0.01);
    m.position.set(side * R * 0.96, y, -R * 0.25);
    if (side < 0) m.rotation.y = Math.PI;
    g.add(m);
  };
  for (const s of [-1, 1]) {
    flap(bodyH * 0.12, Hs * 0.2, D * 0.42, s);
    flap(bodyH + NH * 0.25, NH * 0.45, D * 0.24, s, 0.4);
  }
  // 엔진 6기(안 3 = 해수면용, 바깥 3 = 진공용 큰 종)
  const bellM = darkMetal({ color: 0x4a4e55, rough: 0.35 });
  const bell = (rOut: number, len: number, x: number, z: number): void => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      pts.push(new THREE.Vector2(rOut * (0.32 + 0.68 * Math.pow(k, 0.7)), -k * len));
    }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bellM);
    (m.material as THREE.Material).side = THREE.DoubleSide;
    m.position.set(x, 0, z);
    g.add(m);
  };
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    bell(R * 0.13, R * 0.3, Math.cos(a) * R * 0.22, Math.sin(a) * R * 0.22);
    const b = a + Math.PI / 3;
    bell(R * 0.27, R * 0.62, Math.cos(b) * R * 0.6, Math.sin(b) * R * 0.6);
  }
  const aft = new THREE.Mesh(new THREE.CircleGeometry(R, 48), darkMetal({ color: 0x23262b }));
  aft.rotation.x = Math.PI / 2;
  g.add(aft);
  // 위성 내보내는 문(등 쪽 +z, 몸통 위쪽): 안쪽 어두운 틈 + 열리는 판
  const doorY = bodyH * 0.72;
  const doorH = bodyH * 0.13;
  const doorA = 0.5; // 문이 차지하는 각(rad)
  const slot = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.995, R * 0.995, doorH, 12, 1, true, -doorA / 2, doorA), new THREE.MeshBasicMaterial({ color: 0x020203, side: THREE.DoubleSide }));
  slot.position.y = doorY;
  g.add(slot);
  const door = new THREE.Group();
  door.position.set(0, doorY + doorH / 2, 0);
  const leaf = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.006, R * 1.006, doorH, 12, 1, true, -doorA / 2, doorA), stainless({ rough: 0.3 }));
  (leaf.material as THREE.Material).side = THREE.DoubleSide;
  leaf.position.y = -doorH / 2;
  door.add(leaf);
  g.add(door);
  // 안쪽 위성 더미(빛을 받아 보이게)
  const stackM = solarMat();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(R * 0.7, doorH * 0.18, R * 0.4), stackM);
    s.position.set(0, doorY - doorH * 0.3 + i * doorH * 0.28, R * 0.55);
    g.add(s);
  }
  mergeStatic(g, [door]);
  return {
    group: g,
    setDoor(k: number) {
      // 문 위쪽 모서리를 축으로 바깥으로 들어 올린다(축 = 접선 방향 x)
      door.position.z = R;
      leaf.position.z = -R;
      door.rotation.x = -k * 1.3;
    },
    doorPos: new THREE.Vector3(0, doorY, R * 1.05),
    doorDir: new THREE.Vector3(0, 0, 1)
  };
}

// ───────── 접시 안테나(사각 위상 배열 단말) ─────────

/** 사각 접시 안테나(너비 w) + 받침다리. 앞면이 +y 에서 기울기 tilt 만큼 하늘을 본다 */
export function dishTerminal(w: number, tilt = 0.35): { group: THREE.Group; face: THREE.Object3D } {
  const g = new THREE.Group();
  const h = w * 0.68;
  const t = w * 0.07;
  const head = new THREE.Group();
  const shell = new THREE.Mesh(new RoundedBoxGeometry(w, t, h, 4, t * 0.45), gloss(0xf1f3f6, 0.3));
  head.add(shell);
  const face = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, t * 0.2, h * 0.92, 3, t * 0.08), gloss(0xe6e9ee, 0.42));
  face.position.y = t * 0.45;
  head.add(face);
  head.position.y = w * 0.62;
  head.rotation.x = -tilt;
  g.add(head);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.025, w * 0.03, w * 0.6, 14), darkMetal({ color: 0x8f959c, rough: 0.3 }));
  leg.position.y = w * 0.3;
  leg.rotation.x = -0.15;
  g.add(leg);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.16, w * 0.19, w * 0.035, 32), gloss(0xe8ebef, 0.35));
  foot.position.y = w * 0.017;
  g.add(foot);
  mergeStatic(g);
  return { group: g, face: head };
}

// ───────── 휴대폰 ─────────

export interface PhoneModel {
  group: THREE.Group;
  setScreen(lines: string[], connected: boolean, bars: number): void;
}

/** 휴대폰 확대 모형(높이 H). 화면 글은 data.ts 에서 */
export function phone(H: number): PhoneModel {
  const g = new THREE.Group();
  const W = H * 0.48;
  const T = H * 0.055;
  const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, T, 6, W * 0.12), new THREE.MeshPhysicalMaterial({ color: 0x23272e, metalness: 0.8, roughness: 0.25, clearcoat: 1 }));
  g.add(body);
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 1000;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, H * 0.93), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  scr.position.z = T / 2 + 0.002;
  g.add(scr);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(W * 0.03, 16), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  cam.position.set(0, H * 0.43, T / 2 + 0.004);
  g.add(cam);
  const draw = (lines: string[], connected: boolean, bars: number): void => {
    const x = c.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 0, 1000);
    gr.addColorStop(0, '#0b1d33');
    gr.addColorStop(1, '#04070d');
    x.fillStyle = gr;
    x.fillRect(0, 0, 480, 1000);
    // 위쪽 상태 줄: 신호 막대 + 위성 그림
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i < bars ? '#7fffe0' : 'rgba(255,255,255,0.18)';
      x.fillRect(40 + i * 22, 70 - i * 12, 14, 18 + i * 12);
    }
    x.save();
    x.translate(400, 64);
    x.fillStyle = connected ? '#7fffe0' : 'rgba(255,255,255,0.3)';
    x.fillRect(-10, -8, 20, 16);
    x.fillRect(-38, -5, 24, 10);
    x.fillRect(14, -5, 24, 10);
    x.restore();
    // 큰 위성 그림과 글
    x.save();
    x.translate(240, 380);
    x.strokeStyle = connected ? '#7fffe0' : 'rgba(255,255,255,0.25)';
    x.lineWidth = 6;
    for (let k = 1; k <= 3; k++) {
      x.globalAlpha = connected ? 1 - k * 0.22 : 0.3;
      x.beginPath();
      x.arc(0, 60, 40 + k * 44, -Math.PI * 0.78, -Math.PI * 0.22);
      x.stroke();
    }
    x.globalAlpha = 1;
    x.fillStyle = connected ? '#ffffff' : 'rgba(255,255,255,0.4)';
    x.fillRect(-26, 40, 52, 34);
    x.fillStyle = connected ? '#3a7bd5' : 'rgba(80,100,130,0.5)';
    x.fillRect(-110, 48, 76, 18);
    x.fillRect(34, 48, 76, 18);
    x.restore();
    x.textAlign = 'center';
    x.fillStyle = '#ffffff';
    x.font = `800 46px ${FONT}`;
    lines.forEach((l, i) => {
      x.font = i === 0 ? `900 52px ${FONT}` : `600 36px ${FONT}`;
      x.fillStyle = i === 0 ? (connected ? '#7fffe0' : '#ffffff') : '#b8c7da';
      x.fillText(l, 240, 600 + i * 70);
    });
    tex.needsUpdate = true;
  };
  draw([], false, 0);
  return { group: g, setScreen: draw };
}

// ───────── 집·지상국 ─────────

/** 작은 집(지붕에 접시 안테나) — 너비 w */
export function house(w: number): { group: THREE.Group; dishTop: THREE.Vector3 } {
  const g = new THREE.Group();
  const d = w * 0.8;
  const h = w * 0.55;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matte(0xd9d4c7, 0.8));
  walls.position.y = h / 2;
  g.add(walls);
  const roof = new THREE.Shape();
  roof.moveTo(-w * 0.58, 0);
  roof.lineTo(0, w * 0.34);
  roof.lineTo(w * 0.58, 0);
  roof.lineTo(-w * 0.58, 0);
  const rm = new THREE.Mesh(new THREE.ExtrudeGeometry(roof, { depth: d * 1.12, bevelEnabled: false }), matte(0x6b3a2e, 0.7));
  rm.geometry.translate(0, 0, -d * 0.56);
  rm.position.y = h;
  g.add(rm);
  const winM = emissive(0xffc77a, 1.6, 0x332211);
  for (const x of [-w * 0.25, w * 0.25]) {
    const wi = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.18, h * 0.3), winM);
    wi.position.set(x, h * 0.55, d / 2 + 0.002);
    g.add(wi);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.16, h * 0.5), matte(0x3b2a22));
  door.position.set(0, h * 0.25, d / 2 + 0.002);
  g.add(door);
  const dish = dishTerminal(w * 0.32, 0.3);
  dish.group.position.set(w * 0.22, h + w * 0.12, 0);
  g.add(dish.group);
  mergeStatic(g);
  return { group: g, dishTop: new THREE.Vector3(w * 0.22, h + w * 0.12 + w * 0.32 * 0.65, 0) };
}

/** 지상국(게이트웨이): 하얀 둥근 덮개 안테나 3개 + 건물 — 너비 w */
export function gateway(w: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.12, w * 0.6), matte(0x9aa3ad, 0.7));
  base.position.y = w * 0.06;
  g.add(base);
  const domeM = gloss(0xf4f6f8, 0.35);
  for (let i = 0; i < 3; i++) {
    const dm = new THREE.Mesh(new THREE.SphereGeometry(w * 0.16, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), domeM);
    dm.position.set(-w * 0.32 + i * w * 0.32, w * 0.22, 0);
    g.add(dm);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.1, w * 0.12, w * 0.12, 16), matte(0x8a929c));
    st.position.set(dm.position.x, w * 0.16, 0);
    g.add(st);
  }
  mergeStatic(g);
  return g;
}
