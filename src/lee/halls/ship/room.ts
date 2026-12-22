// 조선관 방 꾸밈(주인): 천장 트러스와 등(창업 세대 따뜻한 색 / 다음 세대 중간 색 / 지금 차가운 색), 천장 기중기 틀(조선소 느낌),
// 천장 구역 표지, 바닥 그림 한 장(구역 색 · 「1987」 띠 · 「2020 → 지금」 띠 · 전시 섬 · 걷는 길), 구역 입구 패널 셋(들어가는 글·창업 세대는 남쪽 벽,
// 나머지 둘은 선 패널), 서쪽 벽 배경 그림 자리(/lee/bg/yard.jpg), 창업 세대 둘레 소품(강판 더미·관 더미·계선주), 퀴즈 전시대, 관 안내도.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, SHIP_COLOR, SHIP_COLOR2, WARM, MID, COOL } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniLngShip } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, NEXT_X, NOW_X, X0, X1, Z0, Z1 } from './zone';

/** 퀴즈 전시대 */
export const QUIZ_POS: [number, number] = [-5.4, 11.8];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  craneFrame(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  backdropSlot(c);
  yardProps(c);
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
  ceil.name = 'ship:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('sh:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('sh:lampWarm', () => emissive(WARM, 3.2));
  const lampMid = c.P.get('sh:lampMid', () => emissive(MID, 3.2));
  const lampCool = c.P.get('sh:lampCool', () => emissive(COOL, 3.6));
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
  // 실제 빛(넓게 은은히): 창업 세대 하나, 다음 세대 다섯, 지금 하나
  const add = (col: number, k: number, x: number, z = 0): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 2.2, z);
    c.kit.root.add(p);
  };
  add(WARM, 420, -23);
  add(MID, 430, -12, -6);
  add(MID, 430, -12, 8);
  add(MID, 430, 2, -6);
  add(MID, 430, 2, 8);
  add(MID, 430, 11, 0);
  add(COOL, 500, 22);
  mergeStatic(ceil);
}

/** 천장 기중기 틀(조선소 느낌): 동서로 난 두 레일 + 남북으로 건너지른 보 + 수레와 갈고리 — 장식(움직이지 않음) */
function craneFrame(c: Ctx): void {
  const steel = c.P.get('sh:craneSteel', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9a23a : 0x9c7e22, roughness: 0.55, metalness: 0.4 }));
  const dark = c.P.get('sh:craneDark', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7a8088 : 0x40454c, roughness: 0.5, metalness: 0.6 }));
  const y = H - 2.0;
  for (const z of [-13.8, 13.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 0.22, 0.3), dark);
    rail.position.set(0, y, z);
    c.statics.add(rail);
  }
  const gx = -21.5;
  const girder = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 28.6), steel);
  girder.position.set(gx, y - 0.4, 0);
  c.statics.add(girder);
  for (const z of [-13.8, 13.8]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.7), steel);
    end.position.set(gx, y - 0.3, z);
    c.statics.add(end);
  }
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.3), steel);
  trolley.position.set(gx, y - 0.95, -2.6);
  c.statics.add(trolley);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6), dark);
  rope.position.set(gx, y - 0.95 - 1.9, -2.6);
  c.statics.add(rope);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16, Math.PI * 1.5), dark);
  hook.position.set(gx, y - 0.95 - 3.85, -2.6);
  c.statics.add(hook);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.4), steel);
  block.position.set(gx, y - 0.95 - 3.5, -2.6);
  c.statics.add(block);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-23, -1.6],
    [-1, -1.6],
    [22, -1.6]
  ];
  const cols = [WARM, MID, COOL];
  const cable = c.P.get('sh:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 8.6;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1118';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(SHIP_COLOR);
      g.fillRect(0, 0, 18, 128);
      g.fillStyle = css(SHIP_COLOR2);
      g.fillRect(0, 128, 18, 128);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      const long = z.t.length > 11;
      g.font = `900 ${long ? 60 : 84}px ${FONT}`;
      g.fillText(z.t, 64, long ? 128 : 112);
    });
    const [x, zz] = spots[i]!;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
    m.position.set(x, yS, zz);
    c.kit.root.add(m);
    // 북쪽에서 보아도 읽히게 뒷면에도 같은 글(빈 회색 판으로 두지 않는다)
    const mb = new THREE.Mesh(m.geometry, m.material);
    mb.rotation.y = Math.PI;
    mb.position.set(x, yS, zz - 0.06);
    c.kit.root.add(mb);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.26, 1.36, 0.04), c.M.frame);
    back.position.set(x, yS, zz - 0.03);
    c.statics.add(back);
    for (const dx of [-2.3, 2.3]) {
      const top = H - 1.1;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (yS + 0.65), 4), cable);
      w.position.set(x + dx, (top + yS + 0.65) / 2, zz - 0.03);
      c.statics.add(w);
    }
  });
}

/** 바닥 그림 한 장(그리기 호출 1): 구역 색 · 전시 섬 · 「1987」「2020 → 지금」 경계 띠 · 걷는 길 */
function floorArt(c: Ctx): void {
  const PX = 28; // 1 m = 28 px
  const cw = W * PX;
  const ch = D * PX;
  const xp = (x: number): number => (x - X0) * PX;
  const yp = (z: number): number => (z - Z0) * PX;
  const tex = canvasTex(cw, ch, (g) => {
    g.clearRect(0, 0, cw, ch);
    const a = c.bright ? 0.12 : 0.022;
    const tint = (x0: number, x1: number, col: number, k = a): void => {
      g.fillStyle = css(col) + Math.round(k * 255).toString(16).padStart(2, '0');
      g.fillRect(xp(x0), 0, xp(x1) - xp(x0), ch);
    };
    tint(X0, NEXT_X, 0xffc98a);
    tint(NEXT_X, NOW_X, SHIP_COLOR, a * (c.bright ? 0.6 : 0.3));
    tint(NOW_X, X1, 0x8fc4ff);
    // 전시 섬(전시대 둘레의 옅은 둥근 네모)
    const isl: [number, number, number, number][] = [
      [-23.0, -2.6, 6.6, 5.2],
      [-11.5, -10.4, 14.6, 7.8],
      [-12.4, 2.6, 5.2, 5.2],
      [-3.0, -9.4, 3.8, 3.8],
      [-5.4, 11.8, 2.6, 2.6]
    ];
    for (const [ix, iz, iw, id] of isl) {
      const x = xp(ix - iw / 2);
      const y = yp(iz - id / 2);
      g.fillStyle = c.bright ? 'rgba(31,120,168,0.08)' : 'rgba(31,120,168,0.035)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(20,100,150,0.35)' : 'rgba(110,190,230,0.16)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선): 문에서 북쪽으로, 그리고 동서로
    g.strokeStyle = css(SHIP_COLOR) + (c.bright ? '80' : '60');
    g.lineWidth = 5;
    g.setLineDash([22, 20]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), yp(6.6));
    g.moveTo(xp(X0 + 3), yp(6.6));
    g.lineTo(xp(X1 - 3), yp(6.6));
    g.stroke();
    g.setLineDash([]);
    // 경계 띠(바다색 → 주황)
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
      for (const zz of [-11.5, -3, 4.5]) {
        const y = yp(zz);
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
    band(NEXT_X, TEXT.floor.bandNext, SHIP_COLOR, SHIP_COLOR2);
    band(NOW_X, TEXT.floor.bandNow, SHIP_COLOR2, 0x8fc4ff);
  });
  tex.anisotropy = 8;
  floorDecal(c, 0, 0, W, D, tex, 0.012, 1);
}

/** 선 패널(앞뒤 양면) + 다리. rotY: π/2 면 앞면이 동쪽, −π/2 면 서쪽 */
export function standPanel(
  c: Ctx,
  spec: { title: string; kicker: string; body: string; color: number; draw?: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void },
  px: number,
  pz: number,
  rotY: number,
  width = 3.0,
  ratio = 0.58,
  y = 1.95
): void {
  const pg = c.kit.panel({ title: spec.title, kicker: spec.kicker, body: spec.body, color: spec.color, pos: [px, pz], rotY, width, ratio, y, ...(spec.draw ? { draw: spec.draw, drawAt: 'bottom' as const } : {}) });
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
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: SHIP_COLOR, pos: [-12.8, Z1 - 0.06], rotY: Math.PI, width: 4.2, ratio: 0.5, y: 3.0 });
  c.kit.panel({ title: TEXT.gateEarly.title, kicker: TEXT.gateEarly.kicker, body: TEXT.gateEarly.body, color: 0xffc98a, pos: [-23.2, Z1 - 0.06], rotY: Math.PI, width: 3.4, ratio: 0.52, y: 3.0 });
  // 다음 세대: x = −19 경계 바로 안쪽, 동쪽을 봄
  standPanel(c, { ...TEXT.gateNext, color: 0xffe0a8 }, NEXT_X + 0.2, 11.7, Math.PI / 2, 3.2);
  // 지금: x = 17 경계, 서쪽을 봄(기준 시점은 kicker 에)
  standPanel(c, { ...TEXT.gateNow, kicker: `${TEXT.gateNow.kicker} · ${TEXT.gateNow.asOf}`, color: 0x8fc4ff }, NOW_X + 0.45, 11.8, -Math.PI / 2, 3.2);
}

/** 서쪽 벽 배경 그림(바닷가 조선소, /lee/bg/yard.jpg 2:1 — 총지휘가 넣는다. 파일이 없으면 뒤판 색만) */
function backdropSlot(c: Ctx): void {
  const w = 15;
  const h = w / 2;
  const y0 = 2.2;
  const x = X0 + 0.07;
  const mat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x6e8294 : 0x2f3c48, fog: false, toneMapped: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.y = Math.PI / 2;
  m.position.set(x, y0 + h / 2, 0);
  m.userData.noAO = true;
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.16, w + 0.16), c.M.frame);
  back.position.set(X0 + 0.03, y0 + h / 2, 0);
  c.statics.add(back);
  // 그림 파일이 있을 때만 불러온다(없으면 뒤판 색 그대로, 콘솔 오류 없음)
  const url = '/lee/bg/yard.jpg';
  fetch(url, { method: 'HEAD' })
    .then((r) => {
      if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) return;
      // 뱃머리의 영문 흉내 글자는 그림 파일에서 이미 지웠다
      new THREE.TextureLoader().load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        mat.map = tex;
        mat.color.setScalar(c.bright ? 1.0 : 0.8);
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
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.4125), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = Math.PI / 2;
  capM.position.set(X0 + 0.1, y0 + 0.32, -w / 2 + 2.5);
  capM.renderOrder = 2;
  c.kit.root.add(capM);
}

/** 창업 세대 둘레 소품: 강판 더미 · 관 더미 · 계선주(배를 묶는 쇠기둥) — 서쪽 벽 앞 그림 아래쪽 */
function yardProps(c: Ctx): void {
  const plate = c.P.get('sh:plate', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8d98a3 : 0x6b7580, roughness: 0.55, metalness: 0.6 }));
  const rust = c.P.get('sh:rust', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa55a3a : 0x7d4430, roughness: 0.85, metalness: 0.3 }));
  const yellow = c.P.get('sh:bollard', () => new THREE.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.55 }));
  const x = X0 + 1.6;
  // 강판 더미 둘(겹쳐 쌓음)
  for (const [z, n] of [
    [9.2, 7],
    [-9.4, 5]
  ] as const) {
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 1.4), plate);
      p.position.set(x + 0.1, 0.18 + 0.075 * k, z);
      p.rotation.y = (k % 2) * 0.03 - 0.015;
      c.statics.add(p);
    }
    for (const dz of [-0.5, 0.5]) {
      const lg = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.14), c.M.woodDark);
      lg.position.set(x + 0.1, 0.075, z + dz);
      c.statics.add(lg);
    }
    c.kit.collider.addBox(x + 0.1, z, 1.3, 0.8);
  }
  // 관 더미(원통 여섯 개가 삼각형으로)
  const pipeG = new THREE.CylinderGeometry(0.17, 0.17, 2.6, 14);
  for (const [dz, dy] of [
    [-0.36, 0.17],
    [0, 0.17],
    [0.36, 0.17],
    [-0.18, 0.48],
    [0.18, 0.48],
    [0, 0.79]
  ] as const) {
    const p = new THREE.Mesh(pipeG, rust);
    p.rotation.set(0, 0, Math.PI / 2);
    p.position.set(x + 0.1, dy, -13.6 + dz);
    c.statics.add(p);
  }
  c.kit.collider.addBox(x + 0.1, -13.6, 1.4, 0.7);
  // 계선주(바닷가에서 배를 묶는 쇠기둥) 몇 개
  for (const z of [-5.2, 0.6, 6.0]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.5, 14), yellow);
    b.position.set(X0 + 4.4, 0.25, z);
    c.statics.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), yellow);
    cap.position.set(X0 + 4.4, 0.5, z);
    c.statics.add(cap);
    c.kit.collider.addCircle(X0 + 4.4, z, 0.25);
  }
}

/** 퀴즈 전시대: 작은 운반선 모형이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const ship = miniLngShip(SHIP_COLOR, pal).object;
  ship.scale.setScalar(0.85);
  spin.add(ship);
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'ship-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.8, quiz: TEXT.quiz.items });
  light(c, [qx + 1, 10.6, qz + 2], [qx, 1, qz], { intensity: 700, angle: 0.24, lens: 'mid' });
  return spin;
}

/**
 * 관 안내도(퀴즈 옆 선 패널, 남쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -9.6;
  const gz = 13.4;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: SHIP_COLOR,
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
        [NEXT_X, NOW_X, 'rgba(31,120,168,0.34)', T.next],
        [NOW_X, X1, 'rgba(143,196,255,0.3)', T.now]
      ];
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      for (const [a, b, col, label] of bands) {
        g.fillStyle = col;
        g.fillRect(px(a), oy, px(b) - px(a), mh);
        g.fillStyle = '#ffffff';
        g.font = `800 26px ${FONT}`;
        g.fillText(label, (px(a) + px(b)) / 2, oy + 26);
      }
      g.strokeStyle = css(SHIP_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(Z1) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(SHIP_COLOR2);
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
