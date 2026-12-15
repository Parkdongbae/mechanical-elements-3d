// 조선관 방 꾸밈(주인): 천장 트러스와 등(그때 따뜻한 색 / 지금 차가운 색), 구역 표지, 들어가는 글 패널,
// 연표 벽, 울산 조선소·현대미포조선 패널, 「2001 → 지금」 바닥 띠와 구역 입구 패널, 퀴즈 전시대.

import * as THREE from 'three';
import { type Ctx, roundPlinth, light, canvasTex, RUST } from './common';
import { TEXT } from './data';
import { FONT, css, wrapText, roundRect } from '../../../musk/kit/text';

import { emissive } from '../../../musk/kit/mats';
import { buildTanker } from './hull';
import { mergeStatic } from '../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const W = 66;
const D = 32;
const H = 14;
const NOW_X = 21;
const WARM = 0xffc27a;
const COOL = 0xdcefff;

export interface Decor {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildRoomDecor(c: Ctx): Decor {
  ceiling(c);
  zoneSigns(c);
  introPanel(c);
  timelineWall(c);
  mipoPanel(c);
  nowGate(c);
  const quiz = quizStation(c);
  return {
    stations: 3,
    update(dt: number): void {
      quiz.rotation.y += dt * 0.25;
    }
  };
}

/** 천장 트러스 + 높은 천장 등. 크레인 구역(x 6~21) 위는 트러스를 비운다(큰 크레인 모형 자리) */
function ceiling(c: Ctx): void {
  const truss = c.P.get('sh:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('sh:lampWarm', () => emissive(WARM, 3.2));
  const lampCool = c.P.get('sh:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.35;
  const yBot = H - 1.05;
  const z0 = -D / 2 + 0.3;
  const z1 = D / 2 - 0.3;
  const xs: number[] = [];
  for (let x = -30; x <= 30; x += 6) if (x < 6 || x > NOW_X) xs.push(x);
  for (const x of xs) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, z1 - z0), truss);
      b.position.set(x, y, 0);
      c.statics.add(b);
    }
    for (let z = z0 + 0.7; z < z1 - 0.3; z += 1.4) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.4) % 2 ? 1 : -1) * 0.62;
      c.statics.add(dg);
    }
    // 매단 등(그때: 따뜻한 갓등 / 지금: 차가운 판등)
    const now = x > NOW_X;
    for (let z = -12; z <= 12; z += 8) {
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
  // 크레인 구역 위: 천장에 붙은 작은 따뜻한 등만
  for (let x = 9; x <= 18; x += 6)
    for (let z = -12; z <= 12; z += 8) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 18), lampWarm);
      l.position.set(x, H - 0.05, z);
      c.statics.add(l);
    }
  // 실제 빛: 그때 구역 따뜻한 점광, 지금 구역 차가운 점광(넓게 은은히)
  // (빛 수가 많으면 모든 재질의 셰이더가 무거워진다 — 구역마다 하나씩만)
  const warm = new THREE.PointLight(WARM, c.bright ? 140 : 280, 0, 1.3);
  warm.position.set(-14, H - 2.2, 0);
  const cool = new THREE.PointLight(COOL, c.bright ? 200 : 420, 0, 1.4);
  cool.position.set(27, H - 2.2, 0);
  c.kit.root.add(warm, cool);
}

/** 구역 표지(천장에 매단 판, 남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const xs = [-27.5, -17, -8.5, 0.5];
  const cable = c.P.get('sh:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  // 네 표지를 한 장 그림(줄마다 하나)에 그려 한 메시로 — 그리기 호출 1
  const n = TEXT.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    TEXT.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#12161d';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(RUST);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = css(0xffb070);
      g.font = `800 56px ${FONT}`;
      g.textBaseline = 'top';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#ffffff';
      g.font = `900 88px ${FONT}`;
      g.fillText(z.t, 64, y0 + 112);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  TEXT.zones.forEach((_z, i) => {
    const geo = new THREE.PlaneGeometry(5, 1.25);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.translate(xs[i]!, 8.2, 6.5);
    geos.push(geo);
  });
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
  geos.forEach((g) => g.dispose());
  c.kit.root.add(signs);
  TEXT.zones.forEach((_z, i) => {
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.06, 1.31, 0.04), c.M.frame);
    back.position.set(xs[i]!, 8.2, 6.5 - 0.03);
    c.statics.add(back);
    for (const dx of [-2.2, 2.2]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - 1.05 - 8.85, 4), cable);
      w.position.set(xs[i]! + dx, (H - 1.05 + 8.85) / 2, 6.47);
      c.statics.add(w);
    }
  });
}

function introPanel(c: Ctx): void {
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: RUST, pos: [-W / 2 + 0.06, -9.5], rotY: Math.PI / 2, width: 4.4, ratio: 0.5, y: 2.6 });
}

/** 연표 벽 그림 */
function timelineTexture(): THREE.CanvasTexture {
  const Wp = 4096;
  const Hp = 900;
  return canvasTex(Wp, Hp, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, Hp);
    bg.addColorStop(0, '#16120e');
    bg.addColorStop(1, '#0b0a09');
    g.fillStyle = bg;
    g.fillRect(0, 0, Wp, Hp);
    // 오른쪽 「지금」 칸 바탕(차가운 색)
    const ev = TEXT.timeline.events;
    const xa = 820;
    const xb = Wp - 150;
    const nowStart = ev.findIndex((e) => e.now);
    const xOf = (i: number): number => xa + (i / (ev.length - 1)) * (xb - xa);
    const xd = (xOf(nowStart - 1) + xOf(nowStart)) / 2;
    const cool = g.createLinearGradient(xd, 0, Wp, 0);
    cool.addColorStop(0, '#0e1724');
    cool.addColorStop(1, '#132034');
    g.fillStyle = cool;
    g.fillRect(xd, 0, Wp - xd, Hp);
    g.strokeStyle = css(RUST) + 'cc';
    g.lineWidth = 6;
    g.strokeRect(3, 3, Wp - 6, Hp - 6);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = css(0xffb070);
    g.font = `800 40px ${FONT}`;
    g.fillText(TEXT.timeline.kicker, 70, 60);
    g.fillStyle = '#ffffff';
    g.font = `900 80px ${FONT}`;
    for (const [k, l] of wrapText(g, TEXT.timeline.wallTitle, 560).entries()) g.fillText(l, 70, 112 + k * 92);
    g.fillStyle = '#b8a894';
    g.font = `500 30px ${FONT}`;
    for (const [k, l] of wrapText(g, TEXT.timeline.asOf, 500).entries()) g.fillText(l, 70, 330 + k * 40);
    // 2001 나눔 선
    g.strokeStyle = '#dcefff';
    g.setLineDash([18, 14]);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(xd, 120);
    g.lineTo(xd, Hp - 40);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#dcefff';
    g.font = `700 28px ${FONT}`;
    g.textAlign = 'center';
    const dl = wrapText(g, TEXT.timeline.divider, 300);
    dl.forEach((l, k) => g.fillText(l, xd, 44 + k * 34));
    // 줄
    const ly = 450;
    const grad = g.createLinearGradient(xa, 0, xb, 0);
    grad.addColorStop(0, css(RUST));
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
      g.arc(x, ly, 15, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, up ? ly - 26 : ly + 26);
      g.lineTo(x, up ? ly - 66 : ly + 66);
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillStyle = col;
      g.font = `900 44px ${FONT}`;
      const yy = up ? ly - 128 : ly + 78;
      g.fillText(e.y, x, yy);
      g.fillStyle = '#ece4d8';
      g.font = `700 30px ${FONT}`;
      const lines = wrapText(g, e.t, 255);
      lines.forEach((l, k) => g.fillText(l, x, up ? ly - 176 - (lines.length - 1 - k) * 38 : ly + 132 + k * 38));
      if (e.n) {
        g.fillStyle = '#a99a88';
        g.font = `500 24px ${FONT}`;
        const nl = wrapText(g, e.n, 250);
        nl.forEach((l, k) => g.fillText(l, x, up ? ly - 176 - lines.length * 38 - (nl.length - k) * 30 + 4 : ly + 132 + lines.length * 38 + k * 30));
      }
    });
  });
}

function timelineWall(c: Ctx): void {
  const x0 = -31.2;
  const x1 = -9.6;
  const len = x1 - x0;
  const h = (len * 900) / 4096;
  const tex = timelineTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  // 그림 면은 뒤판(벽 + 0.055 m)보다 2 cm 앞에
  m.position.set((x0 + x1) / 2, 1.3 + h / 2, -D / 2 + 0.075);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(len + 0.14, h + 0.14, 0.05), c.M.frame);
  back.position.set((x0 + x1) / 2, 1.3 + h / 2, -D / 2 + 0.03);
  c.statics.add(back);
  const kx = -20.4;
  const kz = -13.6;
  lectern(c, kx, kz);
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
    view: { pos: [-20.4, 3.4, -4.5], target: [-20.4, 3.3, -16] }
  });
  light(c, [-20.4, H - 1.4, -6], [-20.4, 3.2, -D / 2], { intensity: 300, angle: 0.62, lens: 'warm', color: 0xfff0dc });
}

/** 안내대(기울어진 윗판) */
function lectern(c: Ctx, x: number, z: number, yaw = 0): void {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), c.M.plinth);
  post.position.y = 0.475;
  g.add(post);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), c.M.plinthTop);
  top.position.set(0, 1.0, 0.02);
  top.rotation.x = -0.35;
  g.add(top);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.02), c.M.glowRust);
  strip.position.set(0, 1.03, 0.235);
  strip.rotation.x = -0.35;
  g.add(strip);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
  c.kit.collider.addCircle(x, z, 0.4);
}

/** 울산 조선소와 현대미포조선 — 남쪽 벽 패널 + 안내대 */
function mipoPanel(c: Ctx): void {
  const T = TEXT.mipo;
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: RUST,
    pos: [-25.5, D / 2 - 0.06],
    rotY: Math.PI,
    width: 4.2,
    ratio: 0.56,
    y: 2.5,
    drawAt: 'right',
    draw: (g, x, y, w, h) => {
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      const l1 = y + h * 0.24;
      const l2 = y + h * 0.62;
      const xm = x + w * 0.78;
      // 두 갈래 선: 위 = 울산 조선소, 아래 = 현대미포조선 → 2025 에 합쳐짐
      g.lineCap = 'round';
      g.lineWidth = 12;
      g.strokeStyle = '#5fa8e8';
      g.beginPath();
      g.moveTo(x + 10, l1);
      g.lineTo(x + w - 10, l1);
      g.stroke();
      g.strokeStyle = '#e08a5a';
      g.beginPath();
      g.moveTo(x + w * 0.22, l2);
      g.lineTo(xm - 40, l2);
      g.quadraticCurveTo(xm, l2, xm + 10, l1 + 8);
      g.stroke();
      g.fillStyle = '#ffffff';
      for (const [px, py] of [
        [x + 10, l1],
        [x + w * 0.22, l2],
        [xm + 10, l1]
      ] as const) {
        g.beginPath();
        g.arc(px, py, 12, 0, Math.PI * 2);
        g.fill();
      }
      g.font = `800 26px ${FONT}`;
      g.fillStyle = '#cfe4ff';
      g.fillText(T.lane1, x + 6, l1 - 44);
      g.font = `500 22px ${FONT}`;
      g.fillStyle = '#9fb6cc';
      g.fillText(T.lane1b, x + 6, l1 + 38);
      g.font = `800 26px ${FONT}`;
      g.fillStyle = '#ffd0b4';
      g.fillText(T.lane2, x + w * 0.22 - 6, l2 + 40);
      g.font = `500 22px ${FONT}`;
      g.fillStyle = '#d0a890';
      g.fillText(T.lane2b, x + w * 0.22 - 6, l2 + 74);
      g.textAlign = 'right';
      g.font = `800 22px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(T.merge, x + w - 4, l1 - 34);
    }
  });
  const kx = -25.5;
  const kz = 13.9;
  lectern(c, kx, kz, Math.PI);
  c.kit.station({ id: 'mipo-vs-ulsan', title: T.title, pos: [kx, kz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.7, desc: T.desc, view: { pos: [-25.5, 2.6, 9.6], target: [-25.5, 2.5, 16] } });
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
  // 띠 글자는 서쪽에서 걸어오는 사람이 읽게(글자 위쪽 = +x)
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.25 : 0.7, roughness: 0.5 }));
  band.rotation.x = -Math.PI / 2;
  band.rotation.z = Math.PI;
  band.position.set(NOW_X, 0.02, 0);
  band.receiveShadow = true;
  c.kit.root.add(band);
  // 입구 패널: 문턱 띠가 남쪽 벽과 만나는 곳의 벽에 붙인다(바닥에 세우면 크레인 조종 전시대와 「지금」 구역을 가린다).
  // 남쪽 길(크레인 모형과 남쪽 벽 사이)로 동쪽에 걸어가는 사람의 오른쪽 눈높이.
  c.kit.panel({ title: T.title, kicker: T.kicker, body: T.body, color: 0x8fc4ff, pos: [NOW_X, D / 2 - 0.06], rotY: Math.PI, width: 3.2, ratio: 0.52, y: 2.3 });
}

/** 퀴즈 전시대: 1/300 유조선 모형이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const qx = -6;
  const qz = 10.6;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  const tk = buildTanker({ L: 1.15, lite: true, key: c.P });
  tk.group.position.set(-1.15 / 2, 0, 0);
  mergeStatic(tk.body);
  const spin = new THREE.Group();
  spin.add(tk.group);
  // 받침대 위 짧은 받침목 두 개(배가 공중에 뜨지 않게)
  const bl = c.P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  for (const x of [-0.3, 0.3]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), bl);
    b.position.set(x, 0.02, 0);
    spin.add(b);
  }
  tk.group.position.y = 0.04;
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.5, bubbleY: 1.9, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.4, qz + 2], [qx, 1, qz], { intensity: 200, angle: 0.2, lens: 'warm' });
  return spin;
}

