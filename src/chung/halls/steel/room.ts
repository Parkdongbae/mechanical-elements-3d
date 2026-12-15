// 제철관 방 꾸밈(주인): 천장 트러스와 등(그때 따뜻한 색 / 지금 차가운 색), 구역 표지, 바닥 안내 그림(색 구획·관람 순서·「2001 → 지금」 띠),
// 북쪽 벽 제철소 큰 벽화·서쪽 벽 「그때」 벽화, 들어가는 글 패널, 구역 입구 패널, 퀴즈 전시대.

import * as THREE from 'three';
import { type Ctx, roundPlinth, light, canvasTex, rng, STEEL_COLOR, STEEL_COLOR2, WARM, COOL } from './common';
import { TEXT } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, MILL_X, NOW_X } from './zone';
import { FONT, css, roundRect, wrapText } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Decor {
  stations: number;
  update(dt: number, t: number): void;
}

/** 고로가 서는 자리 둘레는 천장 트러스를 비운다 */
const BF_CLEAR: [number, number] = [-15.5, -6.5];

export function buildRoomDecor(c: Ctx): Decor {
  ceiling(c);
  zoneSigns(c);
  floorGuide(c);
  murals(c);
  panels(c);
  const quiz = quizStation(c);
  return {
    stations: 1,
    update(dt: number): void {
      quiz.rotation.y += dt * 0.5;
    }
  };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const truss = c.P.get('st:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('st:lampWarm', () => emissive(WARM, 3.2));
  const lampCool = c.P.get('st:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.35;
  const yBot = H - 1.0;
  const z0 = -D / 2 + 0.3;
  const z1 = D / 2 - 0.3;
  const xs: number[] = [];
  for (let x = -21; x <= 5; x += 5) if (x < BF_CLEAR[0] || x > BF_CLEAR[1]) xs.push(x);
  for (const x of xs) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, z1 - z0), truss);
      b.position.set(x, y, 0);
      c.statics.add(b);
    }
    for (let z = z0 + 0.7; z < z1 - 0.3; z += 1.4) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.07), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.4) % 2 ? 1 : -1) * 0.62;
      c.statics.add(dg);
    }
    // 매단 등(그때: 따뜻한 갓등 / 지금: 차가운 판등) — 북쪽(고로·전기로 쪽)은 비운다
    const now = x > NOW_X;
    for (const z of [-4, 4, 11]) {
      if (now) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.36), lampCool);
        p.position.set(x, yBot - 0.35, z);
        c.statics.add(p);
      } else {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 18, 1, true), truss);
        shade.position.set(x, yBot - 0.42, z);
        c.statics.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yBot - 0.58, z);
        c.statics.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), truss);
      cable.position.set(x, yBot - 0.15, z);
      c.statics.add(cable);
    }
  }
  // 실제 빛: 그때 구역 따뜻한 점광, 지금 구역 차가운 점광(넓게 은은히)
  // (밝은 모드는 키트의 밝은 빛이 방 전체를 비추므로 넣지 않는다 — 빛 하나하나가 관 전체 그리기를 무겁게 한다)
  if (!c.bright) {
    const warm = new THREE.PointLight(WARM, 260, 0, 1.3);
    warm.position.set(-19, H - 2.4, 4);
    const cool = new THREE.PointLight(COOL, 380, 0, 1.4);
    cool.position.set(-4, H - 2.2, 5);
    c.kit.root.add(warm, cool);
  }
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  // 그때(서쪽 띠), 지금 ①(북쪽 줄 앞), 지금 ②(가운데 줄 앞), 지금 ③(남쪽 줄) — 모두 남쪽을 본다
  const spots: [number, number][] = [
    [-19, 5.2],
    [-5.5, -0.6],
    [-6, 6.2],
    [-6, 12.6]
  ];
  const n = TEXT.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    TEXT.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#12161d';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(i === 0 ? STEEL_COLOR2 : STEEL_COLOR);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = i === 0 ? '#ffd9a0' : '#ffb089';
      g.font = `800 56px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#ffffff';
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const cable = c.P.get('st:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const top = H - 1.0;
  const sy = 6.9;
  TEXT.zones.forEach((_z, i) => {
    const [sx, sz] = spots[i]!;
    const geo = new THREE.PlaneGeometry(4.4, 1.1);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.translate(sx, sy, sz);
    geos.push(geo);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.46, 1.16, 0.04), c.M.frame);
    back.position.set(sx, sy, sz - 0.03);
    c.statics.add(back);
    for (const dx of [-1.9, 1.9]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.58), 4), cable);
      w.position.set(sx + dx, (top + sy + 0.58) / 2, sz - 0.03);
      c.statics.add(w);
    }
  });
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
  geos.forEach((g) => g.dispose());
  c.kit.root.add(signs);
}

// ───────── 바닥 안내 그림 ─────────

/** 관람 순서 번호가 놓일 자리(전시대 앞 바닥) */
export const FLOOR_NUMBERS: { n: string; x: number; z: number }[] = [
  { n: '1', x: -5.6, z: 0.45 },
  { n: '2', x: -10.2, z: -2.6 },
  { n: '3', x: -0.6, z: -2.6 },
  { n: '4', x: -13.2, z: 6.1 },
  { n: '5', x: -5.9, z: 5.9 },
  { n: '6', x: 1.9, z: 5.9 },
  { n: '7', x: -0.95, z: 6.95 },
  { n: '8', x: -10.8, z: 12.6 },
  { n: '9', x: 4.2, z: 12.2 }
];

function floorGuide(c: Ctx): void {
  const X0 = -W / 2;
  const SZ = 28; // x −22~6, z −14~14
  const PX = 2048;
  const k = PX / SZ;
  const X = (x: number): number => (x - X0) * k;
  const Z = (z: number): number => (z + D / 2) * k;
  const tex = canvasTex(PX, PX, (g) => {
    g.clearRect(0, 0, PX, PX);
    // 그때 띠(따뜻한 색)
    const w0 = X(NOW_X);
    const gr = g.createLinearGradient(0, 0, w0, 0);
    gr.addColorStop(0, 'rgba(255,190,110,0.30)');
    gr.addColorStop(1, 'rgba(255,190,110,0.12)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w0, PX);
    // 지금: 구역별 연한 바닥 구획
    const patch = (x0: number, z0: number, x1: number, z1: number, col: string): void => {
      g.fillStyle = col;
      roundRect(g, X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0), 18);
      g.fill();
    };
    patch(-15.4, -13.6, 4.8, -1.4, 'rgba(255,92,40,0.10)');
    patch(-15.4, 1.0, 5.2, 5.9, 'rgba(90,150,255,0.10)');
    patch(-15.4, 6.8, 5.2, 13.6, 'rgba(70,190,150,0.10)');
    // 위험 구역(고로·전기로 둘레): 노랑 점선 테두리
    const hazard = (cx: number, cz: number, r: number): void => {
      g.save();
      g.strokeStyle = 'rgba(255,196,40,0.85)';
      g.lineWidth = 9;
      g.setLineDash([34, 22]);
      g.beginPath();
      g.arc(X(cx), Z(cz), r * k, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    };
    hazard(-10.5, -8.3, 3.5);
    hazard(-0.6, -8.2, 3.5);
    // 구획 이름(바닥에 크게, 남쪽에서 읽는 방향)
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 70px ${FONT}`;
    g.fillStyle = 'rgba(255,110,60,0.34)';
    g.fillText(TEXT.floor[0]!, X(-5.4), Z(-2.5));
    g.fillStyle = 'rgba(80,140,255,0.34)';
    g.fillText(TEXT.floor[1]!, X(-5.4), Z(2.2));
    g.fillStyle = 'rgba(30,170,130,0.38)';
    g.fillText(TEXT.floor[2]!, X(-5.4), Z(12.2));
    // 「2001 → 지금」 띠(서쪽에서 걸어오는 사람이 읽게 글자 위쪽이 동쪽)
    const bx = X(NOW_X);
    const bw = 1.1 * k;
    const bg = g.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
    bg.addColorStop(0, 'rgba(255,194,122,0.95)');
    bg.addColorStop(0.15, 'rgba(26,23,18,0.96)');
    bg.addColorStop(0.85, 'rgba(18,26,38,0.96)');
    bg.addColorStop(1, 'rgba(191,224,255,0.95)');
    g.fillStyle = bg;
    g.fillRect(bx - bw / 2, 0, bw, PX);
    g.fillStyle = '#ffffff';
    g.font = `900 64px ${FONT}`;
    for (let z = -11; z <= 12; z += 9) {
      g.save();
      g.translate(bx, Z(z));
      g.rotate(-Math.PI / 2);
      g.fillText(TEXT.nowGate.band, 0, 0);
      g.restore();
    }
    // 걷는 길(가운데 점선 화살표): 문 앞 → 북쪽 → 서쪽으로
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 8;
    g.setLineDash([26, 26]);
    g.beginPath();
    g.moveTo(X(0), Z(13.4));
    g.lineTo(X(0), Z(0.2));
    g.stroke();
    g.setLineDash([]);
    // 번호 동그라미
    g.font = `900 52px ${FONT}`;
    for (const f of FLOOR_NUMBERS) {
      g.fillStyle = 'rgba(14,16,22,0.92)';
      g.beginPath();
      g.arc(X(f.x), Z(f.z), 38, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = css(STEEL_COLOR2);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.fillText(f.n, X(f.x), Z(f.z) + 3);
    }
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(SZ, SZ),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.25 : 0.7, roughness: 0.6 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(X0 + SZ / 2, 0.016, 0);
  m.renderOrder = 0;
  m.receiveShadow = true;
  c.kit.root.add(m);
  void MILL_X;
}

// ───────── 벽화 ─────────

/** 제철소 풍경(코드로 그린 그림). now: 해 질 녘 붉은 하늘 / then: 따뜻한 먼지 빛 */
function drawPlant(g: CanvasRenderingContext2D, Wp: number, Hp: number, kind: 'now' | 'then', seed: number): void {
  const r = rng(seed);
  const sky = g.createLinearGradient(0, 0, 0, Hp);
  if (kind === 'now') {
    sky.addColorStop(0, '#171b34');
    sky.addColorStop(0.45, '#4d2a47');
    sky.addColorStop(0.8, '#d9633a');
    sky.addColorStop(1, '#ffb25a');
  } else {
    sky.addColorStop(0, '#6d5440');
    sky.addColorStop(0.5, '#c79b6c');
    sky.addColorStop(1, '#f2d4a0');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, Wp, Hp);
  // 해
  const sx = Wp * (kind === 'now' ? 0.7 : 0.22);
  const sg = g.createRadialGradient(sx, Hp * 0.82, 10, sx, Hp * 0.82, Hp * 0.8);
  sg.addColorStop(0, kind === 'now' ? 'rgba(255,230,160,0.95)' : 'rgba(255,245,210,0.9)');
  sg.addColorStop(0.3, kind === 'now' ? 'rgba(255,150,70,0.5)' : 'rgba(255,220,160,0.4)');
  sg.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, Wp, Hp);
  const base = Hp * 0.9;
  // 먼 산·건물 윤곽 (층마다 더 진하게)
  const layers = kind === 'now' ? 4 : 3;
  for (let L = 0; L < layers; L++) {
    const t = L / (layers - 1);
    const shade = kind === 'now' ? Math.round(120 - t * 100) : Math.round(160 - t * 90);
    g.fillStyle = kind === 'now' ? `rgb(${shade * 0.55 + 22},${shade * 0.3 + 14},${shade * 0.4 + 26})` : `rgb(${shade + 40},${shade * 0.78 + 30},${shade * 0.55 + 22})`;
    const hy = base - (layers - L) * Hp * 0.02;
    let x = -40;
    while (x < Wp + 40) {
      const w = (60 + r() * 220) * (1 + t * 0.4);
      const kindN = r();
      const h = (kind === 'now' ? 40 + r() * 150 : 30 + r() * 80) * (1 + (1 - t) * 0.2);
      if (kindN < 0.55) {
        g.fillRect(x, hy - h, w, h + Hp);
        // 톱니 지붕
        if (r() < 0.4) {
          g.beginPath();
          for (let s = 0; s < 4; s++) {
            g.moveTo(x + (w / 4) * s, hy - h);
            g.lineTo(x + (w / 4) * (s + 1), hy - h);
            g.lineTo(x + (w / 4) * (s + 1), hy - h - 28);
            g.closePath();
          }
          g.fill();
        }
      } else if (kindN < 0.75) {
        // 굴뚝
        const cw = 26 + r() * 22;
        const ch = Hp * (0.28 + r() * 0.3) * (1 - t * 0.2);
        g.beginPath();
        g.moveTo(x, hy + 10);
        g.lineTo(x + cw * 0.3, hy - ch);
        g.lineTo(x + cw * 0.7, hy - ch);
        g.lineTo(x + cw, hy + 10);
        g.fill();
      } else if (kindN < 0.9 && kind === 'now') {
        // 고로 윤곽(병 모양)
        const bw = 70 + r() * 30;
        const bh = Hp * (0.4 + r() * 0.15);
        g.beginPath();
        g.moveTo(x, hy);
        g.lineTo(x + bw * 0.1, hy - bh * 0.35);
        g.lineTo(x + bw * 0.02, hy - bh * 0.6);
        g.lineTo(x + bw * 0.28, hy - bh * 0.95);
        g.lineTo(x + bw * 0.72, hy - bh * 0.95);
        g.lineTo(x + bw * 0.98, hy - bh * 0.6);
        g.lineTo(x + bw * 0.9, hy - bh * 0.35);
        g.lineTo(x + bw, hy);
        g.fill();
        g.fillRect(x + bw * 0.4, hy - bh - 22, bw * 0.2, 28);
      } else {
        // 저장 탱크
        g.beginPath();
        g.ellipse(x + w * 0.5, hy - h * 0.1, w * 0.5, h * 0.5, 0, Math.PI, 0);
        g.fill();
        g.fillRect(x, hy - h * 0.1, w, h);
      }
      x += w * (0.55 + r() * 0.5);
    }
    // 이 층의 연기·김
    if (L < layers - 1) {
      for (let i = 0; i < 9; i++) {
        const px = r() * Wp;
        const py = hy - Hp * (0.35 + r() * 0.4);
        const pr = 40 + r() * 90;
        const pg = g.createRadialGradient(px, py, 4, px, py, pr);
        pg.addColorStop(0, kind === 'now' ? 'rgba(255,200,170,0.20)' : 'rgba(255,240,215,0.28)');
        pg.addColorStop(1, 'rgba(255,200,170,0)');
        g.fillStyle = pg;
        g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
    }
  }
  // 크레인·컨베이어 선
  g.strokeStyle = kind === 'now' ? 'rgba(20,10,20,0.85)' : 'rgba(60,42,30,0.6)';
  g.lineWidth = 6;
  for (let i = 0; i < (kind === 'now' ? 6 : 3); i++) {
    const x0 = r() * Wp;
    const y0 = base - Hp * (0.1 + r() * 0.1);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + 160 + r() * 260, y0 - Hp * (0.25 + r() * 0.3));
    g.stroke();
  }
  // 불빛(창·쇳물 국자)
  for (let i = 0; i < (kind === 'now' ? 90 : 30); i++) {
    const px = r() * Wp;
    const py = base - r() * Hp * 0.22;
    g.fillStyle = kind === 'now' ? `rgba(255,${150 + Math.round(r() * 90)},70,${0.5 + r() * 0.5})` : `rgba(255,214,150,${0.4 + r() * 0.4})`;
    g.fillRect(px, py, 5 + r() * 8, 5 + r() * 8);
  }
  // 땅
  const gr = g.createLinearGradient(0, base - 10, 0, Hp);
  gr.addColorStop(0, kind === 'now' ? '#1a1018' : '#6a4a32');
  gr.addColorStop(1, kind === 'now' ? '#0c070c' : '#3c2a1c');
  g.fillStyle = gr;
  g.fillRect(0, base, Wp, Hp - base);
}

function murals(c: Ctx): void {
  const T = TEXT.past;
  // 북쪽 벽: 제철소 풍경(x −22~6)
  {
    const x0 = -W / 2;
    const x1 = MILL_X;
    const len = x1 - x0;
    const Wp = 4096;
    const Hp = Math.round((Wp * 5.6) / len);
    const tex = canvasTex(Wp, Hp, (g) => drawPlant(g, Wp, Hp, 'now', 11));
    const h = (len * Hp) / Wp;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.55 : 0.8, roughness: 0.5 }));
    m.position.set((x0 + x1) / 2, 0.9 + h / 2, -D / 2 + 0.075);
    c.kit.root.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len + 0.14, h + 0.14, 0.05), c.M.frame);
    back.position.set((x0 + x1) / 2, 0.9 + h / 2, -D / 2 + 0.03);
    c.statics.add(back);
  }
  // 서쪽 벽: 「그때」 벽화(z −13~13)
  {
    const len = 24;
    const Wp = 3072;
    const Hp = Math.round((Wp * 4.4) / len);
    const tex = canvasTex(Wp, Hp, (g) => {
      drawPlant(g, Wp, Hp, 'then', 5);
      // 큰 글: 그때 · 1978년 5월
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillStyle = 'rgba(60,32,16,0.9)';
      g.font = `800 56px ${FONT}`;
      g.fillText(T.wallKicker, 90, 60);
      g.font = `900 150px ${FONT}`;
      g.fillText(T.wallTitle, 90, 120);
      g.font = `700 54px ${FONT}`;
      g.fillStyle = 'rgba(70,40,20,0.92)';
      for (const [i, l] of wrapText(g, T.wallBody, 900).entries()) g.fillText(l, 94, 300 + i * 68);
    });
    const h = (len * Hp) / Wp;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.5 : 0.75, roughness: 0.5 }));
    m.rotation.y = Math.PI / 2;
    m.position.set(-W / 2 + 0.075, 0.9 + h / 2, 0);
    c.kit.root.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.14, len + 0.14), c.M.frame);
    back.position.set(-W / 2 + 0.03, 0.9 + h / 2, 0);
    c.statics.add(back);
    // 그림 설명 이름표(작게)
    const mt = canvasTex(1024, 96, (g) => {
      g.fillStyle = 'rgba(12,15,20,0.92)';
      roundRect(g, 0, 0, 1024, 96, 18);
      g.fill();
      g.fillStyle = '#e8dcc8';
      g.font = `600 36px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(T.mural, 34, 50);
    });
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.43), new THREE.MeshBasicMaterial({ map: mt, transparent: true, depthWrite: false }));
    cap.rotation.y = Math.PI / 2;
    cap.position.set(-W / 2 + 0.1, 0.62, 8);
    cap.renderOrder = 3;
    c.kit.root.add(cap);
  }
}

// ───────── 패널 ─────────

function panels(c: Ctx): void {
  const I = TEXT.intro;
  // 들어가는 글 — 남쪽 벽(문 왼쪽), 북쪽을 봄
  c.kit.panel({ title: I.title, kicker: I.kicker, body: I.body, color: STEEL_COLOR, pos: [-8.5, D / 2 - 0.06], rotY: Math.PI, width: 4.2, ratio: 0.5, y: 2.5 });
  // 구역 입구 패널: 「2001 → 지금」 띠가 남쪽 벽과 만나는 곳
  const T = TEXT.nowGate;
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: 0x8fc4ff,
    pos: [NOW_X + 2.2, D / 2 - 0.06],
    rotY: Math.PI,
    width: 4.4,
    ratio: 0.78,
    y: 2.6,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const n = T.lineage.length;
      const ly = y + h * 0.42;
      g.lineCap = 'round';
      g.lineWidth = 10;
      const xs = T.lineage.map((_e, i) => x + 30 + (i / (n - 1)) * (w - 60));
      const split = (xs[1]! + xs[2]!) / 2;
      g.strokeStyle = '#ffb070';
      g.beginPath();
      g.moveTo(xs[0]!, ly);
      g.lineTo(split, ly);
      g.stroke();
      g.strokeStyle = '#8fc4ff';
      g.beginPath();
      g.moveTo(split, ly);
      g.lineTo(xs[n - 1]!, ly);
      g.stroke();
      g.setLineDash([10, 8]);
      g.lineWidth = 3;
      g.strokeStyle = '#ffffff';
      g.beginPath();
      g.moveTo(split, y + 2);
      g.lineTo(split, y + h - 2);
      g.stroke();
      g.setLineDash([]);
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = `700 22px ${FONT}`;
      g.fillStyle = '#dcefff';
      g.fillText('2001', split, y + 26);
      T.lineage.forEach((e, i) => {
        g.fillStyle = e.now ? '#8fc4ff' : '#ffb070';
        g.beginPath();
        g.arc(xs[i]!, ly, 15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = `900 30px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(e.y, xs[i]!, ly - 30);
        g.fillStyle = '#d6deea';
        g.font = `500 24px ${FONT}`;
        g.textBaseline = 'alphabetic';
        const lines = wrapText(g, e.t, 160);
        lines.forEach((l, k) => g.fillText(l, xs[i]!, ly + 52 + k * 30));
      });
      g.fillStyle = '#a9b6c8';
      g.font = `500 24px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.foot, x + 4, y + h - 6);
    }
  });
}

// ───────── 퀴즈 전시대 ─────────

/** 퀴즈 전시대: 핫스탬핑한 모자 단면 부품이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const qx = 4.2;
  const qz = 10.8;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  // 모자 단면(hat section) 부품: 가운데 판 + 양쪽 벽 + 바깥 날개
  const w = 0.3;
  const dpt = 0.12;
  const fl = 0.1;
  const t = 0.014;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2 - fl, 0);
  sh.lineTo(-w / 2, 0);
  sh.lineTo(-w / 2 + 0.03, dpt);
  sh.lineTo(w / 2 - 0.03, dpt);
  sh.lineTo(w / 2, 0);
  sh.lineTo(w / 2 + fl, 0);
  sh.lineTo(w / 2 + fl, t);
  sh.lineTo(w / 2 + 0.002, t);
  sh.lineTo(w / 2 - 0.03 + 0.002, dpt + t);
  sh.lineTo(-w / 2 + 0.03 - 0.002, dpt + t);
  sh.lineTo(-w / 2 - 0.002, t);
  sh.lineTo(-w / 2 - fl, t);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false });
  geo.translate(0, 0, -0.45);
  const part = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.95, roughness: 0.22 }));
  const spin = new THREE.Group();
  part.position.y = 0.0;
  part.scale.setScalar(1.4);
  spin.add(part);
  spin.position.set(qx, h + 0.02, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: TEXT.quiz.id, title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.5, bubbleY: 1.9, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.4, qz + 2], [qx, 1, qz], { intensity: 200, angle: 0.22, lens: 'cool', color: 0xe6f0ff });
  return spin;
}
