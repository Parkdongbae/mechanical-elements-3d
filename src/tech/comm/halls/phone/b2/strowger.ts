// phone-strowger 자동 교환기: 접점 줄(세 줄 × 3층 × 3칸 = 27 가입자)과 가운데 회전 팔.
// 번호 보내는 단추(백·십·일)를 한 번 누를 때마다 팔이 한 단계씩 움직여요 — 백: 옆 줄로, 십: 위로, 일: 돌아서. (단순하게 그린 모형, 체험용으로 줄여 만듦)
// 접점 수는 값 표에 없어 실제 숫자를 말하지 않고, 체험용 숫자라고 밝힌다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, B_COLOR, CURRENT, OK_COLOR, BAD_COLOR, creamBack, inkCss, ease, light, statusLine, subHead, Demo, Exp, addStation, addNote, levelChoice, woodPlinth, pickOn } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, loc, mergePieces, mesh, panelView, stand, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';

const S = TEXT.strowger;
const SLOT = SLOTS['phone-strowger']!;

const R = 0.34; // 접점 반지름
const Z0 = 0.1; // 축 자리(z) — 접점은 축 뒤쪽 호에 둔다(앞에서 보면 호의 안쪽이 보임)
const BANK_X = [-0.72, 0, 0.72];
const LEVEL_Y = [0.38, 0.56, 0.74];
const HOME_Y = 0.2;
const HOME_X = -1.18;
const THETA = [-0.4, 0, 0.4];
const HOME_TH = -0.85;
/** 연습용 이름(번호표) — 체험용 */
const NAMED: { n: number; name: string }[] = [
  { n: 231, name: T.strowger.names[0]! },
  { n: 312, name: T.strowger.names[1]! },
  { n: 123, name: T.strowger.names[2]! },
  { n: 333, name: T.strowger.names[3]! }
];

const numOf = (b: number, l: number, c: number): number => b * 100 + l * 10 + c;

export function buildStrowger(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.4, 0.75, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // ── 정적: 뒷판·틀·기둥 ──
  box(2.9, 1.8, 0.05, M.wood, 0, 0.9, -0.58, st);
  box(3.0, 0.06, 0.12, M.frame, 0, 1.82, -0.58, st);
  box(3.0, 0.06, 0.12, M.frame, 0, 0.03, -0.55, st);
  for (const bx of BANK_X) {
    cyl(0.018, 0.018, 0.96, M.iron, bx, 0.52, Z0, st, 10);
    cyl(0.05, 0.05, 0.04, M.brass, bx, 0.03, Z0, st, 12);
    cyl(0.05, 0.05, 0.04, M.brass, bx, 1.02, Z0, st, 12);
  }
  // 이음 선(접점 줄 뒤에서 가입자 선으로) — 가는 막대 몇 줄
  for (let i = 0; i < 9; i++) box(0.012, 0.012, 0.42, M.cord, -1.05 + i * 0.26, 0.2 + (i % 3) * 0.05, -0.36, st);
  // 홈 자리 표시(팔이 쉬는 곳)
  box(0.24, 0.05, 0.3, M.frame, HOME_X, 0.18, Z0 + 0.1, st);
  // 번호 보내는 단추 받침판
  box(1.3, 0.05, 0.3, M.frame, 0, 0.025, 0.55, st);

  // ── 움직이는 것 ──
  // 접점 줄(분해 보기에서 뒤로 빠짐)
  const bankWrap = new THREE.Group();
  const arcGeo = mergePieces(
    BANK_X.map((bx) => ({ geo: new THREE.CylinderGeometry(R + 0.035, R + 0.035, 0.7, 18, 1, true, Math.PI - 0.62, 1.24), p: [bx, 0.56, Z0] as [number, number, number] }))
  );
  const plate = mesh(arcGeo, new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }), 0, 0, 0, bankWrap);
  void plate;
  const contactGeo = new THREE.BoxGeometry(0.075, 0.05, 0.05);
  const contacts = new THREE.InstancedMesh(contactGeo, M.brass, 27);
  const cpos: THREE.Vector3[] = [];
  const dummy = new THREE.Object3D();
  let ci = 0;
  for (let b = 0; b < 3; b++)
    for (let l = 0; l < 3; l++)
      for (let k = 0; k < 3; k++) {
        const th = THETA[k]!;
        const v = new THREE.Vector3(BANK_X[b]! + R * Math.sin(th), LEVEL_Y[l]!, Z0 - R * Math.cos(th));
        cpos[numIndex(b, l, k)] = v;
        dummy.position.copy(v);
        dummy.rotation.set(0, th, 0);
        dummy.updateMatrix();
        contacts.setMatrixAt(ci++, dummy.matrix);
      }
  function numIndex(b: number, l: number, k: number): number {
    return b * 9 + l * 3 + k;
  }
  bankWrap.add(contacts);
  dyn.add(bankWrap);

  // 회전 팔(분해 보기에서 위로 뜸): 가로대(달리개) 위 축 + 위아래·돌아가는 팔
  const armWrap = new THREE.Group();
  const carriage = new THREE.Group();
  const shaftMat = M.iron;
  const shaft = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 12), shaftMat, 0, 0.5, Z0, carriage);
  void shaft;
  const arm = new THREE.Group();
  const armBar = mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.05, 0.04, R + 0.02), p: [0, 0, -(R + 0.02) / 2] },
      { geo: new THREE.CylinderGeometry(0.06, 0.06, 0.07, 14), p: [0, 0, 0] },
      { geo: new THREE.SphereGeometry(0.03, 10, 8), p: [0, 0, -R] }
    ]),
    M.copper,
    0,
    0,
    0,
    arm
  );
  void armBar;
  arm.position.set(0, HOME_Y, Z0);
  carriage.add(arm);
  armWrap.add(carriage);
  dyn.add(armWrap);

  // 앞 덮개(분해 보기에서 앞으로)
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xcfe3ea, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false });
  const cover = mesh(new THREE.BoxGeometry(2.9, 1.2, 0.02), coverMat, 0, 0.7, 0.55, dyn);

  // 번호 보내는 단추 셋
  const btnMat = M.brass;
  const btns: THREE.Mesh[] = [];
  [-0.4, 0, 0.4].forEach((bx) => {
    const m = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 18), btnMat, bx, 0.08, 0.55, dyn);
    btns.push(m);
  });

  // 연결된 가입자 램프(접점 위에서 켜짐)
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, emissive: 0xffb347, emissiveIntensity: 0, roughness: 0.5 });
  const lamp = mesh(new THREE.SphereGeometry(0.045, 12, 10), lampMat, 0, 0, 0, dyn);
  lamp.visible = false;

  // 번호판(그림판)
  const state = { b: 0, l: 0, k: 0, target: 231, result: 'none' as 'none' | 'ok' | 'bad', conn: 0, level: 0 as 0 | 1 };
  const board = new Board(1024, 330, 2.5, 0.8, () => {});
  board.mesh.position.set(0, 1.36, -0.54);
  const drawBoard = (): void => {
    board.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const cw = 100;
      const ch = 78;
      for (let b = 0; b < 3; b++) {
        const ox = w * (0.18 + 0.32 * b) - (cw * 3) / 2;
        g.fillStyle = inkCss(c.bright);
        g.font = `800 26px ${FONT}`;
        g.fillText(`${T.strowger.hundred} ${b + 1}`, ox + (cw * 3) / 2, 30);
        for (let l = 0; l < 3; l++)
          for (let k = 0; k < 3; k++) {
            const n = numOf(b + 1, l + 1, k + 1);
            const x = ox + k * cw;
            const y = h - 36 - (l + 1) * ch + 2;
            const named = state.level === 1 ? NAMED.find((e) => e.n === n) : undefined;
            const isTarget = n === state.target && state.level === 0;
            const isConn = state.result !== 'none' && n === state.conn;
            const armHere = state.b === b + 1 && state.l === l + 1 && state.k === k + 1;
            g.fillStyle = isConn ? (state.result === 'ok' ? '#4cc47a' : '#e0574a') : named ? '#e8c98f' : c.bright ? '#efe2c4' : '#2b2118';
            g.fillRect(x + 3, y + 3, cw - 6, ch - 6);
            g.lineWidth = armHere ? 7 : isTarget ? 6 : 2;
            g.strokeStyle = armHere ? '#2aa7e0' : isTarget ? '#4cc47a' : 'rgba(120,90,50,0.55)';
            g.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
            g.fillStyle = isConn ? '#101010' : inkCss(c.bright);
            g.font = `800 ${named ? 22 : 30}px ${FONT}`;
            g.fillText(String(n), x + cw / 2, y + (named ? 24 : ch / 2));
            if (named) {
              g.font = `800 25px ${FONT}`;
              g.fillStyle = isConn ? '#101010' : '#b8653a';
              g.fillText(named.name, x + cw / 2, y + 52);
            }
          }
      }
    });
  };
  drawBoard();
  dyn.add(board.mesh);

  // 분해 보기
  const ex = new Explode(
    [
      { obj: cover, dir: [0, 0, 1], dist: 0.5 },
      { obj: armWrap, dir: [0, 1, 0], dist: 0.4, label: S.tags.arm, labelOffset: [HOME_X, 0.12, 0.1] },
      { obj: bankWrap, dir: [0, 0, -1], dist: 0.3, label: S.tags.contacts, labelOffset: [1.0, 0.45, 0.1] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.075 }
  );
  dyn.add(ex.labels);

  // 이름표(정적 한 판)
  const yaw = SLOT.yaw;
  const tp = (x: number, y: number, z: number): [number, number, number] => loc(px, PH, pz, yaw, x, y, z);
  tags.add(S.tags.arm, tp(HOME_X, 0.58, Z0 + 0.12), { yaw, color: B_COLOR });
  tags.add(S.tags.contacts, tp(1.1, 1.02, Z0 + 0.2), { yaw, color: B_COLOR });
  tags.add(S.tags.line, tp(0.95, 0.1, -0.2), { yaw, color: B_COLOR });
  tags.add(S.tags.buttons, tp(0, 0.36, 0.62), { yaw, color: B_COLOR });
  ['백', '십', '일'].forEach((t, i) => tags.add(t, tp([-0.4, 0, 0.4][i]!, 0.17, 0.62), { yaw, color: B_COLOR }));
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.6, pz], { intensity: 150, angle: 0.5, lens: 'warm' });

  // ── 체험 ──
  const armT = { x: HOME_X, y: HOME_Y, th: HOME_TH };
  const armN = { x: HOME_X, y: HOME_Y, th: HOME_TH };
  const gate = tagGate(c, 'phone:b2tags');
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let targetCard: { set(big: string, title: string, note?: string): void } | null = null;
  let counters: Record<string, HTMLElement> = {};
  let stopPick: (() => void) | null = null;
  const pressedAt: number[] = [-9, -9, -9];

  const poseFor = (): void => {
    armT.x = state.b ? BANK_X[state.b - 1]! : HOME_X;
    armT.y = state.l ? LEVEL_Y[state.l - 1]! : HOME_Y;
    armT.th = state.k ? THETA[state.k - 1]! : HOME_TH;
  };
  const refreshCounters = (): void => {
    if (counters.b) counters.b.textContent = String(state.b);
    if (counters.l) counters.l.textContent = String(state.l);
    if (counters.k) counters.k.textContent = String(state.k);
  };
  const newTarget = (): void => {
    if (state.level === 0) {
      const all: number[] = [];
      for (let b = 1; b <= 3; b++) for (let l = 1; l <= 3; l++) for (let k = 1; k <= 3; k++) all.push(numOf(b, l, k));
      let t = state.target;
      while (t === state.target) t = all[Math.floor(Math.random() * all.length)]!;
      state.target = t;
    } else {
      const names = NAMED.filter((e) => e.n !== state.target);
      state.target = names[Math.floor(Math.random() * names.length)]!.n;
    }
  };
  const showTarget = (): void => {
    if (!targetCard) return;
    if (state.level === 0) targetCard.set(String(state.target), T.strowger.targetEasy, T.strowger.targetEasyNote);
    else targetCard.set(NAMED.find((e) => e.n === state.target)!.name, T.strowger.targetNormal, T.strowger.targetNormalNote);
  };
  const reset = (clearMsg = true): void => {
    state.b = state.l = state.k = 0;
    state.result = 'none';
    lamp.visible = false;
    lampMat.emissiveIntensity = 0;
    poseFor();
    refreshCounters();
    drawBoard();
    if (clearMsg) status?.set(T.strowger.start, 'info');
  };
  const press = (i: 0 | 1 | 2): void => {
    if (state.result !== 'none') reset(false);
    const key = (['b', 'l', 'k'] as const)[i];
    if (state[key] >= 3) {
      status?.set(T.strowger.max, 'bad');
      return;
    }
    state[key] += 1;
    pressedAt[i] = performance.now();
    sfx('blip', 0.5);
    poseFor();
    refreshCounters();
    drawBoard();
    status?.set(T.strowger.step(state.b, state.l, state.k), 'info');
  };
  const send = (): void => {
    if (!state.b || !state.l || !state.k) {
      status?.set(T.strowger.incomplete, 'bad');
      state.result = 'none';
      sfx('wrong', 0.6);
      return;
    }
    const n = numOf(state.b, state.l, state.k);
    state.conn = n;
    const ok = n === state.target;
    state.result = ok ? 'ok' : 'bad';
    const v = cpos[numIndex(state.b - 1, state.l - 1, state.k - 1)]!;
    lamp.position.set(v.x, v.y + 0.07, v.z);
    lamp.visible = true;
    lampMat.emissive.set(ok ? OK_COLOR : BAD_COLOR);
    lampMat.emissiveIntensity = c.bright ? 2.2 : 3.4;
    status?.set(ok ? `${S.ok} ${T.strowger.number(n)}` : `${S.wrong} ${T.strowger.number(n)}`, ok ? 'ok' : 'bad');
    sfx(ok ? 'ok' : 'wrong', 0.6);
    drawBoard();
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    get view() {
      return panelView(px, PH + 0.7, pz, SLOT.yaw, 3.6, 1.0, 0.2);
    },
    six: {
      why: T.strowger.six.why,
      who: T.strowger.six.who,
      build: T.strowger.six.build,
      use: T.strowger.six.use,
      first: T.strowger.six.first,
      also: S.model,
      next: T.strowger.six.next
    },
    sixStart: 'who',
    notes: ['simple', 'shrunk'],
    more: S.more,
    orbit: [2.2, 5.5],
    build(x, p) {
      reset(false);
      levelChoice(
        p,
        (lv) => {
          demo.stop();
          state.level = lv;
          state.target = lv === 0 ? 231 : NAMED[0]!.n;
          reset();
          newTarget();
          showTarget();
          drawBoard();
        },
        state.level
      );
      targetCard = p.card();
      status = statusLine(p);
      subHead(p, S.tags.buttons);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', margin: '6px 0' });
      counters = {};
      (['b', 'l', 'k'] as const).forEach((key, i) => {
        const bt = document.createElement('button');
        bt.type = 'button';
        bt.className = 'mk-btn mk-btn-primary';
        bt.innerHTML = `<span>${['백', '십', '일'][i]}${T.strowger.btnTail}</span> <b></b>`;
        counters[key] = bt.querySelector('b')!;
        bt.addEventListener('click', () => {
          demo.stop();
          press(i as 0 | 1 | 2);
        });
        row.appendChild(bt);
      });
      p.body.appendChild(row);
      p.button(S.send, () => {
        demo.stop();
        send();
      }, true);
      p.button(TEXT.ui.reset, () => {
        demo.stop();
        reset();
      });
      p.button(T.strowger.nextBtn, () => {
        demo.stop();
        reset(false);
        newTarget();
        showTarget();
        drawBoard();
        status?.set(T.strowger.start, 'info');
      });
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        reset(false);
        dbtn.textContent = TEXT.ui.demoStop;
        const t = state.target;
        const digs = [Math.floor(t / 100), Math.floor((t % 100) / 10), t % 10];
        const steps: { at: number; run: () => void }[] = [];
        let at = 0.8;
        digs.forEach((d, i) => {
          for (let n = 0; n < d; n++) {
            steps.push({ at, run: () => press(i as 0 | 1 | 2) });
            at += 0.7;
          }
          at += 0.5;
        });
        steps.push({ at, run: send });
        steps.push({ at: at + 1.6, run: () => { dbtn.textContent = TEXT.ui.demo; status?.set(TEXT.ui.demoEnd, 'ok'); } });
        demo.start(steps);
      });
      explodeSlider(p, ex);
      addNote(p, 'practice');
      addPhoto(x, S.id);
      stopPick = pickOn(c, btns, (hit) => {
        const i = btns.indexOf(hit.object as THREE.Mesh);
        if (i >= 0) press(i as 0 | 1 | 2);
      });
      showTarget();
      status.set(T.strowger.start, 'info');
      refreshCounters();
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      armN.x = ease(armN.x, armT.x, dt, 4.5);
      armN.y = ease(armN.y, armT.y, dt, 4.5);
      armN.th = ease(armN.th, armT.th, dt, 5);
      carriage.position.x = armN.x;
      gate(ex.value < 0.12);
      arm.position.y = armN.y;
      arm.rotation.y = -armN.th;
      const now = performance.now();
      btns.forEach((b, i) => {
        const k = Math.max(0, 1 - (now - pressedAt[i]!) / 160);
        b.position.y = 0.08 - 0.03 * k;
      });
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      stopPick?.();
      stopPick = null;
      state.result = 'none';
      state.b = state.l = state.k = 0;
      lamp.visible = false;
      poseFor();
      drawBoard();
      status = null;
      targetCard = null;
      counters = {};
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.4 });
  void CURRENT;
  void numOf;
  return { stations: 1, update() {} };
}
