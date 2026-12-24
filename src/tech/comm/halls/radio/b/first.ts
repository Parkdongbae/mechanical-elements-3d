// radio-wt-first 무선 전신 ③ 바다를 건너다(기둥 묶음 3/4 — 여섯 물음 「어디에 처음 썼나」 + 견줌 「얼마나 먼 길이었나」).
// 받침 위 대서양 지도판(서쪽 = 캐나다 뉴펀들랜드 세인트존스, 동쪽 = 영국 폴듀 — 해안선은 단순하게 그림)과 두 장면:
//   폴듀 송신소(탑 두 개 사이에 구리선 50가닥 — 모형은 몇 가닥으로 줄여 그림, V2-088), 세인트존스(연에 매단 약 152 m 안테나 선, V2-089 — 풍선이 실패해 연을 씀).
// 「연 띄우기」 → 연이 올라 안테나 선이 높아짐(안테나는 높을수록 멀리 닿아요 — 앞 전시대 특허의 말). 「도착한 신호」 → 점 세 개가 바다를 건너와 「S」(V2-086).
// 「종이 띠」 → 신호가 너무 약해 띠에 찍히지 않음(수화기를 귀에 대고 들음, V2-090). 「1901년 대서양」「1902년 필라델피아호」 → 거리 막대 둘(약 3,440 km · 약 3,200 km).
// 보통: 「이 성공이 믿기 어려웠던 까닭」 고르기(V2-091). 지도·탑 크기는 실제와 달라요.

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
  light,
  woodPlinth,
  rod,
  sideView,
  tagSheet,
  Board,
  creamBack,
  inkCss,
  canvasTex,
  testHook,
  hangPhoto,
  panelPhotos,
  beep,
  ease,
  B_COLOR,
  WAVE,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const S = TEXT.wtFirst;
const SLOT = SLOTS['radio-wt-first']!;
const TOP = 0.74;
const MW = 3.6; // 지도 폭
const MD = 1.3; // 지도 깊이
const SJ = new THREE.Vector3(-1.45, TOP, 0.05); // 세인트존스
const PD = new THREE.Vector3(1.5, TOP, -0.05); // 폴듀

export function buildFirst(c: Ctx, _tags: TagBag): Part {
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
  woodPlinth(c, X, Z, MW / 2 + 0.08, MD / 2 + 0.08, TOP, SLOT.yaw);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };

  // ── 지도판(바다 + 두 해안, 단순하게 그림) ──
  const mapTex = canvasTex(2048, 740, (g) => {
    const w = 2048;
    const h = 740;
    g.fillStyle = c.bright ? '#7fb3c2' : '#1f4a58';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 2;
    for (let x = 0; x < w; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y < h; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    const landC = c.bright ? '#c9b98a' : '#6d6448';
    g.fillStyle = landC;
    // 서쪽 해안(뉴펀들랜드 쪽): 왼쪽 가장자리 땅 + 섬
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(150, 0);
    g.bezierCurveTo(200, 160, 120, 260, 180, 380);
    g.bezierCurveTo(230, 480, 140, 600, 100, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(230, 250);
    g.bezierCurveTo(330, 230, 360, 330, 320, 400);
    g.bezierCurveTo(290, 460, 210, 430, 220, 360);
    g.closePath();
    g.fill();
    // 동쪽(영국 남서쪽 끝): 오른쪽 가장자리 땅
    g.beginPath();
    g.moveTo(w, 0);
    g.lineTo(w - 120, 0);
    g.bezierCurveTo(w - 200, 140, w - 150, 260, w - 250, 390);
    g.bezierCurveTo(w - 300, 440, w - 190, 470, w - 160, 520);
    g.bezierCurveTo(w - 120, 600, w - 140, 680, w - 100, h);
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.fillStyle = c.bright ? '#2a3a40' : '#e6eef0';
    g.font = `900 56px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(S.places.ocean, w / 2, h / 2 + 150);
  });
  const map = new THREE.Mesh(new THREE.PlaneGeometry(MW, MD), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.6 }));
  map.rotation.x = -Math.PI / 2;
  map.position.set(0, TOP + 0.004, 0);
  st.add(map);

  // ── 폴듀 송신소: 탑 둘 + 그 사이 부채꼴 구리선(몇 가닥으로 줄임) + 집 ──
  const towerMat = c.M.wood;
  for (const dz of [-0.28, 0.22]) {
    add(new THREE.CylinderGeometry(0.008, 0.016, 0.9, 6), towerMat, PD.x + 0.12, TOP + 0.45, PD.z + dz);
    for (let i = 1; i <= 4; i++) add(new THREE.BoxGeometry(0.05, 0.006, 0.006), towerMat, PD.x + 0.12, TOP + i * 0.2, PD.z + dz);
  }
  st.add(rod([PD.x + 0.12, TOP + 0.88, PD.z - 0.28], [PD.x + 0.12, TOP + 0.88, PD.z + 0.22], 0.003, c.M.copper, 4));
  for (let i = 0; i < 9; i++) {
    const z = PD.z - 0.26 + (i / 8) * 0.46;
    st.add(rod([PD.x + 0.12, TOP + 0.88, z], [PD.x - 0.02, TOP + 0.1, PD.z - 0.03], 0.0015, c.M.copper, 3));
  }
  add(new THREE.BoxGeometry(0.14, 0.1, 0.1), c.M.woodSea, PD.x - 0.05, TOP + 0.05, PD.z - 0.03);

  // ── 세인트존스: 언덕 위 오두막 + 연(움직임) + 안테나 선(연을 따라 다시 그림) + 수화기 ──
  add(new THREE.SphereGeometry(0.22, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), c.P.get('rd:hill', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fae6a : 0x4c6a3a, roughness: 0.9 })), SJ.x, TOP, SJ.z).scale.y = 0.35;
  add(new THREE.BoxGeometry(0.12, 0.08, 0.09), c.M.woodSea, SJ.x + 0.05, TOP + 0.1, SJ.z);
  const kite = new THREE.Group();
  const kiteShape = new THREE.Shape();
  kiteShape.moveTo(0, 0.09);
  kiteShape.lineTo(0.05, 0);
  kiteShape.lineTo(0, -0.1);
  kiteShape.lineTo(-0.05, 0);
  kiteShape.closePath();
  const kiteMat = c.P.get('rd:kite', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8, side: THREE.DoubleSide }));
  kite.add(new THREE.Mesh(new THREE.ShapeGeometry(kiteShape), kiteMat));
  G.add(kite);
  const kiteLine = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 1, 3), c.M.cord);
  G.add(kiteLine);
  const UP = new THREE.Vector3(0, 1, 0);
  const anchor = new THREE.Vector3(SJ.x + 0.05, TOP + 0.14, SJ.z);
  const phone = add(new THREE.TorusGeometry(0.025, 0.008, 6, 14, Math.PI), c.M.ebonite, SJ.x + 0.2, TOP + 0.06, SJ.z + 0.2);
  phone.rotation.x = -Math.PI / 2;

  // ── 신호 길(폴듀 → 세인트존스 활 모양 선) + 지나가는 점 셋 ──
  const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(PD.x - 0.02, TOP + 0.85, PD.z - 0.03), new THREE.Vector3(0, TOP + 0.85, 0.15), new THREE.Vector3(SJ.x + 0.05, TOP + 0.6, SJ.z));
  const arcTube = new THREE.Mesh(new THREE.TubeGeometry(arc, 60, 0.003, 4, false), c.P.get('rd:arc', () => new THREE.MeshBasicMaterial({ color: WAVE, transparent: true, opacity: 0.45, depthWrite: false })));
  G.add(arcTube);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 12, 8), c.M.wave, 3);
  dots.frustumCulled = false;
  dots.visible = false;
  G.add(dots);
  // 1902년 배(지도 위 작은 배 — 폴듀에서 약 3,200 km 쪽, 지도 비례로)
  const ship = new THREE.Group();
  add(new THREE.BoxGeometry(0.12, 0.025, 0.035), c.P.get('rd:hull', () => new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5 })), 0, 0.0125, 0, ship);
  add(new THREE.BoxGeometry(0.05, 0.02, 0.025), c.P.get('rd:deckhouse', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.6 })), 0, 0.035, 0, ship);
  const shipU = 3200 / 3440;
  ship.position.set(PD.x + (SJ.x - PD.x) * shipU, TOP + 0.006, PD.z + (SJ.z - PD.z) * shipU + 0.18);
  ship.visible = false;
  G.add(ship);
  packGroup(ship);

  // ── 뒤 거리 막대 그림판 ──
  let which: 0 | 1 | 2 = 0; // 0 없음, 1 = 1901, 2 = 1902 함께
  let tapeShown = false;
  let heard = false;
  let recordBtn: HTMLButtonElement | null = null;
  const board = new Board(1100, 420, 1.9, 0.725, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    const ink = inkCss(c.bright);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const bars: [string, string, number, boolean][] = [
      [S.b1901, S.bar1901, 3440, which >= 1],
      [S.b1902, S.bar1902, 3200, which >= 2]
    ];
    bars.forEach(([name, val, km, on], i) => {
      const y = 56 + i * 130;
      g.fillStyle = ink;
      g.font = `800 40px ${FONT}`;
      g.fillText(name, 40, y);
      const bw = ((w - 80) * km) / 3600;
      g.fillStyle = c.bright ? '#e4d6ba' : '#3a2e22';
      roundRect(g, 40, y + 30, w - 80, 56, 14);
      g.fill();
      if (on) {
        g.fillStyle = css(i === 0 ? WAVE : B_COLOR);
        roundRect(g, 40, y + 30, bw, 56, 14);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = `900 40px ${FONT}`;
        g.fillText(val, 60, y + 59);
      }
    });
    // 종이 띠(비어 있음) · 들은 점 셋
    const ty = 350;
    g.fillStyle = ink;
    g.font = `800 38px ${FONT}`;
    g.fillText(S.tape, 40, ty);
    g.fillStyle = '#fbf3e2';
    g.fillRect(200, ty - 26, 360, 52);
    if (tapeShown) {
      g.strokeStyle = css(BAD_COLOR);
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(210, ty - 20);
      g.lineTo(550, ty + 20);
      g.stroke();
    }
    g.fillStyle = ink;
    g.fillText(S.tags.phone, 620, ty);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = heard ? css(OK_COLOR) : c.bright ? '#d8c8a8' : '#4a3e30';
      g.beginPath();
      g.arc(790 + i * 70, ty, 20, 0, Math.PI * 2);
      g.fill();
    }
  }, c.bright ? 0.4 : 0.7);
  board.mesh.position.set(0, 1.85, -MD / 2 - 0.02);
  G.add(board.mesh);
  add(new THREE.BoxGeometry(1.96, 0.78, 0.03), c.M.wood, 0, 1.85, -MD / 2 - 0.05);
  for (const x of [-0.9, 0.9]) st.add(rod([x, TOP, -MD / 2 - 0.05], [x, 1.5, -MD / 2 - 0.05], 0.016, c.M.brass, 8));

  const tagMesh = tagSheet(
    [
      { text: S.tags.poldhu, pos: [PD.x - 0.2, TOP + 1.02, PD.z + 0.1], color: B_COLOR },
      { text: S.tags.stjohns, pos: [SJ.x + 0.35, TOP + 0.3, SJ.z + 0.32], color: B_COLOR },
      { text: S.tags.dist, pos: [0, TOP + 0.03, 0.5], color: B_COLOR, pitch: Math.PI / 2 }
    ],
    0.055
  );
  G.add(tagMesh);
  light(c, [X, ROOM_H - 0.4, Z + 3.2], [X, 1.0, Z], { intensity: 180, angle: 0.46 });
  hangPhoto(c, S.id, [X + 2.6, 1.7, -12.85], 0, 0.8);

  // ── 상태 ──
  let level: 0 | 1 = 0;
  let kiteUp = 0; // 0~1
  let kiteTo = 0;
  let sigT = -1;
  let t = 0;
  let status: Status | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let qBox: HTMLElement | null = null;
  let lastMsg = '';
  const demo = new Demo();
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const placeKite = (): void => {
    const h = 0.12 + kiteUp * 0.95;
    kite.position.set(anchor.x + 0.12 + kiteUp * 0.35 + Math.sin(t * 1.3) * 0.02 * kiteUp, TOP + h, anchor.z - 0.05);
    kite.rotation.set(0, 0, Math.sin(t * 2) * 0.15 * kiteUp);
    const end = new THREE.Vector3(kite.position.x, kite.position.y - 0.08, kite.position.z);
    const dir = end.clone().sub(anchor);
    kiteLine.scale.set(1, dir.length(), 1);
    kiteLine.position.copy(anchor).addScaledVector(dir, 0.5);
    kiteLine.quaternion.setFromUnitVectors(UP, dir.normalize());
  };
  const listen = (): void => {
    if (kiteUp < 0.8) {
      say(S.noKite, 'bad');
      return;
    }
    sigT = 0;
    dots.visible = true;
  };
  const buildQuestion = (p: { body: HTMLElement }): void => {
    qBox?.remove();
    qBox = null;
    if (level === 0) return;
    const box = document.createElement('div');
    qBox = box;
    const q = document.createElement('p');
    q.className = 'mk-exp-text';
    q.textContent = S.q;
    q.style.fontWeight = '800';
    box.appendChild(q);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px' });
    S.qOpts.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = o;
      b.addEventListener('click', () => (i === S.qAnswer ? say(S.qOk, 'ok') : say(S.qBad, 'bad')));
      row.appendChild(b);
    });
    box.appendChild(row);
    p.body.insertBefore(box, status?.el.nextSibling ?? null);
  };
  const applyLevel = (l: 0 | 1, p?: { body: HTMLElement }): void => {
    level = l;
    levelSeg?.set(l);
    say(l === 0 ? S.taskEasy : S.taskNormal);
    // 보통은 이 까닭을 고르는 문제이므로, 답을 바로 보여 주는 단추는 숨긴다
    if (recordBtn) recordBtn.style.display = l === 1 ? 'none' : '';
    if (p) buildQuestion(p);
  };
  const setWhich = (w: 0 | 1 | 2): void => {
    which = w;
    ship.visible = w === 2;
    board.redraw();
  };

  const step = (dt: number): void => {
    t += dt;
    kiteUp = ease(kiteUp, kiteTo, dt, 1.2);
    placeKite();
    if (sigT >= 0) {
      sigT += dt;
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < 3; i++) {
        const u = Math.min(1, Math.max(0, (sigT - i * 0.35) / 2.0));
        arc.getPoint(u, p);
        m.makeScale(u > 0 && u < 1 ? 1 : 0.0001, 1, 1).setPosition(p);
        if (u <= 0 || u >= 1) m.makeScale(0.0001, 0.0001, 0.0001);
        dots.setMatrixAt(i, m);
        // 도착하면 짧은 삑(점)
        const arrive = i * 0.35 + 2.0;
        if (sigT - dt < arrive && sigT >= arrive) beep(700, 0.09, 0.1);
      }
      dots.instanceMatrix.needsUpdate = true;
      if (sigT > 2.75 && !heard) {
        heard = true;
        board.redraw();
        say(S.heard, 'ok');
      }
      if (sigT > 3.2) {
        sigT = -1;
        dots.visible = false;
      }
    }
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.kiteWhy],
    six: S.six,
    sixStart: 'first',
    notes: ['simple', 'size', 'shrunk'],
    more: S.more,
    view: sideView(X, 1.1, Z, SLOT.yaw, 3.8, 1.1, 0.3),
    viewPhone: { pos: [X, 3.0, Z + 6.2], target: [X, 0.95, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      levelSeg = levelChoice(p, (l) => applyLevel(l, p), level);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      row.append(
        p.button(S.kite, () => ((kiteTo = 1), demo.stop())),
        p.button(S.listen, () => (demo.stop(), listen()), true),
        p.button(S.tape, () => ((tapeShown = true), board.redraw(), say(S.tapeNo, 'bad')))
      );
      p.body.appendChild(row);
      const row2 = document.createElement('div');
      Object.assign(row2.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      row2.append(
        p.button(S.b1901, () => (setWhich(1), say(`${S.b1901} — ${S.bar1901}`))),
        p.button(S.b1902, () => (setWhich(2), say(`${S.b1902} — ${S.bar1902}`))),
        (recordBtn = p.button(S.whyRecord, () => say(S.recordText, 'info')))
      );
      p.body.appendChild(row2);
      p.button(TEXT.ui.demo, () => {
        kiteTo = 0;
        kiteUp = 0;
        heard = false;
        board.redraw();
        say(S.demoNote);
        demo.start([
          { at: 0.3, run: () => (kiteTo = 1) },
          { at: 3.6, run: () => listen() },
          { at: 7.4, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      panelPhotos(p, S.id);
      applyLevel(level, p);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      status = null;
      levelSeg = null;
      qBox = null;
      lastMsg = '';
      level = 0;
      kiteTo = 0;
      sigT = -1;
      dots.visible = false;
      heard = false;
      tapeShown = false;
      setWhich(0);
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.55], exp, reach: 3.0, bubbleY: 2.4 });
  testHook(S.id, {
    noKite: () => listen(),
    kite: () => ((kiteTo = 1), (kiteUp = 1)),
    listen: () => listen(),
    bars: () => (setWhich(2), (tapeShown = true), board.redraw(), say(S.tapeNo, 'bad'))
  });
  placeKite();
  return {
    stations: 1,
    update(dt) {
      step(dt);
    }
  };
}
