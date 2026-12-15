// 에너지 마을 미니어처 부품: 태양 전지판, 집, 파워월, 메가팩, 나무, 전선 곡선. (글자 없음)
import * as THREE from 'three';
import { darkMetal, emissive, matte, stainless } from '../../kit/mats';
import { mergeStatic } from '../../kit/merge';

/** 꺾은선 곡선(FlowDots 가 쓴다) */
export function polyline(pts: [number, number, number][]): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < pts.length - 1; i++) {
    path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]!), new THREE.Vector3(...pts[i + 1]!)));
  }
  return path;
}

let solarTex: THREE.CanvasTexture | null = null;
/** 태양 전지판 무늬(진한 파랑 셀 + 은색 격자) — 모든 전지판이 함께 쓴다 */
function solarMap(): THREE.CanvasTexture {
  if (solarTex) return solarTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c3ccd6';
  g.fillRect(0, 0, 256, 160);
  const cols = 6;
  const rows = 4;
  const cw = 256 / cols;
  const ch = 160 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const gr = g.createLinearGradient(x * cw, y * ch, (x + 1) * cw, (y + 1) * ch);
      gr.addColorStop(0, '#16306b');
      gr.addColorStop(1, '#0b1c45');
      g.fillStyle = gr;
      g.fillRect(x * cw + 2, y * ch + 2, cw - 4, ch - 4);
      g.strokeStyle = 'rgba(190,205,230,0.55)';
      g.lineWidth = 1;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(x * cw + (cw / 4) * k, y * ch + 2);
        g.lineTo(x * cw + (cw / 4) * k, (y + 1) * ch - 2);
        g.stroke();
      }
    }
  }
  solarTex = new THREE.CanvasTexture(c);
  solarTex.colorSpace = THREE.SRGBColorSpace;
  solarTex.anisotropy = 4;
  solarTex.userData.keep = true;
  return solarTex;
}

export function solarMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: solarMap(), color: 0xffffff, metalness: 0.55, roughness: 0.22, envMapIntensity: 1.4 });
}

/** 마을·발전소가 함께 쓰는 재질 묶음 */
export interface Mats {
  solar: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  wallA: THREE.MeshStandardMaterial;
  wallB: THREE.MeshStandardMaterial;
  wallC: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  ledGreen: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  pad: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
}

export function makeMats(): Mats {
  return {
    solar: solarMat(),
    frame: stainless({ color: 0xb8c0ca, rough: 0.4 }),
    roof: matte(0x4a3f3c, 0.8),
    wallA: matte(0xe9e4d8, 0.7),
    wallB: matte(0xd5dde6, 0.7),
    wallC: matte(0xe8d4c2, 0.7),
    window: new THREE.MeshStandardMaterial({ color: 0x10151c, emissive: 0xffc46b, emissiveIntensity: 0, metalness: 0.1, roughness: 0.3 }),
    door: matte(0x6b4a33, 0.6),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4, metalness: 0.05, emissive: 0x6a727c }),
    ledGreen: emissive(0x3fe07a, 4),
    dark: darkMetal({ color: 0x23282f }),
    leaf: matte(0x2f7a45, 0.8),
    trunk: matte(0x5a3d28, 0.9),
    ground: new THREE.MeshStandardMaterial({ color: 0x3a6b46, roughness: 0.95, metalness: 0 }),
    pad: matte(0x8d949c, 0.9),
    road: matte(0x2b2e33, 0.85)
  };
}

/** 집 한 채(지붕 남쪽 면에 태양 전지판, 옆벽에 파워월). 원점 = 바닥 가운데, 앞면(+z)에 창·문 */
export function makeHouse(m: Mats, wall: THREE.MeshStandardMaterial, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const w = 0.5;
  const d = 0.4;
  const wh = 0.28;
  const rh = 0.16;
  const ov = 0.03;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), wall);
  body.position.y = wh / 2;
  g.add(body);
  // 박공 지붕(능선이 x 방향)
  const sh = new THREE.Shape();
  sh.moveTo(-d / 2 - ov, 0);
  sh.lineTo(d / 2 + ov, 0);
  sh.lineTo(0, rh);
  sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.06, bevelEnabled: false });
  rg.rotateY(-Math.PI / 2);
  rg.translate((w + 0.06) / 2, 0, 0);
  const roof = new THREE.Mesh(rg, m.roof);
  roof.position.y = wh;
  g.add(roof);
  // 지붕 남쪽(+z) 면 태양 전지판
  const slopeDz = d / 2 + ov;
  const th = Math.atan2(rh, slopeDz);
  const sl = Math.hypot(slopeDz, rh);
  const pw = w * 0.82;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.008, sl * 0.78), m.solar);
  panel.rotation.x = th;
  panel.position.set(0, wh + rh / 2 + 0.008, slopeDz / 2 + 0.004);
  g.add(panel);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.012, 0.006, sl * 0.78 + 0.012), m.frame);
  frame.rotation.x = th;
  frame.position.set(0, wh + rh / 2 + 0.003, slopeDz / 2 + 0.002);
  g.add(frame);
  // 앞면 창 둘 + 문
  for (const wx of [-0.15, 0.15]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.085), m.window);
    win.position.set(wx, 0.19, d / 2 + 0.002);
    g.add(win);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.14), m.door);
  door.position.set(0, 0.07, d / 2 + 0.002);
  g.add(door);
  // 옆벽 파워월(흰 판 + 초록 불)
  const pwall = makePowerwall(m, 0.5);
  pwall.rotation.y = Math.PI / 2;
  pwall.position.set(w / 2 + 0.002, 0.1, 0.02);
  g.add(pwall);
  g.scale.setScalar(scale);
  return g;
}

/** 가정용 배터리 파워월 — 흰 납작한 판(원점 = 아래 가운데, 앞면 +z). size 1 = 높이 0.3 */
export function makePowerwall(m: Mats, size = 1): THREE.Group {
  const g = new THREE.Group();
  const h = 0.3 * size;
  const w = 0.17 * size;
  const t = 0.06 * size;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m.white);
  body.position.y = h / 2;
  g.add(body);
  const led = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h * 0.035, 0.004), m.ledGreen);
  led.position.set(0, h * 0.82, t / 2 + 0.002);
  g.add(led);
  const seam = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.003, 0.003), m.dark);
  seam.position.set(0, h * 0.7, t / 2 + 0.001);
  g.add(seam);
  return g;
}

/** 메가팩 한 대(긴 흰 상자 + 아래 받침 + 앞 환기살 + 충전 눈금). 원점 = 바닥 가운데, 앞면 +z */
export interface Megapack {
  group: THREE.Group;
  /** 충전 눈금 막대(scale.x 0~1) */
  bar: THREE.Mesh;
  barMat: THREE.MeshStandardMaterial;
}
export function makeMegapack(m: Mats, size = 1): Megapack {
  const g = new THREE.Group();
  const w = 0.46 * size;
  const h = 0.2 * size;
  const d = 0.22 * size;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.025 * size, d + 0.02), m.dark);
  plinth.position.y = 0.0125 * size;
  g.add(plinth);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.white);
  body.position.y = 0.025 * size + h / 2;
  g.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.012 * size, d + 0.01), m.frame);
  lid.position.y = 0.025 * size + h + 0.006 * size;
  g.add(lid);
  // 앞 문짝 이음매(세로 줄) + 아래 환기살 + 지붕 팬 덮개
  const n = 5;
  for (let i = 1; i < n; i++) {
    // 이음매 앞면(d/2 + 3 mm)은 환기살·눈금 띠 앞면(d/2 + 4 mm)보다 1 mm 뒤 — 같은 평면이면 엇갈리는 곳이 깜박인다
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.004 * size, h * 0.9, 0.003), m.frame);
    v.position.set(-w / 2 + (w / n) * i, 0.025 * size + h / 2, d / 2 + 0.0015);
    g.add(v);
  }
  const vent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, h * 0.1, 0.004), m.dark);
  vent.position.set(0, 0.025 * size + h * 0.14, d / 2 + 0.002);
  g.add(vent);
  for (const fx of [-w * 0.3, 0, w * 0.3]) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.3, d * 0.3, 0.008 * size, 20), m.dark);
    fan.position.set(fx, 0.025 * size + h + 0.016 * size, 0);
    g.add(fan);
  }
  // 충전 눈금(앞면 위쪽 띠)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.016 * size, 0.004), m.dark);
  trough.position.set(0, 0.025 * size + h * 0.86, d / 2 + 0.002);
  g.add(trough);
  const barMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x3fe07a, emissiveIntensity: 3.5 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012 * size, 0.006), barMat);
  bar.geometry.translate(0.5, 0, 0);
  bar.scale.x = w * 0.8;
  bar.position.set(-w * 0.4, 0.025 * size + h * 0.86, d / 2 + 0.004);
  g.add(bar);
  mergeStatic(g, [bar]);
  return { group: g, bar, barMat };
}

/** 나무(원뿔 두 겹 + 줄기) */
export function makeTree(m: Mats, s = 1): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * s, 0.025 * s, 0.1 * s, 6), m.trunk);
  t.position.y = 0.05 * s;
  g.add(t);
  const a = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.22 * s, 8), m.leaf);
  a.position.y = 0.2 * s;
  g.add(a);
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.17 * s, 8), m.leaf);
  b.position.y = 0.33 * s;
  g.add(b);
  return g;
}

/** 지상 태양광 판 줄(InstancedMesh 한 번 + 받침대). 기울기 tilt, 남쪽(+z)을 본다 */
export function makeSolarField(
  m: Mats,
  cols: number,
  rows: number,
  sx: number,
  sz: number,
  pw = 0.52,
  pd = 0.32
): { group: THREE.Group; panels: THREE.InstancedMesh } {
  const g = new THREE.Group();
  const tilt = (30 * Math.PI) / 180;
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(pw, 0.012, pd), m.solar, cols * rows);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 1, 0.014), m.frame, cols * rows * 2);
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(pw + 0.014, 0.008, pd + 0.014), m.frame, cols * rows);
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(tilt, 0, 0);
  q.setFromEuler(e);
  let i = 0;
  let pi = 0;
  const hLow = 0.04;
  const rise = Math.sin(tilt) * pd;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * sx;
      const z = (r - (rows - 1) / 2) * sz;
      const cy = hLow + rise / 2 + 0.02;
      mat.compose(new THREE.Vector3(x, cy + 0.007, z), q, new THREE.Vector3(1, 1, 1));
      panels.setMatrixAt(i, mat);
      mat.compose(new THREE.Vector3(x, cy, z), q, new THREE.Vector3(1, 1, 1));
      frames.setMatrixAt(i, mat);
      i++;
      // 받침대: 낮은 앞(+z) 가장자리와 높은 뒤(-z) 가장자리
      const frontY = cy - (rise / 2) * 1;
      const backY = cy + rise / 2;
      for (const [zz, yy] of [
        [z + (Math.cos(tilt) * pd) / 2 - 0.01, frontY],
        [z - (Math.cos(tilt) * pd) / 2 + 0.01, backY]
      ] as const) {
        mat.compose(new THREE.Vector3(x, yy / 2, zz), new THREE.Quaternion(), new THREE.Vector3(1, yy, 1));
        posts.setMatrixAt(pi++, mat);
      }
    }
  }
  panels.instanceMatrix.needsUpdate = true;
  frames.instanceMatrix.needsUpdate = true;
  posts.instanceMatrix.needsUpdate = true;
  g.add(frames, panels, posts);
  return { group: g, panels };
}
