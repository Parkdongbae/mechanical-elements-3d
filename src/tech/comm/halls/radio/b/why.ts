// radio-wt-why 무선 전신 ① 왜, 누가(기둥 묶음 1/4 — 여섯 물음 「왜」「누가·언제」 + 체험 「소식이 닿을까?」).
// 받침 위 작은 장면: 왼쪽 땅(전신주와 전신선 → 바닷가 전신국, 전신선은 해안 끝에서 끊김), 오른쪽 바다 위 배 한 척(돛대 둘 사이 안테나 선).
// 배를 손잡이로 항구 쪽 ↔ 먼 바다 쪽으로 옮기고 「선으로 소식 받기」「무선으로 소식 받기」를 눌러 본다.
//   선: 소식(점)이 전신선을 따라가다가 해안 끝에서 멈춤 — 항구에 닿아 있을 때만 배까지 이어짐. 까닭: 선은 땅 위에 깔려 있어서 바다 위 배에는 닿지 않아요.
//   무선: 전신국 안테나에서 물결 고리가 퍼지고 배 안테나가 켜지며 소식이 옴(실제 닿는 거리는 다음 전시대 — 여기서는 거리 판정 없음).
// 보통: 배가 스스로 오가며 움직이고, 어디서든 소식을 받아 보기. 자세히 보기 카드 여섯(발명자 다툼 — 판정하지 않음).

import * as THREE from 'three';
import {
  packGroup,
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  subHead,
  light,
  woodPlinth,
  rod,
  sideView,
  tagSheet,
  canvasTex,
  testHook,
  hangPhoto,
  panelPhotos,
  WaveRings,
  beep,
  B_COLOR,
  WAVE,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { css } from '../../../../../musk/kit/text';
import type { ExpPanel } from '../../../../../musk/kit/ui';

const S = TEXT.wtWhy;
const SLOT = SLOTS['radio-wt-why']!;
const TOP = 0.72;
const SHORE = -0.15; // 해안선 x(받침 자기 좌표)
const HARBOR = 0.25; // 배가 이보다 서쪽이면 항구에 닿아 있음
const SHIP_MIN = 0.12;
const SHIP_MAX = 1.45;

export function buildWhy(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.75, 0.7, TOP, SLOT.yaw);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };

  // ── 땅(서쪽)과 바다(동쪽) ──
  const land = c.P.get('rd:land', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fae6a : 0x4c6a3a, roughness: 0.9 }));
  const sand = c.P.get('rd:sand', () => new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.95 }));
  add(new THREE.BoxGeometry(SHORE + 1.7, 0.06, 1.3), land, (-1.7 + SHORE) / 2, TOP + 0.03, 0);
  add(new THREE.BoxGeometry(0.16, 0.04, 1.3), sand, SHORE + 0.06, TOP + 0.02, 0);
  const seaTex = canvasTex(512, 256, (g) => {
    g.fillStyle = c.bright ? '#5a96a6' : '#1d4450';
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 3;
    for (let y = 16; y < 256; y += 28)
      for (let x = (y / 28) % 2 ? 0 : 30; x < 512; x += 70) {
        g.beginPath();
        g.arc(x, y, 14, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1.7 - SHORE - 0.12, 1.3), new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.3, metalness: 0.1 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set((SHORE + 0.12 + 1.7) / 2, TOP + 0.025, 0);
  st.add(sea);
  // 부두(항구)
  add(new THREE.BoxGeometry(0.34, 0.03, 0.12), c.M.wood, SHORE + 0.27, TOP + 0.06, 0.32);

  // ── 전신주와 전신선(땅 위에서만), 해안 끝에서 끊김 ──
  const poles = [-1.55, -1.15, -0.75, -0.38];
  for (const x of poles) {
    add(new THREE.CylinderGeometry(0.008, 0.01, 0.3, 6), c.M.wood, x, TOP + 0.21, 0.2);
    add(new THREE.BoxGeometry(0.08, 0.008, 0.01), c.M.wood, x, TOP + 0.34, 0.2);
  }
  const wirePts = [new THREE.Vector3(-1.65, TOP + 0.335, 0.2), ...poles.map((x) => new THREE.Vector3(x, TOP + 0.335, 0.2)), new THREE.Vector3(SHORE + 0.05, TOP + 0.18, 0.2)];
  for (let i = 0; i < wirePts.length - 1; i++) st.add(rod(wirePts[i]!.toArray() as [number, number, number], wirePts[i + 1]!.toArray() as [number, number, number], 0.0025, c.M.cord, 4));
  // 끊긴 끝 표시(빨간 고리)
  const cutMat = c.P.get('rd:cut', () => new THREE.MeshBasicMaterial({ color: BAD_COLOR }));
  const cut = add(new THREE.TorusGeometry(0.03, 0.006, 6, 18), cutMat, SHORE + 0.05, TOP + 0.18, 0.2, G);
  cut.visible = false;

  // ── 바닷가 전신국(나무 집 + 지붕 + 안테나 기둥) ──
  add(new THREE.BoxGeometry(0.26, 0.18, 0.2), c.M.woodSea, SHORE - 0.25, TOP + 0.15, -0.25);
  const roof = add(new THREE.ConeGeometry(0.2, 0.1, 4), c.M.rust, SHORE - 0.25, TOP + 0.29, -0.25);
  roof.rotation.y = Math.PI / 4;
  const mastTop = new THREE.Vector3(SHORE - 0.12, TOP + 0.72, -0.25);
  add(new THREE.CylinderGeometry(0.006, 0.01, 0.66, 6), c.M.rust, mastTop.x, TOP + 0.39, mastTop.z);
  st.add(rod([SHORE - 0.25, TOP + 0.24, -0.25], [mastTop.x, mastTop.y, mastTop.z], 0.0025, c.M.cord, 4));

  // ── 배(선체 + 갑판집 + 돛대 둘 + 안테나 선) ──
  const ship = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.1), c.P.get('rd:hull', () => new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5 })));
  hull.position.y = 0.03;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), hull.material);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(0.22, 0.03, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.07), c.P.get('rd:deckhouse', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.6 })));
  deck.position.set(-0.02, 0.085, 0);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 10), c.P.get('rd:funnel', () => new THREE.MeshStandardMaterial({ color: 0xb8502e, roughness: 0.5 })));
  funnel.position.set(0, 0.14, 0);
  ship.add(hull, bow, deck, funnel);
  for (const x of [-0.13, 0.13]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.3, 5), c.M.wood);
    mast.position.set(x, 0.2, 0);
    ship.add(mast);
  }
  ship.add(rod([-0.13, 0.34, 0], [0.13, 0.34, 0], 0.002, c.M.cord, 4));
  const shipAnt = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), c.M.glowB);
  shipAnt.position.set(0, 0.34, 0);
  shipAnt.visible = false;
  ship.add(shipAnt);
  ship.position.set(1.0, TOP + 0.03, 0.15);
  G.add(ship);
  packGroup(ship, [shipAnt]);

  // ── 소식 점(선을 따라 가는 빛 점) · 무선 물결 ──
  const msgDot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), c.M.current);
  msgDot.visible = false;
  G.add(msgDot);
  const rings = new WaveRings(WAVE, 8, 0.03);
  rings.reach = 2.0;
  rings.speed = 1.8;
  rings.every = 0.3;
  rings.mesh.position.copy(mastTop);
  G.add(rings.mesh);

  const tagMesh = tagSheet(
    [
      { text: S.tags.line, pos: [-1.0, TOP + 0.46, 0.2], color: B_COLOR },
      { text: S.tags.office, pos: [SHORE - 0.32, TOP + 0.42, -0.08], color: B_COLOR },
      { text: S.tags.antenna, pos: [mastTop.x + 0.18, mastTop.y + 0.06, mastTop.z], color: B_COLOR }
    ],
    0.06
  );
  G.add(tagMesh);
  const shipTag = tagSheet([{ text: S.tags.ship, pos: [0, 0.45, 0], color: B_COLOR }], 0.06);
  ship.add(shipTag);
  light(c, [X, ROOM_H - 0.4, Z + 3.0], [X, 1.0, Z], { intensity: 170, angle: 0.42 });
  hangPhoto(c, S.id, [X - 2.2, 1.7, -12.85], 0, 0.8);

  // ── 상태 ──
  let level: 0 | 1 = 0;
  let shipX = 1.0;
  let t = 0;
  let mode: 'none' | 'line' | 'air' = 'none';
  let modeT = 0;
  let status: Status | null = null;
  let shipSlider: { set(v: number): void } | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let lastMsg = '';
  let gotLine = false;
  let gotAirFar = false;
  const demo = new Demo();
  let demoShip: number | null = null;
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const docked = (): boolean => shipX < HARBOR;
  const lineLen = (() => {
    let L = 0;
    for (let i = 0; i < wirePts.length - 1; i++) L += wirePts[i]!.distanceTo(wirePts[i + 1]!);
    return L;
  })();
  const onLine = (u: number, out: THREE.Vector3): void => {
    let d = u * lineLen;
    for (let i = 0; i < wirePts.length - 1; i++) {
      const a = wirePts[i]!;
      const b = wirePts[i + 1]!;
      const l = a.distanceTo(b);
      if (d <= l) {
        out.copy(a).lerp(b, d / l);
        return;
      }
      d -= l;
    }
    out.copy(wirePts[wirePts.length - 1]!);
  };
  const sendLine = (): void => {
    mode = 'line';
    modeT = 0;
    cut.visible = false;
    beep(620, 0.08, 0.08);
  };
  const sendAir = (): void => {
    mode = 'air';
    modeT = 0;
    rings.emitting = true;
    beep(880, 0.08, 0.08);
  };
  const applyLevel = (l: 0 | 1): void => {
    level = l;
    levelSeg?.set(l);
    gotLine = false;
    gotAirFar = false;
    say(l === 0 ? S.taskEasy : S.taskNormal);
  };

  const step = (dt: number): void => {
    t += dt;
    if (demoShip !== null) {
      shipX += Math.sign(demoShip - shipX) * Math.min(Math.abs(demoShip - shipX), dt * 0.35);
      shipSlider?.set(Math.round(shipX * 100));
      if (Math.abs(demoShip - shipX) < 0.005) demoShip = null;
    } else if (level === 1 && status) {
      shipX = (SHIP_MIN + SHIP_MAX) / 2 + ((SHIP_MAX - SHIP_MIN) / 2) * Math.sin(t * 0.25);
      shipSlider?.set(Math.round(shipX * 100));
    }
    ship.position.x = shipX;
    ship.position.y = TOP + 0.03 + Math.sin(t * 2.1) * 0.006;
    ship.rotation.x = Math.sin(t * 1.7) * 0.06;
    ship.rotation.z = Math.sin(t * 1.3 + 1) * 0.03;
    // 소식 보내기
    if (mode === 'line') {
      modeT += dt;
      const u = Math.min(1, modeT / 1.6);
      const p = new THREE.Vector3();
      onLine(u, p);
      if (u >= 1 && docked()) {
        // 항구에 닿은 배까지(부두를 거쳐) 이어짐
        const v = Math.min(1, (modeT - 1.6) / 0.5);
        p.lerp(new THREE.Vector3(shipX, TOP + 0.12, 0.15), v);
        if (v >= 1 && modeT < 2.2) {
          shipAnt.visible = true;
          say(S.lineOk, 'ok');
          gotLine = true;
        }
      } else if (u >= 1) {
        cut.visible = true;
        if (modeT > 1.7) say(S.lineNo + ' ' + S.lineBad, 'bad');
      }
      msgDot.position.copy(p);
      msgDot.visible = modeT < 2.8;
      if (modeT > 3.0) {
        mode = 'none';
        shipAnt.visible = false;
        msgDot.visible = false;
      }
    } else if (mode === 'air') {
      modeT += dt;
      const dist = Math.hypot(shipX - mastTop.x, 0.15 - mastTop.z);
      const arrive = 0.25 + dist / rings.speed;
      if (modeT > arrive && modeT < arrive + 1.4) {
        shipAnt.visible = Math.floor(modeT * 8) % 2 === 0 || modeT > arrive + 0.6;
        if (!docked()) {
          gotAirFar = true;
          say(S.ok, 'ok');
        } else say(S.airOk, 'ok');
      }
      if (modeT > 1.2) rings.emitting = false;
      if (modeT > arrive + 1.6) {
        mode = 'none';
        shipAnt.visible = false;
      }
    }
    rings.update(dt);
  };

  // 자세히 보기 카드
  const peopleBox = (p: ExpPanel): void => {
    subHead(p, S.peopleHead);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px' });
    const out = document.createElement('p');
    out.className = 'mk-exp-text';
    Object.assign(out.style, { margin: '6px 0', padding: '8px 12px', borderRadius: '10px', background: `${css(B_COLOR)}22`, borderLeft: `5px solid ${css(B_COLOR)}`, display: 'none' });
    for (const pp of S.people) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = pp.name;
      b.addEventListener('click', () => {
        out.style.display = '';
        out.textContent = pp.text;
        row.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
      });
      row.appendChild(b);
    }
    p.body.append(row, out);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.lineEnd],
    six: S.six,
    sixStart: 'why',
    notes: ['simple', 'size'],
    more: S.more,
    view: sideView(X, 0.9, Z, SLOT.yaw, 3.9, 1.5, 0.12),
    viewPhone: { pos: [X, 2.5, Z + 5.6], target: [X, 0.85, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      levelSeg = levelChoice(p, (l) => applyLevel(l), level);
      shipSlider = p.slider({ label: S.ship, min: SHIP_MIN * 100, max: SHIP_MAX * 100, value: Math.round(shipX * 100), format: () => (docked() ? S.shipEnds[0] : S.shipEnds[1]), ends: S.shipEnds, onInput: (v) => (demo.stop(), (demoShip = null), (shipX = v / 100)) });
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      row.append(
        p.button(S.byLine, () => (demo.stop(), sendLine())),
        p.button(S.byAir, () => (demo.stop(), sendAir()), true)
      );
      p.body.appendChild(row);
      p.button(TEXT.ui.demo, () => {
        applyLevel(0);
        shipX = 0.15;
        shipSlider?.set(15);
        say(S.demoNote);
        demo.start([
          { at: 0.3, run: () => sendLine() },
          { at: 3.4, run: () => (demoShip = 1.3) },
          { at: 7.4, run: () => sendLine() },
          { at: 10.6, run: () => sendAir() },
          { at: 14.0, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      peopleBox(p);
      panelPhotos(p, S.id);
      applyLevel(level);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      demoShip = null;
      status = null;
      shipSlider = null;
      levelSeg = null;
      lastMsg = '';
      mode = 'none';
      msgDot.visible = false;
      cut.visible = false;
      shipAnt.visible = false;
      rings.emitting = false;
      level = 0;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.4], exp, reach: 2.8, bubbleY: 2.0 });
  testHook(S.id, {
    lineNear: () => ((shipX = 0.15), shipSlider?.set(15), sendLine()),
    lineFar: () => ((shipX = 1.3), shipSlider?.set(130), sendLine()),
    airFar: () => ((shipX = 1.3), shipSlider?.set(130), sendAir())
  });
  void gotAirFar;
  void gotLine;
  return {
    stations: 1,
    update(dt) {
      step(dt);
    }
  };
}
