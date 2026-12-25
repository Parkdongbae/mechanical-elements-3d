// machine-belt 「벨트와 풀리」(작업자 b/) — 큰 축 풀리(지름 400 mm, 1분에 100번, 체험용)와 세 단짜리 단 풀리(100·200·400 mm)를 가죽 벨트가 감는다.
// 벨트는 납작한 넓은 면이 풀리 테를 감싸고 벨트 폭 방향이 풀리 축(z)과 같다. 벨트는 고른 단 위로 옮겨 걸린다.
// 체험: 목표 회전수에 맞는 지름 고르기, 엇걸면 반대쪽, 느슨하면 미끄러짐, 톱니바퀴로 바꾸면 거칠고 빠른 돎은 못 견딤(M2-033·036·038).
// 실패: 지름이 같음 · 맞지 않는 지름 · 엇걸기 방향 어긋남 · 느슨함 · 톱니바퀴로 빠르게. 숫자는 체험용(지름×회전수 = 400×100). 글은 data.ts 의 BELT.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, rigid, B_COLOR, ease } from '../common';
import { BELT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frameZ, viewOf, Blob, toothed, beltGeometry, beltTexture, box, Timeline, row } from './base';

const T = BELT.exp;
const L = BELT.labels;
const XD = -0.55; // 큰 축 풀리 x
const XM = 0.62; // 기계 풀리 x
const YC = 0.5;
const R_BIG = 0.31; // 지름 400 mm
const STEP_R = [0.0775, 0.155, 0.31]; // 지름 100·200·400 mm
const STEP_Z = [0.09, 0, -0.09]; // 앞(작은 단) → 뒤(큰 단)
const DIAM = [100, 200, 400];
const BELT_W = 0.07;
const BELT_T = 0.014;
const BASE_RPM = 100;
const GOALS: { rpm: number; rev: boolean }[] = [
  { rpm: 200, rev: false },
  { rpm: 400, rev: false },
  { rpm: 200, rev: true }
];
const VIS = 0.012; // 회전수 → 눈에 보이는 각속도(rad/s)
const SLIP = 0.7;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameZ(c, s, tags, BELT.title, undefined, 1.38, c.M.glowB, B_COLOR);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  // 바닥판·뒷벽
  body.add(box(M.woodDark, [2.5, 0.03, 1.5], [0, 0.015, 0]));
  body.add(box(M.plaster, [2.5, 1.2, 0.05], [0, 0.63, -0.745]));
  body.add(box(M.brick, [2.5, 0.2, 0.06], [0, 0.13, -0.74]));
  // 받침 기둥과 베어링(축 받침)
  const supG = new THREE.Group(); // 기계 풀리 쪽 받침(톱니바퀴로 바꾸면 축을 따라 옮겨 간다)
  supG.position.set(XM, 0, 0);
  for (const z of [-0.42, 0.42]) {
    body.add(box(M.iron, [0.1, YC - 0.04, 0.1], [XD, (YC - 0.04) / 2 + 0.03, z]), box(M.ironDark, [0.14, 0.05, 0.14], [XD, YC - 0.015, z]));
    supG.add(box(M.iron, [0.1, YC - 0.04, 0.1], [0, (YC - 0.04) / 2 + 0.03, z]), box(M.ironDark, [0.14, 0.05, 0.14], [0, YC - 0.015, z]));
  }
  body.add(supG);
  // ── 큰 축 풀리(가로 축 + 통 + 테두리) ──
  const lineG = new THREE.Group();
  lineG.position.set(XD, YC, 0);
  lineG.add(new Blob().cyl(0.03, 0.96, [0, 0, 0], 'z', 12).box([0.014, 0.014, 0.5], [0.034, 0, 0]).mesh(M.steel));
  body.add(lineG);
  const bigG = new THREE.Group();
  bigG.position.set(XD, YC, 0);
  const bb = new Blob();
  bb.cyl(R_BIG, 0.34, [0, 0, 0], 'z', 44);
  bb.cyl(R_BIG + 0.018, 0.016, [0, 0, 0.175], 'z', 44).cyl(R_BIG + 0.018, 0.016, [0, 0, -0.175], 'z', 44);
  bigG.add(bb.mesh(M.iron));
  // 앞면 살(아래 통과 색이 달라 돌아가는 것이 보임)
  const bs = new Blob();
  for (let k = 0; k < 4; k++) bs.box([0.04, R_BIG * 1.7, 0.012], [0, 0, 0.186], [0, 0, (k * Math.PI) / 4]);
  bs.cyl(0.07, 0.03, [0, 0, 0.19], 'z', 14);
  bigG.add(bs.mesh(M.brass));
  const mark1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), M.red);
  mark1.position.set(R_BIG * 0.8, 0, 0.19);
  bigG.add(mark1);
  body.add(bigG);

  // ── 단 풀리(기계 풀리) + 기계 축 + 작은 돌림판 ──
  const drivenG = new THREE.Group();
  drivenG.position.set(XM, YC, 0);
  const db = new Blob();
  STEP_R.forEach((r, k) => {
    db.cyl(r, 0.09, [0, 0, STEP_Z[k]!], 'z', 36);
    db.cyl(r + 0.012, 0.01, [0, 0, STEP_Z[k]! + 0.045], 'z', 36);
  });
  drivenG.add(db.mesh(M.iron));
  const dsh = new Blob().cyl(0.03, 0.96, [0, 0, 0], 'z', 12).box([0.014, 0.014, 0.5], [0.034, 0, 0]);
  drivenG.add(dsh.mesh(M.steel));
  // 기계: 돌아가는 판(앞쪽 끝). 붉은색·흰색 칸이라 빠르기가 보인다
  const disc = new THREE.Group();
  disc.position.set(0, 0, 0.3);
  const dwhite = new Blob().cyl(0.065, 0.02, [0, 0, 0], 'z', 24).mesh(M.white);
  const dred = new Blob();
  for (let k = 0; k < 2; k++) dred.add(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 12, 1, false, k * Math.PI, Math.PI / 2), [0, 0, 0], [Math.PI / 2, 0, 0]);
  disc.add(dwhite, dred.mesh(M.red));
  drivenG.add(disc);
  const mark2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), M.red);
  mark2.position.set(0.045, 0, STEP_Z[0]! + 0.056);
  drivenG.add(mark2);
  body.add(drivenG);

  // ── 톱니바퀴 쌍(톱니바퀴로 바꿀 때만 보임) ──
  const gearBig = new THREE.Mesh(toothed(R_BIG, 40, 0.12), M.brass);
  gearBig.position.set(XD, YC, 0);
  gearBig.visible = false;
  const gearSmall = DIAM.map((_d, k) => {
    const gr = new THREE.Mesh(toothed(STEP_R[k]!, Math.round(STEP_R[k]! * 129), 0.12), M.brass);
    gr.visible = false;
    return gr;
  });
  const gearDrivenG = new THREE.Group();
  gearDrivenG.visible = false;
  gearSmall.forEach((gr) => gearDrivenG.add(gr));
  const gShaft = new Blob().cyl(0.03, 0.96, [0, 0, 0], 'z', 12).box([0.014, 0.014, 0.5], [0.034, 0, 0]).mesh(M.steel);
  gearDrivenG.add(gShaft);
  const gDisc = new THREE.Group();
  gDisc.position.set(0, 0, 0.3);
  gDisc.add(new Blob().cyl(0.065, 0.02, [0, 0, 0], 'z', 24).mesh(M.white), (() => {
    const b = new Blob();
    for (let k = 0; k < 2; k++) b.add(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 12, 1, false, k * Math.PI, Math.PI / 2), [0, 0, 0], [Math.PI / 2, 0, 0]);
    return b.mesh(M.red);
  })());
  gearDrivenG.add(gDisc);
  body.add(gearBig, gearDrivenG);

  // ── 벨트(다시 만든다) ──
  const bt = beltTexture((gg, w, h) => {
    gg.fillStyle = '#4a2a14';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#2e1809';
    gg.fillRect(0, 0, 6, h);
  });
  const beltM = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.75, side: THREE.DoubleSide });
  const beltMesh = new THREE.Mesh(new THREE.BufferGeometry(), beltM);
  const beltHold = new THREE.Group();
  beltHold.add(beltMesh);
  body.add(beltHold);

  collapseKeep(body, [lineG, bigG, drivenG, gearBig, gearDrivenG, beltHold, supG]);
  rigid([bigG, disc, drivenG, supG, gDisc]); // 함께 도는(옮겨 가는) 묶음 안의 부품을 한 메시로

  const ex = new Explode(
    [
      { obj: beltHold, dir: [0, 1, 0.5], dist: 0.34, label: L.belt, labelOffset: [0, 0.38, 0] },
      { obj: drivenG, dir: [1, 0, 0], dist: 0.3, label: L.small, labelOffset: [0, 0.4, 0] },
      { obj: bigG, dir: [-1, 0, 0], dist: 0.3, label: L.big, labelOffset: [0, 0.4, 0] },
      { obj: lineG, dir: [0, 0, -1], dist: 0.22, label: L.line, labelOffset: [0, 0.1, -0.5] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  // ── 체험 상태 ──
  const marker = new Marker(0.1);
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let goal = 0;
  let step = 1; // 0: 100, 1: 200, 2: 400
  let crossed = false;
  let slack = false;
  let gear = false;
  let ok = false;
  let result = '';
  let fast = 1;
  let angBig = 0;
  let angMid = 0;
  let wBigV = 0;
  let wMV = 0;
  let wMTarget = 0;
  let shownRpm = 0;
  let beltZ = 0;
  let rebuilt = '';
  let ui: {
    res: ReturnType<typeof resultLine>;
    meter: { set(k: number, text?: string): void };
    tip: HTMLElement;
    dir: HTMLElement;
    goals: { set(i: number): void };
    ds: { set(i: number): void };
    cross: HTMLButtonElement;
    slack: HTMLButtonElement;
    gear: HTMLButtonElement;
  } | null = null;
  const ideal = (): number => (BASE_RPM * DIAM[2]!) / DIAM[step]!;
  const actual = (): number => (gear ? ideal() : slack ? ideal() * SLIP : ideal());
  const reversed = (): boolean => (gear ? true : crossed);
  const rebuild = (): void => {
    const key = `${step}:${crossed}:${slack}`;
    if (key === rebuilt) return;
    rebuilt = key;
    beltMesh.geometry.dispose();
    const { geo } = beltGeometry({
      c1: [XD, YC],
      r1: R_BIG,
      c2: [XM, YC],
      r2: STEP_R[step]!,
      crossed,
      thick: BELT_T,
      width: BELT_W,
      sag: slack ? 0.06 : 0,
      w0: 0,
      map: (u, v, w) => [u, v, w]
    });
    beltMesh.geometry = geo;
  };
  const gearPos = (): void => {
    const r = STEP_R[step]!;
    gearDrivenG.position.set(XD + R_BIG + r + 0.004, YC, 0);
    gearSmall.forEach((gr, k) => (gr.visible = k === step));
  };
  const paint = (): void => {
    if (!ui) return;
    const a = actual();
    ui.meter.set(Math.min(1, a / 500), fill(T.meterVal, { 수: Math.round(a) }));
    ui.dir.textContent = reversed() ? T.dirRev : T.dirSame;
    ui.tip.textContent = easy ? fill(T.tip, { 지름: DIAM[step]!, 수: Math.round(ideal()) }) : '';
    ui.cross.textContent = crossed ? T.crossOff : T.crossOn;
    ui.cross.classList.toggle('mc-on', crossed);
    ui.cross.disabled = gear;
    ui.slack.textContent = slack ? T.slackOff : T.slackOn;
    ui.slack.classList.toggle('mc-on', slack);
    ui.slack.disabled = gear;
    ui.gear.textContent = gear ? T.beltMode : T.gearMode;
    ui.gear.classList.toggle('mc-on', gear);
  };
  const apply = (): void => {
    rebuild();
    beltHold.visible = !gear;
    gearBig.visible = gear;
    drivenG.visible = !gear;
    gearDrivenG.visible = gear;
    if (gear) gearPos();
    supG.position.x = gear ? gearDrivenG.position.x : XM;
    // 벨트는 고른 단의 높이(z)로 옮겨 걸린다
    paint();
  };
  const clearRes = (): void => {
    result = '';
    ok = false;
    marker.hide();
    ui?.res.set('', '');
  };
  const check = (): void => {
    if (!ui) return;
    marker.hide();
    ok = false;
    const goalG = GOALS[goal]!;
    const a = actual();
    const same = DIAM[step] === 400;
    if (gear && ideal() > 250) {
      result = 'gear';
      ui.res.set('bad', T.failGear);
      marker.at(g, [XD + R_BIG + STEP_R[step]!, YC + 0.05, 0.12], 0);
    } else if (same) {
      result = 'same';
      ui.res.set('bad', T.failSame);
      marker.at(g, [XM, YC + 0.38, 0.0], 0);
    } else if (Math.abs(ideal() - goalG.rpm) > 1) {
      result = 'wrong';
      ui.res.set('bad', T.failWrong);
      marker.at(g, [XM, YC + 0.38, 0.0], 0);
    } else if (reversed() !== goalG.rev) {
      result = goalG.rev ? 'straight' : gear ? 'geardir' : 'cross';
      ui.res.set('bad', goalG.rev ? T.failStraight : gear ? T.failGearDir : T.failCross);
      marker.at(g, [(XD + XM) / 2, YC + 0.05, 0.12], 0);
    } else if (slack && Math.abs(a - goalG.rpm) > 1) {
      result = 'slack';
      ui.res.set('bad', T.failSlack);
      marker.at(g, [(XD + XM) / 2, YC - 0.18, 0.12], 0);
    } else {
      result = 'ok';
      ok = true;
      ui.res.set('ok', T.ok);
      demo = false;
    }
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    goal = 1;
    step = 1;
    crossed = false;
    slack = false;
    gear = false;
    clearRes();
    ui?.goals.set(goal);
    ui?.ds.set(step);
    apply();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(1.0, () => setStep(2));
    tl.add(1.6, () => setStep(1));
    tl.add(1.6, () => setStep(0));
    tl.add(1.4, check);
  };
  const setStep = (k: number): void => {
    step = k;
    ui?.ds.set(k);
    clearRes();
    if (demo) ui?.res.set('info', T.demo);
    apply();
  };
  const setGoal = (k: number): void => {
    goal = k;
    ui?.goals.set(k);
    clearRes();
    apply();
  };

  const view = viewOf(f, 1.9, 1.75, 0.36, 0.45, 0.02);
  const exp = new Exp({
    title: BELT.title,
    line: BELT.line,
    desc: BELT.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      p.text(T.rule, 'mk-exp-note');
      const sec1 = el('div', 'mc-sec', T.pickT);
      p.body.appendChild(sec1);
      const goals = p.choices(T.targets, (i) => setGoal(i), goal);
      const sec2 = el('div', 'mc-sec', T.pickD);
      p.body.appendChild(sec2);
      const ds = p.choices(T.diameters, (i) => setStep(i), step);
      const meter = p.meter(T.meter);
      const dir = el('p', 'mk-exp-note');
      p.body.appendChild(dir);
      const tip = el('div', 'mc-tip');
      p.body.appendChild(tip);
      const [cb, sb, gb] = row(p.body, [
        [T.crossOn, () => {
          crossed = !crossed;
          clearRes();
          apply();
        }],
        [T.slackOn, () => {
          slack = !slack;
          clearRes();
          apply();
        }],
        [T.gearMode, () => {
          gear = !gear;
          clearRes();
          apply();
        }]
      ]);
      const res = resultLine(p.body);
      ui = { res, meter, tip, dir, goals, ds, cross: cb!, slack: sb!, gear: gb! };
      row(p.body, [[T.check, () => {
        if (demo) {
          tl.cancel();
          demo = false;
        }
        check();
      }, true]]);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[BELT.id], B_COLOR),
    exit: () => {
      resetRun();
      ex.set(0, true);
      ui = null;
      setHook('__mcB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    goal: setGoal,
    step: setStep,
    cross: (v: number) => {
      crossed = !!v;
      clearRes();
      apply();
    },
    slack: (v: number) => {
      slack = !!v;
      clearRes();
      apply();
    },
    gear: (v: number) => {
      gear = !!v;
      clearRes();
      apply();
    },
    check,
    reset: resetRun,
    demo: startDemo,
    state: () => ({ id: BELT.id, easy, demo, goal, d: DIAM[step], crossed, slack, gear, rpm: Math.round(actual()), reversed: reversed(), result, ok, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: BELT.id, title: BELT.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: BELT.desc });
  apply();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      // 톱니바퀴로 바꾸면 벨트·기계 풀리는 숨으니 그 이름표도 숨긴다(떼어 보기에서 빈 곳에 이름표만 뜨던 것)
      for (const i of [0, 1]) ex.labels.children[i]!.visible = !gear && ex.value > 0.15;
      const a = actual();
      wBigV = BASE_RPM * VIS;
      wMTarget = (reversed() ? -1 : 1) * a * VIS;
      wMV = ease(wMV, wMTarget, dt0, 5);
      shownRpm = ease(shownRpm, a, dt0, 5);
      angBig += dt0 * wBigV;
      angMid += dt0 * wMV;
      bigG.rotation.z = angBig;
      lineG.rotation.z = angBig;
      gearBig.rotation.z = angBig;
      drivenG.rotation.z = angMid;
      gearDrivenG.rotation.z = angMid;
      // 톱니바퀴를 빠르게 돌리면 거칠게 떤다
      const shake = gear && ideal() > 250 ? 0.004 : 0;
      gearBig.position.set(XD + Math.sin(t * 61) * shake, YC + Math.cos(t * 53) * shake, 0);
      // 벨트 무늬는 큰 축 풀리 둘레 빠르기로 흐른다
      bt.offset.x -= dt0 * wBigV * R_BIG * 4.2;
      // 벨트가 고른 단으로 옮겨 걸린다
      beltZ = ease(beltZ, STEP_Z[step]!, dt0, 7);
      beltHold.position.z = beltZ;
      void ok;
    },
    dispose() {
      setHook('__mcB', null);
    }
  };
}
