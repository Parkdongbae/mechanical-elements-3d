// 휴대전화관 방 꾸밈(주인): 천장 트러스와 등(다음 세대 중간 색 / 체험 청록 흰빛 / 지금 차가운 색), 천장 구역 표지,
// 바닥 그림 한 장(구역 색 · 「2020 → 지금」 띠 — 창업 세대 구역이 없어 「1987」 띠는 두지 않고 들어가는 글에 한 번만 적는다), 구역 입구 패널 셋(선 패널), 연표 벽(서쪽 벽),
// 「무게로 보는 휴대폰」 벽 패널(북쪽 벽), 산 마을 배경 그림 자리(북쪽 벽 뒤판), 퀴즈 전시대, 관 안내도.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, PHONE_COLOR, PHONE_COLOR2, MID, COOL, TEAL_LIGHT } from './common';
import { TEXT } from './data';
import { FONT, css, wrapText, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniBarPhone, miniFoldPhone } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, CELL_X, NOW_X, X0 } from './zone';

/** 퀴즈 전시대 */
export const QUIZ_POS: [number, number] = [-4.6, 9.4];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  timelineWall(c);
  weightWall(c);
  backdropSlot(c);
  benches(c);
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
  ceil.name = 'phone:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('ph:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampMid = c.P.get('ph:lampMid', () => emissive(MID, 3.2));
  const lampTeal = c.P.get('ph:lampTeal', () => emissive(TEAL_LIGHT, 3.4));
  const lampCool = c.P.get('ph:lampCool', () => emissive(COOL, 3.6));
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
    for (let z = -11; z <= 11; z += 7.3) {
      if (x > NOW_X) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.34), lampCool);
        p.position.set(x, yBot - 0.3, z);
        ceil.add(p);
      } else if (x > CELL_X) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 28), lampTeal);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, yBot - 0.3, z);
        ceil.add(ring);
      } else {
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.26, 18, 1, true), truss);
        shade.position.set(x, yBot - 0.4, z);
        ceil.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), lampMid);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yBot - 0.52, z);
        ceil.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 4), truss);
      cable.position.set(x, yBot - 0.13, z);
      ceil.add(cable);
    }
  }
  // 실제 빛(넓게 은은히): 다음 세대 둘, 체험 하나, 지금 하나
  const add = (col: number, k: number, x: number): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 1.6, 0);
    c.kit.root.add(p);
  };
  add(MID, 170, -18);
  add(MID, 150, -6);
  add(TEAL_LIGHT, 170, 9);
  add(COOL, 220, 20);
  mergeStatic(ceil);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-11, -1.2],
    [9, -1.2],
    [20, -1.2]
  ];
  const cols = [MID, PHONE_COLOR2, COOL];
  const cable = c.P.get('ph:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 4.9;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1416';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(PHONE_COLOR);
      g.fillRect(0, 0, 18, 256);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      g.font = `900 ${z.t.length > 12 ? 64 : 84}px ${FONT}`;
      g.fillText(z.t, 64, z.t.length > 12 ? 124 : 112);
    });
    const [x, zz] = spots[i]!;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
    m.position.set(x, yS, zz);
    c.kit.root.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.46, 1.16, 0.04), c.M.frame);
    back.position.set(x, yS, zz - 0.03);
    c.statics.add(back);
    for (const dx of [-1.9, 1.9]) {
      const top = H - 0.95;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (yS + 0.55), 4), cable);
      w.position.set(x + dx, (top + yS + 0.55) / 2, zz - 0.03);
      c.statics.add(w);
    }
  });
}

/** 바닥 그림 한 장(그리기 호출 1): 구역 색 · 「2020 → 지금」 경계 띠 · 걷는 길 */
function floorArt(c: Ctx): void {
  const PX = 40; // 1 m = 40 px
  const cw = W * PX;
  const ch = D * PX;
  const xp = (x: number): number => (x - X0) * PX;
  const tex = canvasTex(cw, ch, (g) => {
    g.clearRect(0, 0, cw, ch);
    const a = c.bright ? 0.12 : 0.022; // 어두운 모드는 강한 등빛에 색이 크게 번져서 옅게
    // 구역 색(옅게)
    const tint = (x0: number, x1: number, col: number, k = a): void => {
      g.fillStyle = css(col) + Math.round(k * 255).toString(16).padStart(2, '0');
      g.fillRect(xp(x0), 0, xp(x1) - xp(x0), ch);
    };
    // 어두운 모드: 바닥 그림은 센 전시 등빛을 받아 색이 몇십 배로 밝아져서, 아주 옅은 주황도 서쪽 바닥 전체를 갈색으로 물들인다 → 어두운 모드는 칠하지 않는다
    if (c.bright) tint(X0, CELL_X, 0xffc98a);
    tint(CELL_X, NOW_X, PHONE_COLOR, a * (c.bright ? 0.6 : 0.3));
    tint(NOW_X, W / 2, 0x8fc4ff);
    // 전시 섬(전시대 둘레의 옅은 둥근 네모) — 다음 세대 구역
    const isl: [number, number, number, number][] = [
      [-20.4, -8.6, 3.4, 3.6],
      [-13.6, -8.6, 3.6, 3.6],
      [-6.8, -8.8, 4.2, 3.6],
      [-0.6, -10.2, 6.0, 5.2],
      [-20.6, 5.2, 4.4, 4.0],
      [-13.6, 5.0, 3.6, 3.6],
      [-6.8, 5.0, 3.6, 3.6],
      [-0.4, 4.6, 4.0, 4.0],
      [-13.4, -2.4, 15.0, 1.9]
    ];
    for (const [ix, iz, iw, id] of isl) {
      const x = xp(ix - iw / 2);
      const y = (iz - id / 2 + D / 2) * PX;
      g.fillStyle = c.bright ? 'rgba(25,183,168,0.07)' : 'rgba(25,183,168,0.025)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(25,150,140,0.35)' : 'rgba(95,240,220,0.14)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선) — 입구에서 북쪽으로, 그리고 동서로
    g.strokeStyle = css(PHONE_COLOR) + (c.bright ? '80' : '60');
    g.lineWidth = 6;
    g.setLineDash([26, 22]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), (D / 2 - 3) * PX);
    g.moveTo(xp(X0 + 3), (D / 2 - 12.2) * PX);
    g.lineTo(xp(W / 2 - 3), (D / 2 - 12.2) * PX);
    g.stroke();
    g.setLineDash([]);
    // 경계 띠
    const band = (x: number, text: string, from: number, to: number): void => {
      const bw = 1.1 * PX;
      const grad = g.createLinearGradient(xp(x) - bw / 2, 0, xp(x) + bw / 2, 0);
      grad.addColorStop(0, css(from));
      grad.addColorStop(0.1, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(0.9, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(1, css(to));
      g.fillStyle = grad;
      g.fillRect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      // 글 판(가로로 읽힘 — 서쪽에서 걸어오며 읽는다): 띠 위 몇 곳에 둥근 판
      g.font = `900 ${Math.round(0.5 * PX)}px ${FONT}`;
      const tw = g.measureText(text).width + 0.8 * PX;
      for (const zz of [-9.5, 0.5, 7.5]) {
        const y = (zz + D / 2) * PX;
        g.fillStyle = c.bright ? '#2a3238' : '#141a1c';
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
    band(NOW_X, TEXT.gateNow.band, PHONE_COLOR, 0xbfe0ff);
  });
  tex.anisotropy = 8;
  // 0.009: 문 앞 공용 발판(0.012)과 같은 높이가 되지 않게 조금 낮춘다
  floorDecal(c, 0, 0, W, D, tex, 0.009, 1);
}

/** 선 패널(앞뒤 양면) + 다리. 패널 앞면이 -x(서쪽, 걸어오는 쪽)를 본다 */
function standPanel(c: Ctx, spec: { title: string; kicker: string; body: string; color: number }, px: number, pz: number, rotY: number, width = 3.0): void {
  const pg = c.kit.panel({ title: spec.title, kicker: spec.kicker, body: spec.body, color: spec.color, pos: [px, pz], rotY, width, ratio: 0.56, y: 1.95 });
  // 뒷면이 글 없는 검은 판으로 보이지 않게 뒷면에도 같은 글(같은 재질), 어두운 모드의 뒤 후광은 뺀다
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
  // 다리 둘 + 받침(패널 면 방향과 수직으로)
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

/** 구역 입구 패널 셋 */
function gates(c: Ctx): void {
  // 다음 세대: 들어서는 자리 왼쪽(서쪽으로 가는 길목), 동쪽을 봄
  standPanel(c, { ...TEXT.gateNext, color: 0xffc98a }, -2.8, 11.7, Math.PI / 2, 3.0);
  // 들어가는 글(남쪽 벽, 문 왼쪽 — 북쪽을 봄)
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: PHONE_COLOR, pos: [-6.2, D / 2 - 0.06], rotY: Math.PI, width: 3.4, ratio: 0.5, y: 2.2 });
  // 체험: x = 3 경계, 서쪽을 봄
  standPanel(c, { ...TEXT.gateCell, color: PHONE_COLOR }, CELL_X + 0.2, 11.8, -Math.PI / 2, 3.0);
  // 지금: x = 15 경계, 서쪽을 봄(기준 시점은 kicker·body 에)
  standPanel(c, { ...TEXT.gateNow, kicker: `${TEXT.gateNow.kicker} · ${TEXT.gateNow.asOf}`, color: 0x8fc4ff }, NOW_X + 0.45, 11.8, -Math.PI / 2, 3.0);
}

/** 연표 그림 */
function timelineTexture(): THREE.CanvasTexture {
  const Wp = 4096;
  const Hp = 1100;
  const T = TEXT.wallTimeline;
  return canvasTex(Wp, Hp, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, Hp);
    bg.addColorStop(0, '#0f1a1c');
    bg.addColorStop(1, '#091012');
    g.fillStyle = bg;
    g.fillRect(0, 0, Wp, Hp);
    g.strokeStyle = css(PHONE_COLOR) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(PHONE_COLOR2);
    g.font = `800 44px ${FONT}`;
    g.fillText(T.kicker, 80, 70);
    g.fillStyle = '#ffffff';
    g.font = `900 92px ${FONT}`;
    g.fillText(T.title, 80, 130);
    g.fillStyle = '#9fb4b6';
    g.font = `500 36px ${FONT}`;
    g.fillText(T.note, 80, Hp - 100);
    const ev = T.events;
    const xa = 300;
    const xb = Wp - 300;
    const ly = 600;
    const grad = g.createLinearGradient(xa, 0, xb, 0);
    grad.addColorStop(0, '#ffc98a');
    grad.addColorStop(1, css(PHONE_COLOR2));
    g.fillStyle = grad;
    g.fillRect(xa - 80, ly - 6, xb - xa + 160, 12);
    ev.forEach((e, i) => {
      const x = xa + (i / (ev.length - 1)) * (xb - xa);
      const up = i % 2 === 0;
      g.fillStyle = css(PHONE_COLOR2);
      g.shadowColor = css(PHONE_COLOR2);
      g.shadowBlur = 20;
      g.beginPath();
      g.arc(x, ly, 18, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, up ? ly - 28 : ly + 28);
      g.lineTo(x, up ? ly - 70 : ly + 70);
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillStyle = '#ffd9a8';
      g.font = `900 60px ${FONT}`;
      g.fillText(e.y, x, up ? ly - 150 : ly + 84);
      g.fillStyle = '#eef6f6';
      g.font = `700 38px ${FONT}`;
      const lines = wrapText(g, e.t, 440);
      lines.forEach((l, k) => g.fillText(l, x, up ? ly - 200 - (lines.length - 1 - k) * 46 : ly + 160 + k * 46));
    });
  });
}

/** 연표 벽(서쪽 벽 가운데, 동쪽을 봄) */
function timelineWall(c: Ctx): void {
  const z0 = -6.5;
  const z1 = 6.5;
  const len = z1 - z0;
  const h = (len * 1100) / 4096;
  const tex = timelineTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  m.rotation.y = Math.PI / 2;
  m.position.set(X0 + 0.075, 1.35 + h / 2, (z0 + z1) / 2);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.14, len + 0.14), c.M.frame);
  back.position.set(X0 + 0.03, 1.35 + h / 2, (z0 + z1) / 2);
  c.statics.add(back);
  light(c, [X0 + 5, H - 1.0, 0], [X0, 2.4, 0], { intensity: 240, angle: 0.8, lens: 'mid', color: 0xfff0dc });
}

/** 「무게로 보는 휴대폰」(북쪽 벽, 남쪽을 봄) — 양팔 저울 그림 */
function weightWall(c: Ctx): void {
  const T = TEXT.wallWeight;
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: `${T.body} ${T.note}`,
    color: PHONE_COLOR,
    pos: [-20.5, -D / 2 + 0.06],
    rotY: 0,
    width: 3.4,
    ratio: 0.62,
    y: 2.3,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const cx = x + w / 2;
      const by = y + h * 0.3;
      g.strokeStyle = '#cfe9e6';
      g.lineWidth = 6;
      // 기둥과 기울어진 막대(전화기 쪽이 내려감)
      g.beginPath();
      g.moveTo(cx, y + h - 10);
      g.lineTo(cx, by);
      g.stroke();
      const tilt = 0.16;
      const L = w * 0.34;
      const lx = cx - Math.cos(tilt) * L;
      const ly = by + Math.sin(tilt) * L;
      const rx = cx + Math.cos(tilt) * L;
      const ry = by - Math.sin(tilt) * L;
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(rx, ry);
      g.stroke();
      const pan = (px: number, py: number, label: string, sub: string, kind: 'phone' | 'water'): void => {
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px, py + 40);
        g.stroke();
        g.fillStyle = '#cfe9e6';
        g.fillRect(px - 80, py + 40, 160, 8);
        if (kind === 'phone') {
          g.fillStyle = '#2b2f36';
          roundRect(g, px - 22, py - 30, 44, 70, 6);
          g.fill();
          g.fillStyle = '#2b2f36';
          g.fillRect(px + 8, py - 62, 8, 34);
        } else {
          g.fillStyle = 'rgba(120,190,255,0.85)';
          roundRect(g, px - 26, py - 30, 52, 70, 10);
          g.fill();
        }
        g.fillStyle = '#ffffff';
        g.font = `800 30px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillText(label, px, py + 58);
        g.fillStyle = '#9fd8d2';
        g.font = `600 24px ${FONT}`;
        g.fillText(sub, px, py + 94);
      };
      pan(lx, ly, T.phone, T.more, 'phone');
      pan(rx, ry, T.water, T.waterG, 'water');
    }
  });
}

/** 북쪽 벽 배경 그림(산이 많은 땅의 도시 저녁, /lee/bg/city.jpg — 총지휘가 만든 그림, 글자·로고 없음) */
function backdropSlot(c: Ctx): void {
  // 그림 2048×1024(2:1)을 늘이지 않고 붙인다. 오른쪽 「1995년 3월 9일」 벽 패널(x −8.3~−5.3)과 왼쪽 「무게로 보는 휴대폰」(x −22.2~−18.8) 사이에 맞춰
  // 가운데를 x −13.5 로 옮겼다(너비 9.4 m → x −18.2~−8.8). 아래 1.15 m ~ 위 5.85 m(천장 트러스 아래).
  const w = 9.4;
  const h = w / 2;
  const cx = -13.5;
  const y0 = 1.15;
  const tex = new THREE.TextureLoader().load('/lee/bg/city.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: true });
  mat.color.setScalar(c.bright ? 1.0 : 0.78);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(cx, y0 + h / 2, -D / 2 + 0.07);
  m.userData.noAO = true;
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.05), c.M.frame);
  back.position.set(cx, y0 + h / 2, -D / 2 + 0.03);
  c.statics.add(back);
  // 아래 오른쪽 구석 설명 글(왼쪽은 앞 전시대 「기지국」 이름표에 가려진다)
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
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.375), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.position.set(cx + w / 2 - 2.25, y0 + 0.33, -D / 2 + 0.1);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

/** 쉬는 의자 둘(남서쪽 빈 바닥) — 나무 윗판 + 금속 다리 */
function benches(c: Ctx): void {
  const wood = c.P.get('ph:wood', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc79c6e : 0x8a6440, roughness: 0.6 }));
  for (const [bx, bz] of [
    [-19.5, 10.6],
    [-13.5, 10.6]
  ] as const) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.5), wood);
    top.position.set(bx, 0.45, bz);
    c.statics.add(top);
    for (const dx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.44), c.M.frame);
      leg.position.set(bx + dx, 0.21, bz);
      c.statics.add(leg);
    }
    c.kit.collider.addBox(bx, bz, 1.25, 0.3);
  }
}

/** 퀴즈 전시대: 작은 막대형 전화기 모형 셋이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.7, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const minis: [THREE.Group, number][] = [
    [miniBarPhone(PHONE_COLOR, pal).object, 0],
    [miniFoldPhone(PHONE_COLOR, pal).object, (Math.PI * 2) / 3],
    [miniBarPhone(PHONE_COLOR, pal).object, (Math.PI * 4) / 3]
  ];
  for (const [g, a] of minis) {
    g.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
    g.rotation.y = -a;
    spin.add(g);
  }
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'phone-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.7, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.2, qz + 2], [qx, 1, qz], { intensity: 180, angle: 0.24, lens: 'mid' });
  return spin;
}

/**
 * 관 안내도(퀴즈 옆 선 패널, 남쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -8.2;
  const gz = 11.4;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: PHONE_COLOR,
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
        [X0, CELL_X, 'rgba(255,201,138,0.28)', T.next],
        [CELL_X, NOW_X, 'rgba(25,183,168,0.3)', T.cell],
        [NOW_X, W / 2, 'rgba(143,196,255,0.3)', T.now]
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
      g.strokeStyle = css(PHONE_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(D / 2) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(PHONE_COLOR2);
        g.beginPath();
        g.arc(px(sx), pz(sz), 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ff5a4a';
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

