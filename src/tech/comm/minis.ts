// 통신기술 박물관 미니어처(로비 나선 연표·문 옆·준비 중 관 가운데) — docs/tech-text/comm/lobby.md 2절.
// 나선(아래 → 위): 봉수대 → 금속 활자 → 완목 신호탑 → 전신기 → 전화기 → 라디오 → 텔레비전 → 컴퓨터 → 통신 위성 → 스마트폰.
// 문 옆(관의 기둥 발명품): 봉수대(신호와 글) · 전신기(전신) · 전화기(전화) · 라디오(전파) · 컴퓨터(컴퓨터·인터넷) · 통신 위성(이동 통신·위성) · 세 층 신경망(인공지능).
// 로고·글자·사람 없이 실물의 비례와 구조만 살린 코드 모형(장난감처럼 보이지 않게 나무결·돌·황동·유리 재질). 크기는 로비가 맞춰 줄인다
// — 미니어처의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고 앞 = +x.
// 그리기 호출을 줄이려고 재질을 Pal(재질 묶음, src/lee/minis.ts)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고 mergeStatic 하면
// 재질 수만큼만 그린다. 움직이는 부분(봉수 불꽃)은 따로 둔다(Mini.tick).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Mini } from '../../musk/kit/minis';
import { Pal } from '../../lee/minis';

export { Pal };

const rbox = (w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 0~1 결정적 난수 */
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ───────── 공용 재질 ─────────

function wood(P: Pal, key = 'wood', base = '#6e4628'): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 80; i++) {
        const y = rnd(i + key.length) * 256;
        g.strokeStyle = `rgba(${30 + rnd(i + 3) * 30},${16 + rnd(i + 5) * 14},6,${0.15 + rnd(i + 7) * 0.25})`;
        g.lineWidth = 1 + rnd(i + 9) * 2.5;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.025 + i) * 3);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0 });
  });
}

const brass = (P: Pal): THREE.MeshStandardMaterial => P.get('brass', () => new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 1, roughness: 0.3 }));
const blackPaint = (P: Pal): THREE.MeshStandardMaterial => P.get('black', () => new THREE.MeshStandardMaterial({ color: 0x17140f, metalness: 0.2, roughness: 0.45 }));
const steel = (P: Pal): THREE.MeshStandardMaterial => P.get('steel', () => new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.9, roughness: 0.28 }));
const cream = (P: Pal): THREE.MeshStandardMaterial => P.get('cream', () => new THREE.MeshStandardMaterial({ color: 0xf1e4c2, roughness: 0.75 }));

function stone(P: Pal): THREE.MeshStandardMaterial {
  return P.get('stone', () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = '#8c8577';
      g.fillRect(0, 0, 256, 256);
      // 쌓은 돌: 줄마다 어긋난 네모 돌
      const rowH = 32;
      for (let r = 0; r < 8; r++) {
        let x = -rnd(r) * 40;
        while (x < 256) {
          const w = 38 + rnd(r * 17 + x) * 34;
          const v = 110 + rnd(r * 31 + x) * 50;
          g.fillStyle = `rgb(${v + 8},${v + 2},${v - 10})`;
          g.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);
          x += w;
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
  });
}

// ───────── 1. 봉수대 ─────────

/** 봉수대: 돌로 쌓은 낮은 축대 위에 굴뚝(연조) 다섯이 한 줄. 평소처럼 불 하나가 타는 모습(가운데 첫 굴뚝) */
export function miniBongsu(_color = 0xd9823a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const st = stone(P);
  const top = P.get('stone-top', () => new THREE.MeshStandardMaterial({ color: 0x9a9384, roughness: 0.95 }));
  const base = mesh(new THREE.BoxGeometry(0.62, 0.16, 1.5), st, 0, 0.08, 0);
  g.add(base);
  g.add(mesh(new THREE.BoxGeometry(0.66, 0.025, 1.54), top, 0, 0.172, 0));
  const soot = P.get('soot', () => new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1 }));
  const zs = [-0.56, -0.28, 0, 0.28, 0.56];
  zs.forEach((z) => {
    const ch = mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.42, 20), st, 0, 0.185 + 0.21, z);
    g.add(ch);
    // 위 구멍(그을린 안쪽)
    const hole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 16), soot, 0, 0.185 + 0.42 + 0.001, z);
    g.add(hole);
  });
  // 불꽃(첫 굴뚝 하나 — 평소의 불 하나)
  const flameM = new THREE.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff7a1a, emissiveIntensity: 2.6, transparent: true, opacity: 0.9, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 12), flameM);
  flame.position.set(0, 0.185 + 0.42 + 0.08, zs[0]!);
  const flameG = new THREE.Group();
  flameG.name = 'mini:live'; // 움직이는 부분 — 합치기(mergeStatic)에서 뺀다
  flameG.add(flame);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd070, emissiveIntensity: 3, transparent: true, opacity: 0.95, depthWrite: false }));
  inner.position.copy(flame.position).setY(flame.position.y - 0.025);
  flameG.add(inner);
  g.add(flameG);
  return {
    object: g,
    tick(t) {
      const k = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
      flame.scale.set(1, k, 1);
      inner.scale.set(1, 2 - k, 1);
    }
  };
}

// ───────── 2. 금속 활자 ─────────

/** 금속 활자: 나무 판(조판 틀) 안에 짠 쇠 활자 여러 줄 + 판 밖에 놓인 활자 몇 개. 활자 윗면은 먹이 묻은 검은 면(새긴 꼴은 그리지 않음) */
export function miniType(_color = 0xc9a24a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood-tray', '#7a5232');
  const tray = new THREE.Group();
  // 틀: 바닥판 + 네 테
  tray.add(mesh(new THREE.BoxGeometry(0.9, 0.04, 0.66), w, 0, 0.02, 0));
  tray.add(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.04), w, 0, 0.07, 0.31));
  tray.add(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.04), w, 0, 0.07, -0.31));
  tray.add(mesh(new THREE.BoxGeometry(0.04, 0.06, 0.58), w, 0.43, 0.07, 0));
  tray.add(mesh(new THREE.BoxGeometry(0.04, 0.06, 0.58), w, -0.43, 0.07, 0));
  g.add(tray);
  const metal = P.get('type-metal', () => new THREE.MeshStandardMaterial({ color: 0x8a7a5e, metalness: 0.85, roughness: 0.38 }));
  const ink = blackPaint(P);
  // 세로줄로 짠 활자(옛 책은 세로쓰기) — 줄 7개 × 활자 9개
  const s = 0.07;
  for (let c = 0; c < 7; c++)
    for (let r = 0; r < 9; r++) {
      if (c === 6 && r > 5) continue; // 끝줄은 덜 찼다
      const x = 0.36 - c * 0.105;
      const z = -0.255 + r * (s + 0.004);
      const h = 0.09 + rnd(c * 9 + r) * 0.004;
      g.add(mesh(new THREE.BoxGeometry(0.085, h, s), metal, x, 0.04 + h / 2, z));
      g.add(mesh(new THREE.BoxGeometry(0.072, 0.008, s * 0.84), ink, x, 0.04 + h + 0.004, z));
    }
  // 판 밖 활자 셋(옆으로 누운 것 하나)
  const loose: [number, number, number, number][] = [
    [0.62, 0.045, 0.2, 0],
    [0.66, 0.045, 0.06, 0.4],
    [0.58, 0.035, -0.12, Math.PI / 2]
  ];
  for (const [x, y, z, rz] of loose) {
    const t = mesh(new THREE.BoxGeometry(0.085, 0.09, s), metal, x, y, z);
    t.rotation.z = rz;
    if (rz === Math.PI / 2) t.position.y = 0.0425;
    g.add(t);
  }
  return { object: g };
}

// ───────── 3. 완목 신호탑 ─────────

/** 완목 신호탑(샤프식): 돌로 지은 작은 탑집 + 지붕 위 기둥 + 긴 가로대(조절기)와 양 끝의 짧은 팔(지시기). 팔은 한 신호 자세로 */
export function miniSemaphore(_color = 0xc9a24a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const wall = P.get('plaster', () => new THREE.MeshStandardMaterial({ color: 0xd8cdb6, roughness: 0.9 }));
  const roofM = P.get('slate', () => new THREE.MeshStandardMaterial({ color: 0x3d3f44, roughness: 0.7, metalness: 0.1 }));
  const bk = blackPaint(P);
  const w = wood(P, 'wood-dark', '#4a3420');
  // 탑집(가로 0.46, 높이 0.42)
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), wall, 0, 0.21, 0));
  // 창(앞·옆 작은 어두운 창)
  const glassM = blackPaint(P);
  g.add(mesh(new THREE.BoxGeometry(0.01, 0.1, 0.07), glassM, 0.232, 0.28, 0.1));
  g.add(mesh(new THREE.BoxGeometry(0.01, 0.1, 0.07), glassM, 0.232, 0.28, -0.1));
  g.add(mesh(new THREE.BoxGeometry(0.01, 0.16, 0.09), w, 0.232, 0.08, 0));
  // 네모뿔 지붕
  const roof = mesh(new THREE.ConeGeometry(0.36, 0.18, 4), roofM, 0, 0.42 + 0.09, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  // 기둥(지붕을 뚫고 올라감)
  const mastH = 0.62;
  g.add(mesh(new THREE.CylinderGeometry(0.016, 0.02, mastH, 10), w, 0, 0.42 + mastH / 2, 0));
  // 가로대(조절기) — 기둥 꼭대기 가까이에서 yz 평면으로 돈다
  const pivotY = 0.42 + mastH - 0.06;
  const reg = new THREE.Group();
  reg.position.set(0.03, pivotY, 0);
  reg.rotation.x = 0.0; // 가로로 눕힌 자세
  const L = 0.78;
  reg.add(mesh(new THREE.BoxGeometry(0.014, 0.036, L), bk));
  // 양 끝 지시기(짧은 팔) — 끝에서 돈다
  for (const sz of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.z = (sz * L) / 2;
    arm.rotation.x = sz * -Math.PI / 4;
    const a = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.26), bk, 0, 0, sz * 0.12);
    arm.add(a);
    // 균형추(반대쪽 짧은 막대 + 추)
    arm.add(mesh(new THREE.BoxGeometry(0.008, 0.008, 0.07), steel(P), 0, 0, -sz * 0.035));
    arm.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), steel(P), 0, 0, -sz * 0.07));
    reg.add(arm);
  }
  // 굴대
  const hub = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12), steel(P), 0.03, pivotY, 0);
  hub.rotation.z = Math.PI / 2;
  g.add(hub, reg);
  return { object: g };
}

// ───────── 4. 전신기 ─────────

function coilMat(P: Pal): THREE.MeshStandardMaterial {
  return P.get('coil', () => {
    const map = canvasTex(64, 256, (g) => {
      g.fillStyle = '#8a4a22';
      g.fillRect(0, 0, 64, 256);
      for (let y = 0; y < 256; y += 4) {
        g.fillStyle = `rgba(${200 + rnd(y) * 40},${110 + rnd(y + 1) * 30},60,0.55)`;
        g.fillRect(0, y, 64, 2);
      }
    });
    return new THREE.MeshStandardMaterial({ map, metalness: 0.7, roughness: 0.38 });
  });
}

/** 전신기: 나무 받침판 위에 누름쇠(전건 — 황동 지렛대와 검은 손잡이)와 받는 쪽 전자석 둘·쇠막대(울림쇠), 종이 띠 두루마리 */
export function miniTelegraph(_color = 0xc9a24a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood', '#6e4628');
  const br = brass(P);
  const bk = blackPaint(P);
  g.add(mesh(rbox(0.96, 0.05, 0.5, 0.012), w, 0, 0.025, 0));
  // ── 누름쇠(앞쪽, +x) ──
  const key = new THREE.Group();
  key.position.set(0.2, 0.05, 0.08);
  key.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.08), br, 0, 0.006, 0)); // 바닥 쇠판
  // 굴대 받침 둘
  key.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.012), br, -0.04, 0.035, 0.03));
  key.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.012), br, -0.04, 0.035, -0.03));
  // 지렛대(뒤에서 앞으로 조금 내려감) + 손잡이
  const lever = new THREE.Group();
  lever.position.set(-0.04, 0.055, 0);
  lever.rotation.z = -0.06;
  lever.add(mesh(new THREE.BoxGeometry(0.3, 0.014, 0.024), br, 0.08, 0, 0));
  const knob = mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.022, 20), bk, 0.21, 0.016, 0);
  lever.add(knob);
  lever.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), br, 0.21, 0.0, 0));
  key.add(lever);
  // 접점(지렛대 아래)
  key.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 10), steel(P), 0.1, 0.022, 0));
  // 용수철 조절 나사
  key.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), br, 0.02, 0.045, 0));
  g.add(key);
  // 전선 잇는 나사(단자) 넷
  for (const [x, z] of [
    [0.42, -0.18],
    [0.42, -0.1],
    [-0.42, 0.18],
    [-0.42, 0.1]
  ] as [number, number][]) {
    g.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.03, 14), br, x, 0.065, z));
  }
  // ── 받는 쪽(뒤쪽, −x): 전자석 둘 + 쇠막대(울림쇠) ──
  const snd = new THREE.Group();
  snd.position.set(-0.2, 0.05, 0.02);
  snd.add(mesh(new THREE.BoxGeometry(0.24, 0.02, 0.12), br, 0, 0.01, 0));
  for (const sz of [-1, 1]) {
    const c = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.1, 22), coilMat(P), 0, 0.07, sz * 0.04);
    snd.add(c);
    snd.add(mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 22), bk, 0, 0.122, sz * 0.04));
  }
  // 뒤 기둥 + 위 쇠막대(누르면 끌려 내려와 딸깍 소리)
  snd.add(mesh(new THREE.BoxGeometry(0.02, 0.17, 0.03), br, -0.1, 0.095, 0));
  const arm = mesh(new THREE.BoxGeometry(0.24, 0.016, 0.03), br, 0.02, 0.16, 0);
  arm.rotation.z = 0.04;
  snd.add(arm);
  snd.add(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.1), steel(P), 0, 0.142, 0));
  g.add(snd);
  // ── 종이 띠 두루마리(옆, −z 쪽) ──
  const reel = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.045, 28), cream(P), -0.05, 0.05 + 0.0225, -0.17);
  g.add(reel);
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12), w, -0.05, 0.075, -0.17));
  const tape = mesh(new THREE.BoxGeometry(0.34, 0.002, 0.04), cream(P), 0.15, 0.052, -0.17);
  g.add(tape);
  return { object: g };
}

// ───────── 5. 전화기 ─────────

/** 벽걸이 전화기(자석식): 세운 나무 판에 단 나무 상자, 위의 종 둘, 오른쪽 손잡이(발전기 돌리개), 앞 송화기(나팔꼴), 왼쪽 갈고리에 건 수화기, 아래 받침판 */
export function miniTelephone(_color = 0xb8653a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood-oak', '#7a4f2c');
  const br = brass(P);
  const bk = P.get('bakelite', () => new THREE.MeshStandardMaterial({ color: 0x1a1410, metalness: 0.1, roughness: 0.3 }));
  // 받침(작은 바닥판 + 세운 판)
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.46), w, -0.02, 0.015, 0));
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.98, 0.42), w, -0.16, 0.03 + 0.49, 0));
  // 상자
  const boxY = 0.66;
  g.add(mesh(rbox(0.14, 0.3, 0.32, 0.01), w, -0.07, boxY, 0));
  g.add(mesh(new THREE.BoxGeometry(0.004, 0.22, 0.24), P.get('wood-panel', () => new THREE.MeshStandardMaterial({ color: 0x5a381d, roughness: 0.45 })), 0.002, boxY, 0));
  // 종 둘(위 앞)
  for (const sz of [-1, 1]) {
    const bell = mesh(new THREE.SphereGeometry(0.055, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), br, 0.01, boxY + 0.17, sz * 0.07);
    bell.rotation.z = -Math.PI / 2;
    g.add(bell);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), steel(P), 0.03, boxY + 0.17, 0));
  // 돌리개(오른쪽 옆, +z)
  const crank = new THREE.Group();
  crank.position.set(-0.07, boxY - 0.02, 0.17);
  crank.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), steel(P), 0, 0, 0.015).rotateX(Math.PI / 2));
  crank.add(mesh(new THREE.BoxGeometry(0.012, 0.09, 0.012), steel(P), 0, -0.04, 0.032));
  crank.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10), bk, 0, -0.08, 0.05).rotateX(Math.PI / 2));
  g.add(crank);
  // 송화기: 앞으로 뻗은 팔 + 나팔꼴 입
  const arm = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 10), br, 0.06, boxY - 0.08, 0);
  arm.rotation.z = Math.PI / 2;
  g.add(arm);
  const horn = mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.06, 20, 1, true), bk, 0.14, boxY - 0.08, 0);
  horn.rotation.z = Math.PI / 2;
  g.add(horn);
  g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16), bk, 0.105, boxY - 0.08, 0).rotateZ(Math.PI / 2));
  // 수화기(왼쪽, −z): 갈고리에 세로로 건 원통
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.012, 0.05), br, -0.04, boxY + 0.06, -0.18));
  const rec = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 16), bk, -0.03, boxY - 0.04, -0.205);
  g.add(rec);
  g.add(mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.03, 18), bk, -0.03, boxY - 0.155, -0.205));
  // 줄(수화기 아래에서 상자로)
  const cord = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.03, boxY - 0.17, -0.205), new THREE.Vector3(-0.02, boxY - 0.25, -0.17), new THREE.Vector3(-0.06, boxY - 0.2, -0.12), new THREE.Vector3(-0.07, boxY - 0.14, -0.16)]);
  g.add(mesh(new THREE.TubeGeometry(cord, 24, 0.006, 6), P.get('cord', () => new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.8 }))));
  // 글 쓰는 받침판(상자 아래)
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.018, 0.3), w, -0.07, boxY - 0.26, 0));
  return { object: g };
}

// ───────── 6. 라디오 ─────────

/** 탁자 위 라디오: 위가 둥근(아치) 나무 상자, 앞 아치 안 스피커 천 + 나무 살, 작은 눈금 창, 손잡이 셋 */
export function miniRadio(_color = 0xe0903a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood-walnut', '#5c3a20');
  const W = 0.36; // 깊이(x)
  const width = 0.6; // 너비(z)
  const H = 0.68;
  // 옆 모양(아치) — z(너비) 방향 모양을 x(깊이)로 밀기
  const s = new THREE.Shape();
  const r = width / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, H - r);
  s.absarc(0, H - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  const body = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 32 });
  body.translate(0, 0, -W / 2);
  body.rotateY(Math.PI / 2); // 모양 x → −z, 밀기 z → x
  g.add(mesh(body, w));
  // 앞 아치 안 스피커 천
  const cloth = P.get('grille-cloth', () => {
    const map = canvasTex(128, 128, (gg) => {
      gg.fillStyle = '#b89a6a';
      gg.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 128; i += 2) {
        gg.fillStyle = 'rgba(80,55,30,0.25)';
        gg.fillRect(i, 0, 1, 128);
        gg.fillRect(0, i, 128, 1);
      }
    });
    map.repeat.set(3, 3);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  });
  const gr = 0.2;
  const gs = new THREE.Shape();
  gs.moveTo(-gr, 0);
  gs.lineTo(gr, 0);
  gs.lineTo(gr, 0.2);
  gs.absarc(0, 0.2, gr, 0, Math.PI, false);
  gs.lineTo(-gr, 0);
  const gGeo = new THREE.ShapeGeometry(gs, 24);
  gGeo.rotateY(Math.PI / 2);
  const grille = mesh(gGeo, cloth, W / 2 + 0.013, 0.24, 0);
  g.add(grille);
  // 나무 살 다섯(세로)
  for (let i = -2; i <= 2; i++) {
    const hgt = Math.sqrt(Math.max(0, gr * gr - (i * 0.07) ** 2)) + 0.2;
    g.add(mesh(new THREE.BoxGeometry(0.012, hgt, 0.018), w, W / 2 + 0.02, 0.24 + hgt / 2, i * 0.07));
  }
  // 눈금 창(아래 가운데) + 손잡이 셋
  const dial = P.get('dial', () => new THREE.MeshStandardMaterial({ color: 0xe8d9a8, emissive: 0x6a4a18, emissiveIntensity: 0.5, roughness: 0.3 }));
  g.add(mesh(new THREE.BoxGeometry(0.006, 0.06, 0.16), dial, W / 2 + 0.014, 0.13, 0));
  const knobM = P.get('bakelite', () => new THREE.MeshStandardMaterial({ color: 0x1a1410, metalness: 0.1, roughness: 0.3 }));
  for (const z of [-0.17, 0, 0.17]) {
    const k = mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.03, 18), knobM, W / 2 + 0.027, 0.055, z);
    k.rotation.z = Math.PI / 2;
    g.add(k);
  }
  return { object: g };
}

// ───────── 7. 텔레비전 ─────────

/** 초기 텔레비전: 네모난 나무 상자, 앞의 작은 둥근 모서리 화면(볼록한 유리), 화면 옆 스피커 천, 손잡이 둘, 짧은 다리 넷 */
export function miniTv(_color = 0xe0903a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood-walnut', '#5c3a20');
  const D = 0.46;
  const Wd = 0.66;
  const H = 0.5;
  const legH = 0.06;
  g.add(mesh(rbox(D, H, Wd, 0.03), w, 0, legH + H / 2, 0));
  for (const [x, z] of [
    [0.17, 0.27],
    [0.17, -0.27],
    [-0.17, 0.27],
    [-0.17, -0.27]
  ] as [number, number][])
    g.add(mesh(new THREE.CylinderGeometry(0.015, 0.012, legH, 10), w, x, legH / 2, z));
  // 화면 둘레(검은 테) + 볼록 유리
  const bezel = blackPaint(P); // 검은 칠과 같은 재질(그리기 호출 줄이기)
  g.add(mesh(rbox(0.02, 0.34, 0.4, 0.04), bezel, D / 2 + 0.005, legH + 0.27, -0.08));
  const screen = P.get('crt', () => new THREE.MeshPhysicalMaterial({ color: 0x2a3330, metalness: 0.1, roughness: 0.15, clearcoat: 1, emissive: 0x0c1412, emissiveIntensity: 0.6 }));
  g.add(mesh(rbox(0.012, 0.28, 0.34, 0.05), screen, D / 2 + 0.014, legH + 0.27, -0.08));
  // 스피커 천(오른쪽) + 손잡이 둘
  const cloth = P.get('grille-cloth', () => new THREE.MeshStandardMaterial({ color: 0xb89a6a, roughness: 0.95 }));
  g.add(mesh(new THREE.BoxGeometry(0.004, 0.3, 0.14), cloth, D / 2 + 0.002, legH + 0.29, 0.22));
  const knobM = P.get('bakelite', () => new THREE.MeshStandardMaterial({ color: 0x1a1410, metalness: 0.1, roughness: 0.3 }));
  for (const y of [0.13, 0.06]) {
    const k = mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.026, 18), knobM, D / 2 + 0.014, legH + y, 0.22);
    k.rotation.z = Math.PI / 2;
    g.add(k);
  }
  return { object: g };
}

// ───────── 8. 통신 위성 ─────────

function solarMat(P: Pal): THREE.MeshStandardMaterial {
  return P.get('solar', () => {
    const map = canvasTex(128, 128, (gg) => {
      gg.fillStyle = '#16244a';
      gg.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16)
        for (let x = 0; x < 128; x += 16) {
          gg.fillStyle = `rgb(${28 + rnd(x + y * 9) * 18},${48 + rnd(x * 3 + y) * 20},${100 + rnd(x + y) * 40})`;
          gg.fillRect(x + 1, y + 1, 14, 14);
        }
    });
    return new THREE.MeshStandardMaterial({ map, metalness: 0.6, roughness: 0.3 });
  });
}

/** 통신 위성(초기 공 모양 위성 꼴): 여러 면으로 된 공 + 면마다 태양 전지판, 가운데 띠의 작은 안테나 줄 둘, 꼭대기 나선 안테나. 받침대 위 */
export function miniSatellite(_color = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const R = 0.3;
  const cy = 0.62;
  // 받침(검은 원판 + 가는 기둥)
  const bk = blackPaint(P);
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 28), bk, 0, 0.02, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, cy - R - 0.04 + 0.05, 10), steel(P), 0, 0.04 + (cy - R - 0.04 + 0.05) / 2, 0));
  // 공(여러 면)
  const ball = new THREE.IcosahedronGeometry(R, 1);
  ball.computeVertexNormals();
  const frame = P.get('sat-frame', () => new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.3, flatShading: true }));
  g.add(mesh(ball, frame, 0, cy, 0));
  // 면마다 전지판(면 가운데에 조금 작은 판)
  const tmp = new THREE.IcosahedronGeometry(R, 1); // 처음부터 색인이 없는 모양이라 toNonIndexed 를 부르지 않는다
  const pos = tmp.getAttribute('position');
  const cell = solarMat(P);
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const ctr = a.clone().add(b).add(c).divideScalar(3);
    if (Math.abs(ctr.y) < R * 0.12) continue; // 가운데 띠는 안테나 자리
    const k = 0.78;
    const pa = ctr.clone().lerp(a, k);
    const pb = ctr.clone().lerp(b, k);
    const pc = ctr.clone().lerp(c, k);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(0.003);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([pa, pb, pc].flatMap((v) => [v.x + n.x, v.y + n.y, v.z + n.z]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    geo.computeVertexNormals();
    g.add(mesh(geo, cell, 0, cy, 0));
  }
  tmp.dispose();
  // 가운데 띠 안테나(작은 네모 판 두 줄)
  const ant = P.get('sat-ant', () => new THREE.MeshStandardMaterial({ color: 0xe4e6ea, metalness: 0.8, roughness: 0.25 }));
  for (const dy of [-0.025, 0.025])
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = R * 0.985;
      const m = mesh(new THREE.BoxGeometry(0.03, 0.022, 0.012), ant, Math.cos(a) * r, cy + dy, Math.sin(a) * r);
      m.rotation.y = -a + Math.PI / 2;
      g.add(m);
    }
  // 꼭대기 나선 안테나
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    pts.push(new THREE.Vector3(Math.cos(t * Math.PI * 10) * 0.025, cy + R + 0.02 + t * 0.16, Math.sin(t * Math.PI * 10) * 0.025));
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0035, 5), steel(P)));
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 8), steel(P), 0, cy + R + 0.1, 0));
  return { object: g };
}

// ───────── 9. 컴퓨터 ─────────

function panelFace(P: Pal): THREE.MeshStandardMaterial {
  return P.get('eniac-face', () => {
    const map = canvasTex(128, 512, (gg) => {
      gg.fillStyle = '#23262b';
      gg.fillRect(0, 0, 128, 512);
      // 위: 작은 등(줄지어), 가운데: 둥근 손잡이 격자, 아래: 꽂는 구멍 판
      for (let y = 20; y < 150; y += 14)
        for (let x = 14; x < 120; x += 14) {
          gg.fillStyle = rnd(x * 7 + y) > 0.55 ? '#ffcf7a' : '#5a4a30';
          gg.beginPath();
          gg.arc(x, y, 4, 0, Math.PI * 2);
          gg.fill();
        }
      for (let y = 180; y < 330; y += 30)
        for (let x = 22; x < 120; x += 28) {
          gg.fillStyle = '#c9c2b2';
          gg.beginPath();
          gg.arc(x, y, 9, 0, Math.PI * 2);
          gg.fill();
          gg.fillStyle = '#2a2a2a';
          gg.fillRect(x - 1, y - 9, 2, 9);
        }
      gg.fillStyle = '#16181b';
      gg.fillRect(8, 350, 112, 150);
      for (let y = 360; y < 495; y += 10)
        for (let x = 16; x < 115; x += 10) {
          gg.fillStyle = '#7d7a72';
          gg.fillRect(x, y, 3, 3);
        }
    });
    return new THREE.MeshStandardMaterial({ map, metalness: 0.3, roughness: 0.55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 });
  });
}

/** 초기의 대형 전자식 계산 기계: 「ㄷ」 자로 늘어선 키 큰 쇠 판넬(앞면에 작은 등·손잡이·꽂는 판) + 늘어진 연결선 몇 가닥 */
export function miniComputer(_color = 0x3fa877, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = P.get('eniac-body', () => new THREE.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.6, roughness: 0.45 }));
  const face = panelFace(P);
  const pw = 0.16;
  const ph = 0.82;
  const pd = 0.1;
  // 판넬 자리: 뒤(−x) 한 줄 4개 + 양옆 3개씩. 앞면은 ㄷ 안쪽(가운데)을 본다
  const slots: { x: number; z: number; ry: number }[] = [];
  for (let i = 0; i < 4; i++) slots.push({ x: -0.32, z: -0.255 + i * (pw + 0.01), ry: 0 });
  for (let i = 0; i < 3; i++) {
    slots.push({ x: -0.2 + i * (pw + 0.01), z: -0.38, ry: -Math.PI / 2 });
    slots.push({ x: -0.2 + i * (pw + 0.01), z: 0.38, ry: Math.PI / 2 });
  }
  for (const s of slots) {
    const p = new THREE.Group();
    p.position.set(s.x, 0, s.z);
    p.rotation.y = s.ry;
    p.add(mesh(new THREE.BoxGeometry(pd, ph, pw), body, 0, ph / 2, 0));
    const f = mesh(new THREE.PlaneGeometry(pw * 0.92, ph * 0.94), face, pd / 2 + 0.001, ph / 2, 0);
    f.rotation.y = Math.PI / 2;
    p.add(f);
    p.add(mesh(new THREE.BoxGeometry(pd + 0.01, 0.02, pw + 0.004), body, 0, ph + 0.01, 0));
    g.add(p);
  }
  // 늘어진 연결선(앞 판넬 사이)
  const cable = P.get('soot', () => new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1 })); // 봉수대 그을음과 같은 재질(그리기 호출 줄이기)
  const cables: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-0.265, 0.3, -0.2), new THREE.Vector3(-0.265, 0.3, 0.05)],
    [new THREE.Vector3(-0.265, 0.25, 0.1), new THREE.Vector3(-0.1, 0.25, 0.33)],
    [new THREE.Vector3(-0.1, 0.22, -0.33), new THREE.Vector3(0.1, 0.22, -0.33)]
  ];
  for (const [a, b] of cables) {
    const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0.03, -0.12, 0));
    g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 20, 0.006, 6), cable));
  }
  return { object: g };
}

// ───────── 10. 스마트폰 ─────────

/** 스마트폰: 둥근 모서리 얇은 판(앞 유리 + 꺼진 듯 어두운 화면, 뒤 카메라 섬), 작은 받침대에 비스듬히 세움. 화면에 글자·그림 없음 */
export function miniSmartphone(_color = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const frameM = steel(P);
  const glassM = P.get('phone-glass', () => {
    const map = canvasTex(128, 256, (gg) => {
      const lg = gg.createLinearGradient(0, 0, 128, 256);
      lg.addColorStop(0, '#1c2a44');
      lg.addColorStop(0.55, '#2e3f62');
      lg.addColorStop(1, '#14182a');
      gg.fillStyle = lg;
      gg.fillRect(0, 0, 128, 256);
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 });
  });
  const standM = blackPaint(P);
  const W = 0.36;
  const H = 0.76;
  const T = 0.04;
  const phone = new THREE.Group();
  phone.add(mesh(rbox(T, H, W, 0.05, 4), frameM));
  const scr = mesh(new THREE.PlaneGeometry(W * 0.92, H * 0.95), glassM, T / 2 + 0.001, 0, 0);
  scr.rotation.y = Math.PI / 2;
  phone.add(scr);
  // 앞 카메라 구멍
  phone.add(mesh(new THREE.CircleGeometry(0.008, 12), standM, T / 2 + 0.002, H * 0.44, 0).rotateY(Math.PI / 2));
  // 뒤 카메라 섬
  phone.add(mesh(rbox(0.012, 0.12, 0.12, 0.025), frameM, -T / 2 - 0.006, H * 0.34, -W * 0.22));
  for (const [y, z] of [
    [0.03, 0.03],
    [-0.03, -0.03],
    [0.03, -0.03]
  ] as [number, number][])
    phone.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), standM, -T / 2 - 0.013, H * 0.34 + y, -W * 0.22 + z).rotateZ(Math.PI / 2));
  // 비스듬히(뒤로 15°) 세움
  phone.rotation.z = 0.26;
  phone.position.set(0.02, H / 2 * Math.cos(0.26) + 0.05, 0);
  g.add(phone);
  // 받침대(바닥판 + 뒤 기대는 판)
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.03, 0.3), standM, 0, 0.015, 0));
  const back = mesh(new THREE.BoxGeometry(0.02, 0.36, 0.2), standM, -0.12, 0.2, 0);
  back.rotation.z = 0.26;
  g.add(back);
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.04, 0.3), standM, 0.12, 0.05, 0));
  return { object: g };
}

// ───────── 인공지능 관 문 옆 ─────────

/** 세 층 신경망: 받침 위에 구슬 세 줄(3·4·2)과 층 사이 이음줄. 구슬마다 황동 기둥이 받친다. 얼굴·글자 없음 */
export function miniNeuron(color = 0x5b54c8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const base = blackPaint(P);
  const wire = brass(P);
  const bead = P.get('neuron-bead', () => new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.25, emissive: color, emissiveIntensity: 0.25 }));
  g.add(mesh(rbox(0.5, 0.06, 0.9, 0.02), base, 0, 0.03, 0));
  // 앞(+x)에서 보면 왼쪽부터 세 줄
  const layers = [3, 4, 2].map((n, k) => Array.from({ length: n }, (_, i) => new THREE.Vector3(0, 0.5 + (i - (n - 1) / 2) * 0.2, 0.3 - k * 0.3)));
  for (const l of layers) {
    const top = l[l.length - 1]!;
    g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, top.y, 10), wire, 0, top.y / 2, top.z));
    for (const p of l) g.add(mesh(new THREE.SphereGeometry(0.062, 24, 16), bead, p.x, p.y, p.z));
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 2; k++)
    for (const a of layers[k]!)
      for (const b of layers[k + 1]!) {
        const d = b.clone().sub(a);
        const m = mesh(new THREE.CylinderGeometry(0.006, 0.006, d.length(), 6), wire, 0, (a.y + b.y) / 2, (a.z + b.z) / 2);
        m.quaternion.setFromUnitVectors(up, d.normalize());
        g.add(m);
      }
  return { object: g };
}

/** 나선 연표의 미니어처 열 개(아래 → 위, lobby.md 2절 순서) */
export const SPIRAL_MINIS: ((c: number, P: Pal) => Mini)[] = [miniBongsu, miniType, miniSemaphore, miniTelegraph, miniTelephone, miniRadio, miniTv, miniComputer, miniSatellite, miniSmartphone];
