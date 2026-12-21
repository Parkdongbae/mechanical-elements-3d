// 이병철·이건희 박물관 미니어처(로비 나선 연표 길·문 옆·준비 중 관 가운데).
// 나선 길: 국수 다발 → 설탕(자루와 결정) → 옷감 두루마리 → 흑백 텔레비전 → 메모리 칩 → 막대형 휴대전화 → 접히는 전화.
// 문 옆: 국수 다발(생활 산업관) · 메모리 칩(반도체관) · 막대형 휴대전화(휴대전화관) · 흑백 텔레비전(화면·가전관)
//        · 쌓는 콘덴서 단면(전기·부품관) · 초고층 건물(건설관) · 액화 천연가스 운반선(조선관).
// 로고·회사 이름·글자 없이 실물의 비례와 구조만 살린 코드 모형. 각 모형은 바닥 y = 0 에 서고 앞 = +x, 크기는 약 0.4~1 m.
// 그리기 호출을 줄이려고 재질을 Pal(재질 묶음)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고
// mergeStatic 하면 재질 수만큼만 그린다(로비 가운데 조형물이 이렇게 한다). Pal 을 안 주면 모형마다 새로 만든다.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Mini } from '../musk/kit/minis';
import { mergeStatic } from '../musk/kit/merge';
import { darkMetal, gloss, matte, stainless } from '../musk/kit/mats';

/** 재질 묶음(이름 → 재질). 같은 이름이면 같은 재질을 돌려준다 */
export class Pal {
  private m = new Map<string, THREE.Material>();
  get<T extends THREE.Material>(k: string, f: () => T): T {
    let v = this.m.get(k);
    if (!v) {
      v = f();
      this.m.set(k, v);
    }
    return v as T;
  }
}

const rbox = (w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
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
  return t;
}

/** 0~1 결정적 난수 */
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ───────── 공용 재질 ─────────

function woodMat(P: Pal, key = 'wood', base = '#7a5130'): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        const y = rnd(i) * 256;
        g.strokeStyle = `rgba(${40 + rnd(i + 3) * 30},${22 + rnd(i + 5) * 18},10,${0.18 + rnd(i + 7) * 0.25})`;
        g.lineWidth = 1 + rnd(i + 9) * 3;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0 });
  });
}

// ───────── 1. 국수 다발 ─────────

/** 마른 국수 다발 셋(종이 띠로 묶음)을 나무판 위에 — 다발 하나 길이 0.42 m(실물 약 25 cm 의 1.7배) */
export function miniNoodles(_color = 0xd9b26a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const side = P.get('noodle-side', () => {
    const map = canvasTex(64, 512, (x) => {
      x.fillStyle = '#efe2c2';
      x.fillRect(0, 0, 64, 512);
      for (let i = 0; i < 64; i++) {
        const v = rnd(i);
        x.fillStyle = `rgba(${150 + v * 60},${120 + v * 50},${70 + v * 40},${0.25 + rnd(i + 1) * 0.3})`;
        x.fillRect(i, 0, 1, 512);
      }
    });
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(5, 1);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0 });
  });
  const ends = P.get('noodle-end', () => {
    const map = canvasTex(256, 256, (x) => {
      x.fillStyle = '#b8a06a';
      x.beginPath();
      x.arc(128, 128, 128, 0, Math.PI * 2);
      x.fill();
      // 국수 가닥 끝(작은 점이 촘촘히)
      for (let r = 6; r < 124; r += 7) {
        const n = Math.floor((2 * Math.PI * r) / 7);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + r;
          x.fillStyle = `rgb(${225 + rnd(r * 31 + k) * 25},${205 + rnd(r + k) * 25},${160 + rnd(k) * 30})`;
          x.beginPath();
          x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.6, 0, Math.PI * 2);
          x.fill();
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
  });
  const paper = P.get('noodle-paper', () => matte(0xf4efe4, 0.75));
  const stripe = P.get('noodle-stripe', () => matte(0x9b2c2c, 0.6));
  const L = 0.42;
  const R = 0.022;
  const bundle = (x: number, y: number, z: number, yaw: number): void => {
    const b = new THREE.Group();
    const body = mesh(new THREE.CylinderGeometry(R, R, L, 28, 1, true), side);
    body.rotation.z = Math.PI / 2;
    b.add(body);
    for (const s of [-1, 1]) {
      const cap = mesh(new THREE.CircleGeometry(R, 28), ends);
      cap.position.x = (s * L) / 2;
      cap.rotation.y = (s * Math.PI) / 2;
      b.add(cap);
    }
    // 종이 띠(다발보다 2 mm 밖) + 가는 빨간 줄
    const band = mesh(new THREE.CylinderGeometry(R + 0.002, R + 0.002, 0.07, 28, 1, true), paper);
    band.rotation.z = Math.PI / 2;
    b.add(band);
    for (const dx of [-0.026, 0.026]) {
      const st = mesh(new THREE.CylinderGeometry(R + 0.0032, R + 0.0032, 0.006, 28, 1, true), stripe);
      st.rotation.z = Math.PI / 2;
      st.position.x = dx;
      b.add(st);
    }
    b.position.set(x, y, z);
    b.rotation.y = yaw;
    g.add(b);
  };
  const board = mesh(rbox(0.56, 0.03, 0.34, 0.01), woodMat(P), 0, 0.015, 0);
  board.receiveShadow = true;
  g.add(board);
  const top = 0.03;
  // 다발 다섯을 층층이(아래 셋, 위 둘) + 앞에 하나 비스듬히
  for (let i = 0; i < 3; i++) bundle(-0.02, top + R, -0.046 + i * 0.046, 0);
  for (let i = 0; i < 2; i++) bundle(-0.02, top + R + R * 1.73, -0.023 + i * 0.046, 0);
  bundle(0.04, top + R, 0.118, -0.32);
  mergeStatic(g);
  return { object: g };
}

// ───────── 2. 설탕: 자루와 결정 ─────────

/** 마대 자루(약 0.47 m) + 접시에 소복이 담긴 설탕과 크게 키운 결정 몇 알 */
export function miniSugar(_color = 0xf4f1ea, P = new Pal()): Mini {
  const g = new THREE.Group();
  const sack = P.get('sack', () => {
    const map = canvasTex(256, 256, (x) => {
      x.fillStyle = '#b89a68';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 4) {
        x.fillStyle = `rgba(90,66,36,${0.22 + rnd(i) * 0.15})`;
        x.fillRect(i, 0, 2, 256);
        x.fillStyle = `rgba(240,220,180,${0.12 + rnd(i + 1) * 0.1})`;
        x.fillRect(0, i + 1, 256, 2);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 4);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  });
  // 옆에서 본 자루 윤곽(r, y) → 돌려 만들고, 둘레를 조금씩 흔들어 주름을 낸다
  const prof: [number, number][] = [
    [0.001, 0],
    [0.11, 0.004],
    [0.165, 0.03],
    [0.188, 0.12],
    [0.184, 0.25],
    [0.158, 0.33],
    [0.1, 0.375],
    [0.046, 0.392],
    [0.04, 0.405],
    [0.06, 0.43],
    [0.082, 0.462],
    [0.07, 0.472]
  ];
  const lathe = new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    48
  );
  const pos = lathe.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const py = pos.getY(i);
    const a = Math.atan2(pz, px);
    const k = 1 + 0.035 * Math.sin(a * 5 + py * 9) + (py > 0.4 ? 0.12 * Math.sin(a * 9) : 0);
    pos.setXYZ(i, px * k, py, pz * k);
  }
  lathe.computeVertexNormals();
  const s = mesh(lathe, sack, -0.1, 0, 0);
  g.add(s);
  const tie = mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 32), P.get('twine', () => matte(0x7a5a33, 0.9)), -0.1, 0.398, 0);
  tie.rotation.x = Math.PI / 2;
  g.add(tie);
  // 나무 접시 + 설탕 무더기
  const dish = new THREE.LatheGeometry(
    [
      [0.001, 0],
      [0.12, 0],
      [0.135, 0.012],
      [0.14, 0.03],
      [0.128, 0.03],
      [0.118, 0.014],
      [0.001, 0.012]
    ].map(([r, y]) => new THREE.Vector2(r!, y!)),
    40
  );
  g.add(mesh(dish, woodMat(P), 0.17, 0, 0.05));
  const sugarM = P.get('sugar', () => new THREE.MeshPhysicalMaterial({ color: 0xf7f5f0, roughness: 0.35, metalness: 0, clearcoat: 0.6, sheen: 0.4, side: THREE.DoubleSide }));
  const heap = new THREE.LatheGeometry(
    [
      [0.001, 0.1],
      [0.03, 0.092],
      [0.07, 0.06],
      [0.105, 0.026],
      [0.117, 0.013]
    ].map(([r, y]) => new THREE.Vector2(r!, y!)),
    40
  );
  const hp = heap.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) hp.setY(i, hp.getY(i) + (rnd(i) - 0.5) * 0.004);
  heap.computeVertexNormals();
  g.add(mesh(heap, sugarM, 0.17, 0, 0.05));
  // 크게 키운 결정(단사정 — 비스듬히 기운 육면체) 다섯 알을 접시 앞에
  const crystal = P.get('crystal', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.82, clearcoat: 1, ior: 1.5 }));
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.BoxGeometry(0.03, 0.022, 0.026);
    // 기울이기(단사정)
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + p.getY(k) * 0.35);
    geo.computeVertexNormals();
    const c = mesh(geo, crystal, 0.08 + rnd(i) * 0.2, 0.0125, -0.12 + rnd(i + 4) * 0.06);
    c.rotation.y = rnd(i + 8) * Math.PI;
    g.add(c);
  }
  mergeStatic(g);
  return { object: g };
}

// ───────── 3. 옷감 두루마리 ─────────

function twill(P: Pal, key: string, base: string, line: string): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(128, 128, (x) => {
      x.fillStyle = base;
      x.fillRect(0, 0, 128, 128);
      // 능직(비스듬한 줄) 무늬
      x.strokeStyle = line;
      x.lineWidth = 2;
      for (let i = -128; i < 256; i += 6) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + 128, 128);
        x.stroke();
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 10);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide });
  });
}

function rollEnd(P: Pal, key: string, base: string, line: string): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(256, 256, (x) => {
      x.fillStyle = base;
      x.beginPath();
      x.arc(128, 128, 128, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = line;
      x.lineWidth = 2.2;
      x.beginPath();
      // 감긴 천의 소용돌이 단면
      for (let a = 0; a < Math.PI * 2 * 18; a += 0.05) {
        const r = 20 + (a / (Math.PI * 2)) * 6;
        const px = 128 + Math.cos(a) * r;
        const py = 128 + Math.sin(a) * r;
        if (a === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.stroke();
      // 가운데 심(종이관)
      x.fillStyle = '#c9a77a';
      x.beginPath();
      x.arc(128, 128, 18, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#3a2a1a';
      x.beginPath();
      x.arc(128, 128, 11, 0, Math.PI * 2);
      x.fill();
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  });
}

/** 옷감 두루마리 둘(눕힌 것에서 천이 풀려 앞으로 펼쳐지고, 뒤에 세운 것 하나) — 약 0.55 m */
export function miniCloth(_color = 0x2f3d5c, P = new Pal()): Mini {
  const g = new THREE.Group();
  const navy = twill(P, 'cloth-navy', '#2b3756', 'rgba(140,160,200,0.35)');
  const camel = twill(P, 'cloth-camel', '#a8865a', 'rgba(70,50,25,0.35)');
  const navyEnd = rollEnd(P, 'cloth-navy-end', '#26304a', 'rgba(150,170,210,0.55)');
  const camelEnd = rollEnd(P, 'cloth-camel-end', '#9a7a50', 'rgba(60,40,20,0.55)');
  const roll = (r: number, len: number, side: THREE.Material, end: THREE.Material): THREE.Group => {
    const o = new THREE.Group();
    o.add(mesh(new THREE.CylinderGeometry(r, r, len, 48, 1, true), side));
    for (const s of [-1, 1]) {
      const c = mesh(new THREE.CircleGeometry(r, 48), end);
      c.position.y = (s * len) / 2;
      c.rotation.x = -s * (Math.PI / 2);
      o.add(c);
    }
    return o;
  };
  // 눕힌 두루마리(축 = z), 아래에서 천이 앞(+x)으로 풀려 나온다
  const R = 0.085;
  const LEN = 0.46;
  const lying = roll(R, LEN, navy, navyEnd);
  lying.rotation.x = Math.PI / 2;
  lying.position.set(-0.08, R, 0);
  g.add(lying);
  // 풀린 천: 두루마리 앞쪽 아래에서 시작해 바닥 위 4 mm 로 펼쳐지고 끝이 살짝 말려 올라간다
  const seg = 40;
  const cloth = new THREE.PlaneGeometry(1, LEN * 0.98, seg, 1);
  const cp = cloth.getAttribute('position') as THREE.BufferAttribute;
  const pt = (u: number): [number, number] => {
    // u: 0(두루마리에 닿는 곳) → 1(천 끝)
    const x0 = -0.08 + R * 0.35;
    const L = 0.36;
    const x = x0 + u * L;
    let y = 0.004;
    if (u < 0.12) y = 0.004 + (1 - u / 0.12) ** 2 * R * 0.25;
    if (u > 0.85) y = 0.004 + ((u - 0.85) / 0.15) ** 2 * 0.03;
    return [x, y + Math.sin(u * 18) * 0.0015];
  };
  for (let i = 0; i < cp.count; i++) {
    const u = cp.getX(i) + 0.5;
    const z = cp.getY(i);
    const [x, y] = pt(u);
    cp.setXYZ(i, x, y, z);
  }
  cloth.computeVertexNormals();
  const cm = mesh(cloth, navy);
  cm.receiveShadow = true;
  g.add(cm);
  // 세운 두루마리(뒤쪽)
  const stand = roll(0.07, 0.5, camel, camelEnd);
  stand.position.set(-0.17, 0.25, -0.17);
  g.add(stand);
  mergeStatic(g);
  return { object: g };
}

// ───────── 4. 흑백 텔레비전 ─────────

/** 다리 넷 달린 나무 상자 흑백 텔레비전(1970년대 꼴) — 약 0.62 m 높이 */
export function miniBwTv(_color = 0x3d7bff, P = new Pal()): Mini {
  const g = new THREE.Group();
  const wood = woodMat(P, 'tv-wood', '#5e3a1f');
  const dark = P.get('tv-dark', () => darkMetal({ color: 0x1d1f22, rough: 0.5 }));
  const chrome = P.get('chrome', () => stainless({ color: 0xd6dade, rough: 0.15 }));
  const W = 0.5;
  const H = 0.4;
  const D = 0.36;
  const LEG = 0.2;
  // 앞 = +x: 상자 폭은 z 방향
  const box = mesh(rbox(D, H, W, 0.025, 4), wood, 0, LEG + H / 2, 0);
  g.add(box);
  // 앞판(검은 테) — 앞면이 fx. 화면 둘레 테(fx+3 mm)·스피커 창(fx+3 mm)과 같은 평면이 되지 않게
  const fx = D / 2 + 0.003;
  const bezel = mesh(rbox(0.012, H - 0.05, W - 0.05, 0.004), dark, fx - 0.006, LEG + H / 2, 0);
  g.add(bezel);
  // 브라운관 유리(볼록): 공의 일부를 납작하게
  const scrW = 0.32;
  const scrH = 0.27;
  const glassM = P.get('crt', () => {
    const map = canvasTex(256, 256, (x) => {
      const gr = x.createRadialGradient(110, 100, 10, 128, 128, 180);
      gr.addColorStop(0, '#8e959c');
      gr.addColorStop(0.6, '#5d6369');
      gr.addColorStop(1, '#2a2d31');
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < 256; y += 4) x.fillRect(0, y, 256, 1.5);
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: 0x30353a, emissiveMap: map, emissiveIntensity: 0.6 });
  });
  const crt = new THREE.SphereGeometry(1, 32, 16, -0.32, 0.64, Math.PI / 2 - 0.27, 0.54);
  // 공 조각(앞 = +x 쪽)을 화면 크기로
  crt.rotateY(Math.PI / 2);
  crt.translate(0, 0, -1);
  crt.rotateY(-Math.PI / 2);
  const cpos = crt.getAttribute('position') as THREE.BufferAttribute;
  crt.computeBoundingBox();
  const bb = crt.boundingBox!;
  for (let i = 0; i < cpos.count; i++) {
    const zz = cpos.getZ(i);
    const yy = cpos.getY(i);
    const xx = cpos.getX(i);
    const nz = (zz - (bb.min.z + bb.max.z) / 2) / (bb.max.z - bb.min.z);
    const ny = (yy - (bb.min.y + bb.max.y) / 2) / (bb.max.y - bb.min.y);
    cpos.setXYZ(i, (xx - bb.min.x) * 0.25, ny * scrH, nz * scrW);
  }
  crt.computeVertexNormals();
  const screen = mesh(crt, glassM, fx, LEG + H / 2 + 0.005, -0.055);
  g.add(screen);
  // 화면 둘레 금속 테
  const rim = mesh(rbox(0.008, scrH + 0.02, scrW + 0.02, 0.006), chrome, fx - 0.001, LEG + H / 2 + 0.005, -0.055);
  g.add(rim);
  // 오른쪽 조작부: 채널 다이얼 + 작은 손잡이 + 스피커 창
  const knobM = P.get('tv-knob', () => gloss(0xd8d2c4, 0.3));
  const dial = mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.022, 24), knobM, fx + 0.01, LEG + H / 2 + 0.09, 0.17);
  dial.rotation.z = Math.PI / 2;
  g.add(dial);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = mesh(new THREE.BoxGeometry(0.02, 0.006, 0.004), knobM, fx + 0.012, LEG + H / 2 + 0.09 + Math.sin(a) * 0.032, 0.17 + Math.cos(a) * 0.032);
    rib.rotation.x = a;
    g.add(rib);
  }
  const small = mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.018, 20), knobM, fx + 0.009, LEG + H / 2 + 0.015, 0.17);
  small.rotation.z = Math.PI / 2;
  g.add(small);
  const grill = P.get('tv-grill', () => {
    const map = canvasTex(64, 128, (x) => {
      x.fillStyle = '#2a2420';
      x.fillRect(0, 0, 64, 128);
      x.fillStyle = '#8a7a66';
      for (let y = 4; y < 128; y += 8) x.fillRect(4, y, 56, 3);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  });
  const gr = mesh(new THREE.PlaneGeometry(0.075, 0.13), grill, fx + 0.003, LEG + H / 2 - 0.09, 0.17);
  gr.rotation.y = Math.PI / 2;
  g.add(gr);
  // 다리 넷(밖으로 벌어진 원뿔 다리 + 쇠 신)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = mesh(new THREE.CylinderGeometry(0.014, 0.008, LEG + 0.01, 12), wood, sx * (D / 2 - 0.05), LEG / 2, sz * (W / 2 - 0.06));
      leg.rotation.z = -sx * 0.12;
      leg.rotation.x = sz * 0.12;
      g.add(leg);
      g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 10), chrome, sx * (D / 2 - 0.05 + 0.011), 0.01, sz * (W / 2 - 0.06 + 0.011)));
    }
  // 실내 안테나(받침 + V 자 두 막대)
  const ant = new THREE.Group();
  ant.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.02, 24), dark, 0, 0.01, 0));
  for (const s of [-1, 1]) {
    const rod = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.34, 6), chrome, 0, 0.17, 0);
    rod.geometry.translate(0, 0, 0);
    const holder = new THREE.Group();
    holder.position.y = 0.02;
    holder.rotation.x = s * 0.5;
    rod.position.y = 0.17;
    holder.add(rod);
    holder.add(mesh(new THREE.SphereGeometry(0.005, 8, 6), chrome, 0, 0.34, 0));
    ant.add(holder);
  }
  ant.position.set(-0.04, LEG + H, 0.08);
  g.add(ant);
  mergeStatic(g);
  return { object: g };
}

// ───────── 5. 메모리 칩 ─────────

function dieTex(): THREE.CanvasTexture {
  return canvasTex(512, 256, (x) => {
    const gr = x.createLinearGradient(0, 0, 512, 256);
    gr.addColorStop(0, '#6f7fa8');
    gr.addColorStop(0.4, '#b9a9d9');
    gr.addColorStop(0.7, '#88c9c4');
    gr.addColorStop(1, '#5f6f9a');
    x.fillStyle = gr;
    x.fillRect(0, 0, 512, 256);
    // 셀 묶음(뱅크) 8칸 + 가운데 회로 띠 + 가장자리 패드
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const bx = 24 + i * 120;
        const by = 18 + j * 128;
        x.fillStyle = 'rgba(20,26,48,0.55)';
        x.fillRect(bx, by, 106, 92);
        x.strokeStyle = 'rgba(220,230,255,0.25)';
        x.lineWidth = 1;
        for (let k = 0; k < 106; k += 4) {
          x.beginPath();
          x.moveTo(bx + k, by);
          x.lineTo(bx + k, by + 92);
          x.stroke();
        }
      }
    x.fillStyle = 'rgba(230,200,120,0.6)';
    x.fillRect(0, 116, 512, 8);
    x.fillStyle = '#d9c38a';
    for (let i = 0; i < 24; i++) x.fillRect(20 + i * 20, 120 - 3, 10, 6);
  });
}

/** 메모리 칩(얇은 검은 몸체 양쪽에 갈매기 날개 꼴 다리) + 뒤에 세운 맨 칩(실리콘 조각) — 약 0.6 m */
export function miniMemChip(_color = 0xf2c94c, P = new Pal()): Mini {
  const g = new THREE.Group();
  // 기판 조각(초록 기판 + 배선)
  const pcb = P.get('pcb', () => {
    const map = canvasTex(512, 256, (x) => {
      x.fillStyle = '#1f5a3a';
      x.fillRect(0, 0, 512, 256);
      x.strokeStyle = 'rgba(210,190,120,0.55)';
      x.lineWidth = 3;
      for (let i = 0; i < 26; i++) {
        const xx = 40 + i * 17;
        x.beginPath();
        x.moveTo(xx, 0);
        x.lineTo(xx, 40 + (i % 4) * 8);
        x.moveTo(xx, 256);
        x.lineTo(xx, 216 - (i % 4) * 8);
        x.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.1 });
  });
  g.add(mesh(rbox(0.36, 0.02, 0.64, 0.006), pcb, 0, 0.01, 0));
  // 몸체: 길이(z) 0.56 · 폭(x) 0.25 · 두께 0.03 (실물 약 22 × 10 × 1 mm 의 비)
  const L = 0.56;
  const W = 0.25;
  const T = 0.03;
  const lift = 0.02 + 0.012;
  const bodyM = P.get('chip-body', () => new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.62, metalness: 0.15 }));
  g.add(mesh(rbox(W, T, L, 0.004), bodyM, 0, lift + T / 2, 0));
  // 1번 다리 표시(우묵한 점 대신 아주 얕은 원판)
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.0015, 20), P.get('chip-dot', () => matte(0x2c2f35, 0.4)), W / 2 - 0.035, lift + T + 0.00075, L / 2 - 0.035));
  // 다리: 옆에서 본 갈매기 날개 꼴을 밀어 만든다
  const leadM = P.get('lead', () => stainless({ color: 0xd8dde2, rough: 0.2 }));
  const sh = new THREE.Shape();
  const t = 0.004;
  // (x = 몸에서 밖으로, y = 높이) 몸 가운데 높이에서 나와 아래로 꺾여 기판에 눕는다
  sh.moveTo(0, lift + T / 2 + t / 2);
  sh.lineTo(0.012, lift + T / 2 + t / 2);
  sh.lineTo(0.022, 0.02 + t);
  sh.lineTo(0.04, 0.02 + t);
  sh.lineTo(0.04, 0.02);
  sh.lineTo(0.019, 0.02);
  sh.lineTo(0.009, lift + T / 2 - t / 2);
  sh.lineTo(0, lift + T / 2 - t / 2);
  sh.closePath();
  const N = 22;
  const pitch = (L - 0.04) / (N - 1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const e = new THREE.ExtrudeGeometry(sh, { depth: 0.011, bevelEnabled: false });
      e.translate(0, 0, -0.0055);
      const m = mesh(e, leadM, (s * W) / 2, 0, -L / 2 + 0.02 + i * pitch, false);
      if (s < 0) m.rotation.y = Math.PI;
      g.add(m);
    }
  }
  // 맨 칩(실리콘 조각)을 작은 받침에 세워 몸체 뒤에
  const die = P.get('die', () => new THREE.MeshPhysicalMaterial({ map: dieTex(), metalness: 0.85, roughness: 0.2, clearcoat: 1, iridescence: 0.5 }));
  const dieBack = P.get('die-back', () => new THREE.MeshStandardMaterial({ color: 0x6a6f78, metalness: 0.8, roughness: 0.35 }));
  const dw = 0.3;
  const dh = 0.15;
  const dieG = new THREE.Group();
  dieG.add(mesh(new THREE.BoxGeometry(0.008, dh, dw), dieBack, -0.004, 0, 0));
  const face = mesh(new THREE.PlaneGeometry(dw, dh), die, 0.002, 0, 0);
  face.rotation.y = Math.PI / 2;
  dieG.add(face);
  dieG.position.set(-0.27, 0.12, 0);
  dieG.rotation.z = 0.18;
  g.add(dieG);
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.2), P.get('stand', () => darkMetal({ color: 0x2a2e35 })), -0.28, 0.025, 0));
  mergeStatic(g);
  return { object: g };
}

// ───────── 6. 막대형 휴대전화 ─────────

/** 막대형 휴대전화(1990년대 꼴, 짧은 안테나·흑백 액정·숫자 단추 12개) — 받침에 기대 세움, 약 0.5 m */
export function miniBarPhone(_color = 0x16b3a6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ph = new THREE.Group();
  const W = 0.15;
  const H = 0.42;
  const D = 0.065;
  const body = P.get('phone-body', () => new THREE.MeshPhysicalMaterial({ color: 0x2b2f36, roughness: 0.35, metalness: 0.3, clearcoat: 0.5 }));
  const trim = P.get('phone-trim', () => stainless({ color: 0xb9bfc7, rough: 0.25 }));
  const keyM = P.get('phone-key', () => gloss(0xc9ced6, 0.3));
  const keyG = P.get('phone-key-green', () => gloss(0x3f9a5a, 0.3));
  const keyR = P.get('phone-key-red', () => gloss(0xb0413a, 0.3));
  // 몸(앞 = +x)
  ph.add(mesh(rbox(D, H, W, 0.024, 5), body, 0, H / 2, 0));
  // 옆 띠(은색, 몸보다 1.5 mm 밖)
  ph.add(mesh(rbox(D * 0.42, H - 0.03, W + 0.003, 0.01, 3), trim, -0.004, H / 2, 0));
  // 액정(녹회색, 살짝 빛남) + 테
  const lcd = P.get('lcd', () => {
    const map = canvasTex(128, 96, (x) => {
      x.fillStyle = '#a9b99a';
      x.fillRect(0, 0, 128, 96);
      x.fillStyle = '#2d3a2a';
      // 수신 막대·전지 막대(글자 없음)
      for (let i = 0; i < 4; i++) x.fillRect(8 + i * 7, 22 - i * 4, 5, 6 + i * 4);
      for (let i = 0; i < 3; i++) x.fillRect(100 + i * 0, 10 + i * 5, 18, 3);
      x.fillRect(14, 58, 100, 3);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.3, emissive: 0x9fb090, emissiveMap: map, emissiveIntensity: 0.45 });
  });
  const lcdFrame = P.get('lcd-frame', () => new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, roughness: 0.08, metalness: 0.3, clearcoat: 1 }));
  ph.add(mesh(rbox(0.004, 0.13, 0.12, 0.012), lcdFrame, D / 2 + 0.0005, H * 0.7, 0));
  const scr = mesh(new THREE.PlaneGeometry(0.1, 0.075), lcd, D / 2 + 0.0045, H * 0.71, 0);
  scr.rotation.y = Math.PI / 2;
  ph.add(scr);
  // 수화 구멍(가는 홈 셋)
  for (let i = 0; i < 3; i++) ph.add(mesh(new THREE.BoxGeometry(0.003, 0.004, 0.04), lcdFrame, D / 2 + 0.001, H * 0.88 - i * 0.008, 0));
  // 통화·끊기·가운데 단추
  ph.add(mesh(rbox(0.01, 0.024, 0.036, 0.008), keyG, D / 2 + 0.003, H * 0.53, -0.042));
  ph.add(mesh(rbox(0.01, 0.024, 0.036, 0.008), keyR, D / 2 + 0.003, H * 0.53, 0.042));
  ph.add(mesh(rbox(0.01, 0.03, 0.03, 0.012), trim, D / 2 + 0.003, H * 0.53, 0));
  // 숫자 단추 4 × 3
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) ph.add(mesh(rbox(0.009, 0.026, 0.036, 0.009), keyM, D / 2 + 0.0025, H * 0.44 - r * 0.036, -0.042 + c * 0.042));
  // 송화 구멍
  ph.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.004, 10), lcdFrame, D / 2 + 0.0005, H * 0.06, 0));
  // 짧은 안테나(윗면 왼쪽)
  ph.add(mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.07, 16), body, -0.008, H + 0.033, W / 2 - 0.028));
  ph.add(mesh(new THREE.SphereGeometry(0.009, 14, 10), body, -0.008, H + 0.068, W / 2 - 0.028));
  // 받침에 비스듬히 기대기
  ph.rotation.z = 0.2;
  ph.position.set(-0.02, 0.03, 0);
  g.add(ph);
  const st = P.get('stand-clear', () => new THREE.MeshPhysicalMaterial({ color: 0xdfe7ee, roughness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, depthWrite: false }));
  g.add(mesh(rbox(0.2, 0.03, 0.2, 0.01), st, 0, 0.015, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.24, 0.12), st, -0.1, 0.14, 0, false));
  mergeStatic(g);
  return { object: g };
}

// ───────── 7. 접히는 전화 ─────────

function uiTex(): THREE.CanvasTexture {
  return canvasTex(512, 256, (x) => {
    const gr = x.createLinearGradient(0, 0, 512, 256);
    gr.addColorStop(0, '#0f2440');
    gr.addColorStop(0.5, '#1d4f7a');
    gr.addColorStop(1, '#2b2a5c');
    x.fillStyle = gr;
    x.fillRect(0, 0, 512, 256);
    // 화면 칸(글자 없는 둥근 네모 타일)
    const tile = (tx: number, ty: number, w: number, h: number, c: string): void => {
      x.fillStyle = c;
      x.beginPath();
      x.roundRect(tx, ty, w, h, 12);
      x.fill();
    };
    tile(28, 30, 200, 90, 'rgba(255,255,255,0.16)');
    tile(28, 136, 95, 90, 'rgba(120,220,230,0.32)');
    tile(133, 136, 95, 90, 'rgba(255,200,120,0.28)');
    tile(284, 30, 200, 196, 'rgba(255,255,255,0.12)');
    for (let i = 0; i < 4; i++) tile(300, 46 + i * 44, 168, 30, `rgba(255,255,255,${0.1 + i * 0.04})`);
  });
}

/** 책처럼 펼치는 접히는 전화를 약 110° 펼쳐 세움 — 안쪽 화면이 접히는 곳에서 둥글게 휜다. 약 0.4 m */
export function miniFoldPhone(_color = 0x16b3a6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const W = 0.165; // 한쪽 폭
  const H = 0.36;
  const T = 0.009;
  const open = (110 * Math.PI) / 180;
  const frame = P.get('fold-frame', () => stainless({ color: 0x8e959e, rough: 0.22 }));
  const back = P.get('fold-back', () => new THREE.MeshPhysicalMaterial({ color: 0x3a4250, roughness: 0.3, metalness: 0.2, clearcoat: 1 }));
  const screenM = P.get('fold-screen', () => {
    const map = uiTex();
    return new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.15 });
  });
  const black = P.get('fold-black', () => new THREE.MeshPhysicalMaterial({ color: 0x07090c, roughness: 0.08, clearcoat: 1 }));
  const half = (sign: number): THREE.Group => {
    const h = new THREE.Group();
    // 판: 접는 축(y)에서 sign 쪽으로 W
    h.add(mesh(rbox(T, H, W, 0.004, 3), back, -T / 2, H / 2, (sign * W) / 2));
    h.add(mesh(rbox(T * 0.6, H + 0.002, W + 0.001, 0.003, 2), frame, -T / 2, H / 2, (sign * W) / 2));
    return h;
  };
  // 왼쪽 반(z−)과 오른쪽 반(z+)을 접는 축(원점, y 방향)에서 서로 (π − open) 만큼 접는다
  const a = (Math.PI - open) / 2;
  const L = half(-1);
  L.rotation.y = -a;
  const Rh = half(1);
  Rh.rotation.y = a;
  g.add(L, Rh);
  // 안쪽 화면: 두 판 앞면(+x 쪽)을 따라가는 띠 + 접히는 곳의 둥근 휨(반지름 6 mm)
  const seg = 48;
  const geo = new THREE.PlaneGeometry(1, H - 0.016, seg, 1);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const off = 0.0012;
  const bendLen = 0.014; // 접히는 곳 둘레에서 판 각도가 서서히 바뀌는 길이(둥근 휨)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5; // 0 = 왼쪽 끝, 1 = 오른쪽 끝
    const y = p.getY(i) + H / 2;
    const sd = (0.5 - u) * 2 * (W - 0.008); // 접는 축에서 잰 거리(왼쪽 −). u 가 −z 쪽으로 가야 면이 +x(앞)를 본다
    const side = sd < 0 ? -1 : 1;
    const d = Math.abs(sd);
    const k = Math.min(1, d / bendLen);
    const rot = side * a * (k * k * (3 - 2 * k));
    // 판 앞면(x = off) 위 거리 d 인 점을 그 자리의 판 각도만큼 돌린다
    const pz = side * d;
    p.setXYZ(i, off * Math.cos(rot) + pz * Math.sin(rot), y, -off * Math.sin(rot) + pz * Math.cos(rot));
  }
  geo.computeVertexNormals();
  const scr = mesh(geo, screenM, 0, 0, 0, false);
  g.add(scr);
  // 바깥 화면(왼쪽 반 뒤) + 카메라 섬(오른쪽 반 뒤)
  const cover = mesh(new THREE.PlaneGeometry(W - 0.02, H - 0.03), screenM, -T - 0.0012, H / 2, -W / 2);
  cover.rotation.y = -Math.PI / 2;
  L.add(cover);
  const bump = mesh(rbox(0.006, 0.09, 0.034, 0.012), black, -T - 0.003, H - 0.07, W - 0.03);
  Rh.add(bump);
  for (let i = 0; i < 3; i++) {
    const lens = mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.004, 20), P.get('lens', () => new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.02, metalness: 0.6, clearcoat: 1 })), -T - 0.0068, H - 0.04 - i * 0.028, W - 0.03);
    lens.rotation.z = Math.PI / 2;
    Rh.add(lens);
  }
  // 접는 축 덮개(등뼈)
  g.add(mesh(new THREE.CylinderGeometry(0.0075, 0.0075, H - 0.004, 20), frame, -T - 0.002, H / 2, 0));
  g.rotation.y = 0;
  mergeStatic(g);
  return { object: g };
}

// ───────── 8. 쌓는 콘덴서(단면) ─────────

/** 쌓는 콘덴서 하나를 크게 키운 모형(길이 0.5 m — 실물 약 1 mm 짜리를 500배쯤). 앞 위 한 귀를 잘라 속의 전극 층을 보인다 */
export function miniCapacitor(_color = 0xc87533, P = new Pal()): Mini {
  const g = new THREE.Group();
  const L = 0.5; // x
  const Hh = 0.25;
  const D = 0.25; // z
  const E = 0.06; // 양 끝 전극 두께
  const ceramic = P.get('mlcc-ceramic', () => new THREE.MeshStandardMaterial({ color: 0xb89a74, roughness: 0.75 }));
  const term = P.get('mlcc-term', () => stainless({ color: 0xcfd3d8, rough: 0.18 }));
  const layers = P.get('mlcc-layers', () => {
    const map = canvasTex(512, 256, (x) => {
      x.fillStyle = '#b89a74';
      x.fillRect(0, 0, 512, 256);
      // 전극 층: 위에서 아래로 번갈아 왼쪽 끝/오른쪽 끝에 닿는 얇은 니켈 판
      const n = 22;
      for (let i = 0; i < n; i++) {
        const y = 14 + i * ((256 - 28) / (n - 1));
        x.fillStyle = '#5d6168';
        if (i % 2 === 0) x.fillRect(0, y - 2.5, 512 - 40, 5);
        else x.fillRect(40, y - 2.5, 512 - 40, 5);
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.2 });
  });
  const cl = L - 2 * E; // 세라믹 길이
  const y0 = 0;
  // 아래 반(전체 깊이)
  g.add(mesh(new THREE.BoxGeometry(cl, Hh / 2, D), ceramic, 0, y0 + Hh / 4, 0));
  // 위 뒤쪽 4분의 1
  g.add(mesh(new THREE.BoxGeometry(cl, Hh / 2, D / 2), ceramic, 0, y0 + (Hh * 3) / 4, -D / 4));
  // 잘린 면 두 개(층 무늬): 세로 면(z = 0, 위 반) · 가로 면(y = 가운데, 앞 반) — 상자 면보다 1.5 mm 앞
  const v = mesh(new THREE.PlaneGeometry(cl, Hh / 2), layers, 0, y0 + (Hh * 3) / 4, 0.0015, false);
  g.add(v);
  const hgeo = new THREE.PlaneGeometry(cl, D / 2);
  const h = mesh(hgeo, layers, 0, y0 + Hh / 2 + 0.0015, D / 4, false);
  h.rotation.x = -Math.PI / 2;
  g.add(h);
  // 앞쪽 잘린 귀의 앞면(아래 반 앞면은 상자 그대로) — 전극 단면이 보이게 앞 아래 면도 층 무늬
  const f = mesh(new THREE.PlaneGeometry(cl, Hh / 2), layers, 0, y0 + Hh / 4, D / 2 + 0.0015, false);
  g.add(f);
  // 양 끝 전극(은색, 둥근 모서리)
  for (const s of [-1, 1]) g.add(mesh(rbox(E + 0.01, Hh + 0.008, D + 0.008, 0.02, 4), term, s * (L / 2 - E / 2 + 0.002), y0 + Hh / 2, 0));
  // 받침(투명 판 두 장)
  const st = P.get('stand-clear', () => new THREE.MeshPhysicalMaterial({ color: 0xdfe7ee, roughness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, depthWrite: false }));
  const base = mesh(rbox(0.62, 0.03, 0.36, 0.01), st, 0, 0.015, 0, false);
  g.add(base);
  g.children.forEach((c) => {
    if (c !== base) c.position.y += 0.03;
  });
  mergeStatic(g);
  return { object: g };
}

// ───────── 9. 초고층 건물 ─────────

/** 세 날개(Y 자) 평면이 위로 갈수록 한 날개씩 짧아지는 초고층 건물 + 꼭대기 첨탑 — 높이 약 1.1 m */
export function miniTower(_color = 0x9aa7b4, P = new Pal()): Mini {
  const g = new THREE.Group();
  const glassM = P.get('tower-glass', () => {
    const map = canvasTex(64, 256, (x) => {
      x.fillStyle = '#9fb4c8';
      x.fillRect(0, 0, 64, 256);
      for (let y = 0; y < 256; y += 6) {
        x.fillStyle = 'rgba(30,45,65,0.55)';
        x.fillRect(0, y, 64, 2);
      }
      for (let xx = 0; xx < 64; xx += 8) {
        x.fillStyle = 'rgba(230,240,250,0.35)';
        x.fillRect(xx, 0, 1, 256);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 6);
    return new THREE.MeshPhysicalMaterial({ map, metalness: 0.6, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.4 });
  });
  const steel = P.get('tower-steel', () => stainless({ color: 0xc8ced6, rough: 0.2 }));
  const conc = P.get('tower-podium', () => matte(0xb8bcc2, 0.7));
  // 날개 하나: 가운데(코어)에서 밖으로 뻗은 둥근 끝 막대(평면). 날개 길이 len
  const wingShape = (len: number, w: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(0, -w / 2);
    s.lineTo(len - w / 2, -w / 2);
    s.absarc(len - w / 2, 0, w / 2, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(0, w / 2);
    s.closePath();
    return s;
  };
  const tiers = 9;
  const H0 = 0.98;
  const W = 0.075;
  const L0 = 0.17;
  for (let k = 0; k < tiers; k++) {
    const y0 = (k / tiers) * H0;
    const y1 = ((k + 1) / tiers) * H0;
    for (let w = 0; w < 3; w++) {
      // 단마다 한 날개씩(돌아가며) 짧아진다
      const cut = Math.floor((k + (2 - w)) / 3);
      const len = Math.max(W * 0.7, L0 * (1 - cut * 0.28));
      const e = new THREE.ExtrudeGeometry(wingShape(len, W * (1 - k * 0.04)), { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
      e.rotateX(-Math.PI / 2);
      e.rotateY((w * Math.PI * 2) / 3);
      e.translate(0, y0 + 0.04, 0);
      g.add(mesh(e, glassM));
    }
    // 층 사이 가는 띠(기계층) — 유리보다 1 mm 밖
    if (k > 0 && k % 3 === 0) {
      const ring = mesh(new THREE.CylinderGeometry(W * 0.62, W * 0.62, 0.008, 6), steel, 0, y0 + 0.04, 0);
      g.add(ring);
    }
  }
  // 첨탑
  g.add(mesh(new THREE.CylinderGeometry(0.004, 0.02, 0.24, 12), steel, 0, H0 + 0.04 + 0.12, 0));
  // 아래 받침 건물(낮은 층)
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.04, 6), conc, 0, 0.02, 0));
  mergeStatic(g);
  return { object: g };
}

// ───────── 10. 액화 천연가스 운반선 ─────────

/** 선체 반폭 비율: u 0(고물) → 1(이물), h 0(바닥) → 1(갑판). 이물은 아래 물높이일수록 더 날렵하다 */
function hullHalf(u: number, h: number): number {
  let f = 1;
  if (u > 0.74) {
    const t = Math.min(1, (u - 0.74) / 0.26);
    const pw = 1.25 + h * 1.4;
    f = Math.pow(Math.max(0, 1 - Math.pow(t, pw)), 0.5);
  }
  if (u < 0.06) f *= 1 - (1 - u / 0.06) * (1 - h) * 0.35;
  return f;
}

/** 선체: 길이 L, 폭 B, 깊이 D(앞 = +x). 단면은 빌지(바닥 모서리)가 둥근 U 자, 뒤 끝은 막음판. 위는 열려 있다(갑판이 덮는다) */
function hullGeometry(L: number, B: number, D: number): THREE.BufferGeometry {
  const nx = 56;
  const nk = 20;
  const rb = 0.35; // 빌지 반지름(반폭 대비)
  // 단위 단면 둘레(왼쪽 갑판 끝 → 바닥 → 오른쪽 갑판 끝): (z −1~1, y 0~1)
  const sideLen = 1 - rb * (B / 2 / D);
  const arc = (Math.PI / 2) * rb;
  const flat = 1 - rb;
  const total = 2 * sideLen + 2 * arc + 2 * flat;
  const section = (t: number): [number, number] => {
    let s = t * total;
    const yb = (rb * (B / 2)) / D; // 빌지 높이(깊이 대비)
    if (s < sideLen) return [-1, 1 - (s / sideLen) * (1 - yb)];
    s -= sideLen;
    if (s < arc) {
      const th = (s / arc) * (Math.PI / 2);
      return [-1 + rb - rb * Math.cos(th), yb - yb * Math.sin(th)];
    }
    s -= arc;
    if (s < 2 * flat) return [-flat + s, 0];
    s -= 2 * flat;
    if (s < arc) {
      const th = (s / arc) * (Math.PI / 2);
      return [flat + rb * Math.sin(th), yb - yb * Math.cos(th)];
    }
    s -= arc;
    return [1, yb + Math.min(1, s / sideLen) * (1 - yb)];
  };
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx;
    const x = -L / 2 + u * L;
    const rise = u > 0.9 ? ((u - 0.9) / 0.1) ** 2 * 0.45 : 0;
    for (let k = 0; k <= nk; k++) {
      const [zn, yn] = section(k / nk);
      const y = Math.max(yn, rise);
      pos.push(x, y * D, (zn * hullHalf(u, y) * B) / 2);
    }
  }
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nk; k++) {
      const a = i * (nk + 1) + k;
      const b = a + nk + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  // 고물 막음판: 뒤 끝 단면을 갑판 높이 가운데 점에서 부채꼴로
  const c = pos.length / 3;
  pos.push(-L / 2, D, 0);
  for (let k = 0; k < nk; k++) idx.push(c, k, k + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 액화 천연가스 운반선(얇은 막 화물창 꼴: 갑판 위 긴 덮개 + 화물창 지붕 넷, 뒤쪽 선실) — 길이 약 1.1 m */
export function miniLngShip(seaColor = 0x1f6f9a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const L = 1.1;
  const B = 0.17;
  const D = 0.1;
  const red = P.get('hull-red', () => new THREE.MeshStandardMaterial({ color: 0x8a2f26, roughness: 0.55, side: THREE.DoubleSide }));
  const dark = P.get('hull-dark', () => new THREE.MeshStandardMaterial({ color: 0x1d2a3c, roughness: 0.42, metalness: 0.3, side: THREE.DoubleSide }));
  const white = P.get('ship-white', () => gloss(0xf1f3f5, 0.35));
  const deckM = P.get('ship-deck', () => matte(0x6d7f72, 0.7));
  const pipeM = P.get('ship-pipe', () => stainless({ color: 0xbfc5cc, rough: 0.28 }));
  const winM = P.get('ship-win', () => new THREE.MeshPhysicalMaterial({ color: 0x0b1018, metalness: 0.5, roughness: 0.05, clearcoat: 1 }));
  // 선체: 물 아래(빨강)와 위(짙은 남색) 두 토막 — 같은 모양을 높이로 잘라 쓴다
  const hull = hullGeometry(L, B, D);
  const draft = 0.042;
  const clipY = (geo: THREE.BufferGeometry, lo: number, hi: number): THREE.BufferGeometry => {
    const gg = geo.clone();
    const p = gg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.min(hi, Math.max(lo, p.getY(i))));
    gg.computeVertexNormals();
    return gg;
  };
  g.add(mesh(clipY(hull, 0, draft), red));
  g.add(mesh(clipY(hull, draft, D), dark));
  hull.dispose();
  // 갑판(위에서 본 선체 꼴 판)
  const deckShape = new THREE.Shape();
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = [-L / 2 + 0.004 + u * (L - 0.008), (-hullHalf(u, 1) * B * 0.97) / 2] as const; // 선체 옆벽과 겹치지 않게 조금 안쪽
    if (i === 0) deckShape.moveTo(p[0], p[1]);
    else deckShape.lineTo(p[0], p[1]);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    deckShape.lineTo(-L / 2 + 0.004 + u * (L - 0.008), (hullHalf(u, 1) * B * 0.97) / 2);
  }
  const deck = new THREE.ExtrudeGeometry(deckShape, { depth: 0.006, bevelEnabled: false });
  deck.rotateX(-Math.PI / 2);
  g.add(mesh(deck, deckM, 0, D - 0.004, 0));
  // 화물 구역 긴 덮개(트렁크 갑판) + 화물창 지붕 4개 + 가운데 배관
  const trunkL = 0.68;
  const tx = 0.04;
  g.add(mesh(rbox(trunkL, 0.03, B * 0.72, 0.008), P.get('ship-trunk', () => matte(0xdfe3e6, 0.5)), tx, D + 0.013, 0));
  for (let i = 0; i < 4; i++) {
    const cx = tx - trunkL / 2 + trunkL * ((i + 0.5) / 4);
    g.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.02, 16), white, cx, D + 0.036, 0));
  }
  const pipe = mesh(new THREE.CylinderGeometry(0.004, 0.004, trunkL, 8), pipeM, tx, D + 0.032, 0.045);
  pipe.rotation.z = Math.PI / 2;
  g.add(pipe);
  // 뒤 선실(층층) + 창 띠 + 굴뚝
  const ax = -L / 2 + 0.09;
  g.add(mesh(rbox(0.1, 0.07, 0.15, 0.006), white, ax, D + 0.035, 0));
  g.add(mesh(rbox(0.085, 0.05, 0.17, 0.006), white, ax + 0.004, D + 0.09, 0));
  g.add(mesh(new THREE.BoxGeometry(0.104, 0.01, 0.154), winM, ax, D + 0.055, 0));
  g.add(mesh(new THREE.BoxGeometry(0.089, 0.012, 0.174), winM, ax + 0.004, D + 0.1, 0));
  g.add(mesh(rbox(0.04, 0.07, 0.05, 0.008), P.get('ship-funnel', () => matte(0xd9622b, 0.5)), ax - 0.04, D + 0.12, 0));
  // 이물 돛대
  g.add(mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.11, 8), white, L / 2 - 0.07, D + 0.05, 0));
  // 바다(투명 판, 흘수선 높이까지)
  const sea = new THREE.Mesh(
    new THREE.BoxGeometry(L + 0.08, draft - 0.004, 0.3),
    P.get('sea-' + seaColor.toString(16), () => new THREE.MeshPhysicalMaterial({ color: seaColor, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.72, clearcoat: 1 }))
  );
  sea.position.y = (draft - 0.004) / 2;
  sea.renderOrder = 1;
  mergeStatic(g, [sea]);
  g.add(sea);
  return { object: g };
}
