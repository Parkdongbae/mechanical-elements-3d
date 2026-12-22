// 건설관 방 꾸밈(주인): 천장 트러스와 등(창업 세대 따뜻한 색 / 다음 세대 중간 색 / 지금 차가운 색), 천장에 매단 철골 보, 천장 구역 표지,
// 바닥 그림 한 장(구역 색 · 「1987」 띠 · 「2020 → 지금」 띠 · 전시 섬 · 걷는 길), 구역 입구 패널 셋(들어가는 글·창업 세대는 서쪽·남쪽 벽, 나머지 둘은 선 패널),
// 서쪽 벽 배경 그림(/lee/bg/skyline.jpg, 1:1), 창업 세대 둘레 공사장 소품(철근 더미·시멘트 포대·안전 울타리), 퀴즈 전시대, 관 안내도.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, standPanel, BUILD_COLOR, ACCENT, WARM, MID, COOL } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniTower } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, NEXT_X, NOW_X, X0, X1, Z0, Z1 } from './zone';

/** 퀴즈 전시대 */
export const QUIZ_POS: [number, number] = [-5.0, 11.8];
/** 전시 섬 자리(바닥 그림 — 전시대 둘레의 옅은 둥근 네모): [가운데 x, 가운데 z, 너비, 깊이] */
export const ISLANDS: [number, number, number, number][] = [
  [-20.2, -4.4, 3.8, 6.2], // build-origin
  [-9.8, -10.2, 10.0, 4.2], // build-heights
  [-13.3, 2.6, 5.0, 4.4], // build-core
  [-7.6, 2.6, 4.2, 4.2], // build-concrete
  [-4.2, -5.2, 3.8, 3.8], // build-wind
  [QUIZ_POS[0], QUIZ_POS[1], 2.4, 2.4]
];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  hangingBeam(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  backdropSlot(c);
  siteProps(c);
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
  ceil.name = 'build:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('bd:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('bd:lampWarm', () => emissive(WARM, 3.2));
  const lampMid = c.P.get('bd:lampMid', () => emissive(MID, 3.2));
  const lampCool = c.P.get('bd:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.3;
  const yBot = H - 1.1;
  const z0 = Z0 + 0.3;
  const z1 = Z1 - 0.3;
  for (let x = -24; x <= 24; x += 6) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, z1 - z0), truss);
      b.position.set(x, y, 0);
      ceil.add(b);
    }
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.6) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.6) % 2 ? 1 : -1) * 0.6;
      ceil.add(dg);
    }
    for (let z = -12; z <= 12; z += 8) {
      const lx = x + 3;
      if (lx > X1 - 1) continue;
      if (lx > NOW_X) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.4), lampCool);
        p.position.set(lx, yBot - 0.45, z);
        ceil.add(p);
      } else if (lx > NEXT_X) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 20), lampMid);
        p.position.set(lx, yBot - 0.45, z);
        ceil.add(p);
      } else {
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 0.3, 18, 1, true), truss);
        shade.position.set(lx, yBot - 0.55, z);
        ceil.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.44, 18), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(lx, yBot - 0.7, z);
        ceil.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), truss);
      cable.position.set(lx, yBot - 0.2, z);
      ceil.add(cable);
    }
  }
  // 실제 빛(넓게 은은히): 창업 세대 하나, 다음 세대 넷, 지금 하나
  const add = (col: number, k: number, x: number, z = 0): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 2.4, z);
    c.kit.root.add(p);
  };
  add(WARM, 520, -21);
  add(MID, 560, -10, -6);
  add(MID, 560, -10, 8);
  add(MID, 560, 3, -6);
  add(MID, 560, 3, 8);
  add(MID, 520, 12, 0);
  add(COOL, 620, 21);
  mergeStatic(ceil);
}

/** 천장 철골 보 + 갈고리에 매달린 I형 철골(공사장 느낌, 움직이지 않음) — 창업 세대 위 */
function hangingBeam(c: Ctx): void {
  const steel = c.P.get('bd:beamSteel', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe0a12c : 0xb27d1a, roughness: 0.55, metalness: 0.4 }));
  const dark = c.P.get('bd:beamDark', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7a8088 : 0x40454c, roughness: 0.5, metalness: 0.6 }));
  const y = H - 1.9;
  const gx = -20.5;
  const girder = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 28.6), steel);
  girder.position.set(gx, y, 0);
  c.statics.add(girder);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.3), steel);
  const tz = -4.4;
  trolley.position.set(gx, y - 0.45, tz);
  c.statics.add(trolley);
  // 줄 넷 + 매달린 I형 철골(가로 4 m)
  const by = y - 4.6;
  for (const dx of [-1.5, 1.5]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.1, 6), dark);
    r.position.set(gx + dx * 0.35, y - 0.5 - 2.05, tz);
    r.rotation.z = dx > 0 ? 0.1 : -0.1;
    c.statics.add(r);
  }
  const web = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 0.07), steel);
  const fl1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.34), steel);
  const fl2 = fl1.clone();
  web.position.set(gx, by, tz);
  fl1.position.set(gx, by + 0.165, tz);
  fl2.position.set(gx, by - 0.165, tz);
  web.rotation.y = fl1.rotation.y = fl2.rotation.y = Math.PI / 2;
  c.statics.add(web, fl1, fl2);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-20.5, 2.0],
    [-6.0, -1.6],
    [19.0, -1.6]
  ];
  const cols = [WARM, MID, COOL];
  const cable = c.P.get('bd:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 11.4;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1118';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(BUILD_COLOR);
      g.fillRect(0, 0, 18, 256);
      g.fillStyle = css(ACCENT);
      g.fillRect(0, 0, 18, 60);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      const long = z.t.length > 9;
      g.font = `900 ${long ? 70 : 84}px ${FONT}`;
      g.fillText(z.t, 64, long ? 126 : 112);
    });
    const [x, zz] = spots[i]!;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
    m.position.set(x, yS, zz);
    c.kit.root.add(m);
    // 뒷면(북쪽)에서도 같은 글이 읽히게 같은 그림 판을 뒤로 돌려 붙인다(회색 틀만 보이지 않게)
    const mb = new THREE.Mesh(m.geometry, m.material);
    mb.position.set(x, yS, zz - 0.06);
    mb.rotation.y = Math.PI;
    c.kit.root.add(mb);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.66, 1.21, 0.04), c.M.frame);
    back.position.set(x, yS, zz - 0.03);
    c.statics.add(back);
    for (const dx of [-2.0, 2.0]) {
      const top = H - 1.1;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (yS + 0.6), 4), cable);
      w.position.set(x + dx, (top + yS + 0.6) / 2, zz - 0.03);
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
    const a = c.bright ? 0.12 : 0.022;
    const tint = (x0: number, x1: number, col: number, k = a): void => {
      g.fillStyle = css(col) + Math.round(k * 255).toString(16).padStart(2, '0');
      g.fillRect(xp(x0), 0, xp(x1) - xp(x0), ch);
    };
    tint(X0, NEXT_X, 0xffc98a);
    tint(NEXT_X, NOW_X, BUILD_COLOR, a * (c.bright ? 0.6 : 0.3));
    tint(NOW_X, X1, 0x8fc4ff);
    for (const [ix, iz, iw, id] of ISLANDS) {
      const x = xp(ix - iw / 2);
      const y = (iz - id / 2 + D / 2) * PX;
      g.fillStyle = c.bright ? 'rgba(90,110,130,0.08)' : 'rgba(150,175,200,0.035)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(80,100,125,0.35)' : 'rgba(170,190,215,0.18)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선) — 입구에서 북쪽으로, 그리고 동서로
    g.strokeStyle = css(BUILD_COLOR) + (c.bright ? '90' : '60');
    g.lineWidth = 6;
    g.setLineDash([26, 22]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), (D / 2 - 3.5) * PX);
    g.moveTo(xp(X0 + 3), (D / 2 - 7.2) * PX);
    g.lineTo(xp(X1 - 3), (D / 2 - 7.2) * PX);
    g.stroke();
    g.setLineDash([]);
    // 경계 띠(안전 주황 줄무늬 가장자리)
    const band = (x: number, text: string, edge: number): void => {
      const bw = 1.1 * PX;
      g.fillStyle = c.bright ? '#2a3238' : '#141a1c';
      g.fillRect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      // 위험 표지 줄무늬(가장자리)
      g.save();
      g.beginPath();
      g.rect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      g.clip();
      g.strokeStyle = css(edge);
      g.lineWidth = 7;
      for (let yy = -bw; yy < ch + bw; yy += 20) {
        g.beginPath();
        g.moveTo(xp(x) - bw / 2, yy + bw);
        g.lineTo(xp(x) - bw / 2 + bw * 0.14, yy + bw * 0.86);
        g.moveTo(xp(x) + bw / 2 - bw * 0.14, yy + bw);
        g.lineTo(xp(x) + bw / 2, yy + bw * 0.86);
        g.stroke();
      }
      g.restore();
      g.font = `900 ${Math.round(0.5 * PX)}px ${FONT}`;
      const tw = g.measureText(text).width + 0.8 * PX;
      for (const zz of [-11.5, -2.5, 6.0]) {
        const y = (zz + D / 2) * PX;
        g.fillStyle = c.bright ? '#2a3238' : '#141a1c';
        roundRect(g, xp(x) - tw / 2, y - 0.42 * PX, tw, 0.84 * PX, 0.3 * PX);
        g.fill();
        g.strokeStyle = css(edge);
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, xp(x), y + 2);
      }
    };
    band(NEXT_X, TEXT.gateNext.band, ACCENT);
    band(NOW_X, TEXT.gateNow.band, 0x8fc4ff);
  });
  tex.anisotropy = 8;
  floorDecal(c, 0, 0, W, D, tex, 0.012, 1);
}

/** 구역 입구 패널 셋 + 들어가는 글 */
function gates(c: Ctx): void {
  // 남쪽 벽(북쪽을 봄): 들어가는 글
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: BUILD_COLOR, pos: [-20.4, Z1 - 0.06], rotY: Math.PI, width: 3.8, ratio: 0.52, y: 2.7 });
  // 서쪽 벽(동쪽을 봄): 창업 세대 입구
  c.kit.panel({ title: TEXT.gateEarly.title, kicker: TEXT.gateEarly.kicker, body: TEXT.gateEarly.body, color: 0xffc98a, pos: [X0 + 0.06, 11.6], rotY: Math.PI / 2, width: 3.2, ratio: 0.52, y: 2.6 });
  // 다음 세대: x = −17 경계 바로 안쪽, 동쪽을 봄
  standPanel(c, { ...TEXT.gateNext, color: 0xffe0a8, ratio: 0.56 }, NEXT_X + 0.2, 11.7, Math.PI / 2, 3.0);
  // 지금: x = 15 경계, 서쪽을 봄(기준 시점은 kicker 에)
  standPanel(c, { ...TEXT.gateNow, kicker: `${TEXT.gateNow.kicker} · ${TEXT.gateNow.asOf}`, color: 0x8fc4ff, ratio: 0.56 }, NOW_X + 0.45, 11.8, -Math.PI / 2, 3.0);
}

/** 서쪽 벽 배경 그림(/lee/bg/skyline.jpg 1:1 — 늘이지 않고 5 m × 5 m). 아래 구석에 설명 글 */
function backdropSlot(c: Ctx): void {
  const w = 5.0;
  const h = 5.0;
  const y0 = 1.5;
  const cz = 5.2;
  const x = X0 + 0.07;
  const tex = new THREE.TextureLoader().load('/lee/bg/skyline.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: true });
  mat.color.setScalar(c.bright ? 1.0 : 0.78);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.y = Math.PI / 2;
  m.position.set(x, y0 + h / 2, cz);
  m.userData.noAO = true;
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.16, w + 0.16), c.M.frame);
  back.position.set(X0 + 0.03, y0 + h / 2, cz);
  c.statics.add(back);
  const cap = canvasTex(1024, 96, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    roundRect(g, 0, 0, 1024, 96, 18);
    g.fill();
    g.fillStyle = '#e8e4da';
    g.font = `700 34px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(TEXT.backdropNote, 512, 50);
  });
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.375), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = Math.PI / 2;
  capM.position.set(X0 + 0.1, y0 + 0.33, cz + w / 2 - 2.25);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

/** 창업 세대 둘레 공사장 소품(움직이지 않음): 철근 더미 · 시멘트 포대 · 안전 울타리와 고깔 */
function siteProps(c: Ctx): void {
  const rebar = c.P.get('bd:rebar', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a6a52 : 0x6a4b38, roughness: 0.7, metalness: 0.5 }));
  const bag = c.P.get('bd:bag', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xcfc9bd : 0xa59f93, roughness: 0.95 }));
  const pallet = c.M.woodDark;
  // 철근 더미(북서쪽 구석): 가로 막대 여러 줄 + 받침 나무
  const bx = -22.4;
  const bz = -11.6;
  for (const dz of [-1.2, 1.2]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), pallet);
    s.position.set(bx, 0.07, bz + dz);
    c.statics.add(s);
  }
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 6 - r; k++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6), rebar);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(bx + (k - (5 - r) / 2) * 0.075, 0.2 + r * 0.065, bz);
      c.statics.add(bar);
    }
  }
  c.kit.collider.addBox(bx, bz, 0.7, 1.8);
  // 시멘트 포대 더미(받침 나무 위 3단)
  const sx = -22.3;
  const sz = -8.6;
  const pl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 1.2), pallet);
  pl.position.set(sx, 0.06, sz);
  c.statics.add(pl);
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.7), bag);
      b.position.set(sx + (k - 0.5) * 0.48 + (r % 2) * 0.02, 0.19 + r * 0.14, sz + (r % 2 ? 0.2 : -0.2));
      c.statics.add(b);
    }
  }
  c.kit.collider.addBox(sx, sz, 0.55, 0.65);
  // 안전 울타리(주황 + 흰 줄) 둘: 입구 가까이 서쪽 길가
  const orange = c.M.orange;
  const white = c.M.white;
  for (const [fx, fz] of [
    [-21.6, 8.9],
    [-19.4, 8.9]
  ] as const) {
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.05), orange);
    bar1.position.set(fx, 0.92, fz);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.05), orange);
    bar2.position.set(fx, 0.62, fz);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.055), white);
    stripe.position.set(fx - 0.5, 0.92, fz);
    const stripe2 = stripe.clone();
    stripe2.position.set(fx + 0.5, 0.62, fz);
    c.statics.add(bar1, bar2, stripe, stripe2);
    for (const dx of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), c.M.frame);
      leg.position.set(fx + dx, 0.5, fz);
      c.statics.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.5), c.M.frame);
      foot.position.set(fx + dx, 0.025, fz);
      c.statics.add(foot);
    }
  }
  c.kit.collider.addBox(-20.5, 8.9, 2.0, 0.3);
}

/** 퀴즈 전시대: 작은 탑 모형이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const tw = miniTower(BUILD_COLOR, pal).object;
  tw.scale.setScalar(0.85);
  spin.add(tw);
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'build-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.4, quiz: TEXT.quiz.items });
  light(c, [qx + 1, 10.6, qz + 2], [qx, 1, qz], { intensity: 900, angle: 0.2, lens: 'mid' });
  return spin;
}

/** 관 안내도(남쪽 벽 패널, 북쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다. */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -12.6;
  const gz = Z1 - 0.8;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: BUILD_COLOR,
    pos: [gx, Z1 - 0.06],
    rotY: Math.PI,
    width: 3.4,
    ratio: 0.8,
    y: 2.35,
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
        [X0, NEXT_X, 'rgba(255,201,138,0.28)', T.early],
        [NEXT_X, NOW_X, 'rgba(154,168,182,0.34)', T.next],
        [NOW_X, X1, 'rgba(143,196,255,0.3)', T.now]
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
      g.strokeStyle = css(BUILD_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(D / 2) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(ACCENT);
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
      g.fillText(T.here, px(gx), pz(gz) - 44);
    }
  });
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
