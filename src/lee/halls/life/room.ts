// 생활 산업관 방 꾸밈(주인): 천장 트러스와 등(창업 세대 따뜻한 색 / 사이 길 중간 색 / 지금 차가운 색), 천장 구역 표지,
// 바닥 그림 한 장(구역 색 · 「1987」 띠 · 「2020 → 지금」 띠 · 전시 섬), 구역 입구 패널 둘(창업 세대·지금은 선 패널, 들어가는 글은 남쪽 벽),
// 서쪽 벽 배경 그림(/lee/bg/factory50.jpg 2:1, 가로 9 m), 퀴즈 전시대(life-quiz), 관 안내도.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, LIFE_COLOR, LIFE_COLOR2, WARM, MID, COOL } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniNoodles } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, NEXT_X, NOW_X, X0 } from './zone';

/** 퀴즈 전시대 */
// 직기 앞(입구 쪽)에 두면 직기와 퀴즈의 닿는 거리가 겹쳐 엉뚱한 전시가 열려서, 국수 줄 끝 동쪽 빈 자리로 옮겼다
export const QUIZ_POS: [number, number] = [-0.8, -7.6];
/** 관 안내도 선 패널 자리 */
const GUIDE_POS: [number, number] = [-9.6, 12.6];

/** 바닥 전시 섬(가운데 x, z, 너비, 깊이) — 줄·전시대 둘레의 옅은 둥근 네모 */
export const ISLANDS: [number, number, number, number][] = [
  [-10.4, -10.2, 17.0, 3.6],
  [-8.6, -3.2, 22.6, 3.8],
  [-10.8, 5.4, 16.6, 3.6],
  [-1.4, 1.3, 3.4, 3.2],
  [-17.4, 10.6, 6.0, 4.4],
  [-11.6, 8.6, 3.4, 2.2],
  [-0.8, -7.6, 2.4, 2.4]
];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  backdropSlot(c);
  const quiz = quizStation(c);
  return {
    update(dt: number): void {
      quiz.rotation.y += dt * 0.35;
    }
  };
}

/** 천장 트러스 + 등. 구역마다 등 꼴과 빛 색이 다르다 */
function ceiling(c: Ctx): void {
  // 천장 것은 따로 묶어 합친다(위에서 내려다볼 때 통째로 숨길 수 있게 — ../ceilingHide)
  const ceil = new THREE.Group();
  ceil.name = 'life:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('lf:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('lf:lampWarm', () => emissive(WARM, 3.2));
  const lampMid = c.P.get('lf:lampMid', () => emissive(MID, 3.2));
  const lampCool = c.P.get('lf:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.3;
  const yBot = H - 0.95;
  const z0 = -D / 2 + 0.3;
  const z1 = D / 2 - 0.3;
  for (let x = -21; x <= 21; x += 6) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, z1 - z0), truss);
      b.position.set(x, y, 0);
      ceil.add(b);
    }
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.2) % 2 ? 1 : -1) * 0.6;
      ceil.add(dg);
    }
    for (let z = -10; z <= 10; z += 6.7) {
      if (x > NOW_X) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.34), lampCool);
        p.position.set(x, yBot - 0.3, z);
        ceil.add(p);
      } else if (x > NEXT_X - 0.5) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 20), lampMid);
        p.position.set(x, yBot - 0.3, z);
        ceil.add(p);
      } else {
        // 옛 갓등(등갓 + 따뜻한 전구)
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.26, 18, 1, true), truss);
        shade.position.set(x, yBot - 0.4, z);
        ceil.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yBot - 0.52, z);
        ceil.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 4), truss);
      cable.position.set(x, yBot - 0.13, z);
      ceil.add(cable);
    }
  }
  // 실제 빛(넓게 은은히): 창업 세대 셋, 사이 길 하나, 지금 둘
  const add = (col: number, k: number, x: number, z = 0): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 1.6, z);
    c.kit.root.add(p);
  };
  add(WARM, 160, -16, -4);
  add(WARM, 150, -7, 4);
  add(WARM, 130, -1, -6);
  add(MID, 120, 4.8);
  add(COOL, 210, 14, 0);
  mergeStatic(ceil);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-11.5, 1.8],
    [14.2, -1.6]
  ];
  const cols = [WARM, COOL];
  const cable = c.P.get('lf:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 5.0;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1118';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(i === 0 ? LIFE_COLOR : 0x8fd6ff);
      g.fillRect(0, 0, 18, 256);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      const long = z.t.length > 11;
      g.font = `900 ${long ? 62 : 84}px ${FONT}`;
      g.fillText(z.t, 64, long ? 124 : 112);
    });
    const [x, zz] = spots[i]!;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
    m.position.set(x, yS, zz);
    c.kit.root.add(m);
    // 뒤(북쪽)에서 보면 글 없는 검은 판이 되지 않게 뒷면에도 같은 글
    const mb = new THREE.Mesh(m.geometry, m.material);
    mb.rotation.y = Math.PI;
    mb.position.set(x, yS, zz - 0.06);
    c.kit.root.add(mb);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.66, 1.21, 0.04), c.M.frame);
    back.position.set(x, yS, zz - 0.03);
    c.statics.add(back);
    for (const dx of [-2.0, 2.0]) {
      const top = H - 0.95;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (yS + 0.58), 4), cable);
      w.position.set(x + dx, (top + yS + 0.58) / 2, zz - 0.03);
      c.statics.add(w);
    }
  });
}

/** 바닥 그림 한 장(그리기 호출 1): 구역 색 · 전시 섬 · 「1987」「2020 → 지금」 경계 띠 · 걷는 길 */
function floorArt(c: Ctx): void {
  const PX = 36; // 1 m = 36 px
  const cw = W * PX;
  const ch = D * PX;
  const xp = (x: number): number => (x - X0) * PX;
  const tex = canvasTex(cw, ch, (g) => {
    g.clearRect(0, 0, cw, ch);
    const a = c.bright ? 0.14 : 0.03;
    const tint = (x0: number, x1: number, col: number, k = a): void => {
      g.fillStyle = css(col) + Math.round(k * 255).toString(16).padStart(2, '0');
      g.fillRect(xp(x0), 0, xp(x1) - xp(x0), ch);
    };
    tint(X0, NEXT_X, 0xffc98a);
    tint(NEXT_X, NOW_X, 0xe9d9b4, a * 0.7);
    tint(NOW_X, W / 2, 0x8fc4ff);
    for (const [ix, iz, iw, id] of ISLANDS) {
      const x = xp(ix - iw / 2);
      const y = (iz - id / 2 + D / 2) * PX;
      g.fillStyle = c.bright ? 'rgba(190,140,60,0.10)' : 'rgba(217,178,106,0.05)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(170,120,40,0.4)' : 'rgba(230,200,140,0.2)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선) — 입구에서 북쪽으로
    g.strokeStyle = css(LIFE_COLOR) + (c.bright ? '90' : '60');
    g.lineWidth = 6;
    g.setLineDash([26, 22]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), (D / 2 - 3) * PX);
    g.moveTo(xp(-20), (D / 2 - 7.5) * PX);
    g.lineTo(xp(20), (D / 2 - 7.5) * PX);
    g.stroke();
    g.setLineDash([]);
    // 경계 띠
    const dark = c.bright ? '#2a3238' : '#141a1c';
    const band = (x: number, text: string, from: number, to: number): void => {
      const bw = 1.1 * PX;
      const grad = g.createLinearGradient(xp(x) - bw / 2, 0, xp(x) + bw / 2, 0);
      grad.addColorStop(0, css(from));
      grad.addColorStop(0.1, dark);
      grad.addColorStop(0.9, dark);
      grad.addColorStop(1, css(to));
      g.fillStyle = grad;
      g.fillRect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      g.font = `900 ${Math.round(0.5 * PX)}px ${FONT}`;
      const tw = g.measureText(text).width + 0.8 * PX;
      for (const zz of [-9.5, -1.5, 7.0]) {
        const y = (zz + D / 2) * PX;
        g.fillStyle = dark;
        roundRect(g, xp(x) - tw / 2, y - 0.42 * PX, tw, 0.84 * PX, 0.3 * PX);
        g.fill();
        g.strokeStyle = css(to);
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, xp(x), y + 2);
      }
    };
    band(NEXT_X, TEXT.bandFounder, 0xffc98a, 0xe9d9b4);
    band(NOW_X, TEXT.bandNow, 0xe9d9b4, 0x8fd6ff);
    // 사이 길 글(북쪽을 향해 걸을 때 읽히게 눕혀서)
    const bt = TEXT.between;
    const cx = xp((NEXT_X + NOW_X) / 2);
    for (const zz of [-6.2, 3.4]) {
      g.save();
      g.translate(cx, (zz + D / 2) * PX);
      g.rotate(-Math.PI / 2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = c.bright ? '#3a4046' : '#e8e0cc';
      g.font = `900 ${Math.round(0.62 * PX)}px ${FONT}`;
      g.fillText(bt.top, 0, -0.5 * PX);
      g.font = `700 ${Math.round(0.32 * PX)}px ${FONT}`;
      g.fillText(bt.mid, 0, 0.1 * PX);
      g.fillText(bt.low, 0, 0.58 * PX);
      g.restore();
    }
  });
  tex.anisotropy = 8;
  floorDecal(c, 0, 0, W, D, tex, 0.008, 1); // 키트 문 앞 빛 판(0.012)과 같은 높이가 되지 않게
}

/** 선 패널(앞뒤 양면) + 다리. rotY: π/2 면 앞면이 동쪽, −π/2 면 서쪽 */
function standPanel(c: Ctx, spec: { title: string; kicker: string; body: string; color: number }, px: number, pz: number, rotY: number, width = 3.0): void {
  const pg = c.kit.panel({ title: spec.title, kicker: spec.kicker, body: spec.body, color: spec.color, pos: [px, pz], rotY, width, ratio: 0.56, y: 1.95 });
  // 뒷면이 글 없는 검은 판으로 보이지 않게 뒷면에도 같은 글, 어두운 모드의 뒤 후광은 뺀다
  const face = pg.children.find((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') as THREE.Mesh | undefined;
  for (const o of [...pg.children]) {
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (mat && mat.blending === THREE.AdditiveBlending) {
      o.removeFromParent();
      (o as THREE.Mesh).geometry.dispose();
      mat.dispose();
    }
  }
  if (face) {
    const backFace = new THREE.Mesh(face.geometry, face.material);
    backFace.position.set(0, face.position.y, -face.position.z);
    backFace.rotation.y = Math.PI;
    pg.add(backFace);
  }
  const half = width / 2 - 0.2;
  const ax = Math.cos(rotY);
  const az = -Math.sin(rotY);
  for (const s of [-half, half]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.08), c.M.frame);
    leg.position.set(px + ax * s, 0.56, pz + az * s);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.5), c.M.frame);
  foot.position.set(px, 0.03, pz);
  foot.rotation.y = rotY;
  c.statics.add(foot);
  c.kit.collider.addBox(px, pz, Math.abs(ax) * (width / 2) + 0.3, Math.abs(az) * (width / 2) + 0.3);
}

/** 구역 입구 패널 둘 + 들어가는 글 */
function gates(c: Ctx): void {
  // 남쪽 벽(북쪽을 봄): 들어가는 글
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: LIFE_COLOR, pos: [-13.4, D / 2 - 0.06], rotY: Math.PI, width: 3.8, ratio: 0.5, y: 2.5 });
  // life-gate-founder: 창업 세대 쪽으로 가는 길목, 동쪽을 봄
  const G = TEXT.gateEarly;
  standPanel(c, { title: G.title, kicker: G.kicker, body: `${G.subtitle}. ${G.body} ${G.note}`, color: 0xffc98a }, -1.8, 8.6, Math.PI / 2, 3.2);
  // life-gate-now: x = 6.5 경계, 서쪽을 봄(기준 시점은 kicker 에)
  const N = TEXT.gateNow;
  standPanel(c, { title: N.title, kicker: `${N.kicker} · ${N.asOf}`, body: `${N.subtitle}. ${N.body} ${N.note}`, color: 0x8fd6ff }, NOW_X + 0.45, 8.8, -Math.PI / 2, 3.2);
}

/** 서쪽 벽 배경 그림(1950년대 공장 안, /lee/bg/factory50.jpg 2:1 — 늘이지 않고 가로 9 m × 세로 4.5 m) + 아래 구석 설명 글 */
function backdropSlot(c: Ctx): void {
  const w = 9;
  const h = w / 2;
  const y0 = 1.2;
  const x = X0 + 0.07;
  const mat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x8a7a66 : 0x40372e, fog: false, toneMapped: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.y = Math.PI / 2;
  m.position.set(x, y0 + h / 2, 0);
  m.userData.noAO = true;
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.16, w + 0.16), c.M.frame);
  back.position.set(X0 + 0.03, y0 + h / 2, 0);
  c.statics.add(back);
  new THREE.TextureLoader().load('/lee/bg/factory50.jpg', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mat.map = tex;
    mat.color.setScalar(c.bright ? 1.0 : 0.78);
    mat.needsUpdate = true;
  });
  const cap = canvasTex(1024, 96, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    roundRect(g, 0, 0, 1024, 96, 18);
    g.fill();
    g.fillStyle = '#e8e4da';
    g.font = `700 36px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(TEXT.backdropNote, 512, 50);
  });
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.4125), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = Math.PI / 2;
  capM.position.set(X0 + 0.1, y0 + 0.33, -w / 2 + 2.45);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

/** 퀴즈 전시대: 국수 다발 모형과 설탕 결정 알갱이 셋이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.7, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const mini = miniNoodles(LIFE_COLOR, pal).object;
  mini.scale.setScalar(0.85);
  spin.add(mini);
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), c.M.sugarWhite);
    s.position.set(Math.cos(a) * 0.5, 0.45 + i * 0.1, Math.sin(a) * 0.5);
    s.rotation.set(0.5 + i, 0.7, 0.3 * i);
    spin.add(s);
  }
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'life-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.8, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.2, qz + 2], [qx, 1, qz], { intensity: 180, angle: 0.24, lens: 'mid' });
  return spin;
}

/**
 * 관 안내도(선 패널, 남쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const [gx, gz] = GUIDE_POS;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: LIFE_COLOR,
    pos: [gx, gz],
    rotY: 0,
    width: 3.0,
    ratio: 0.78,
    y: 1.75,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const sc = Math.min(w / W, h / D);
      const mw = W * sc;
      const mh = D * sc;
      const ox = x + (w - mw) / 2;
      const oy = y + (h - mh) / 2;
      const px = (wx: number): number => ox + (wx + W / 2) * sc;
      const pz = (wz: number): number => oy + (wz + D / 2) * sc;
      const bands: [number, number, string, string][] = [
        [X0, NEXT_X, 'rgba(255,201,138,0.3)', T.early],
        [NEXT_X, NOW_X, 'rgba(233,217,180,0.3)', ''],
        [NOW_X, W / 2, 'rgba(143,214,255,0.3)', T.now]
      ];
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      for (const [a, b, col, label] of bands) {
        g.fillStyle = col;
        g.fillRect(px(a), oy, px(b) - px(a), mh);
        g.fillStyle = '#ffffff';
        g.font = `800 28px ${FONT}`;
        g.fillText(label, (px(a) + px(b)) / 2, oy + 26);
      }
      g.strokeStyle = css(LIFE_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(D / 2) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(0xd2573a);
        g.beginPath();
        g.arc(px(sx), pz(sz), 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffd23a';
      g.beginPath();
      g.arc(px(gx), pz(gz), 12, 0, Math.PI * 2);
      g.fill();
      g.textBaseline = 'top';
      g.font = `800 24px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(T.here, px(gx), pz(gz) + 16);
    }
  });
  for (const dx of [-1.3, 1.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.035), c.M.frame);
    leg.position.set(gx + dx, 0.31, gz - 0.04);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.5), c.M.frame);
  foot.position.set(gx, 0.03, gz);
  c.statics.add(foot);
  c.kit.collider.addBox(gx, gz, 1.55, 0.3);
  void LIFE_COLOR2;
}

/** 양면 반투명 재질은 한 번에 그린다(three 는 양면 반투명을 뒷면·앞면 두 번 그린다) */
export function trimDrawCalls(root: THREE.Object3D): void {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material;
    if (!mm) return;
    for (const m of Array.isArray(mm) ? mm : [mm]) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    }
  });
}
