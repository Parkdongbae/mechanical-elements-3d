// 조립 라인 소품(방 안 라인과 체험 공장이 함께 쓴다): 작업자 인형(얼굴 없음), 바닥 컨베이어, 차 받침 대차,
// 용접 지그·매단 용접 집게, 도장 부스, 들어 올리는 승강대, 체인 호이스트, 부품 선반·작업대, 검사 조명 틀.
// 1 = 1 m, 원점 = 바닥. 같은 재질을 함께 써서 mergeStatic 으로 그리기 호출을 줄인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONT } from '../../../../musk/kit/text';

/** 라인 공통 재질(한 장면에 한 벌) */
export class LineMats {
  readonly frame = new THREE.MeshStandardMaterial({ color: 0x3d4a3f, metalness: 0.55, roughness: 0.55 });
  readonly yellow = new THREE.MeshStandardMaterial({ color: 0xe0a91c, metalness: 0.3, roughness: 0.5 });
  readonly steel = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, metalness: 0.85, roughness: 0.35 });
  readonly dark = new THREE.MeshStandardMaterial({ color: 0x23272b, metalness: 0.6, roughness: 0.6 });
  readonly rubber = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, metalness: 0, roughness: 0.92 });
  readonly wood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, metalness: 0, roughness: 0.85 });
  readonly booth = new THREE.MeshStandardMaterial({ color: 0xd9dcd6, metalness: 0.1, roughness: 0.7 });
  readonly boothDark = new THREE.MeshStandardMaterial({ color: 0x6b7470, metalness: 0.3, roughness: 0.6 });
  readonly lamp = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff2d6, emissiveIntensity: 2.2, roughness: 0.6 });
  readonly red = new THREE.MeshStandardMaterial({ color: 0xc0392b, metalness: 0.2, roughness: 0.5 });
  readonly green = new THREE.MeshStandardMaterial({ color: 0x2e8b57, metalness: 0.2, roughness: 0.5 });
  readonly bare = new THREE.MeshStandardMaterial({ color: 0x8e979e, metalness: 0.8, roughness: 0.42 });
  readonly glassM = new THREE.MeshPhysicalMaterial({ color: 0xa9c4d2, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
  readonly seat = new THREE.MeshStandardMaterial({ color: 0x3b2f2a, metalness: 0, roughness: 0.8 });
  readonly engine = new THREE.MeshStandardMaterial({ color: 0x4a5056, metalness: 0.7, roughness: 0.45 });
  readonly cable = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.2, roughness: 0.8 });
  // 작업자
  readonly overall = new THREE.MeshStandardMaterial({ color: 0x4d6378, metalness: 0, roughness: 0.88 });
  readonly overall2 = new THREE.MeshStandardMaterial({ color: 0x6f6a52, metalness: 0, roughness: 0.88 });
  readonly skin = new THREE.MeshStandardMaterial({ color: 0xc9a080, metalness: 0, roughness: 0.75 });
  readonly cap = new THREE.MeshStandardMaterial({ color: 0xe7e2d2, metalness: 0, roughness: 0.7 });
  readonly boot = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0, roughness: 0.8 });
  list(): THREE.Material[] {
    return Object.values(this).filter((v): v is THREE.Material => v instanceof THREE.Material);
  }
  dispose(): void {
    for (const m of this.list()) m.dispose();
  }
}

export interface Worker {
  group: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  torso: THREE.Group;
}

/** 꼭짓점 색을 입힌 조각(작업자 한 덩어리로 합칠 때) */
function piece(geo: THREE.BufferGeometry, color: number, mat: THREE.Matrix4): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const keep = new THREE.BufferGeometry();
  keep.setAttribute('position', g.getAttribute('position'));
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  keep.setAttribute('normal', g.getAttribute('normal'));
  g = keep;
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.applyMatrix4(mat);
  return g;
}
const M = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));

let workerMat: THREE.MeshStandardMaterial | null = null;
/** 작업자 재질(꼭짓점 색 하나 — 여러 장면이 함께 쓰고 버리지 않는다) */
function wMat(): THREE.MeshStandardMaterial {
  if (!workerMat) {
    workerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    workerMat.userData.keep = true;
  }
  return workerMat;
}

/**
 * 작업자 인형(얼굴 없음, 키 약 1.7 m). 원점 = 발, +z 를 본다.
 * 다리·몸통·두 팔 네 덩어리(꼭짓점 색 재질 하나)로 그리기 호출을 줄인다.
 */
export function worker(_m: LineMats, alt = false): Worker {
  const SUIT = alt ? 0x6f6a52 : 0x4d6378;
  const SKIN = 0xc9a080;
  const CAP = alt ? 0xe0a91c : 0xe7e2d2;
  const BOOT = 0x2a2420;
  const mat = wMat();
  const g = new THREE.Group();
  const lower: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    lower.push(piece(new THREE.CylinderGeometry(0.075, 0.065, 0.8, 10), SUIT, M(s * 0.1, 0.5, 0)));
    lower.push(piece(new THREE.BoxGeometry(0.12, 0.1, 0.26), BOOT, M(s * 0.1, 0.05, 0.04)));
  }
  const legs = new THREE.Mesh(mergeGeometries(lower)!, mat);
  g.add(legs);
  lower.forEach((x) => x.dispose());
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  g.add(torso);
  const up: THREE.BufferGeometry[] = [
    piece(new THREE.CapsuleGeometry(0.17, 0.4, 4, 12), SUIT, M(0, 0.32, 0, 1, 1, 0.72)),
    piece(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 8), SKIN, M(0, 0.63, 0)),
    piece(new THREE.SphereGeometry(0.105, 16, 12), SKIN, M(0, 0.76, 0, 1, 1.1, 1)),
    piece(new THREE.SphereGeometry(0.112, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), CAP, M(0, 0.79, 0)),
    piece(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 14, 1, false, -Math.PI / 2, Math.PI), CAP, M(0, 0.79, 0.06))
  ];
  torso.add(new THREE.Mesh(mergeGeometries(up)!, mat));
  up.forEach((x) => x.dispose());
  const arm = (s: number): THREE.Group => {
    const a = new THREE.Group();
    a.position.set(s * 0.215, 0.56, 0);
    const parts = [piece(new THREE.CapsuleGeometry(0.052, 0.48, 4, 8), SUIT, M(0, -0.27, 0)), piece(new THREE.SphereGeometry(0.05, 10, 8), SKIN, M(0, -0.56, 0))];
    a.add(new THREE.Mesh(mergeGeometries(parts)!, mat));
    parts.forEach((x) => x.dispose());
    torso.add(a);
    return a;
  };
  const armL = arm(1);
  const armR = arm(-1);
  armL.rotation.z = 0.08;
  armR.rotation.z = -0.08;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { group: g, armL, armR, torso };
}

/** 작업 동작(0 = 쉼, 1 = 일함): 팔을 앞으로 들어 손을 놀리고 몸을 조금 숙인다 */
export function poseWorker(w: Worker, k: number, t: number, phase = 0): void {
  const s = Math.sin(t * 7 + phase);
  w.armL.rotation.x = -k * (1.05 + 0.25 * s);
  w.armR.rotation.x = -k * (0.95 - 0.25 * s);
  w.torso.rotation.x = k * 0.16;
  w.torso.position.y = 0.88 - k * 0.03;
}

/** 바닥 컨베이어(정적 틀): x 방향으로 len m, 가운데 원점, 판 윗면 y = SLAT_Y */
export const SLAT_Y = 0.3;
export const CONV_W = 1.9;

export function conveyorFrame(m: LineMats, len: number): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.12), m.yellow);
    rail.position.set(0, 0.17, s * (CONV_W / 2 + 0.06));
    g.add(rail);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.2), m.dark);
    lip.position.set(0, 0.355, s * (CONV_W / 2 + 0.06));
    g.add(lip);
  }
  // 바닥 틀(판 아래 어두운 통)
  const tub = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, CONV_W), m.dark);
  tub.position.y = 0.1;
  g.add(tub);
  // 끝 덮개(양 끝 구동 바퀴 통)
  for (const s of [-1, 1]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, CONV_W + 0.1, 20), m.frame);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(s * (len / 2 - 0.05), 0.15, 0);
    g.add(drum);
  }
  return g;
}

/** 흐르는 판(텍스처 offset 을 움직인다) */
export function conveyorSlats(len: number): { mesh: THREE.Mesh; tex: THREE.CanvasTexture; pitch: number } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a3f44';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#5b6167';
  g.fillRect(0, 0, 220, 64);
  g.fillStyle = '#6d747b';
  g.fillRect(0, 0, 220, 8);
  g.fillStyle = '#2a2e32';
  g.fillRect(220, 0, 36, 64);
  // 줄 자국
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 6; i++) g.fillRect(20 + i * 34, 0, 3, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const pitch = 0.32;
  tex.repeat.set(len / pitch, 1);
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, CONV_W), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.55 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = SLAT_Y;
  return { mesh, tex, pitch };
}

/** 차 받침 대차(판 위를 함께 흐른다): 받침 기둥 네 개. 원점 = 판 윗면. posts 는 높이를 줄일 수 있다 */
export const CARRIER_H = 0.32;
export function carrier(m: LineMats): { group: THREE.Group; posts: THREE.Group } {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 1.2), m.frame);
  base.position.y = 0.04;
  g.add(base);
  const posts = new THREE.Group();
  posts.position.y = 0.08;
  for (const sx of [-1.05, 1.05])
    for (const sz of [-0.55, 0.55]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, CARRIER_H - 0.08, 10), m.yellow);
      p.position.set(sx, (CARRIER_H - 0.08) / 2, sz);
      posts.add(p);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.14), m.rubber);
      pad.position.set(sx, CARRIER_H - 0.08 + 0.017, sz);
      posts.add(pad);
    }
  g.add(posts);
  return { group: g, posts };
}

/** 머리 위 I형 들보(x 방향 len m, 높이 y) + 매단 기둥 */
export function overheadBeam(m: LineMats, len: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const web = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.03), m.frame);
  web.position.set(0, y, z);
  g.add(web);
  for (const dy of [-0.15, 0.15]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.025, 0.18), m.frame);
    fl.position.set(0, y + dy, z);
    g.add(fl);
  }
  return g;
}

/** 매단 점용접 집게(용접 지그 위 균형 장치에서 늘어뜨린 C 모양 집게). 원점 = 매단 점 */
export function weldGun(m: LineMats, drop: number): THREE.Group {
  const g = new THREE.Group();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, drop, 6), m.cable);
  cable.position.y = -drop / 2;
  g.add(cable);
  const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14), m.yellow);
  bal.position.y = -0.05;
  g.add(bal);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.2), m.dark);
  body.position.y = -drop - 0.1;
  g.add(body);
  const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 20, Math.PI * 1.3), m.steel);
  c.rotation.z = Math.PI * 0.85;
  c.position.y = -drop - 0.34;
  g.add(c);
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.018, 6, 16, Math.PI), m.cable);
  hose.position.set(0.12, -drop + 0.2, 0);
  hose.rotation.y = Math.PI / 2;
  g.add(hose);
  return g;
}

/** 용접 지그(차체 둘레 노란 틀과 누름쇠). 원점 = 차 자리 가운데 바닥, 차 길이 방향 = x */
export function weldJig(m: LineMats): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-2.4, 2.4])
    for (const sz of [-1.35, 1.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), m.yellow);
      post.position.set(sx, 0.75, sz);
      g.add(post);
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.45), m.red);
      clamp.position.set(sx * 0.82, 1.0, sz * 0.86);
      g.add(clamp);
    }
  for (const sz of [-1.35, 1.35]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.94, 0.12, 0.12), m.yellow);
    rail.position.set(0, 1.5, sz);
    g.add(rail);
  }
  return g;
}

/** 도장 부스(앞뒤가 뚫린 상자, 지붕에 조명 판). 길이 len(x), 폭 w(z), 높이 h */
export function paintBooth(m: LineMats, len: number, w: number, h: number, openFront = true): THREE.Group {
  const g = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.08), m.booth);
  back.position.set(0, h / 2, -w / 2);
  g.add(back);
  if (!openFront) {
    const front = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.08), m.booth);
    front.position.set(0, h - 0.45, w / 2);
    g.add(front);
  } else {
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.08), m.booth);
    lintel.position.set(0, h - 0.25, w / 2);
    g.add(lintel);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.1, w + 0.16), m.boothDark);
  roof.position.set(0, h + 0.05, 0);
  g.add(roof);
  // 기둥(네 모서리 + 뒷벽 가운데)
  for (const sx of [-len / 2, len / 2])
    for (const sz of [-w / 2, w / 2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, 0.12), m.boothDark);
      p.position.set(sx, h / 2, sz);
      g.add(p);
    }
  // 지붕 조명 판(아래를 본다)
  for (const sx of [-len / 4, len / 4]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(len * 0.38, 0.03, w * 0.55), m.lamp);
    l.position.set(sx, h - 0.02, 0);
    g.add(l);
  }
  // 바닥 격자(물 받이) 띠
  const grate = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, 0.04, 0.5), m.dark);
  grate.position.set(0, 0.02, -w / 2 + 0.4);
  g.add(grate);
  return g;
}

/** 바닥 승강대(아래에서 올리는 받침): table 의 y 를 바꾼다. 원점 = 바닥 */
export function liftTable(m: LineMats): { group: THREE.Group; table: THREE.Group; arms: THREE.Group } {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.9), m.frame);
  base.position.y = 0.05;
  g.add(base);
  const arms = new THREE.Group();
  arms.position.y = 0.1;
  for (const sz of [-0.38, 0.38])
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.05), m.yellow);
      a.rotation.z = s * 0.35;
      a.position.set(0, 0.22, sz);
      arms.add(a);
    }
  g.add(arms);
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.9), m.yellow);
  top.position.y = -0.04;
  table.add(top);
  table.position.y = 0.55;
  g.add(table);
  return { group: g, table, arms };
}

/** 체인 호이스트(들보 아래 바퀴 차 + 몸통 + 늘어진 체인 + 갈고리). 원점 = 들보 아래면 */
export function chainHoist(m: LineMats, drop: number): { group: THREE.Group; hook: THREE.Group; chain: THREE.Mesh } {
  const g = new THREE.Group();
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), m.dark);
  trolley.position.y = -0.06;
  g.add(trolley);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 16), m.yellow);
  body.rotation.x = Math.PI / 2;
  body.position.y = -0.3;
  g.add(body);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), m.steel);
  chain.position.y = -0.45 - drop / 2;
  chain.scale.y = drop;
  g.add(chain);
  const hook = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.08), m.yellow);
  hook.add(hb);
  const hk = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 12, Math.PI * 1.4), m.steel);
  hk.position.y = -0.11;
  hk.rotation.z = Math.PI * 0.8;
  hook.add(hk);
  hook.position.y = -0.45 - drop;
  g.add(hook);
  // 손으로 당기는 체인 고리
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.008, 4, 16), m.steel);
  pull.position.set(0.18, -0.9, 0);
  pull.scale.y = 4;
  g.add(pull);
  return { group: g, hook, chain };
}

/** 작업대(나무 판 + 쇠다리 + 공구 몇 개) */
export function workbench(m: LineMats, len = 1.6): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.7), m.wood);
  top.position.y = 0.88;
  g.add(top);
  for (const sx of [-len / 2 + 0.06, len / 2 - 0.06])
    for (const sz of [-0.3, 0.3]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), m.frame);
      l.position.set(sx, 0.425, sz);
      g.add(l);
    }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(len - 0.1, 0.03, 0.62), m.frame);
  shelf.position.y = 0.25;
  g.add(shelf);
  const vise = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), m.dark);
  vise.position.set(len / 2 - 0.2, 0.97, 0.18);
  g.add(vise);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.2), m.red);
  box.position.set(-len / 4, 0.98, -0.15);
  g.add(box);
  return g;
}

/** 부품 선반(철 틀 3단) — 위에 놓을 것은 따로 */
export function rack(m: LineMats, len = 2, h = 1.6, d = 0.6): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-len / 2, len / 2])
    for (const sz of [-d / 2, d / 2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), m.frame);
      p.position.set(sx, h / 2, sz);
      g.add(p);
    }
  for (const y of [0.15, h / 2, h - 0.03]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, d), m.frame);
    s.position.y = y;
    g.add(s);
  }
  return g;
}

/** 타이어 한 개(바퀴 둘레 반지름 r, 폭 w, x 축으로 누움) */
export function tireGeo(r = 0.29, w = 0.17): THREE.BufferGeometry {
  const t = new THREE.TorusGeometry(r - 0.07, 0.075, 10, 24);
  t.scale(1, 1, w / 0.15);
  t.rotateY(Math.PI / 2);
  return t;
}

/** 검사 조명 틀(문 모양, 안쪽에 형광등 줄) */
export function inspectArch(m: LineMats, w = 3.4, h = 2.6): THREE.Group {
  const g = new THREE.Group();
  for (const sz of [-w / 2, w / 2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), m.frame);
    p.position.set(0, h / 2, sz);
    g.add(p);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.5, 0.05), m.lamp);
    tube.position.set(0, h / 2, sz * 0.94);
    g.add(tube);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, w + 0.16), m.frame);
  top.position.y = h;
  g.add(top);
  const tt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, w - 0.4), m.lamp);
  tt.position.y = h - 0.12;
  g.add(tt);
  return g;
}

/** 캔버스 텍스처 하나 */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 공정 간판(매단 판) 텍스처: 큰 번호 + 이름 + 작은 설명 */
export function stepSignTex(num: string, name: string, note: string, color: string): THREE.CanvasTexture {
  return canvasTex(512, 200, (g) => {
    g.fillStyle = '#f3efe2';
    g.fillRect(0, 0, 512, 200);
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 14);
    g.fillRect(0, 186, 512, 14);
    g.fillStyle = '#1d232b';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `900 92px ${FONT}`;
    g.fillStyle = color;
    g.fillText(num, 22, 100);
    g.fillStyle = '#1d232b';
    g.font = `900 56px ${FONT}`;
    g.fillText(name, 130, note ? 82 : 100);
    if (note) {
      g.font = `700 26px ${FONT}`;
      g.fillStyle = '#4a5260';
      g.fillText(note, 132, 140);
    }
  });
}

/** 바닥 흐름 화살표(노란 V 줄) 텍스처 — x 방향으로 반복 */
export function arrowStripTex(): THREE.CanvasTexture {
  const t = canvasTex(256, 128, (g) => {
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#e8b21f';
    g.beginPath();
    g.moveTo(60, 16);
    g.lineTo(150, 64);
    g.lineTo(60, 112);
    g.lineTo(96, 112);
    g.lineTo(186, 64);
    g.lineTo(96, 16);
    g.closePath();
    g.fill();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
