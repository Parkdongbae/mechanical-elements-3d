// mobile-sat-why 바다를 건너는 길(기둥 묶음: 왜 · 누가·언제).
// 받침 위: 비스듬한 대서양 지도판(북아메리카 ↔ 유럽, 바다 밑 케이블 길), 지도 위 증기선 모형, 두 지상국 접시, 지도 위로 띄운 위성(그림).
// 체험 「길 따라 보내 보기」: 길 단추(증기선 / 1858년 케이블 / 1866년 케이블 / 하늘 위의 중계기)를 누르면 그 길로 소식이 건너가고
// 값 표의 사실이 떠요. 1858년 케이블은 건너간 뒤 끊어져요(오래가지 못함). 어느 길이 낫다는 견줌이 아니라 「방식」을 보여 준다
// (걸린 시간·값을 새로 계산하지 않는다). 보통: 사실 글을 읽고 어느 길인지 맞힌다.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  addStation,
  statusLine,
  light,
  boxPlinth,
  Board,
  levelChoice,
  Demo,
  testHook,
  tableWedge,
  localToWorld,
  rod,
  B_COLOR,
  SIGNAL,
  ORBIT,
  BAD_COLOR,
  OK_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { commSat, dishModel } from './util';

const S = TEXT.satWhy;
const SLOT = SLOTS['mobile-sat-why']!;
const BW = 2.0;
const BH = 1.2;
const TILT = 0.42;
const TABLE_Y = 1.1;
type Key = 'ship' | 'c1858' | 'c1866' | 'sat';
const KEYS: Key[] = ['ship', 'c1858', 'c1866', 'sat'];
/** 지도 위 자리(0~1, 왼쪽 아래가 0): 북아메리카 지상국 · 유럽 지상국 · 배 길 */
const AM: [number, number] = [0.13, 0.5];
const EU: [number, number] = [0.87, 0.58];
const ROUTE_COL: Record<Key, number> = { ship: 0xd9a35a, c1858: BAD_COLOR, c1866: SIGNAL, sat: ORBIT };

export function buildWhy(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);
  boxPlinth(c, X, Z, 1.15, 0.62, 0.84, yaw);

  const seen = new Set<Key>();
  let active: Key | null = null;
  let prog = 0;
  let broken = false;
  let level: 0 | 1 = 0;
  let askI = -1;
  const asked = new Set<number>();

  const PW = 1024;
  const PH = Math.round((PW * BH) / BW);
  const P = (m: [number, number]): [number, number] => [m[0] * PW, (1 - m[1]) * PH];
  // 바다 밑 케이블 길(지도 위 점들 — 단순하게 그린 길)
  const CABLE: [number, number][] = [AM, [0.3, 0.46], [0.5, 0.48], [0.7, 0.54], EU];
  const SHIP: [number, number][] = [[0.16, 0.4], [0.35, 0.33], [0.55, 0.36], [0.75, 0.44], [0.85, 0.5]];
  const board = new Board(PW, PH, BW, BH, (g, w, h) => {
    const sea = g.createLinearGradient(0, 0, w, 0);
    sea.addColorStop(0, '#16456e');
    sea.addColorStop(0.5, '#0f3a63');
    sea.addColorStop(1, '#16456e');
    g.fillStyle = sea;
    g.fillRect(0, 0, w, h);
    // 땅(단순하게 그린 해안)
    g.fillStyle = '#6d8f58';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w * 0.2, 0);
    g.bezierCurveTo(w * 0.17, h * 0.2, w * 0.24, h * 0.32, w * 0.14, h * 0.45);
    g.bezierCurveTo(w * 0.08, h * 0.6, w * 0.12, h * 0.8, w * 0.04, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w, 0);
    g.lineTo(w * 0.86, 0);
    g.bezierCurveTo(w * 0.8, h * 0.12, w * 0.9, h * 0.26, w * 0.83, h * 0.36);
    g.bezierCurveTo(w * 0.8, h * 0.5, w * 0.9, h * 0.66, w * 0.86, h);
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.fillStyle = '#eef4ff';
    g.font = `900 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(S.tags.sea, w * 0.5, h * 0.82);
    g.font = `800 26px ${FONT}`;
    g.fillText(S.tags.america, w * 0.08, h * 0.22);
    g.fillText(S.tags.europe, w * 0.93, h * 0.22);
    // 가 본 길 그리기
    const path = (pts: [number, number][], col: number, dash: number[] = []): void => {
      g.strokeStyle = css(col);
      g.lineWidth = 7;
      g.setLineDash(dash);
      g.beginPath();
      pts.forEach((p, i) => {
        const [x, y] = P(p);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.stroke();
      g.setLineDash([]);
    };
    if (seen.has('ship') || active === 'ship') path(SHIP, ROUTE_COL.ship, [16, 12]);
    if (seen.has('c1866') || active === 'c1866' || seen.has('c1858') || active === 'c1858') path(CABLE, seen.has('c1866') || active === 'c1866' ? ROUTE_COL.c1866 : 0x9ab0c8);
    if (broken && active === 'c1858') {
      const [x, y] = P([0.5, 0.48]);
      g.strokeStyle = css(BAD_COLOR);
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(x - 22, y - 22);
      g.lineTo(x + 22, y + 22);
      g.moveTo(x + 22, y - 22);
      g.lineTo(x - 22, y + 22);
      g.stroke();
    }
    // 지상국 표시
    for (const m of [AM, EU]) {
      const [x, y] = P(m);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, 10, 0, Math.PI * 2);
      g.fill();
    }
    // 위 띠: 지금 길 이름
    g.fillStyle = 'rgba(8,16,32,0.78)';
    roundRect(g, 14, 14, w - 28, 58, 12);
    g.fill();
    g.fillStyle = '#eef4ff';
    g.font = `900 30px ${FONT}`;
    g.textAlign = 'left';
    const r = active ? S.routes.find((x) => x.key === active)! : null;
    g.fillText(r ? `${r.name} · ${r.when}` : S.exp, 32, 43, w - 300);
    g.textAlign = 'right';
    g.font = `800 24px ${FONT}`;
    g.fillText(S.seen(seen.size, KEYS.length), w - 30, 43);
  }, c.bright ? 0.5 : 0.75);
  const table = new THREE.Group();
  table.position.set(0, TABLE_Y, 0.05);
  table.rotation.x = -Math.PI / 2 + TILT;
  G.add(table);
  board.mesh.position.z = 0.026;
  table.add(board.mesh);
  const frameM = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.08, BH + 0.08, 0.04), c.M.frame);
  frameM.position.set(...localToWorld(X, Z, yaw, 0, TABLE_Y, 0.05));
  frameM.rotation.set(-Math.PI / 2 + TILT, yaw, 0, 'YXZ');
  c.statics.add(frameM);
  tableWedge(c, X, Z, yaw, TABLE_Y, TILT, BW, BH, 0.05, 0.84);
  const onMap = (m: [number, number], lift = 0): THREE.Vector3 => {
    const v = new THREE.Vector3((m[0] - 0.5) * BW, (m[1] - 0.5) * BH, 0.026 + lift);
    v.applyEuler(table.rotation);
    return v.add(table.position);
  };

  // 지상국 접시 둘(정적) + 위성(그림 — 지도 위에 띄움, 기둥으로 받침)
  for (const [m, face] of [
    [AM, 1],
    [EU, -1]
  ] as const) {
    const d = dishModel(c, 0.07, 0.7);
    const p = onMap(m);
    d.position.set(...localToWorld(X, Z, yaw, p.x, p.y, p.z));
    d.rotation.y = yaw + face * 2.25;
    c.statics.add(d);
  }
  const satLocal = new THREE.Vector3(0, TABLE_Y + 1.05, -0.56);
  const sat = commSat(c, 0.08);
  sat.position.copy(satLocal);
  sat.rotation.x = Math.PI / 2;
  G.add(sat);
  c.statics.add(rod(localToWorld(X, Z, yaw, 0, 0.84, -0.56), localToWorld(X, Z, yaw, 0, satLocal.y - 0.06, satLocal.z), 0.012, c.M.alu, 6));
  // 증기선(움직임)
  const ship = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), c.P.get('mo:hull', () => new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.6 })));
  hull.position.y = 0.018;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.035), c.M.white);
  deck.position.y = 0.048;
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), c.P.get('mo:funnel', () => new THREE.MeshStandardMaterial({ color: 0xb8442e, roughness: 0.5 })));
  funnel.position.set(0.01, 0.08, 0);
  ship.add(hull, deck, funnel);
  G.add(ship);
  // 신호 점(케이블·위성 길)
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), c.M.signal);
  pulse.visible = false;
  G.add(pulse);
  // 위성 길 선(위로 → 아래로)
  const beamGeo = new THREE.BufferGeometry().setFromPoints([onMap(AM, 0.05), satLocal, onMap(EU, 0.05)]);
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: ORBIT, transparent: true, opacity: 0.85 }));
  beam.visible = false;
  G.add(beam);

  const lerpPath = (pts: THREE.Vector3[], u: number, out: THREE.Vector3): THREE.Vector3 => {
    const n = pts.length - 1;
    const f = Math.min(n - 1e-6, Math.max(0, u * n));
    const i = Math.floor(f);
    return out.copy(pts[i]!).lerp(pts[i + 1]!, f - i);
  };
  const shipPts = SHIP.map((m) => onMap(m));
  const cablePts = CABLE.map((m) => onMap(m, 0.02));
  const satPts = [onMap(AM, 0.05), satLocal, onMap(EU, 0.05)];
  const tmp = new THREE.Vector3();
  const pose = (): void => {
    lerpPath(shipPts, active === 'ship' ? prog : 0, tmp);
    ship.position.copy(tmp);
    ship.rotation.copy(table.rotation);
    ship.rotateX(Math.PI / 2);
    pulse.visible = (active === 'c1858' || active === 'c1866' || active === 'sat') && prog < 1;
    if (active === 'sat') lerpPath(satPts, prog, tmp);
    else lerpPath(cablePts, prog, tmp);
    pulse.position.copy(tmp);
    beam.visible = active === 'sat' || seen.has('sat');
  };
  pose();

  // ── 체험 ──
  let status: Status | null = null;
  let factEl: HTMLElement | null = null;
  let qEl: HTMLElement | null = null;
  let levelUi: { set(i: number): void } | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const send = (key: Key): void => {
    active = key;
    prog = 0;
    broken = false;
    const r = S.routes.find((x) => x.key === key)!;
    if (factEl) factEl.textContent = `${r.name}: ${r.how} ${r.fact}`;
    status?.set(r.how);
    board.redraw();
  };
  const arrived = (): void => {
    if (!active) return;
    seen.add(active);
    if (active === 'c1858') {
      broken = true;
      status?.set(S.broke, 'bad');
    } else if (seen.size === KEYS.length && level === 0) status?.set(S.allSeen, 'ok');
    else status?.set(S.seen(seen.size, KEYS.length));
    if (seen.size === KEYS.length && level === 0 && active === 'c1858') status?.set(`${S.broke} ${S.allSeen}`, 'ok');
    board.redraw();
  };
  const nextQ = (): void => {
    const left = [0, 1, 2, 3].filter((i) => !asked.has(i));
    if (!left.length) {
      askI = -1;
      if (qEl) qEl.textContent = '';
      status?.set(S.pickAll, 'ok');
      return;
    }
    askI = left[0]!;
    if (qEl) qEl.textContent = `${S.pickQ} — 「${S.routes[askI]!.fact}」`;
  };
  const pick = (i: number): void => {
    if (level === 0 || askI < 0) {
      send(KEYS[i]!);
      return;
    }
    if (i === askI) {
      asked.add(i);
      send(KEYS[i]!);
      status?.set(S.pickOk, 'ok');
      nextQ();
    } else status?.set(S.pickBad, 'bad');
  };
  const setLevel = (lv: 0 | 1): void => {
    level = lv;
    asked.clear();
    if (lv === 1) {
      status?.set(S.normalNote);
      nextQ();
    } else {
      askI = -1;
      if (qEl) qEl.textContent = '';
      status?.set(S.easyNote);
    }
  };
  const startDemo = (): void => {
    levelUi?.set(0);
    setLevel(0);
    seen.clear();
    demo.start([
      { at: 0.3, run: () => send('ship') },
      { at: 4.0, run: () => send('c1858') },
      { at: 8.2, run: () => send('c1866') },
      { at: 12.0, run: () => send('sat') },
      { at: 15.8, run: () => status?.set(`${S.allSeen} ${TEXT.ui.demoEnd}`, 'ok') }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: TEXT.satSix,
    sixStart: 'why',
    notes: ['simple'],
    more: S.more,
    view: { pos: [X + 0.4, 3.0, Z - 2.7], target: [X + 0.4, 1.3, Z + 0.05] },
    viewPhone: { pos: [X, 3.9, Z - 4.6], target: [X, 1.0, Z + 0.2] },
    build(_x, p) {
      status = statusLine(p);
      levelUi = levelChoice(p, (lv) => {
        stopDemo();
        setLevel(lv);
      }, level);
      qEl = p.text('');
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      S.routes.forEach((r, i) => {
        const b = p.button(r.name, () => {
          stopDemo();
          pick(i);
        }, i === 3);
        b.style.borderColor = css(ROUTE_COL[r.key as Key]);
        row.appendChild(b);
      });
      factEl = p.text('');
      demoBtn = p.button(TEXT.ui.demo, () => (demo.running ? stopDemo() : startDemo()));
      status.set(S.hint);
      if (level === 1) nextQ();
    },
    update(dt) {
      demo.update(dt);
      if (!demo.running && demoBtn && demoBtn.textContent === TEXT.ui.demoStop) demoBtn.textContent = TEXT.ui.demo;
    },
    exit() {
      stopDemo();
      status = null;
      factEl = null;
      qEl = null;
      levelUi = null;
      demoBtn = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.6], exp, reach: 2.8, bubbleY: 2.3 });
  tags.add(S.tags.sat, localToWorld(X, Z, yaw, 0, satLocal.y + 0.2, satLocal.z), { yaw, color: ORBIT });
  tags.add(S.tags.station, localToWorld(X, Z, yaw, -0.82, TABLE_Y + 0.42, -0.2), { yaw, color: B_COLOR });
  light(c, [X, ROOM_H - 0.4, Z - 2.8], [X, TABLE_Y, Z], { intensity: 170, angle: 0.48, lens: 'cool', color: 0xe8f0ff });
  void OK_COLOR;
  testHook(S.id, {
    ship: () => send('ship'),
    c1858: () => send('c1858'),
    c1866: () => send('c1866'),
    sat: () => send('sat'),
    normal: () => {
      levelUi?.set(1);
      setLevel(1);
      pick(2);
    }
  });
  return {
    stations: 1,
    update(dt) {
      if (active && prog < 1) {
        prog = Math.min(1, prog + dt / (active === 'ship' ? 3.2 : 2.4));
        if (prog >= 1) arrived();
      }
      pose();
    }
  };
}
