// 스페이스X 관 — 네모 방 56×34×12(격납고: 높은 천장, 천장 트러스, 아래에서 올려 비추는 조명).
// 구역: 로켓 정원·기술실·연표 벽·화성 계획·퀴즈(주인, x −27…8) / 비행 기록실(flights/, x 10…27) / 귀환·착륙 체험(landing/, [−2, −14]).

import * as THREE from 'three';
import type { Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { TEXT } from './data';
import { buildFlights } from './flights';
import { buildLanding } from './landing';
import { buildGarden } from './garden';
import { buildTech } from './tech';
import { makeCtx, plinth, light, bakeInstances, type Ctx, type Zone } from './tech/common';
import { mergeStatic } from '../../kit/merge';
import { backdropTexture } from '../../kit/env';
import { buildRocket } from './rockets';
import { FONT, css, wrapText } from '../../kit/text';

const COLOR = 0x3f6fd8;
const W = 56;
const D = 34;
const H = 12;

/** 천장 트러스(주인 구역 위) + 높은 천장 등 */
function hangarCeiling(c: Ctx): void {
  const truss = c.P.get('sx:truss', () => new THREE.MeshStandardMaterial({ color: 0x252a32, metalness: 0.7, roughness: 0.5 }));
  const lamp = c.M.glowWhite;
  const x0 = -27.7;
  const x1 = 8.6;
  const y = H - 0.75;
  for (const z of [-12, -3, 6, 14]) {
    for (const dy of [0, -0.6]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.12, 0.16), truss);
      b.position.set((x0 + x1) / 2, y + dy, z);
      c.statics.add(b);
    }
    // 위아래 현 사이 사선
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.06), truss);
      d.position.set(x, y - 0.3, z);
      d.rotation.z = (Math.round((x - x0) / 1.2) % 2 ? 1 : -1) * 0.78;
      c.statics.add(d);
    }
    // 높은 천장 등(트러스 아래 둥근 빛)
    for (let x = x0 + 3; x < x1; x += 6) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20), lamp);
      l.position.set(x, y - 0.68, z);
      c.statics.add(l);
    }
  }
  for (const x of [-22, -10, 2]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, D - 0.4), truss);
    b.position.set(x, y + 0.06, 0);
    c.statics.add(b);
  }
}

/** 북쪽 벽 화성 벽화(배경 그림 가운데 띠) */
function marsMural(c: Ctx): void {
  const x0 = -26.8;
  const x1 = -7.2;
  const w = x1 - x0;
  const h = 8.6;
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // 그림의 가로 0.22~0.72, 세로 0.3~0.8(수평선이 벽화 아래쪽 40% 자리)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.22 + uv.getX(i) * 0.5, 0.3 + uv.getY(i) * 0.5);
  const mat = new THREE.MeshBasicMaterial({ map: backdropTexture('mars'), fog: false });
  mat.color.setScalar(0.62);
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x0 + x1) / 2, 1.3 + h / 2, -D / 2 + 0.06);
  m.userData.noAO = true;
  c.kit.root.add(m);
  // 위아래 빛 띠
  for (const y of [1.3, 1.3 + h]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.05, 0.05), c.M.glow);
    s.position.set((x0 + x1) / 2, y, -D / 2 + 0.1);
    c.statics.add(s);
  }
}

/** 연표 벽 그림(2002 → 2026) */
function timelineTexture(): THREE.CanvasTexture {
  const Wp = 4096;
  const Hp = 760;
  const cv = document.createElement('canvas');
  cv.width = Wp;
  cv.height = Hp;
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, Hp);
  bg.addColorStop(0, '#0d121b');
  bg.addColorStop(1, '#06080d');
  g.fillStyle = bg;
  g.fillRect(0, 0, Wp, Hp);
  const col = css(COLOR);
  g.strokeStyle = col + 'aa';
  g.lineWidth = 6;
  g.strokeRect(3, 3, Wp - 6, Hp - 6);
  // 제목
  g.textBaseline = 'top';
  g.fillStyle = col;
  g.font = `800 40px ${FONT}`;
  g.fillText(TEXT.timeline.kicker, 70, 60);
  g.fillStyle = '#ffffff';
  g.font = `900 84px ${FONT}`;
  g.fillText(TEXT.timeline.wallTitle, 70, 110);
  g.fillStyle = '#9fb0c8';
  g.font = `500 34px ${FONT}`;
  g.fillText(TEXT.asOf, 70, 214);
  // 줄
  const ev = TEXT.timeline.events;
  const xa = 620;
  const xb = Wp - 140;
  const ly = 400;
  const grad = g.createLinearGradient(xa, 0, xb, 0);
  grad.addColorStop(0, '#3f6fd8');
  grad.addColorStop(1, '#eaf1ff');
  g.fillStyle = grad;
  g.fillRect(xa - 40, ly - 5, xb - xa + 80, 10);
  ev.forEach((e, i) => {
    const x = xa + (i / (ev.length - 1)) * (xb - xa);
    const up = i % 2 === 0;
    const star = e.y.startsWith('2015') || e.y.startsWith('2024') || e.y.startsWith('2026.11');
    g.fillStyle = star ? '#ffd27a' : '#ffffff';
    g.shadowColor = star ? '#ffb347' : col;
    g.shadowBlur = 24;
    g.beginPath();
    g.arc(x, ly, star ? 20 : 14, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, up ? ly - 26 : ly + 26);
    g.lineTo(x, up ? ly - 70 : ly + 70);
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = star ? '#ffd27a' : '#ffffff';
    g.font = `900 50px ${FONT}`;
    const yy = up ? ly - 140 : ly + 82;
    g.fillText(e.y, x, yy);
    g.fillStyle = '#d6e2f5';
    g.font = `700 34px ${FONT}`;
    const lines = wrapText(g, e.t, 460);
    lines.forEach((l, k) => g.fillText(l, x, up ? ly - 196 - (lines.length - 1 - k) * 42 : ly + 146 + k * 42));
    if (e.n) {
      g.fillStyle = '#8fa2bd';
      g.font = `500 26px ${FONT}`;
      const nl = wrapText(g, e.n, 440);
      nl.forEach((l, k) => g.fillText(l, x, up ? ly - 196 - lines.length * 42 - (nl.length - k) * 32 + 6 : ly + 146 + lines.length * 42 + k * 32));
    }
    g.textAlign = 'left';
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function timelineWall(c: Ctx): void {
  const z0 = -8.4;
  const z1 = 9.6;
  const len = z1 - z0;
  const h = (len * 760) / 4096;
  const tex = timelineTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.35 }));
  m.rotation.y = Math.PI / 2;
  m.position.set(-W / 2 + 0.06, 1.25 + h / 2, (z0 + z1) / 2);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, h + 0.14, len + 0.14), c.M.frame);
  back.position.set(-W / 2 + 0.03, 1.25 + h / 2, (z0 + z1) / 2);
  c.statics.add(back);
  // 받침 안내대
  const kx = -25.2;
  const kz = 0.6;
  plinth(c, kx, kz, 0.55, 0.9);
  c.kit.station({
    id: 'timeline-wall',
    title: TEXT.timeline.title,
    pos: [kx, kz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: 1.6,
    desc: TEXT.timeline.desc,
    view: { pos: [-17.5, 3.0, 0.6], target: [-28, 2.9, 0.6] }
  });
  light(c, [-21, H - 0.4, 0.6], [-W / 2, 2.9, 0.6], { intensity: 600, angle: 0.7, color: 0xdfe9ff });
}

export default function createHall(): Hall {
  let zones: Zone[] = [];
  return {
    id: 'spacex',
    name: TEXT.title,
    color: COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: COLOR,
        color2: 0xeaf1ff,
        pillarEvery: 6,
        reflect: 0.5,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역
      const mine: Zone[] = [buildGarden(c), buildTech(c)];
      hangarCeiling(c);
      marsMural(c);
      timelineWall(c);
      kit.panel({ title: TEXT.mars.title, kicker: TEXT.mars.kicker, body: TEXT.mars.body, color: 0xe0703a, pos: [-W / 2 + 0.06, -12.6], rotY: Math.PI / 2, width: 3.4, ratio: 0.66, y: 2.4 });
      kit.panel({ title: TEXT.hangar.title, kicker: TEXT.hangar.kicker, body: TEXT.hangar.body, color: COLOR, pos: [-8.5, D / 2 - 0.06], rotY: Math.PI, width: 3.2, ratio: 0.6, y: 2.4 });
      // 퀴즈(출구 가까이)
      const qx = -6;
      const qz = 11.5;
      plinth(c, qx, qz, 0.8, 0.6);
      // 퀴즈 전시대 위: 1/60 스타십 3형(재질 묶어 합침)
      const qm = buildRocket('starship3', 1 / 60);
      bakeInstances(qm.group);
      c.P.canon(qm.group, { 'rk:steelDark': 'rk:steel', 'rk:black': 'rk:engine', 'rk:ring': 'rk:steel' });
      const qObj = new THREE.Group();
      qObj.add(qm.group);
      mergeStatic(qm.group);
      qObj.position.y = 0.6;
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [qx, qz], object: qObj, pedestal: 'none', collide: 0, spot: false, reach: 2.6, quiz: TEXT.quiz.items });
      light(c, [qx + 1, H - 0.4, qz + 2], [qx, 1, qz], { intensity: 300, angle: 0.2 });
      mergeStatic(c.statics);
      const myStations = mine.reduce((s, z) => s + z.stations, 0) + 2;
      // 다른 작업자 구역
      zones = [...mine, buildFlights(kit), buildLanding(kit)];
      kit.root.userData.ownerStations = myStations;
      if (import.meta.env.DEV) (window as unknown as { __sxkit?: HallKit }).__sxkit = kit;
      kit.spawn(0, 14.5, Math.PI);
    },
    update(dt, t) {
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      if (import.meta.env.DEV) delete (window as unknown as { __sxkit?: HallKit }).__sxkit;
    }
  };
}
