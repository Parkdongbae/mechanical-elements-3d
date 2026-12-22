// 화면·가전관 방 꾸밈(주인): 천장 트러스와 등(창업 세대 따뜻한 색 / 다음 세대 중간 색 / 지금 차가운 색), 천장 구역 표지,
// 바닥 그림 한 장(구역 색 · 「1987」 띠 · 「2020 → 지금」 띠 · 전시 섬), 구역 입구 패널 셋(들어가는 글·창업 세대는 남쪽 벽, 나머지 둘은 선 패널),
// 벽 패널 둘(브라운관 단면·냉매 순환), 서쪽 벽 배경 그림 자리, 퀴즈 전시대, 관 안내도.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, SCREEN_COLOR, SCREEN_COLOR2, RGB_R, RGB_G, RGB_B, WARM, MID, COOL } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniBwTv } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, NEXT_X, NOW_X, X0 } from './zone';

/** 퀴즈 전시대 */
export const QUIZ_POS: [number, number] = [-5.2, 10.8];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  earlyWalls(c);
  backdropSlot(c);
  livingCorner(c);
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
  ceil.name = 'screen:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('sc:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('sc:lampWarm', () => emissive(WARM, 3.2));
  const lampMid = c.P.get('sc:lampMid', () => emissive(MID, 3.2));
  const lampCool = c.P.get('sc:lampCool', () => emissive(COOL, 3.6));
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
      } else if (x > NEXT_X) {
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
  // 실제 빛(넓게 은은히): 창업 세대 둘, 다음 세대 하나, 지금 하나
  const add = (col: number, k: number, x: number): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 1.6, 0);
    c.kit.root.add(p);
  };
  add(WARM, 170, -17);
  add(WARM, 150, -8);
  add(MID, 170, 2);
  add(COOL, 220, 17);
  mergeStatic(ceil);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-13, -1.6],
    [4, -1.6],
    [17, -1.6]
  ];
  const cols = [WARM, MID, COOL];
  const cable = c.P.get('sc:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 4.9;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1118';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      // 삼원색 세로 띠
      g.fillStyle = css(RGB_R);
      g.fillRect(0, 0, 18, 86);
      g.fillStyle = css(RGB_G);
      g.fillRect(0, 86, 18, 85);
      g.fillStyle = css(RGB_B);
      g.fillRect(0, 171, 18, 85);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      const long = z.t.length > 11;
      g.font = `900 ${long ? 64 : 84}px ${FONT}`;
      g.fillText(z.t, 64, long ? 124 : 112);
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
    tint(NEXT_X, NOW_X, SCREEN_COLOR, a * (c.bright ? 0.6 : 0.3));
    tint(NOW_X, W / 2, 0x8fc4ff);
    // 전시 섬(전시대 둘레의 옅은 둥근 네모) — 창업 세대 구역
    const isl: [number, number, number, number][] = [
      [-17.2, -9.2, 9.0, 4.8],
      [-8.8, -10.2, 5.8, 5.6],
      [-19.6, 9.6, 4.4, 6.0],
      [-14.8, 9.2, 3.6, 4.6],
      [-9.6, 8.8, 5.8, 4.2],
      [-5.2, 10.8, 2.4, 2.4],
      [-20.8, 0.2, 4.6, 8.6]
    ];
    for (const [ix, iz, iw, id] of isl) {
      const x = xp(ix - iw / 2);
      const y = (iz - id / 2 + D / 2) * PX;
      g.fillStyle = c.bright ? 'rgba(79,125,255,0.07)' : 'rgba(79,125,255,0.03)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(60,100,230,0.35)' : 'rgba(130,170,255,0.16)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선) — 입구에서 북쪽으로, 그리고 동서로
    g.strokeStyle = css(SCREEN_COLOR) + (c.bright ? '80' : '60');
    g.lineWidth = 6;
    g.setLineDash([26, 22]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), (D / 2 - 3) * PX);
    g.moveTo(xp(X0 + 3), (D / 2 - 14.2) * PX);
    g.lineTo(xp(W / 2 - 3), (D / 2 - 14.2) * PX);
    g.stroke();
    g.setLineDash([]);
    // 경계 띠(삼원색 가장자리)
    const band = (x: number, text: string, from: number, to: number): void => {
      const bw = 1.1 * PX;
      const grad = g.createLinearGradient(xp(x) - bw / 2, 0, xp(x) + bw / 2, 0);
      grad.addColorStop(0, css(from));
      grad.addColorStop(0.1, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(0.9, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(1, css(to));
      g.fillStyle = grad;
      g.fillRect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      g.font = `900 ${Math.round(0.5 * PX)}px ${FONT}`;
      const tw = g.measureText(text).width + 0.8 * PX;
      for (const zz of [-9.5, -1.5, 7.0]) {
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
    band(NEXT_X, TEXT.gateNext.band, RGB_R, RGB_G);
    band(NOW_X, TEXT.gateNow.band, RGB_G, RGB_B);
  });
  tex.anisotropy = 8;
  floorDecal(c, 0, 0, W, D, tex, 0.012, 1);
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

/** 구역 입구 패널 셋 + 들어가는 글 */
function gates(c: Ctx): void {
  // 남쪽 벽(북쪽을 봄): 들어가는 글, 창업 세대 입구
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: SCREEN_COLOR, pos: [-11.4, D / 2 - 0.06], rotY: Math.PI, width: 3.6, ratio: 0.5, y: 2.5 });
  c.kit.panel({ title: TEXT.gateEarly.title, kicker: TEXT.gateEarly.kicker, body: TEXT.gateEarly.body, color: 0xffc98a, pos: [-7.4, D / 2 - 0.06], rotY: Math.PI, width: 3.2, ratio: 0.52, y: 2.5 });
  // 다음 세대: x = −3 경계 바로 안쪽, 동쪽을 봄
  standPanel(c, { ...TEXT.gateNext, color: 0xffe0a8 }, NEXT_X + 0.2, 11.7, Math.PI / 2, 3.0);
  // 지금: x = 11 경계, 서쪽을 봄(기준 시점은 kicker 에)
  standPanel(c, { ...TEXT.gateNow, kicker: `${TEXT.gateNow.kicker} · ${TEXT.gateNow.asOf}`, color: 0x8fc4ff }, NOW_X + 0.45, 11.8, -Math.PI / 2, 3.0);
}

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: string, lw = 5, head = 14): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
  g.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
  g.closePath();
  g.fill();
}

/** 브라운관 단면 도해: 전자총 → 코일 → (금속판) → 형광면, 빔이 코일에서 휘어 앞면 위쪽에 닿는다 */
const drawCrt: Draw = (g, x, y, w, h) => {
  const T = TEXT.wallCrt;
  const cy = y + h * 0.42;
  const nx0 = x + w * 0.05;
  const nx1 = x + w * 0.3;
  const fx = x + w * 0.88;
  const nr = h * 0.08;
  const fr = h * 0.33;
  // 유리관
  g.beginPath();
  g.moveTo(nx0, cy - nr);
  g.lineTo(nx1, cy - nr);
  g.quadraticCurveTo(x + w * 0.55, cy - nr, fx, cy - fr);
  g.lineTo(fx, cy + fr);
  g.quadraticCurveTo(x + w * 0.55, cy + nr, nx1, cy + nr);
  g.lineTo(nx0, cy + nr);
  g.closePath();
  g.fillStyle = 'rgba(160,200,255,0.12)';
  g.fill();
  g.strokeStyle = 'rgba(190,220,255,0.75)';
  g.lineWidth = 4;
  g.stroke();
  // 전자총
  g.fillStyle = '#9aa7b8';
  roundRect(g, nx0 + w * 0.01, cy - nr * 0.5, w * 0.09, nr, 6);
  g.fill();
  // 코일 둘(위·아래)
  g.fillStyle = '#d9894a';
  for (const s of [-1, 1]) {
    roundRect(g, nx1 - w * 0.07, s < 0 ? cy - nr - h * 0.07 : cy + nr, w * 0.1, h * 0.07, 8);
    g.fill();
  }
  // 구멍 뚫린 금속판(컬러에서만 — 점선)
  g.setLineDash([6, 9]);
  g.strokeStyle = '#c9d3e2';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(fx - w * 0.06, cy - fr * 0.96);
  g.lineTo(fx - w * 0.06, cy + fr * 0.96);
  g.stroke();
  g.setLineDash([]);
  // 형광면
  g.fillStyle = '#7dffb0';
  g.fillRect(fx - 6, cy - fr, 10, fr * 2);
  // 전자빔(코일에서 휨)
  const gx = nx0 + w * 0.1;
  const dx = nx1 + w * 0.01;
  const sy = cy - fr * 0.55;
  g.strokeStyle = '#ffe36a';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(gx, cy);
  g.lineTo(dx, cy);
  g.lineTo(fx - 6, sy);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(fx - 6, sy, 9, 0, Math.PI * 2);
  g.fill();
  // 이름표(번호와 함께 아래에)
  const labels: [string, number][] = [
    [T.steps[0]!, nx0 + w * 0.06],
    [T.steps[1]!, nx1 - w * 0.02],
    [T.steps[2]!, fx - w * 0.2],
    [T.steps[3]!, fx - w * 0.01]
  ];
  g.textBaseline = 'top';
  g.font = `800 ${Math.round(h * 0.075)}px ${FONT}`;
  labels.forEach(([t, lx], i) => {
    g.textAlign = i === 3 ? 'right' : 'center';
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1} ${t}`, lx, y + h * 0.82 - (i % 2) * h * 0.0);
  });
};

/** 냉매 순환 도해: 압축기 → 응축기 → 팽창 밸브 → 증발기 → 압축기(고리), 열 화살표 둘 */
const drawFridgeLoop: Draw = (g, x, y, w, h) => {
  const T = TEXT.wallRefrigerant;
  const x0 = x + w * 0.2;
  const x1 = x + w * 0.8;
  const y0 = y + h * 0.2;
  const y1 = y + h * 0.78;
  const hot = '#ff5a4a';
  const warm = '#ff9a4a';
  const cold = '#4aa8ff';
  const pale = '#9fd6ff';
  // 고리 관(네 변)
  g.lineWidth = 9;
  g.lineCap = 'round';
  const seg = (ax: number, ay: number, bx: number, by: number, col: string): void => {
    g.strokeStyle = col;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
  };
  seg(x0, y0, x1, y0, hot);
  seg(x1, y0, x1, y1, warm);
  seg(x1, y1, x0, y1, cold);
  seg(x0, y1, x0, y0, pale);
  // 방향 화살표(고리 가운데 쪽)
  arrow(g, x + w * 0.46, y0, x + w * 0.56, y0, '#ffffff', 4, 13);
  arrow(g, x1, y + h * 0.46, x1, y + h * 0.56, '#ffffff', 4, 13);
  arrow(g, x + w * 0.56, y1, x + w * 0.46, y1, '#ffffff', 4, 13);
  arrow(g, x0, y + h * 0.56, x0, y + h * 0.46, '#ffffff', 4, 13);
  // 네 곳(둥근 판)
  const node = (nx: number, ny: number, t: string, col: string): void => {
    g.font = `800 ${Math.round(h * 0.07)}px ${FONT}`;
    const tw = g.measureText(t).width + 30;
    g.fillStyle = '#10161f';
    roundRect(g, nx - tw / 2, ny - h * 0.065, tw, h * 0.13, 14);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, nx, ny + 2);
  };
  node(x0, y0, `1 ${T.steps[0]}`, hot);
  node(x1, y0, `2 ${T.steps[1]}`, warm);
  node(x1, y1, `3 ${T.steps[2]}`, cold);
  node(x0, y1, `4 ${T.steps[3]}`, pale);
  // 열 화살표: 안의 열이 증발기로(파랑), 응축기의 열이 밖으로(빨강)
  arrow(g, x + w * 0.1, y1 - h * 0.2, x0 - w * 0.05, y1 - h * 0.05, cold, 6, 16);
  arrow(g, x1 + w * 0.05, y0 + h * 0.03, x + w * 0.96, y0 - h * 0.12, hot, 6, 16);
};

/** 창업 세대 구역 벽 패널 둘: 브라운관 단면(북쪽 벽, 텔레비전 위), 냉매 순환(남쪽 벽, 냉장고 뒤) */
function earlyWalls(c: Ctx): void {
  const A = TEXT.wallCrt;
  c.kit.panel({ title: A.title, kicker: A.kicker, body: `${A.body} ${A.note}`, color: SCREEN_COLOR, pos: [-17.2, -D / 2 + 0.06], rotY: 0, width: 4.0, ratio: 0.62, y: 3.35, drawAt: 'bottom', draw: drawCrt });
  const B = TEXT.wallRefrigerant;
  c.kit.panel({ title: B.title, kicker: B.kicker, body: `${B.body} ${B.note}`, color: 0x4aa8ff, pos: [-15.2, D / 2 - 0.06], rotY: Math.PI, width: 3.8, ratio: 0.66, y: 3.3, drawAt: 'bottom', draw: drawFridgeLoop });
}

/** 서쪽 벽 배경 그림(1970년대 거실, /lee/bg/living70.jpg 2:1 — 총지휘가 넣는다. 파일이 없으면 뒤판 색만) */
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
  // 그림 파일이 있을 때만 불러온다(없으면 뒤판 색 그대로, 콘솔 오류 없음)
  const url = '/lee/bg/living70.jpg';
  fetch(url, { method: 'HEAD' })
    .then((r) => {
      if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) return;
      new THREE.TextureLoader().load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        mat.map = tex;
        mat.color.setScalar(c.bright ? 1.0 : 0.78);
        mat.needsUpdate = true;
      });
    })
    .catch(() => {});
  // 아래 구석 설명 글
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
  capM.rotation.y = Math.PI / 2;
  capM.position.set(X0 + 0.1, y0 + 0.33, -w / 2 + 2.25);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

/** 서쪽 벽 앞 거실 한 모퉁이(그림 앞에 낮게): 깔개 · 긴 의자 · 낮은 탁자 · 서랍장 위 작은 텔레비전 · 스탠드 */
function livingCorner(c: Ctx): void {
  const rug = canvasTex(256, 256, (g) => {
    g.fillStyle = '#7a3b2e';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#d9a86a';
    g.lineWidth = 8;
    g.strokeRect(14, 14, 228, 228);
    g.strokeStyle = '#2f4a5a';
    g.lineWidth = 5;
    g.strokeRect(34, 34, 188, 188);
    g.fillStyle = '#d9a86a';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(128, 70 + i * 4);
      g.lineTo(186, 128);
      g.lineTo(128, 186 - i * 4);
      g.lineTo(70, 128);
      g.closePath();
      g.globalAlpha = 0.18;
      g.fill();
      g.globalAlpha = 1;
    }
  });
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshStandardMaterial({ map: rug, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  rugM.rotation.x = -Math.PI / 2;
  rugM.position.set(X0 + 2.4, 0.02, 0);
  c.statics.add(rugM);
  const fabric = c.P.get('sc:sofa', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9a5b3a : 0x6f3f28, roughness: 0.9 }));
  const px = X0 + 1.1;
  // 긴 의자(등받이가 서쪽 벽 쪽)
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.32, 2.2), fabric);
  seat.position.set(px + 0.1, 0.4, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 2.2), fabric);
  back.position.set(px - 0.3, 0.75, 0);
  c.statics.add(seat, back);
  for (const dz of [-1.2, 1.2]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, 0.2), fabric);
    arm.position.set(px + 0.1, 0.57, dz);
    c.statics.add(arm);
  }
  for (const dz of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), c.M.woodDark);
    leg.position.set(px + 0.1, 0.1, dz);
    c.statics.add(leg);
  }
  c.kit.collider.addBox(px, 0, 0.6, 1.25);
  // 낮은 탁자
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.3), c.M.wood);
  table.position.set(px + 1.5, 0.36, 0);
  c.statics.add(table);
  for (const [dx, dz] of [
    [-0.28, -0.55],
    [0.28, -0.55],
    [-0.28, 0.55],
    [0.28, 0.55]
  ] as const) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), c.M.woodDark);
    leg.position.set(px + 1.5 + dx, 0.17, dz);
    c.statics.add(leg);
  }
  c.kit.collider.addBox(px + 1.5, 0, 0.4, 0.7);
  // 서랍장 + 위의 작은 텔레비전(옛 나무 상자 꼴, 형태만)
  const cabX = px + 0.2;
  const cabZ = -3.0;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 1.2), c.M.wood);
  cab.position.set(cabX, 0.31, cabZ);
  c.statics.add(cab);
  const tvBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.42), c.M.woodDark);
  tvBody.position.set(cabX, 0.62 + 0.15, cabZ);
  const tvGlass = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.22, 0.3), c.M.screenOff);
  tvGlass.position.set(cabX + 0.176, 0.62 + 0.15, cabZ);
  c.statics.add(tvBody, tvGlass);
  c.kit.collider.addBox(cabX, cabZ, 0.35, 0.7);
  // 스탠드(둥근 갓)
  const lx = px + 0.1;
  const lz = 2.6;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 8), c.M.frame);
  pole.position.set(lx, 0.65, lz);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 16), c.M.frame);
  base.position.set(lx, 0.02, lz);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.28, 18, 1, true), c.P.get('sc:shade', () => new THREE.MeshStandardMaterial({ color: 0xf0dfb8, emissive: 0xffc070, emissiveIntensity: 0.8, side: THREE.DoubleSide })));
  shade.position.set(lx, 1.38, lz);
  c.statics.add(pole, base, shade);
  c.kit.collider.addCircle(lx, lz, 0.25);
  const lp = new THREE.PointLight(WARM, (c.bright ? 0.4 : 1) * 14, 0, 1.6);
  lp.position.set(lx, 1.35, lz);
  c.kit.root.add(lp);
}

/** 퀴즈 전시대: 작은 흑백 텔레비전 모형과 빨강·초록·파랑 빛 알갱이 셋이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.7, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const tv = miniBwTv(SCREEN_COLOR, pal).object;
  tv.scale.setScalar(0.85);
  tv.position.set(0, 0, 0);
  spin.add(tv);
  const cols = [RGB_R, RGB_G, RGB_B];
  cols.forEach((col, i) => {
    const a = (Math.PI * 2 * i) / 3;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), emissive(col, 2.6));
    s.position.set(Math.cos(a) * 0.5, 0.62, Math.sin(a) * 0.5);
    spin.add(s);
  });
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'screen-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.8, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.2, qz + 2], [qx, 1, qz], { intensity: 180, angle: 0.24, lens: 'mid' });
  return spin;
}

/**
 * 관 안내도(퀴즈 옆 선 패널, 남쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -9.6;
  const gz = 12.6;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: SCREEN_COLOR,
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
        [X0, NEXT_X, 'rgba(255,201,138,0.28)', T.early],
        [NEXT_X, NOW_X, 'rgba(79,125,255,0.3)', T.next],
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
      g.strokeStyle = css(SCREEN_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(D / 2) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(SCREEN_COLOR2);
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
