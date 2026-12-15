// 「수리 공장에서 시작」(repair-shop): 1940년대 자동차 수리 작업장 장면(실물 크기).
// 벽돌 벽·창·공구판 벽화, 기름 얼룩 바닥, 받침대에 올린 차대, 사슬 도르래에 매단 엔진, 작업대, 공구장, 기름통, 타이어 더미.
// 체험: 작업대 위 엔진을 슬라이더로 하나씩 분해(실린더 헤드 → 피스톤·커넥팅 로드 → 크랭크축 → 오일 팬).

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, floorDecal, tagSheet, smooth, farHide, WARM } from '../common';
import { TEXT } from '../data';

const X0 = -30.9;
const X1 = -22.3;
const Z0 = -14.95;
const Z1 = -7.4;
const BENCH: [number, number] = [-27.0, -9.2];
const BENCH_H = 0.9;

export function buildRepair(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.repair;
  const P = c.P;
  const wood = P.get('car:wood', () => new THREE.MeshStandardMaterial({ color: 0x7a5233, roughness: 0.8 }));
  const woodDark = P.get('car:woodDark', () => new THREE.MeshStandardMaterial({ color: 0x4e3420, roughness: 0.85 }));
  const iron = P.get('car:iron', () => new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.75, roughness: 0.5 }));
  const rust = P.get('car:rustIron', () => new THREE.MeshStandardMaterial({ color: 0x6a4a36, metalness: 0.5, roughness: 0.7 }));
  const oldPaint = P.get('car:oldGreen', () => new THREE.MeshStandardMaterial({ color: 0x3d5a46, metalness: 0.3, roughness: 0.55 }));
  const redCab = P.get('car:redCab', () => new THREE.MeshStandardMaterial({ color: 0x8e2a22, metalness: 0.3, roughness: 0.5 }));
  const tire = P.get('car:oldTire', () => new THREE.MeshStandardMaterial({ color: 0x1c1c1d, roughness: 0.92 }));
  const steel = P.get('car:steelBright', () => new THREE.MeshStandardMaterial({ color: 0xaeb3b8, metalness: 0.85, roughness: 0.3 }));
  const S = c.statics;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    S.add(m);
    return m;
  };
  const cyl = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 16): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    S.add(m);
    return m;
  };

  // ── 벽화: 북쪽 벽(벽돌·창·공구판·간판) / 서쪽 벽(나무 미닫이 문) ──
  const brick = (g: CanvasRenderingContext2D, w: number, h: number, seed: number): void => {
    let s = seed;
    const rnd = (): number => ((s = (s * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = '#5b4a40';
    g.fillRect(0, 0, w, h);
    const bh = 34;
    const bw = 96;
    for (let y = 0; y < h; y += bh) {
      const off = (y / bh) % 2 ? bw / 2 : 0;
      for (let x = -bw; x < w + bw; x += bw) {
        const v = 110 + rnd() * 50;
        g.fillStyle = `rgb(${v + 30},${v * 0.62},${v * 0.48})`;
        g.fillRect(x + off + 3, y + 3, bw - 6, bh - 6);
      }
    }
    // 아래쪽 그을음·얼룩
    const gr = g.createLinearGradient(0, h * 0.55, 0, h);
    gr.addColorStop(0, 'rgba(20,16,12,0)');
    gr.addColorStop(1, 'rgba(20,16,12,0.55)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  };
  const northTex = canvasTex(2048, 1024, (g) => {
    brick(g, 2048, 1024, 7);
    // 큰 창(격자)
    const wx = 1180;
    const wy = 120;
    const ww = 620;
    const wh = 400;
    const sky = g.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#e9e1c8');
    sky.addColorStop(1, '#c9b48a');
    g.fillStyle = sky;
    g.fillRect(wx, wy, ww, wh);
    g.strokeStyle = '#2b241d';
    g.lineWidth = 16;
    g.strokeRect(wx, wy, ww, wh);
    g.lineWidth = 9;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(wx + (ww * i) / 4, wy);
      g.lineTo(wx + (ww * i) / 4, wy + wh);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(wx, wy + wh / 2);
    g.lineTo(wx + ww, wy + wh / 2);
    g.stroke();
    // 공구판(구멍 판 + 공구 그림자)
    const px = 140;
    const py = 300;
    g.fillStyle = '#8a7356';
    g.fillRect(px, py, 760, 360);
    g.fillStyle = 'rgba(40,30,20,0.55)';
    for (let y = py + 20; y < py + 350; y += 26) for (let x = px + 20; x < px + 750; x += 26) g.fillRect(x, y, 5, 5);
    g.fillStyle = '#2a2a2c';
    for (let i = 0; i < 9; i++) {
      const x = px + 50 + i * 78;
      const len = 120 + (i % 3) * 40;
      g.fillRect(x, py + 40, 14, len);
      g.beginPath();
      g.arc(x + 7, py + 40, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8a7356';
      g.beginPath();
      g.arc(x + 7, py + 30, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2a2a2c';
    }
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(px + 120 + i * 170, py + 290, 50, 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 간판(글자 없는 판자)
    g.fillStyle = '#3b2c1e';
    g.fillRect(140, 90, 760, 150);
    g.strokeStyle = '#c9a36a';
    g.lineWidth = 8;
    g.strokeRect(152, 102, 736, 126);
    g.fillStyle = '#e8d2a2';
    g.font = `900 92px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('자동차 수리', 520, 168);
    // 선반과 깡통
    g.fillStyle = '#3a2c20';
    g.fillRect(1180, 640, 620, 18);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ['#7d2a20', '#3a5a40', '#a07a30', '#444b52'][i % 4]!;
      g.fillRect(1200 + i * 74, 560, 52, 80);
    }
  });
  const nW = X1 - X0;
  const nH = 4.3;
  const north = new THREE.Mesh(new THREE.PlaneGeometry(nW, nH), new THREE.MeshStandardMaterial({ map: northTex, roughness: 0.9 }));
  north.position.set((X0 + X1) / 2, nH / 2, -15 + 0.045);
  c.kit.root.add(north);
  const westTex = canvasTex(2048, 1024, (g) => {
    brick(g, 2048, 1024, 31);
    // 나무 미닫이 문(빛이 새는 틈)
    const dx = 380;
    const dw = 1200;
    const dy = 140;
    g.fillStyle = '#5a3e26';
    g.fillRect(dx, dy, dw, 1024 - dy);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#6b4a2e' : '#62442a';
      g.fillRect(dx + i * 100 + 4, dy + 10, 92, 1024 - dy - 10);
      g.fillStyle = 'rgba(255,220,150,0.55)';
      g.fillRect(dx + i * 100, dy + 10, 3, 1024 - dy - 10);
    }
    g.strokeStyle = '#2a1d12';
    g.lineWidth = 18;
    g.beginPath();
    g.moveTo(dx, dy + 40);
    g.lineTo(dx + dw / 2, 1000);
    g.lineTo(dx + dw, dy + 40);
    g.stroke();
    g.fillStyle = '#2b2b2b';
    g.fillRect(dx - 40, dy - 30, dw + 80, 26);
  });
  const wW = Z1 - Z0;
  const west = new THREE.Mesh(new THREE.PlaneGeometry(wW, nH), new THREE.MeshStandardMaterial({ map: westTex, roughness: 0.9 }));
  west.rotation.y = Math.PI / 2;
  west.position.set(-31 + 0.045, nH / 2, (Z0 + Z1) / 2);
  c.kit.root.add(west);

  // ── 바닥: 낡은 콘크리트 + 기름 얼룩 ──
  const floorTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = c.bright ? '#a9a49a' : '#5c5852';
    g.fillRect(0, 0, 1024, 1024);
    let s = 3;
    const rnd = (): number => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 2600; i++) {
      const v = rnd() * 40 - 20;
      g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`;
      g.fillRect(rnd() * 1024, rnd() * 1024, 2 + rnd() * 5, 2 + rnd() * 5);
    }
    for (let i = 0; i < 9; i++) {
      const x = 200 + rnd() * 620;
      const y = 200 + rnd() * 620;
      const r = 30 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, 'rgba(18,14,10,0.55)');
      gr.addColorStop(1, 'rgba(18,14,10,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(30,26,22,0.5)';
    g.lineWidth = 4;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo((1024 * i) / 4, 0);
      g.lineTo((1024 * i) / 4, 1024);
      g.moveTo(0, (1024 * i) / 4);
      g.lineTo(1024, (1024 * i) / 4);
      g.stroke();
    }
    // 노란 작업 구역 선
    g.strokeStyle = '#d8a51c';
    g.lineWidth = 14;
    g.strokeRect(14, 14, 996, 996);
  });
  floorDecal(c, (X0 + X1) / 2 + 0.05, (Z0 + Z1) / 2, X1 - X0 - 0.1, Z1 - Z0 - 0.1, floorTex, 0.007);

  // ── 받침대 위 차대(사다리꼴 뼈대 + 판 스프링 + 바퀴), 동서로 놓임 ──
  const CX = -27.6;
  const CZ = -12.7;
  const fy = 0.78; // 뼈대 높이(받침대로 들어 올림)
  for (const sz of [-0.42, 0.42]) {
    box(3.9, 0.14, 0.06, oldPaint, CX, fy, CZ + sz);
    box(3.9, 0.02, 0.12, oldPaint, CX, fy + 0.06, CZ + sz - Math.sign(sz) * 0.03);
  }
  for (const dx of [-1.8, -0.9, 0.3, 1.5]) box(0.08, 0.1, 0.84, oldPaint, CX + dx, fy, CZ);
  // 차축·판 스프링·바퀴(땅에서 살짝 뜸 — 받침대에 올림)
  const wheelR = 0.36;
  for (const ax of [-1.35, 1.25]) {
    cyl(0.04, 1.5, iron, CX + ax, fy - 0.2, CZ, 'z');
    for (const sz of [-0.42, 0.42]) {
      for (let k = 0; k < 4; k++) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0 - k * 0.18, 0.018, 0.06), iron);
        leaf.position.set(CX + ax, fy - 0.1 - k * 0.022, CZ + sz);
        S.add(leaf);
      }
    }
    for (const sz of [-0.72, 0.72]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.07, 0.075, 12, 32), tire);
      t.position.set(CX + ax, fy - 0.2, CZ + sz);
      S.add(t);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(wheelR - 0.1, wheelR - 0.1, 0.05, 24), oldPaint);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(CX + ax, fy - 0.2, CZ + sz);
      S.add(disc);
      cyl(0.06, 0.07, steel, CX + ax, fy - 0.2, CZ + sz * 1.04, 'z', 12);
    }
    // 받침대(삼각 다리 + 받침판)
    for (const sz of [-0.42, 0.42]) {
      box(0.14, 0.02, 0.14, iron, CX + ax * 0.92, fy - 0.08, CZ + sz);
      cyl(0.03, fy - 0.08, iron, CX + ax * 0.92, (fy - 0.08) / 2, CZ + sz, 'y', 8);
      for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), iron);
        leg.position.set(CX + ax * 0.92 + Math.cos(a) * 0.12, 0.2, CZ + sz + Math.sin(a) * 0.12);
        leg.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
        S.add(leg);
      }
    }
  }
  // 라디에이터 틀(앞, +x 끝)·운전대 기둥·변속기 자리
  box(0.08, 0.7, 0.66, oldPaint, CX + 1.98, fy + 0.4, CZ);
  box(0.04, 0.56, 0.52, iron, CX + 2.02, fy + 0.4, CZ);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), iron);
  col.position.set(CX + 0.15, fy + 0.45, CZ + 0.22);
  col.rotation.z = 0.9;
  S.add(col);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 28), woodDark);
  sw.position.set(CX - 0.22, fy + 0.72, CZ + 0.22);
  sw.rotation.set(Math.PI / 2, 0.9, 0);
  S.add(sw);
  c.kit.collider.addBox(CX, CZ, 2.1, 0.85);

  // ── 사슬 도르래(A 모양 틀)와 매단 엔진 — 차대 앞쪽 위 ──
  const HX = CX + 1.25;
  const hy = 3.0;
  for (const sz of [-1.05, 1.05]) {
    for (const dx of [-0.55, 0.55]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, Math.hypot(hy, 0.55), 0.1), rust);
      leg.position.set(HX + dx / 2, hy / 2, CZ + sz);
      leg.rotation.z = -Math.atan2(dx, hy);
      S.add(leg);
    }
    box(1.3, 0.08, 0.08, rust, HX, 0.45, CZ + sz);
  }
  box(0.12, 0.14, 2.3, rust, HX, hy, CZ);
  const chainTop = hy - 0.07;
  const engY = 1.55;
  box(0.16, 0.2, 0.12, iron, HX, chainTop - 0.15, CZ);
  for (let y = engY + 0.42; y < chainTop - 0.25; y += 0.06) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 4, 8), steel);
    link.position.set(HX, y, CZ);
    link.rotation.y = (Math.round(y / 0.06) % 2) * (Math.PI / 2);
    S.add(link);
  }
  cyl(0.03, 0.06, iron, HX, engY + 0.4, CZ, 'z', 8);
  // 매단 엔진(오래된 직렬 엔진 덩어리)
  box(0.7, 0.34, 0.3, oldPaint, HX, engY, CZ);
  box(0.68, 0.1, 0.27, iron, HX, engY + 0.22, CZ);
  box(0.5, 0.12, 0.2, oldPaint, HX, engY - 0.22, CZ);
  cyl(0.15, 0.05, iron, HX - 0.37, engY - 0.05, CZ, 'x', 20);
  for (let i = 0; i < 3; i++) cyl(0.03, 0.18, iron, HX - 0.2 + i * 0.2, engY + 0.05, CZ + 0.2, 'z', 8);
  c.kit.collider.addBox(HX, CZ, 0.45, 1.15);

  // ── 공구장·기름통·타이어 더미·잭 ──
  box(0.55, 1.5, 1.2, redCab, -30.5, 0.75, -10.0);
  for (let i = 0; i < 6; i++) box(0.02, 0.012, 1.0, steel, -30.22, 0.25 + i * 0.22, -10.0);
  c.kit.collider.addBox(-30.5, -10.0, 0.35, 0.65);
  for (const [x, z, mat] of [
    [-30.3, -14.2, oldPaint],
    [-29.65, -14.35, redCab],
    [-30.35, -13.55, rust]
  ] as const) {
    cyl(0.29, 0.88, mat, x, 0.44, z, 'y', 20);
    for (const y of [0.22, 0.66]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.012, 4, 24), iron);
      r.rotation.x = Math.PI / 2;
      r.position.set(x, y, z);
      S.add(r);
    }
  }
  c.kit.collider.addCircle(-30.05, -13.95, 0.8);
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 10, 28), tire);
    t.rotation.x = Math.PI / 2;
    t.position.set(-23.3, 0.09 + i * 0.17, -14.0);
    S.add(t);
  }
  c.kit.collider.addCircle(-23.3, -14.0, 0.45);
  // 바닥 잭
  box(0.7, 0.1, 0.26, redCab, -24.5, 0.12, -11.2, 0.4);
  const jh = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), iron);
  jh.position.set(-24.0, 0.42, -10.95);
  jh.rotation.set(0, 0.4, -1.0);
  S.add(jh);

  // ── 작업대(나무 판 + 쇠 다리) + 바이스 + 공구 ──
  const [bx, bz] = BENCH;
  const bw = 2.6;
  const bd = 0.8;
  box(bw, 0.07, bd, wood, bx, BENCH_H - 0.035, bz);
  box(bw - 0.1, 0.03, bd - 0.1, woodDark, bx, 0.25, bz);
  for (const dx of [-bw / 2 + 0.07, bw / 2 - 0.07]) for (const dz of [-bd / 2 + 0.07, bd / 2 - 0.07]) box(0.06, BENCH_H - 0.07, 0.06, iron, bx + dx, (BENCH_H - 0.07) / 2, bz + dz);
  // 바이스(오른쪽 끝)
  box(0.18, 0.12, 0.16, iron, bx + bw / 2 - 0.2, BENCH_H + 0.06, bz + 0.25);
  cyl(0.012, 0.3, steel, bx + bw / 2 - 0.2, BENCH_H + 0.07, bz + 0.38, 'z', 8);
  // 스패너·망치(납작한 모양)
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.26 - i * 0.03, 0.01, 0.025), steel);
    sp.position.set(bx - bw / 2 + 0.25 + i * 0.08, BENCH_H + 0.005, bz + 0.28);
    sp.rotation.y = 1.3;
    S.add(sp);
  }
  box(0.3, 0.025, 0.03, woodDark, bx - bw / 2 + 0.6, BENCH_H + 0.013, bz - 0.22, 0.3);
  box(0.06, 0.05, 0.12, iron, bx - bw / 2 + 0.73, BENCH_H + 0.025, bz - 0.17, 0.3);
  c.kit.collider.addBox(bx, bz, bw / 2 + 0.05, bd / 2 + 0.05);

  // ── 작업대 위 분해 엔진(움직임) ──
  const eng = new THREE.Group();
  eng.position.set(bx - 0.2, BENCH_H, bz);
  c.kit.root.add(eng);
  const engMat = P.get('car:engGreen', () => new THREE.MeshStandardMaterial({ color: 0x46624e, metalness: 0.45, roughness: 0.5 }));
  const alu = P.get('car:aluB', () => new THREE.MeshStandardMaterial({ color: 0xa8adb3, metalness: 0.8, roughness: 0.35 }));
  const dark = P.get('car:engDark', () => new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.7, roughness: 0.4 }));
  const pistonM = P.get('car:piston', () => new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.25 }));
  interface Part {
    o: THREE.Object3D;
    home: THREE.Vector3;
    off: THREE.Vector3;
    at: number;
    label: number;
  }
  const parts: Part[] = [];
  const addPart = (o: THREE.Object3D, off: [number, number, number], at: number, label: number): void => {
    eng.add(o);
    parts.push({ o, home: o.position.clone(), off: new THREE.Vector3(...off), at, label });
  };
  // 오일 팬
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.24), dark);
  pan.position.y = 0.045;
  addPart(pan, [0, 0, -0.42], 0.78, 5);
  // 블록(움직이지 않음) — 실린더 구멍 넷
  const block = new THREE.Group();
  const bm = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.32, 0.28), engMat);
  bm.position.y = 0.09 + 0.16;
  block.add(bm);
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.048, 18), dark);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(-0.24 + i * 0.16, 0.413, 0);
    block.add(hole);
  }
  const fly = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24), dark);
  fly.rotation.z = Math.PI / 2;
  fly.position.set(-0.35, 0.16, 0);
  block.add(fly);
  eng.add(block);
  // 실린더 헤드 + 점화 플러그
  const head = new THREE.Group();
  const hm = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.27), alu);
  head.add(hm);
  for (let i = 0; i < 4; i++) {
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), pistonM);
    plug.position.set(-0.24 + i * 0.16, 0.07, 0.06);
    head.add(plug);
  }
  head.position.y = 0.41 + 0.045;
  addPart(head, [0, 0.5, 0], 0.05, 0);
  // 피스톤 + 커넥팅 로드
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 18), pistonM);
    g.add(p);
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.03), alu);
    rod.position.y = -0.13;
    g.add(rod);
    g.position.set(-0.24 + i * 0.16, 0.34, 0);
    addPart(g, [0, 0.33, 0.0], 0.28 + i * 0.04, i % 2 ? 2 : 1);
  }
  // 크랭크축(축 + 크랭크 팔 넷)
  const crank = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 12), pistonM); // 블록(0.66)보다 길게 — 끝면이 블록 옆면과 겹치지 않게
  shaft.rotation.z = Math.PI / 2;
  crank.add(shaft);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.05), dark);
    arm.position.set(-0.24 + i * 0.16, (i === 0 || i === 3 ? -1 : 1) * 0.03, 0);
    crank.add(arm);
  }
  crank.position.y = 0.15;
  addPart(crank, [0, -0.05, 0.36], 0.6, 3);
  // 함께 움직이는 묶음은 재질별로 합친다(묶음 자체의 이동은 그대로) — 그리기 호출 줄이기
  for (const p of parts) if (p.o.children.length > 1) mergeStatic(p.o);
  mergeStatic(block);
  farHide(c.kit, [eng], bx, bz, 20);

  // 이름표(분해했을 때 보이는 것 하나로 — 그리기 호출 1)
  const tg = tagSheet(
    [
      { text: T.tags.bench, pos: [bx + 0.95, BENCH_H + 0.32, bz + 0.42], color: 0xd8a51c },
      { text: T.tags.chassis, pos: [CX - 0.8, fy + 0.55, CZ + 0.95], color: 0xd8a51c },
      { text: T.tags.hoist, pos: [HX, hy + 0.35, CZ + 1.15], color: 0xd8a51c },
      { text: T.tags.tools, pos: [-28.9, 1.25, -14.85], color: 0xd8a51c }
    ],
    0.1
  );
  c.kit.root.add(tg);

  // 매단 작업등(따뜻한 빛)
  const lampM = P.get('car:lampWarm', () => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: WARM, emissiveIntensity: 3.2 }));
  for (const [x, z] of [
    [bx, bz],
    [CX, CZ]
  ] as const) {
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 18, 1, true), iron);
    sh.position.set(x, 2.75, z);
    S.add(sh);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), lampM);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(x, 2.64, z);
    S.add(bulb);
    cyl(0.008, 7 - 2.86, iron, x, (7 + 2.86) / 2, z, 'y', 4);
  }
  light(c, [bx + 0.6, 5.2, bz + 2.6], [bx, BENCH_H, bz], { intensity: 210, angle: 0.36, lens: 'warm', color: 0xffe2b8, cone: 0.07 });
  light(c, [CX + 1.5, 6.2, CZ + 3.5], [CX + 0.6, 1.0, CZ], { intensity: 260, angle: 0.5, lens: 'warm', color: 0xffd9a8 });

  // ── 체험 ──
  let k = 0;
  let target = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let shown = -1;
  const apply = (): void => {
    for (const p of parts) {
      const e = smooth(p.at, p.at + 0.2, k);
      p.o.position.copy(p.home).addScaledVector(p.off, e);
    }
    if (card) {
      let last = -1;
      for (const p of parts) if (k >= p.at + 0.1) last = Math.max(last, p.label);
      const idx = k < 0.05 ? 4 : last < 0 ? 0 : last;
      if (idx !== shown) {
        shown = idx;
        const pt = T.parts[idx]!;
        card.set(pt.t, pt.n);
      }
    }
  };
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      x.panel.slider({ label: T.slider, min: 0, max: 100, value: Math.round(target * 100), ends: T.ends, format: (v) => `${v}%`, onInput: (v) => (target = v / 100) });
      card = x.panel.card();
      shown = -1;
      apply();
      x.panel.text([T.principle]);
      x.panel.text([T.know], 'mk-exp-note');
      x.focus({ pos: [bx + 0.3, BENCH_H + 1.05, bz + 1.9], target: [bx - 0.2, BENCH_H + 0.3, bz] });
      x.setOrbitLimits(1.2, 6);
    },
    update(): void {},
    exit(): void {
      card = null;
      target = 0;
    }
  };
  c.kit.station({
    id: 'repair-shop',
    title: T.title,
    pos: [bx, bz + 0.9],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.3,
    bubbleY: 1.75,
    verb: T.verb,
    experience: exp
  });

  return {
    update(dt: number): void {
      if (Math.abs(target - k) > 1e-4) {
        k += (target - k) * Math.min(1, dt * 4);
        apply();
      }
    }
  };
}
