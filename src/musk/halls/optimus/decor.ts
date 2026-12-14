// 옵티머스 관 꾸미기 — 북쪽 벽 공장 벽화, 은회색 금속 벽 패널·기둥·빛줄, 전시장 소품(이 전시의 모형), 바닥 빛 고리·안내 선.
// 그리기 호출을 아끼려고 모두 한 그룹에 만든 뒤 재질별로 합친다(mergeStatic). 천장 등기구도 합친다.

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import { mergeStatic } from '../../kit/merge';
import { emissive } from '../../kit/mats';
import { FONT } from '../../kit/text';
import { TEXT } from './data';

const W = 28;
const D = 24;
const H = 6.5;
type WallId = 'n' | 's' | 'w' | 'e';

/** 벽 좌표(a = 벽을 따라가는 월드 좌표, 벽에서 off 만큼 안쪽)에 물체를 놓는다 */
function onWall(o: THREE.Object3D, wall: WallId, a: number, y: number, off: number): THREE.Object3D {
  if (wall === 'n') o.position.set(a, y, -D / 2 + off);
  else if (wall === 's') o.position.set(a, y, D / 2 - off);
  else if (wall === 'w') o.position.set(-W / 2 + off, y, a);
  else o.position.set(W / 2 - off, y, a);
  o.rotation.y = wall === 'n' ? 0 : wall === 's' ? Math.PI : wall === 'w' ? Math.PI / 2 : -Math.PI / 2;
  return o;
}

/** 금속 벽판 무늬(이음매·은은한 결) — 한 장 = 2.4 m × 2.7 m */
function cladTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#9da5b0');
  bg.addColorStop(0.5, '#c3c9d1');
  bg.addColorStop(1, '#a7aeb8');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  // 가로 결
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * S;
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,46,56'},${0.03 + Math.random() * 0.04})`;
    g.fillRect(0, y, S, 1);
  }
  // 이음매(판 테두리) + 가운데 가로 이음
  g.fillStyle = '#4a515c';
  g.fillRect(0, 0, S, 5);
  g.fillRect(0, 0, 5, S);
  g.fillRect(0, S * 0.5 - 2, S, 3);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(5, 5, S - 5, 2);
  g.fillRect(5, 5, 2, S - 5);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 소품 이름표 한 장 그림(여러 줄을 한 그림에 — 한 번에 그린다) */
function labelAtlas(rows: string[]): THREE.CanvasTexture {
  const Wp = 1024;
  const Hr = 160;
  const cv = document.createElement('canvas');
  cv.width = Wp;
  cv.height = Hr * rows.length;
  const g = cv.getContext('2d')!;
  rows.forEach((title, i) => {
    const y0 = i * Hr;
    g.fillStyle = '#0d1117';
    g.fillRect(0, y0, Wp, Hr);
    g.fillStyle = '#dfe5ec';
    g.fillRect(0, y0, 10, Hr);
    g.strokeStyle = 'rgba(200,210,222,0.55)';
    g.lineWidth = 4;
    g.strokeRect(2, y0 + 2, Wp - 4, Hr - 4);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `800 64px ${FONT}`;
    g.fillText(title, 44, y0 + 58);
    g.fillStyle = '#aab6c4';
    g.font = `500 36px ${FONT}`;
    g.fillText(TEXT.props.note, 46, y0 + 118);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

interface Mats {
  clad: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  shell: THREE.MeshPhysicalMaterial;
  glow: THREE.MeshStandardMaterial;
  label: THREE.MeshBasicMaterial;
}

export interface Decor {
  dispose(): void;
}

/** 꾸미기 전부. 전시대·조명을 다 만든 뒤에 부른다(등기구 합치기 때문) */
export function buildDecor(kit: HallKit, color: number): Decor {
  const root = new THREE.Group();
  root.name = 'opt-decor';
  const labelRows = [TEXT.props.arm, TEXT.props.joint, TEXT.props.dock, TEXT.props.service, TEXT.props.rack];
  const cladTex = cladTexture();
  const labelTex = labelAtlas(labelRows);
  const M: Mats = {
    clad: new THREE.MeshStandardMaterial({ color: 0xffffff, map: cladTex, metalness: 0.45, roughness: 0.4, emissive: 0x3a4048, emissiveMap: cladTex }),
    // 밝은 전시장: 기둥·띠를 짙은 금속 대신 중간 회색으로(흰 벽에서 검은 틀처럼 튀지 않게)
    dark: kit.bright ? new THREE.MeshStandardMaterial({ color: 0x8d96a2, metalness: 0.35, roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0x272c34, metalness: 0.7, roughness: 0.34 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb8c0ca, metalness: 0.8, roughness: 0.28, emissive: 0x15181c }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0xe9ecf0, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x1a1c20 }),
    glow: emissive(0xf2f6ff, 3),
    label: new THREE.MeshBasicMaterial({ map: labelTex, toneMapped: false })
  };
  M.label.color.setScalar(0.92);

  const add = (m: THREE.Object3D): THREE.Object3D => {
    root.add(m);
    return m;
  };
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D = root, ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    parent.add(m);
    return m;
  };
  const cyl = (mat: THREE.Material, r: number, h: number, x: number, y: number, z: number, parent: THREE.Object3D, axis: 'x' | 'y' | 'z' = 'y', seg = 20): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    m.position.set(x, y, z);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    parent.add(m);
    return m;
  };
  const cap = (mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, parent: THREE.Object3D, rz = Math.PI / 2, rx = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    parent.add(m);
    return m;
  };
  /** 이름표(그림의 row 번째 줄) */
  const label = (row: number, w: number, x: number, y: number, z: number, parent: THREE.Object3D, ry = 0, tilt = 0): void => {
    const geo = new THREE.PlaneGeometry(w, w * (160 / 1024));
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const n = labelRows.length;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / n);
    const m = new THREE.Mesh(geo, M.label);
    m.position.set(x, y, z);
    m.rotation.set(-tilt, ry, 0, 'YXZ');
    parent.add(m);
  };

  // ───────── 1. 북쪽 벽 공장 벽화(factory.jpg 의 벽·빛줄 띠 + 바닥 반사 조금) ─────────
  const tex = new THREE.TextureLoader().load('/musk/bg/factory.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const muralY0 = 0.2;
  const muralH = 5.0;
  {
    const geo = new THREE.PlaneGeometry(W, muralH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    // 가로 0.004~0.984(오른쪽 흰 테 빼기), 세로: 그림 위에서 290~649 px(천장 끝·벽 띠·바닥 반사 조금)
    const v0 = 1 - 649 / 1024;
    const v1 = 1 - 290 / 1024;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.004 + uv.getX(i) * 0.98, v0 + uv.getY(i) * (v1 - v0));
    const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false });
    mat.color.setScalar(kit.bright ? 1.25 : 0.92);
    const m = new THREE.Mesh(geo, mat);
    onWall(m, 'n', 0, muralY0 + muralH / 2, 0.058);
    m.userData.noAO = true;
    kit.root.add(m);
    // 벽화 위 빛 띠 + 그 위 짙은 금속 띠
    onWall(box(M.glow, W - 0.1, 0.05, 0.05, 0, 0, 0), 'n', 0, muralY0 + muralH + 0.03, 0.08);
    onWall(box(M.dark, W - 0.1, 0.5, 0.04, 0, 0, 0), 'n', 0, muralY0 + muralH + 0.3, 0.05);
  }

  // ───────── 2. 다른 벽: 은회색 금속판·빛줄·기둥 ─────────
  const cladY0 = 0.3;
  const cladY1 = 5.7;
  const cladPiece = (wall: WallId, a0: number, a1: number): void => {
    const len = a1 - a0;
    const h = cladY1 - cladY0;
    const geo = new THREE.PlaneGeometry(len, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 2.4), uv.getY(i) * (h / 2.7));
    const m = new THREE.Mesh(geo, M.clad);
    onWall(m, wall, (a0 + a1) / 2, (cladY0 + cladY1) / 2, 0.012);
    // 남쪽·서쪽은 벽 그룹 +x 가 월드 -x/-z 라 a 방향과 반대지만 무늬는 대칭이라 상관없다
    root.add(m);
    // 빛줄 두 줄(사진의 벽처럼 위·아래)
    for (const y of [3.35, 5.05]) onWall(box(M.glow, len, 0.045, 0.04, 0, 0, 0), wall, (a0 + a1) / 2, y, 0.03);
  };
  const column = (wall: WallId, a: number): void => {
    onWall(box(M.dark, 0.46, H, 0.24, 0, 0, 0), wall, a, H / 2, 0.12);
    onWall(box(M.glow, 0.035, H - 0.9, 0.02, 0, 0, 0), wall, a, (H - 0.9) / 2 + 0.3, 0.245);
    // 충돌(기둥이 벽에서 0.24 나와 있다)
    if (wall === 'w') kit.collider.addBox(-W / 2 + 0.12, a, 0.12, 0.23);
    else if (wall === 'e') kit.collider.addBox(W / 2 - 0.12, a, 0.12, 0.23);
    else if (wall === 's') kit.collider.addBox(a, D / 2 - 0.12, 0.23, 0.12);
  };
  for (const wall of ['w', 'e'] as const) {
    cladPiece(wall, -D / 2 + 0.05, D / 2 - 0.05);
    for (const a of [-8.0, -0.45, 8.0]) column(wall, a);
  }
  cladPiece('s', -W / 2 + 0.05, -2.15);
  cladPiece('s', 2.15, W / 2 - 0.05);
  for (const a of [-8.6, -3.2, 3.2, 8.6]) column('s', a);
  // 모서리 기둥
  for (const [x, z] of [
    [-W / 2 + 0.25, -D / 2 + 0.25],
    [W / 2 - 0.25, -D / 2 + 0.25],
    [-W / 2 + 0.25, D / 2 - 0.25],
    [W / 2 - 0.25, D / 2 - 0.25]
  ] as const)
    box(M.dark, 0.5, H, 0.5, x, H / 2, z);

  // ───────── 3. 소품(모두 이 전시의 모형) ─────────
  // (1) 팔·손 부품 진열대 — 손 전시대와 분류 작업대 사이
  {
    const g = new THREE.Group();
    g.position.set(-8.5, 0, -0.6);
    add(g);
    box(M.dark, 2.6, 0.06, 0.8, 0, 0.86, 0, g);
    box(M.metal, 2.62, 0.02, 0.82, 0, 0.9, 0, g);
    for (const sx of [-1.22, 1.22]) for (const sz of [-0.33, 0.33]) box(M.metal, 0.06, 0.83, 0.06, sx, 0.415, sz, g);
    box(M.dark, 2.44, 0.05, 0.66, 0, 0.18, 0, g);
    for (const sz of [-0.41, 0.41]) box(M.glow, 2.5, 0.02, 0.02, 0, 0.82, sz, g);
    const top = 0.91;
    // 받침 블록 위에 놓인 부품들
    const block = (x: number, z: number, w = 0.3, d = 0.22): void => void box(M.dark, w, 0.05, d, x, top + 0.025, z, g);
    // 윗팔 껍데기, 아래팔 껍데기
    block(-1.0, -0.1, 0.42);
    cap(M.shell, 0.075, 0.26, -1.0, top + 0.13, -0.1, g);
    block(-0.5, -0.1, 0.38);
    cap(M.shell, 0.062, 0.24, -0.5, top + 0.115, -0.1, g);
    // 팔꿈치·손목 관절 모듈
    block(-0.05, -0.12, 0.22);
    cyl(M.metal, 0.075, 0.1, -0.05, top + 0.125, -0.12, g, 'z');
    cyl(M.dark, 0.035, 0.11, -0.05, top + 0.125, -0.12, g, 'z');
    block(0.3, -0.12, 0.18);
    cyl(M.metal, 0.05, 0.08, 0.3, top + 0.1, -0.12, g, 'z');
    // 손가락 마디 줄
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 3; j++) cap(M.shell, 0.013, 0.035 - j * 0.006, -0.95 + i * 0.12, top + 0.02, 0.18 + j * 0.065, g, 0, Math.PI / 2);
    }
    // 손바닥 껍데기
    box(M.shell, 0.1, 0.03, 0.12, -0.1, top + 0.02, 0.2, g);
    // 세워 둔 팔 조립 모형(받침·기둥·윗팔·팔꿈치·아래팔)
    cyl(M.dark, 0.16, 0.04, 0.85, top + 0.02, 0, g, 'y', 28);
    cyl(M.metal, 0.02, 0.5, 0.85, top + 0.29, 0, g);
    const arm = new THREE.Group();
    arm.position.set(0.85, top + 0.56, 0);
    g.add(arm);
    cyl(M.metal, 0.06, 0.09, 0, 0, 0, arm, 'z');
    cap(M.shell, 0.06, 0.2, 0, -0.17, 0, arm, 0);
    cyl(M.metal, 0.05, 0.08, 0, -0.33, 0, arm, 'z');
    const fore = cap(M.shell, 0.05, 0.2, 0.15, -0.38, 0, arm, Math.PI / 2 - 0.35);
    void fore;
    label(0, 1.1, 0, 0.62, 0.415, g, 0, 0.12);
    label(0, 1.1, 0, 0.62, -0.415, g, Math.PI, 0.12);
    kit.collider.addBox(-8.5, -0.6, 1.35, 0.45);
  }
  // (2) 관절 모듈 진열대 — 균형 전시대와 액추에이터 사이, 가운데(서쪽)를 본다
  {
    const g = new THREE.Group();
    g.position.set(8.5, 0, -0.45);
    add(g);
    // 계단 받침: 앞(서쪽, -x) 낮은 단, 뒤 높은 단
    box(M.dark, 0.5, 0.5, 2.2, -0.2, 0.25, 0, g);
    box(M.dark, 0.4, 0.8, 2.2, 0.25, 0.4, 0, g);
    box(M.metal, 0.52, 0.02, 2.22, -0.2, 0.51, 0, g);
    box(M.metal, 0.42, 0.02, 2.22, 0.25, 0.81, 0, g);
    box(M.glow, 0.02, 0.02, 2.2, -0.46, 0.06, 0, g);
    box(M.glow, 0.02, 0.02, 2.2, 0.04, 0.55, 0, g);
    // 앞 단: 회전 모듈(작은 것 → 큰 것), 얼굴이 서쪽
    const sizes = [0.055, 0.07, 0.085, 0.1, 0.085, 0.07];
    sizes.forEach((r, i) => {
      const z = -0.85 + i * 0.34;
      cyl(M.metal, r, 0.1 + r * 0.4, -0.2, 0.52 + r + 0.02, z, g, 'x', 28);
      cyl(M.dark, r * 0.55, 0.13 + r * 0.4, -0.2, 0.52 + r + 0.02, z, g, 'x', 20);
      box(M.dark, 0.16, 0.02 + r, 0.12, -0.2, 0.52 + (0.02 + r) / 2, z, g);
    });
    // 뒤 단: 직선 모듈(몸통 + 나사 축) 세워 놓기
    for (let i = 0; i < 5; i++) {
      const z = -0.8 + i * 0.4;
      const h = 0.3 + (i % 2) * 0.08;
      cyl(M.metal, 0.042, h, 0.25, 0.82 + h / 2, z, g, 'y', 20);
      cyl(M.dark, 0.016, 0.16, 0.25, 0.82 + h + 0.08, z, g, 'y', 12);
      cyl(M.shell, 0.03, 0.03, 0.25, 0.82 + h + 0.17, z, g, 'y', 16);
    }
    label(1, 1.1, -0.47, 0.3, 0, g, -Math.PI / 2, 0);
    kit.collider.addBox(8.5, -0.45, 0.5, 1.15);
  }
  // (3) 충전 거치대 — 남서쪽, 북쪽을 본다(로봇은 없다)
  {
    const g = new THREE.Group();
    g.position.set(-10.6, 0, 10.9);
    g.rotation.y = Math.PI;
    add(g);
    box(M.dark, 1.1, 0.06, 1.0, 0, 0.03, 0, g);
    box(M.metal, 1.12, 0.012, 1.02, 0, 0.066, 0, g);
    // 발 자리 표시(빛)
    for (const sx of [-0.16, 0.16]) {
      box(M.glow, 0.14, 0.006, 0.02, sx, 0.075, 0.13, g);
      box(M.glow, 0.14, 0.006, 0.02, sx, 0.075, -0.13, g);
      box(M.glow, 0.02, 0.006, 0.26, sx - 0.07, 0.075, 0, g);
      box(M.glow, 0.02, 0.006, 0.26, sx + 0.07, 0.075, 0, g);
    }
    // 뒤 기둥 + 등 받침 + 상태 빛줄
    box(M.dark, 0.3, 1.9, 0.2, 0, 0.95, -0.4, g);
    box(M.metal, 0.32, 0.04, 0.22, 0, 1.92, -0.4, g);
    box(M.glow, 0.035, 1.2, 0.01, 0, 1.05, -0.295, g);
    box(M.shell, 0.56, 0.36, 0.08, 0, 1.3, -0.25, g);
    box(M.dark, 0.2, 0.1, 0.06, 0, 1.3, -0.19, g);
    // 벽으로 가는 전선
    cyl(M.dark, 0.025, 0.7, 0, 0.1, -0.75, g, 'z', 10);
    label(2, 0.9, 0, 0.32, -0.29, g, 0, 0);
    kit.collider.addBox(-10.6, 10.9, 0.6, 0.55);
  }
  // (4) 점검 거치대 + 공구 수레 — 남동쪽
  {
    const g = new THREE.Group();
    g.position.set(10.0, 0, 10.6);
    g.rotation.y = Math.PI;
    add(g);
    box(M.dark, 1.7, 0.05, 1.2, 0, 0.025, 0, g);
    for (const sx of [-0.75, 0.75]) {
      box(M.metal, 0.09, 2.4, 0.09, sx, 1.2, -0.35, g);
      box(M.metal, 0.09, 0.05, 0.9, sx, 0.075, -0.05, g);
    }
    box(M.metal, 1.6, 0.1, 0.1, 0, 2.4, -0.35, g);
    box(M.glow, 1.5, 0.02, 0.02, 0, 2.34, -0.29, g);
    // 매달린 고리·멜빵(빈 자리)
    cyl(M.dark, 0.01, 0.5, 0, 2.1, -0.35, g, 'y', 8);
    box(M.dark, 0.5, 0.05, 0.05, 0, 1.84, -0.35, g);
    for (const sx of [-0.22, 0.22]) box(M.dark, 0.04, 0.4, 0.04, sx, 1.62, -0.35, g);
    // 공구 수레
    const cx = -1.35;
    box(M.metal, 0.7, 0.8, 0.5, cx, 0.5, -0.1, g);
    for (let i = 0; i < 3; i++) box(M.dark, 0.66, 0.012, 0.01, cx, 0.3 + i * 0.22, 0.155, g);
    for (let i = 0; i < 3; i++) box(M.glow, 0.16, 0.012, 0.012, cx, 0.4 + i * 0.22, 0.158, g);
    box(M.dark, 0.74, 0.03, 0.54, cx, 0.92, -0.1, g);
    for (const sx of [-0.3, 0.3]) for (const sz of [-0.3, 0.1]) cyl(M.dark, 0.05, 0.03, cx + sx, 0.05, sz, g, 'x', 12);
    cyl(M.metal, 0.06, 0.1, cx - 0.15, 0.99, -0.1, g, 'y', 16);
    box(M.shell, 0.18, 0.06, 0.1, cx + 0.15, 0.97, -0.1, g);
    label(3, 0.9, 0, 0.36, 0.25, g, 0, 0.2);
    kit.collider.addBox(10.0, 10.6, 0.9, 0.62);
    kit.collider.addBox(10.0 + 1.35, 10.7, 0.4, 0.3);
  }
  // (5) 부품 보관 선반 — 북서·북동 구석 벽에 붙여
  for (const side of [-1, 1] as const) {
    const g = new THREE.Group();
    g.position.set(side * (W / 2 - 0.42), 0, -9.9);
    g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    add(g);
    const L = 2.3;
    for (const sx of [-L / 2, L / 2]) for (const sz of [-0.25, 0.25]) box(M.metal, 0.05, 2.1, 0.05, sx, 1.05, sz, g);
    for (const [i, y] of [0.12, 0.62, 1.12, 1.62, 2.08].entries()) {
      box(M.dark, L, 0.035, 0.55, 0, y, 0, g);
      if (i < 4) box(M.glow, L - 0.1, 0.012, 0.012, 0, y + 0.47, -0.2, g);
    }
    // 부품 상자(회색) + 위에 보이는 부품
    for (const [si, y] of [0.14, 0.64, 1.14, 1.64].entries()) {
      for (let k = 0; k < 4; k++) {
        const x = -0.83 + k * 0.55;
        box(M.metal, 0.46, 0.2, 0.4, x, y + 0.11, 0.02, g);
        if ((k + si) % 2 === 0) cap(M.shell, 0.045, 0.16, x, y + 0.25, 0.02, g);
        else cyl(M.dark, 0.06, 0.07, x, y + 0.255, 0.02, g, 'z');
      }
    }
    label(4, 1.0, 0, 2.28, 0.0, g, 0, 0);
    kit.collider.addBox(side * (W / 2 - 0.42), -9.9, 0.32, 1.2);
  }

  // ───────── 4. 바닥 안내 선(주제색 빛, 한 메시) ─────────
  {
    const lineMat = M.glow;
    const seg = (x0: number, z0: number, x1: number, z1: number): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, len), lineMat);
      m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2);
      m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      root.add(m);
    };
    const X = 4.6;
    // 들어선 자리에서 가운데 로봇까지(두 줄)
    for (const sx of [-0.9, 0.9]) seg(sx, 1.1, sx, 9.7);
    // 전시대를 잇는 둘레 길(네모)
    seg(-X, -7.6, X, -7.6);
    seg(-X, -7.6, -X, 8.2);
    seg(X, -7.6, X, 8.2);
    seg(-X, 8.2, -0.9, 8.2);
    seg(0.9, 8.2, X, 8.2);
    // 둘레 길 → 각 전시대 빛 고리
    seg(-X, -5.5, -6.4, -5.5);
    seg(X, -5.5, 5.65, -5.5);
    seg(-X, 4.6, -5.3, 4.6);
    seg(X, 4.6, 5.4, 4.6);
    seg(0, -7.6, 0, -8.4);
  }
  void color;

  // 등기구(천장 조명 통·렌즈) 합치기: 키트가 조명마다 새 재질로 만들어 각각 그려지던 것
  mergeFixtures(kit);

  mergeStatic(root);
  kit.root.add(root);

  return {
    dispose(): void {
      tex.dispose();
      cladTex.dispose();
      labelTex.dispose();
    }
  };
}

/** kit.spot 이 kit.root 에 바로 단 등기구(원기둥 통 + 원 렌즈) 를 재질 둘로 합친다 */
function mergeFixtures(kit: HallKit): void {
  const can = new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.7, roughness: 0.4 });
  const lens = emissive(0xf6f8ff, 6);
  const fixtures = new THREE.Group();
  fixtures.name = 'opt-fixtures';
  kit.root.add(fixtures);
  kit.root.updateMatrixWorld(true);
  for (const o of [...kit.root.children]) {
    if (o.type !== 'Group' || o.name || o.children.length !== 2) continue;
    const [a, b] = o.children as THREE.Mesh[];
    if (!a?.isMesh || !b?.isMesh) continue;
    if (a.geometry.type !== 'CylinderGeometry' || b.geometry.type !== 'CircleGeometry') continue;
    (a.material as THREE.Material).dispose();
    (b.material as THREE.Material).dispose();
    a.material = can;
    b.material = lens;
    fixtures.attach(o);
  }
  mergeStatic(fixtures);
}
