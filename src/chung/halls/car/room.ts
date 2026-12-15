// 자동차관 방 꾸밈(주인): 천장 트러스와 등(그때 따뜻한 색 / 지금 차가운 색), 구역 표지, 들어가는 글 패널,
// 연표 벽, 「2001 → 지금」 바닥 띠와 구역 입구 패널, 퀴즈 전시대(작은 포니가 도는 받침).

import * as THREE from 'three';
import { type Ctx, roundPlinth, light, canvasTex, lectern, CAR_COLOR, WARM, COOL } from './common';
import { TEXT } from './data';
import { FONT, css, wrapText, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { buildPony } from './pony/model';

export const W = 62;
export const D = 30;
export const H = 7;
/** 「그때」와 「지금」 경계(x) */
export const NOW_X = 19;
/** 주인 구역 동쪽 끝(조립 라인 구역 시작) */
export const OWN_X1 = -3;

export interface Decor {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildRoomDecor(c: Ctx): Decor {
  ceiling(c);
  zoneSigns(c);
  introPanel(c);
  timelineWall(c);
  nowGate(c);
  const quiz = quizStation(c);
  return {
    stations: 2,
    update(dt: number): void {
      quiz.rotation.y += dt * 0.3;
    }
  };
}

/** 천장 트러스 + 등. 조립 라인 구역(x −3~19)은 매단 등 없이 천장 등만(라인의 매단 설비 자리) */
function ceiling(c: Ctx): void {
  const truss = c.P.get('car:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('car:lampWarm', () => emissive(WARM, 3.2));
  const lampCool = c.P.get('car:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.3;
  const yBot = H - 0.95;
  const z0 = -D / 2 + 0.3;
  const z1 = D / 2 - 0.3;
  for (let x = -28; x <= 28; x += 6) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, z1 - z0), truss);
      b.position.set(x, y, 0);
      c.statics.add(b);
    }
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.2) % 2 ? 1 : -1) * 0.6;
      c.statics.add(dg);
    }
    const now = x > NOW_X;
    const line = x > OWN_X1 && x < NOW_X;
    for (let z = -11; z <= 11; z += 7.3) {
      if (line) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), lampWarm);
        l.position.set(x, H - 0.03, z);
        c.statics.add(l);
        continue;
      }
      if (now) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.34), lampCool);
        p.position.set(x, yBot - 0.3, z);
        c.statics.add(p);
      } else {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.3, 18, 1, true), truss);
        shade.position.set(x, yBot - 0.4, z);
        c.statics.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yBot - 0.54, z);
        c.statics.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 4), truss);
      cable.position.set(x, yBot - 0.13, z);
      c.statics.add(cable);
    }
  }
  // 실제 빛: 그때 구역 따뜻한 점광 둘, 지금 구역 차가운 점광 하나(넓게 은은히)
  const warm = new THREE.PointLight(WARM, c.bright ? 90 : 200, 0, 1.3);
  warm.position.set(-17, H - 1.6, 0);
  const cool = new THREE.PointLight(COOL, c.bright ? 120 : 260, 0, 1.4);
  cool.position.set(25, H - 1.6, 0);
  c.kit.root.add(warm, cool);
}

/** 구역 표지(천장에 매단 판, 남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-26.5, -5.6],
    [-17, -2.6],
    [-8.5, -1.2]
  ];
  const cable = c.P.get('car:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 4.75;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#16120d';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(CAR_COLOR);
      g.fillRect(0, 0, 18, 256);
      g.fillStyle = css(0xffb070);
      g.font = `800 56px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 36);
      g.fillStyle = '#ffffff';
      g.font = `900 84px ${FONT}`;
      g.fillText(z.t, 64, 114);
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

/** 들어가는 글 — 들어서는 자리 왼쪽에 선 패널(동쪽을 봄) */
function introPanel(c: Ctx): void {
  const px = -3.7;
  const pz = 11.6;
  const pg = c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: CAR_COLOR, pos: [px, pz], rotY: Math.PI / 2, width: 3.0, ratio: 0.56, y: 1.95 });
  // 방 서쪽(그때 구역)에서 보면 뒷면이 글 없는 검은 판으로 보였다 → 뒷면에도 같은 글을 붙인다
  twoSided(pg);
  standLegs(c, px, pz, 1.3, -1);
}

/** 선 패널을 양면으로: 앞면 그림을 뒷면에도(같은 재질 — 그리기 호출 1), 어두운 모드의 뒤 후광은 뒷면 글과 겹치므로 뺀다 */
function twoSided(pg: THREE.Group): void {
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
}

/** 선 패널의 다리 둘 + 받침(패널 뒤쪽 dir 방향으로 0.06 m) */
function standLegs(c: Ctx, px: number, pz: number, half: number, dir: 1 | -1): void {
  for (const dz of [-half, half]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.08), c.M.frame);
    leg.position.set(px + dir * 0.06, 0.56, pz + dz);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, half * 2 + 0.3), c.M.frame);
  foot.position.set(px + dir * 0.06, 0.03, pz);
  c.statics.add(foot);
  c.kit.collider.addBox(px + dir * 0.06, pz, 0.3, half + 0.2);
}

/** 연표 벽 그림 */
function timelineTexture(): THREE.CanvasTexture {
  const Wp = 4096;
  const Hp = 1000;
  const T = TEXT.timeline;
  return canvasTex(Wp, Hp, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, Hp);
    bg.addColorStop(0, '#17120d');
    bg.addColorStop(1, '#0c0a08');
    g.fillStyle = bg;
    g.fillRect(0, 0, Wp, Hp);
    const ev = T.events;
    const xa = 760;
    const xb = Wp - 140;
    const nowStart = ev.findIndex((e) => e.now);
    const xOf = (i: number): number => xa + (i / (ev.length - 1)) * (xb - xa);
    const xd = (xOf(nowStart - 1) + xOf(nowStart)) / 2;
    const cool = g.createLinearGradient(xd, 0, Wp, 0);
    cool.addColorStop(0, '#0e1724');
    cool.addColorStop(1, '#132034');
    g.fillStyle = cool;
    g.fillRect(xd, 0, Wp - xd, Hp);
    g.strokeStyle = css(CAR_COLOR) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(0xffb070);
    g.font = `800 40px ${FONT}`;
    g.fillText(T.kicker, 70, 70);
    g.fillStyle = '#ffffff';
    g.font = `900 78px ${FONT}`;
    for (const [k, l] of wrapText(g, T.wallTitle, 560).entries()) g.fillText(l, 70, 124 + k * 90);
    g.fillStyle = '#b8a894';
    g.font = `500 30px ${FONT}`;
    for (const [k, l] of wrapText(g, T.asOf, 540).entries()) g.fillText(l, 70, 340 + k * 40);
    // 2001 나눔 선
    g.strokeStyle = '#dcefff';
    g.setLineDash([18, 14]);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(xd, 130);
    g.lineTo(xd, Hp - 40);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#dcefff';
    g.font = `700 28px ${FONT}`;
    g.textAlign = 'center';
    wrapText(g, T.divider, 360).forEach((l, k) => g.fillText(l, xd, 40 + k * 34));
    const ly = 500;
    const grad = g.createLinearGradient(xa, 0, xb, 0);
    grad.addColorStop(0, css(CAR_COLOR));
    grad.addColorStop((xd - xa) / (xb - xa), '#ffb070');
    grad.addColorStop(Math.min(1, (xd - xa) / (xb - xa) + 0.02), '#8fc4ff');
    grad.addColorStop(1, '#eaf4ff');
    g.fillStyle = grad;
    g.fillRect(xa - 40, ly - 5, xb - xa + 80, 10);
    ev.forEach((e, i) => {
      const x = xOf(i);
      const up = i % 2 === 0;
      const col = e.now ? '#9fd0ff' : '#ffb070';
      g.fillStyle = col;
      g.shadowColor = col;
      g.shadowBlur = 20;
      g.beginPath();
      g.arc(x, ly, 14, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, up ? ly - 24 : ly + 24);
      g.lineTo(x, up ? ly - 62 : ly + 62);
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillStyle = col;
      g.font = `900 42px ${FONT}`;
      const yy = up ? ly - 120 : ly + 74;
      g.fillText(e.y === '-' ? '—' : e.y, x, yy);
      g.fillStyle = '#ece4d8';
      g.font = `700 27px ${FONT}`;
      const lines = wrapText(g, e.t, 230);
      lines.forEach((l, k) => g.fillText(l, x, up ? ly - 164 - (lines.length - 1 - k) * 34 : ly + 124 + k * 34));
      if (e.n) {
        g.fillStyle = '#a99a88';
        g.font = `500 22px ${FONT}`;
        const nl = wrapText(g, e.n, 230);
        nl.forEach((l, k) => g.fillText(l, x, up ? ly - 164 - lines.length * 34 - (nl.length - k) * 28 + 4 : ly + 124 + lines.length * 34 + k * 28));
      }
    });
  });
}

/** 연표 벽(서쪽 벽 남쪽 반, 동쪽을 봄) + 안내대 */
function timelineWall(c: Ctx): void {
  const z0 = 2.6;
  const z1 = 14.6;
  const len = z1 - z0;
  const h = (len * 1000) / 4096;
  const tex = timelineTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  m.rotation.y = Math.PI / 2;
  m.position.set(-W / 2 + 0.075, 1.25 + h / 2, (z0 + z1) / 2);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.14, len + 0.14), c.M.frame);
  back.position.set(-W / 2 + 0.03, 1.25 + h / 2, (z0 + z1) / 2);
  c.statics.add(back);
  const kx = -28.6;
  const kz = 8.6;
  lectern(c, kx, kz, Math.PI / 2);
  c.kit.station({
    id: 'timeline-wall',
    title: TEXT.timeline.title,
    pos: [kx, kz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: 1.7,
    desc: TEXT.timeline.desc,
    view: { pos: [-20.5, 2.9, 8.6], target: [-31, 2.6, 8.6] }
  });
  light(c, [-25.5, H - 1.0, 8.6], [-W / 2, 2.6, 8.6], { intensity: 260, angle: 0.75, lens: 'warm', color: 0xfff0dc });
}

/** 「2001 → 지금」 바닥 띠 + 구역 입구 패널(서쪽을 봄) */
function nowGate(c: Ctx): void {
  const T = TEXT.nowGate;
  const len = D - 0.6;
  const tex = canvasTex(256, 4096, (g) => {
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, css(WARM));
    grad.addColorStop(0.08, '#1a1712');
    grad.addColorStop(0.92, '#121a26');
    grad.addColorStop(1, '#bfe0ff');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 4096);
    g.save();
    g.translate(128, 0);
    g.fillStyle = '#ffffff';
    g.font = `900 92px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let y = 300; y < 4096; y += 900) {
      g.save();
      g.translate(0, y);
      g.rotate(-Math.PI / 2);
      g.fillText(T.band, 0, 0);
      g.restore();
    }
    g.restore();
  });
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.25 : 0.7, roughness: 0.5 }));
  band.rotation.x = -Math.PI / 2;
  band.rotation.z = Math.PI;
  band.position.set(NOW_X, 0.02, 0);
  band.receiveShadow = true;
  c.kit.root.add(band);
  const px = NOW_X - 0.25;
  const pz = 12.3;
  c.kit.panel({ title: T.title, kicker: T.kicker, body: T.body, color: 0x8fc4ff, pos: [px, pz], rotY: -Math.PI / 2, width: 3.0, ratio: 0.52, y: 1.85 });
  standLegs(c, px, pz, 1.3, 1);
}

/**
 * 관 안내도(포니 받침 · 수출 지도 · 퀴즈 사이 빈 바닥에 선 양면 패널). 구역이 다 지어진 뒤 불러
 * 전시대 자리(kit.stations)를 점으로 찍는다. 앞면은 동쪽(입구 쪽), 뒷면은 서쪽(포니 쪽)을 본다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -11.2;
  const gz = 8.4;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  const draw = (here: [number, number]) => (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => {
    const sc = Math.min(w / W, h / D);
    const mw = W * sc;
    const mh = D * sc;
    const ox = x + (w - mw) / 2;
    const oy = y + (h - mh) / 2;
    const px = (wx: number): number => ox + (wx + W / 2) * sc;
    const pz = (wz: number): number => oy + (wz + D / 2) * sc;
    const bands: [number, number, string, string][] = [
      [-W / 2, OWN_X1, 'rgba(240,122,40,0.28)', T.then],
      [OWN_X1, NOW_X, 'rgba(255,194,122,0.14)', T.line],
      [NOW_X, W / 2, 'rgba(143,196,255,0.28)', T.now]
    ];
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    for (const [a, b, col, label] of bands) {
      g.fillStyle = col;
      g.fillRect(px(a), oy, px(b) - px(a), mh);
      g.fillStyle = '#ffffff';
      g.font = `800 30px ${FONT}`;
      g.fillText(label, (px(a) + px(b)) / 2, oy + 28);
    }
    g.strokeStyle = css(CAR_COLOR);
    g.lineWidth = 4;
    g.strokeRect(ox, oy, mw, mh);
    // 입구(남쪽 벽 가운데)
    g.fillStyle = '#10141c';
    g.fillRect(px(-1.4), pz(D / 2) - 4, 2.8 * sc, 8);
    g.fillStyle = '#c9d3e2';
    g.font = `600 22px ${FONT}`;
    g.textBaseline = 'bottom';
    g.fillText(T.door, px(0), pz(D / 2) - 8);
    // 전시대 점
    for (const [sx, sz] of pts) {
      g.fillStyle = '#ffb070';
      g.beginPath();
      g.arc(px(sx), pz(sz), 7, 0, Math.PI * 2);
      g.fill();
    }
    // 지금 여기
    g.fillStyle = '#ff4a3a';
    g.beginPath();
    g.arc(px(here[0]), pz(here[1]), 12, 0, Math.PI * 2);
    g.fill();
    g.textBaseline = 'top';
    g.font = `800 24px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(T.here, px(here[0]), pz(here[1]) + 16);
  };
  const spec = { title: T.title, kicker: T.kicker, body: T.body, color: CAR_COLOR, width: 3.0, ratio: 0.78, y: 1.75, drawAt: 'bottom' as const };
  const pg = c.kit.panel({ ...spec, pos: [gx, gz], rotY: Math.PI / 2, draw: draw([gx, gz]) });
  // 뒷면(서쪽)에도 같은 그림 — 앞면 메시의 재질을 같이 쓴다(그리기 호출 1)
  const face = pg.children.find((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') as THREE.Mesh | undefined;
  // 어두운 모드의 뒤 후광(가산 판, 패널 뒤 0.03)은 뒷면 그림과 같은 자리라 뺀다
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
  // 다리 둘 + 받침(두 패널 사이)
  for (const dz of [-1.3, 1.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.6, 0.08), c.M.frame);
    leg.position.set(gx, 0.3, gz + dz);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.9), c.M.frame);
  foot.position.set(gx, 0.03, gz);
  c.statics.add(foot);
  c.kit.collider.addBox(gx, gz, 0.3, 1.55);
}

/** 퀴즈 전시대: 1/6 포니 모형이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const qx = -6.4;
  const qz = 8.8;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  const p = buildPony({ step: 0.12, compact: true });
  // 도장·유리만 남기고 나머지는 어두운 재질 하나로(그리기 호출 3)
  const dark = c.P.get('car:quizDark', () => new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.5, roughness: 0.45 }));
  const glassM = c.P.get('car:quizGlass', () => new THREE.MeshPhysicalMaterial({ color: 0x8fb0c4, metalness: 0.2, roughness: 0.05, clearcoat: 1 }));
  const old = new Set<THREE.Material>();
  p.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material;
    if (mat === p.paint) return;
    old.add(mat);
    m.material = (mat as THREE.MeshPhysicalMaterial).transparent ? glassM : dark;
  });
  old.forEach((m) => m.dispose());
  mergeStatic(p.group);
  p.group.scale.setScalar(1 / 6);
  const spin = new THREE.Group();
  spin.add(p.group);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.5, bubbleY: 1.8, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.2, qz + 2], [qx, 1, qz], { intensity: 200, angle: 0.22, lens: 'warm' });
  return spin;
}
