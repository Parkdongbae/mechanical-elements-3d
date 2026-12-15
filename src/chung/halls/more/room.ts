// 전자·의료관 방 꾸밈(주인): 바닥의 회로 선 안내 그림(발자국 길 + 전시대 자리), 천장 보와 등(그때 따뜻한 색 / 지금 차가운 색),
// 구역 표지, 들어가는 글 패널, 북쪽 벽 큰 그림 둘(웨이퍼에서 칩까지 / 글자는 0과 1), 서쪽 벽(승강기 원리 패널, 세 가지 짐칸 그림),
// 「2001 → 지금」 바닥 띠와 구역 입구 패널, 퀴즈 전시대.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, W, D, H, NOW_X, PH, TEAL, TEAL2, canvasTex, light, tagSheet } from './common';
import { TEXT } from './data';
import { FONT, css, wrapText, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';

const WARM = 0xffc27a;
const COOL = 0xdcefff;

/** 전시대 자리(발자국 길·바닥 표시가 같은 값을 쓴다) */
export const SPOTS = {
  elev: [-11.4, -9.7],
  chip: [-3.2, -9.0],
  mem: [6.3, -9.0],
  sea: [-8.1, 2.5],
  see: [6.3, 2.6],
  asan: [6.3, 8.2],
  quiz: [-12.2, 8.8],
  hmm: [13.1, 1.5]
} as const;

export interface Decor {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildRoomDecor(c: Ctx): Decor {
  floorGuide(c);
  ceiling(c);
  zoneSigns(c);
  introPanel(c);
  northMurals(c);
  westWall(c);
  nowGate(c);
  const quiz = quizStation(c);
  return {
    stations: 1,
    update(dt: number): void {
      quiz.rotation.y += dt * 0.5;
    }
  };
}

/** 바닥 회로 선: 가운데 고리에서 전시대 자리까지 선이 뻗는다(그림 한 장) */
function floorGuide(c: Ctx): void {
  const bright = c.bright;
  const PXM = 68;
  const Wc = W * PXM;
  const Hc = D * PXM;
  const px = (x: number): number => (x + W / 2) * PXM;
  const pz = (z: number): number => (z + D / 2) * PXM;
  const line = bright ? '#0d9488' : '#5eead4';
  const tex = canvasTex(Wc, Hc, (g) => {
    g.clearRect(0, 0, Wc, Hc);
    // 구역 바탕(은은한 색): 그때 / 지금
    g.fillStyle = bright ? 'rgba(20,184,166,0.07)' : 'rgba(20,184,166,0.08)';
    g.fillRect(px(-W / 2 + 0.6), pz(-D / 2 + 0.6), (NOW_X - 0.5 + W / 2 - 0.6) * PXM, (D - 1.2) * PXM);
    g.fillStyle = bright ? 'rgba(80,140,230,0.12)' : 'rgba(120,180,255,0.1)';
    g.fillRect(px(NOW_X + 0.5), pz(-D / 2 + 0.6), (W / 2 - 0.6 - NOW_X - 0.5) * PXM, (D - 1.2) * PXM);
    // 가운데 고리 + 문에서 오는 선
    const center: [number, number] = [0, 1.2];
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = line;
    g.lineWidth = 7;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(px(center[0]), pz(center[1]), 1.5 * PXM, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.arc(px(center[0]), pz(center[1]), 2.0 * PXM, 0, Math.PI * 2);
    g.stroke();
    // 웨이퍼 칩 격자(고리 안)
    g.save();
    g.beginPath();
    g.arc(px(center[0]), pz(center[1]), 1.45 * PXM, 0, Math.PI * 2);
    g.clip();
    g.globalAlpha = 0.35;
    g.lineWidth = 2;
    const cell = 0.36 * PXM;
    for (let i = -6; i <= 6; i++) {
      g.beginPath();
      g.moveTo(px(center[0]) + i * cell, 0);
      g.lineTo(px(center[0]) + i * cell, Hc);
      g.moveTo(0, pz(center[1]) + i * cell);
      g.lineTo(Wc, pz(center[1]) + i * cell);
      g.stroke();
    }
    g.restore();
    g.globalAlpha = 0.8;
    // 길: 가운데 고리 → 전시대 앞(꺾임은 45도)
    const trace = (pts: [number, number][], w = 6): void => {
      g.lineWidth = w;
      g.strokeStyle = line;
      g.beginPath();
      pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
      g.stroke();
      const e = pts[pts.length - 1]!;
      g.fillStyle = line;
      g.beginPath();
      g.arc(px(e[0]), pz(e[1]), 0.16 * PXM, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.fillStyle = bright ? '#eaf8f6' : '#0a1418';
      g.arc(px(e[0]), pz(e[1]), 0.07 * PXM, 0, Math.PI * 2);
      g.fill();
    };
    // 문 → 가운데
    trace([[0, 11.4], [0, 3.6]], 8);
    // 북쪽 전시대로
    trace([[0, -0.8], [0, -4.4], [-3.2, -6.0]]);
    trace([[0, -4.4], [3.2, -6.2], [5.2, -6.2]]);
    trace([[-2.0, 1.2], [-6.4, -2.4], [-11.4, -6.4]]);
    // 서쪽 바다 탁자 앞, 몸속 보기 앞, 재단 앞
    trace([[-2.0, 1.4], [-4.8, 5.2], [-8.1, 5.2]]);
    trace([[2.0, 1.2], [3.6, 4.6], [5.4, 5.4]]);
    trace([[1.2, 2.6], [3.0, 7.0], [4.6, 9.8]]);
    trace([[-1.4, 2.4], [-5.0, 7.6], [-10.6, 8.8]]);
    // 지금 구역으로
    trace([[2.0, 0.2], [8.0, 0.2], [10.0, 0.2], [11.9, 0.2]]);
    g.globalAlpha = 1;
    // 전시대 자리 표시(둥근 점선)
    g.strokeStyle = line;
    g.lineWidth = 3;
    g.setLineDash([14, 12]);
    g.globalAlpha = 0.6;
    for (const [x, z, r] of [
      [SPOTS.elev[0] + 0.35, SPOTS.elev[1], 2.5],
      [SPOTS.chip[0], SPOTS.chip[1], 3.5],
      [SPOTS.mem[0], SPOTS.mem[1], 4.6],
      [SPOTS.sea[0], SPOTS.sea[1], 4.1],
      [SPOTS.see[0], SPOTS.see[1], 2.8],
      [SPOTS.asan[0], SPOTS.asan[1], 2.6],
      [SPOTS.hmm[0], SPOTS.hmm[1], 1.5]
    ] as const) {
      g.beginPath();
      g.ellipse(px(x), pz(z), r * PXM, Math.min(r, 2.0) * PXM, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
    // 구역 이름(바닥 글씨)
    g.save();
    g.fillStyle = bright ? 'rgba(13,148,136,0.75)' : 'rgba(159,245,230,0.8)';
    g.font = `900 64px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.translate(px(0), pz(6.6));
    g.fillText('전자·의료관', 0, 0);
    g.restore();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = 1;
  m.userData.noAO = true;
  c.kit.root.add(m);
}

/** 천장 보 + 등: 그때는 따뜻한 갓등, 지금은 차가운 판등. 빛은 구역마다 하나씩 */
function ceiling(c: Ctx): void {
  const truss = c.P.get('mo:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('mo:lampWarm', () => emissive(WARM, 3.2));
  const lampCool = c.P.get('mo:lampCool', () => emissive(COOL, 3.6));
  const yb = H - 0.55;
  // 세로 보(z 방향) 다섯 줄 + 가로 보 둘
  for (const x of [-12, -6, 0, 6, 12]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, D - 1), truss);
    b.position.set(x, yb, 0);
    c.statics.add(b);
  }
  for (const z of [-7, 4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.14, 0.14), truss);
    b.position.set(0, yb - 0.08, z);
    c.statics.add(b);
  }
  // 매단 등: 그때(갓등), 지금(판등)
  for (const x of [-9, -3, 3, 9, 13.2])
    for (const z of [-9, -3, 3, 8]) {
      const now = x > NOW_X;
      if (z === -9 && (x === -9 || x === -3 || x === 3 || x === 9)) continue; // 북쪽 줄은 전시대 위가 비어 있어야 한다
      if (now) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.3), lampCool);
        p.position.set(x, yb - 0.35, z);
        c.statics.add(p);
      } else {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 16, 1, true), truss);
        shade.position.set(x, yb - 0.45, z);
        c.statics.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.26, 16), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yb - 0.6, z);
        c.statics.add(bulb);
      }
      // 줄 아래 끝이 판등 밑면과 같은 높이면 겹친 면이 깜박인다 → 조금 짧게(아래 끝이 등 속에 묻히게)
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.33, 4), truss);
      cable.position.set(x, yb - 0.19, z);
      c.statics.add(cable);
    }
  // 실제 빛(구역마다 하나씩)
  const warm = new THREE.PointLight(WARM, c.bright ? 55 : 120, 0, 1.3);
  warm.position.set(-2, H - 1.4, 0);
  const cool = new THREE.PointLight(COOL, c.bright ? 70 : 150, 0, 1.4);
  cool.position.set(13, H - 1.4, 0);
  c.kit.root.add(warm, cool);
}

/** 구역 표지(천장에 매달린 판 둘 + 북쪽 벽 머리판 둘). 한 장 그림에 모아 한 메시로 */
function zoneSigns(c: Ctx): void {
  const n = TEXT.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    TEXT.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#10161b';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(TEAL);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = css(TEAL2);
      g.font = `800 56px ${FONT}`;
      g.textBaseline = 'top';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#ffffff';
      g.font = `900 80px ${FONT}`;
      g.fillText(z.t, 64, y0 + 112);
    });
  });
  // [x, y, z, 돌림] — ① 칩은 북쪽 벽 머리판, ② 승강기는 서쪽 벽(원리 패널 위 — 북쪽 벽에 두면 탑 꼭대기 뒤에 가려진다), ③ ④ 는 천장에서 매단다
  const at: [number, number, number, number][] = [
    [-0.5, 5.4, -D / 2 + 0.09, 0],
    [-W / 2 + 0.09, 5.0, -6.6, Math.PI / 2],
    [-8.1, 4.75, 0.9, 0],
    [6.3, 4.75, 0.9, 0]
  ];
  const geos: THREE.BufferGeometry[] = [];
  at.forEach((p, i) => {
    const geo = new THREE.PlaneGeometry(4.8, 1.2);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.rotateY(p[3]);
    geo.translate(p[0], p[1], p[2]);
    geos.push(geo);
  });
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4, side: THREE.DoubleSide }));
  geos.forEach((g) => g.dispose());
  c.kit.root.add(signs);
  // 벽 머리판 뒤판과 매다는 줄
  for (const [i, p] of at.entries()) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.86, 1.26, 0.04), c.M.frame);
    back.rotation.y = p[3];
    back.position.set(p[0] - Math.sin(p[3]) * 0.03, p[1], p[2] - Math.cos(p[3]) * 0.03);
    c.statics.add(back);
    if (i >= 2)
      for (const dx of [-2.0, 2.0]) { // ±2.1 이면 x = -6 천장 보 속을 지나 보 밑면과 겹친다
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - p[1] - 0.6, 4), c.M.frame);
        w.position.set(p[0] + dx, (H + p[1] + 0.6) / 2, p[2] - 0.03);
        c.statics.add(w);
      }
  }
}

function introPanel(c: Ctx): void {
  const T = TEXT.intro;
  c.kit.panel({ title: T.title, kicker: T.kicker, body: T.body, color: TEAL, pos: [-6.5, D / 2 - 0.06], rotY: Math.PI, width: 4.2, ratio: 0.5, y: 2.5 });
}

/** 큰 벽 그림 하나(캔버스 → 평면 + 뒤판). x0~x1, 바닥에서 y0, 북쪽 벽 */
function northWallArt(c: Ctx, x0: number, x1: number, y0: number, h: number, tex: THREE.CanvasTexture): void {
  const len = x1 - x0;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  m.position.set((x0 + x1) / 2, y0 + h / 2, -D / 2 + 0.085);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(len + 0.14, h + 0.14, 0.05), c.M.frame);
  back.position.set((x0 + x1) / 2, y0 + h / 2, -D / 2 + 0.04);
  c.statics.add(back);
}

function northMurals(c: Ctx): void {
  // ① 웨이퍼에서 칩까지: 8.4 × 1.6
  const LEN_A = 8.4;
  const HA = 1.45;
  const pxm = 480;
  const texA = canvasTex(LEN_A * pxm, HA * pxm, (g) => {
    const Wp = LEN_A * pxm;
    const Hp = HA * pxm;
    g.fillStyle = '#0d1418';
    g.fillRect(0, 0, Wp, Hp);
    g.strokeStyle = css(TEAL) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(TEAL2);
    g.font = `800 40px ${FONT}`;
    g.fillText(TEXT.chip.wallKicker, 56, 48);
    g.fillStyle = '#ffffff';
    g.font = `900 76px ${FONT}`;
    for (const [k, l] of wrapText(g, TEXT.chip.wallTitle, 640).entries()) g.fillText(l, 56, 100 + k * 90);
    // 네 칸
    const x0 = 820;
    const cw = (Wp - x0 - 50) / 4;
    const cy = Hp * 0.46;
    const icon = (i: number): void => {
      const cx = x0 + cw * (i + 0.5);
      g.save();
      g.translate(cx, cy);
      const R = 150;
      if (i === 0) {
        const gr = g.createLinearGradient(-R, -R, R, R);
        gr.addColorStop(0, '#6b46a8');
        gr.addColorStop(0.5, '#1f7aa8');
        gr.addColorStop(1, '#b0903a');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, R, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#10141c';
        g.fillRect(-26, R - 8, 52, 12);
      } else if (i === 1 || i === 2) {
        const gr = g.createLinearGradient(-R, -R, R, R);
        gr.addColorStop(0, '#6b46a8');
        gr.addColorStop(0.5, '#1f7aa8');
        gr.addColorStop(1, '#b0903a');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, R, 0, Math.PI * 2);
        g.fill();
        const e = 42;
        for (let jy = -4; jy <= 3; jy++)
          for (let jx = -4; jx <= 3; jx++) {
            const x = jx * e;
            const y = jy * e;
            if (Math.hypot(x, y) > R - 20 || Math.hypot(x + e, y + e) > R - 12 || Math.hypot(x, y + e) > R - 12 || Math.hypot(x + e, y) > R - 12) continue;
            g.fillStyle = 'rgba(8,24,38,0.9)';
            g.fillRect(x + 2, y + 2, e - 4, e - 4);
            if (i === 2) {
              g.strokeStyle = '#ffb347';
              g.lineWidth = 3;
              g.setLineDash([6, 5]);
              g.strokeRect(x - 2, y - 2, e + 4, e + 4);
              g.setLineDash([]);
            }
          }
      } else {
        // 칩 하나(포장): 검은 몸통 + 금속 다리
        g.fillStyle = '#d6a94a';
        for (let k = 0; k < 8; k++) {
          g.fillRect(-R + 14 + k * 34, -R - 8, 14, 26);
          g.fillRect(-R + 14 + k * 34, R - 18, 14, 26);
          g.fillRect(-R - 8, -R + 14 + k * 34, 26, 14);
          g.fillRect(R - 18, -R + 14 + k * 34, 26, 14);
        }
        g.fillStyle = '#10141c';
        g.fillRect(-R + 20, -R + 20, 2 * R - 40, 2 * R - 40);
        g.fillStyle = '#14b8a6';
        g.fillRect(-60, -60, 120, 120);
        g.strokeStyle = '#9ff5e6';
        g.lineWidth = 3;
        g.strokeRect(-60, -60, 120, 120);
      }
      g.restore();
      // 화살표 + 제목
      g.fillStyle = '#ffffff';
      g.font = `800 38px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      const lines = wrapText(g, `${i + 1}. ${TEXT.chip.steps[i]}`, cw - 60);
      lines.forEach((l, k) => g.fillText(l, cx, cy + 190 + k * 46));
      if (i < 3) {
        const ax = x0 + cw * (i + 1);
        g.strokeStyle = css(TEAL2);
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(ax - 40, cy);
        g.lineTo(ax + 28, cy);
        g.moveTo(ax + 6, cy - 22);
        g.lineTo(ax + 30, cy);
        g.lineTo(ax + 6, cy + 22);
        g.stroke();
      }
    };
    for (let i = 0; i < 4; i++) icon(i);
  });
  northWallArt(c, -7.4, 1.0, 3.3, HA, texA);
  // ② 글자는 0과 1의 줄이에요: 7.7 × 1.6
  const LEN_B = 7.7;
  const texB = canvasTex(LEN_B * pxm, HA * pxm, (g) => {
    const Wp = LEN_B * pxm;
    const Hp = HA * pxm;
    g.fillStyle = '#0d1418';
    g.fillRect(0, 0, Wp, Hp);
    g.strokeStyle = css(TEAL) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(TEAL2);
    g.font = `800 40px ${FONT}`;
    g.fillText(TEXT.mem.wallKicker, 56, 48);
    g.fillStyle = '#ffffff';
    g.font = `900 70px ${FONT}`;
    for (const [k, l] of wrapText(g, TEXT.mem.wallTitle, 620).entries()) g.fillText(l, 56, 100 + k * 84);
    g.fillStyle = '#9fb3bb';
    g.font = `500 30px ${FONT}`;
    for (const [k, l] of wrapText(g, TEXT.mem.wallNote, 600).entries()) g.fillText(l, 56, 300 + k * 40);
    const samples = ['A', 'B', 'a', '0', '1', '!'];
    const gx = 760;
    const colW = (Wp - gx - 40) / 3;
    samples.forEach((ch, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = gx + col * colW;
      const y = 90 + row * 330;
      const code = ch.charCodeAt(0);
      g.fillStyle = '#ffffff';
      g.font = `900 150px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillText(ch, x, y + 150);
      g.fillStyle = '#9ff5e6';
      g.font = `700 36px ${FONT}`;
      g.fillText(String(code), x + 140, y + 60);
      const bits = code.toString(2).padStart(8, '0');
      const sq = Math.min(46, (colW - 40) / 8);
      for (let b = 0; b < 8; b++) {
        const on = bits[b] === '1';
        g.fillStyle = on ? '#2dd4bf' : '#1a262c';
        g.shadowColor = on ? '#14b8a6' : 'transparent';
        g.shadowBlur = on ? 14 : 0;
        g.fillRect(x + b * (sq + 4), y + 176, sq, sq);
      }
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff';
      g.font = `800 34px ${FONT}`;
      g.fillText(bits, x, y + 270);
    });
  });
  northWallArt(c, 2.4, 2.4 + LEN_B, 3.3, HA, texB);
}

/** 서쪽 벽: 승강기 원리 패널(북쪽) + 세 가지 짐칸 그림(남쪽) */
function westWall(c: Ctx): void {
  const T = TEXT.elev;
  c.kit.panel({
    title: T.wallTitle,
    kicker: T.wallKicker,
    body: T.wallBody,
    color: TEAL,
    pos: [-W / 2 + 0.06, -6.6],
    rotY: Math.PI / 2,
    width: 4.2,
    ratio: 0.58,
    y: 2.5,
    drawAt: 'right',
    draw: (g, x, y, w, h) => {
      // 도르래, 칸, 균형추, 화살표
      const px = x + w / 2;
      const py = y + h * 0.14;
      g.lineWidth = 6;
      g.strokeStyle = '#9ff5e6';
      g.beginPath();
      g.arc(px, py, 38, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#9ff5e6';
      g.beginPath();
      g.arc(px, py, 7, 0, Math.PI * 2);
      g.fill();
      const lx = px - 38;
      const rx = px + 38;
      g.lineWidth = 4;
      g.strokeStyle = '#cfd8dc';
      g.beginPath();
      g.moveTo(lx, py);
      g.lineTo(lx, py + h * 0.5);
      g.moveTo(rx, py);
      g.lineTo(rx, py + h * 0.28);
      g.stroke();
      g.fillStyle = '#3a6f8a';
      g.fillRect(lx - 46, py + h * 0.5, 92, 78);
      g.fillStyle = '#ffffff';
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('칸', lx, py + h * 0.5 + 39);
      g.fillStyle = '#b9791e';
      g.fillRect(rx - 24, py + h * 0.28, 48, 70);
      g.fillStyle = '#ffffff';
      g.fillText('추', rx, py + h * 0.28 + 35);
      g.strokeStyle = '#ffb347';
      g.fillStyle = '#ffb347';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(rx + 52, py + h * 0.45);
      g.lineTo(rx + 52, py + h * 0.62);
      g.stroke();
      g.beginPath();
      g.moveTo(rx + 40, py + h * 0.62);
      g.lineTo(rx + 52, py + h * 0.62 + 18);
      g.lineTo(rx + 64, py + h * 0.62);
      g.closePath();
      g.fill();
      g.textAlign = 'left';
      g.font = `700 26px ${FONT}`;
      g.fillStyle = '#ffd9a0';
      g.fillText('차이', rx + 70, py + h * 0.55);
    }
  });
  // 세 가지 짐칸 그림(서쪽 벽, z 0.4~9.4)
  const LEN = 9.0;
  const HH = 2.1;
  const pxm = 300;
  const tex = canvasTex(LEN * pxm, HH * pxm, (g) => {
    const Wp = LEN * pxm;
    const Hp = HH * pxm;
    g.fillStyle = '#0d1418';
    g.fillRect(0, 0, Wp, Hp);
    g.strokeStyle = css(TEAL) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(TEAL2);
    g.font = `800 34px ${FONT}`;
    g.fillText(TEXT.sea.wallKicker, 44, 34);
    g.fillStyle = '#ffffff';
    g.font = `900 64px ${FONT}`;
    g.fillText(TEXT.sea.wallTitle, 44, 76);
    const cw = (Wp - 80) / 3;
    for (let i = 0; i < 3; i++) {
      const x0 = 40 + i * cw;
      const cx = x0 + cw / 2;
      const top = 230;
      const bw = cw - 150;
      const bh = 300;
      // 선체 단면(아랫부분이 둥근 U 자)
      const hull = (): void => {
        g.beginPath();
        g.moveTo(cx - bw / 2, top);
        g.lineTo(cx - bw / 2, top + bh * 0.62);
        g.quadraticCurveTo(cx - bw / 2 + 10, top + bh, cx - bw / 2 + 90, top + bh);
        g.lineTo(cx + bw / 2 - 90, top + bh);
        g.quadraticCurveTo(cx + bw / 2 - 10, top + bh, cx + bw / 2, top + bh * 0.62);
        g.lineTo(cx + bw / 2, top);
      };
      g.save();
      hull();
      g.lineTo(cx - bw / 2, top);
      g.closePath();
      g.clip();
      g.fillStyle = '#1b2a33';
      g.fillRect(x0, top, cw, bh);
      if (i === 0) {
        // 박스 칸
        const cols = ['#d7503e', '#2e86c1', '#e0a82e', '#4caf7d', '#d8dde0', '#8e5bb5'];
        for (let r = 0; r < 4; r++)
          for (let k = 0; k < 6; k++) {
            g.fillStyle = cols[(r * 3 + k * 2) % cols.length]!;
            g.fillRect(cx - bw / 2 + 12 + k * ((bw - 24) / 6) + 1.5, top + 10 + r * 72 + 1.5, (bw - 24) / 6 - 3, 68);
          }
      } else if (i === 1) {
        // 탱크로 나뉜 칸(기름)
        g.fillStyle = '#d98a1f';
        g.fillRect(cx - bw / 2 + 8, top + 70, bw / 2 - 14, bh);
        g.fillRect(cx + 6, top + 70, bw / 2 - 14, bh);
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.fillRect(cx - bw / 2 + 8, top + 70, bw / 2 - 14, 10);
        g.fillRect(cx + 6, top + 70, bw / 2 - 14, 10);
      } else {
        // 부어 싣는 큰 칸(곡물 더미)
        g.fillStyle = '#d9b45a';
        g.beginPath();
        g.moveTo(cx - bw / 2, top + bh);
        g.lineTo(cx - bw / 2, top + 140);
        g.lineTo(cx, top + 70);
        g.lineTo(cx + bw / 2, top + 140);
        g.lineTo(cx + bw / 2, top + bh);
        g.closePath();
        g.fill();
      }
      g.restore();
      g.strokeStyle = '#c3ccd2';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      hull();
      g.stroke();
      if (i === 1) {
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(cx, top + 4);
        g.lineTo(cx, top + bh);
        g.stroke();
      }
      g.fillStyle = '#ffffff';
      g.font = `800 40px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(TEXT.sea.wallHold[i]!, cx, top + bh + 36);
    }
    g.textAlign = 'left';
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(LEN, HH), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  m.rotation.y = Math.PI / 2;
  m.position.set(-W / 2 + 0.085, 1.4 + HH / 2, 4.9);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, HH + 0.14, LEN + 0.14), c.M.frame);
  back.position.set(-W / 2 + 0.04, 1.4 + HH / 2, 4.9);
  c.statics.add(back);
}

/** 「2001 → 지금」 바닥 띠 + 구역 입구 패널 */
function nowGate(c: Ctx): void {
  const T = TEXT.nowGate;
  const len = D - 1.4;
  const tex = canvasTex(256, 2048, (g) => {
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, css(WARM));
    grad.addColorStop(0.1, '#1a1712');
    grad.addColorStop(0.9, '#121a26');
    grad.addColorStop(1, '#bfe0ff');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 2048);
    g.save();
    g.translate(128, 0);
    g.fillStyle = '#ffffff';
    g.font = `900 80px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const y of [330, 1024, 1720]) {
      g.save();
      g.translate(0, y);
      g.rotate(-Math.PI / 2);
      g.fillText(T.band, 0, 0);
      g.restore();
    }
    g.restore();
  });
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1.0, len), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.25 : 0.7, roughness: 0.5 }));
  band.rotation.x = -Math.PI / 2;
  band.rotation.z = Math.PI;
  band.position.set(NOW_X, 0.04, 0);
  band.receiveShadow = true;
  c.kit.root.add(band);
  c.kit.panel({ title: T.title, kicker: T.kicker, body: T.body, color: 0x8fc4ff, pos: [NOW_X, D / 2 - 0.06], rotY: Math.PI, width: 3.2, ratio: 0.52, y: 2.3 });
  // 지금 구역 안쪽 벽의 작은 표시(동쪽 벽)
  c.kit.panel({ title: TEXT.hmm.tag, kicker: T.kicker, body: TEXT.hmm.plaque, color: 0x8fc4ff, pos: [W / 2 - 0.06, -5.0], rotY: -Math.PI / 2, width: 3.0, ratio: 0.5, y: 2.2 });
}

/** 퀴즈 전시대: 칩 포장 모형이 천천히 돈다(받침은 키트 값 PH.quiz) */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = SPOTS.quiz;
  const spin = new THREE.Group();
  const dark = c.P.get('mo:chipBody', () => new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.5, metalness: 0.4 }));
  const gold = c.P.get('mo:gold', () => new THREE.MeshStandardMaterial({ color: 0xd6a94a, metalness: 0.9, roughness: 0.3 }));
  const die = c.P.get('mo:die', () => emissive(TEAL, 2.6));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), dark);
  body.position.y = 0.08;
  spin.add(body);
  const dieM = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.3), die);
  dieM.position.y = 0.14;
  spin.add(dieM);
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.02, 0.12), gold, 32);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let k = 0;
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < 8; i++) {
      const t = -0.28 + i * 0.08;
      const ang = (side * Math.PI) / 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      const pos = new THREE.Vector3(t, 0.06, 0.37).applyQuaternion(q);
      m4.compose(pos, q, new THREE.Vector3(1, 1, 1));
      pins.setMatrixAt(k++, m4);
    }
  spin.add(pins);
  spin.position.y = 0.1;
  c.kit.station({
    id: 'quiz',
    title: TEXT.quiz.title,
    pos: [qx, qz],
    object: spin,
    pedestal: 'round',
    size: 0.75,
    height: PH.quiz,
    spot: true,
    reach: 2.6,
    bubbleY: PH.quiz + 1.1,
    quiz: TEXT.quiz.items
  });
  light(c, [qx + 1, H - 0.8, qz + 1.5], [qx, 1, qz], { intensity: 140, angle: 0.3, lens: 'warm' });
  void tagSheet;
  void mergeStatic;
  return spin;
}
