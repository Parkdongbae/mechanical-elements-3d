// telegraph-electromagnet 못에 전선 감기(전자석) — 쇠막대에 감은 전선, 전지 상자, 단추, 쇠 클립 쟁반, 전선 곁 나침반.
// 전류의 길: 전지 + → 전선 → 감은 전선(위 → 아래) → 단추 → 전지 − → 전지 속 → + (닫힌 길). 단추를 끊으면 클립이 떨어진다.
// 클립 수 = 감은 수 × 전지 수 × 0.1(쇠막대일 때, 전선을 감싸지 않으면 0.4배, 나무면 0) — 체험용 숫자.

import * as THREE from 'three';
import { type Ctx, type TagBag, deskPlinth, light, ease, rng, A_COLOR, OIL } from '../common';
import { A, UI, fill } from '../data';
import { TX } from './text';
import { Exp2, statusBox, btnRow, hint, addPhotos, addNote, Flow, polyPath, polyWire, makeCompass, PolyCurve } from './ui';
import type { Part } from './volta';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { Explode } from '../../../../shared/explode';
import { note3d, noteEl } from '../../../../shared/note';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';
import type { ExpPanel } from '../../../../../musk/kit/ui';

const T = A.electromagnet;
const X = -20.2;
const Z = 6.5;
const DESK = 0.9;
const NAIL_TOP = 1.6;
const NAIL_BOT = 1.2;
const COIL_TOP = 1.52;
const COIL_BOT = 1.27;
const NCLIP = 24;
const TIP_Y = NAIL_BOT;
const TRAY_Y = DESK + 0.03;
const BX = X - 0.66; // 전지 상자
const KX = X + 0.62; // 단추
const WZ = Z + 0.34; // 아래 되돌이 전선의 z
const TAU = Math.PI * 2;

function clipsFor(turns: number, cells: number, iron: boolean, insulated: boolean): number {
  if (!iron) return 0;
  return Math.min(NCLIP, Math.round(turns * cells * 0.1 * (insulated ? 1 : 0.4)));
}

export function buildMagnet(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const root = new THREE.Group();
  root.name = 'telegraph:magnet';
  k.root.add(root);
  deskPlinth(c, X, Z, 1.05, 0.62, DESK, 0, true);

  // ── 받침대: 판 + 기둥 + 못을 잡는 팔 ──
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.08), M.woodDark);
  stand.position.set(X, DESK + 0.39, Z - 0.3);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.3), M.woodDark);
  arm.position.set(X, NAIL_TOP + 0.04, Z - 0.15);
  c.statics.add(stand, arm);
  // 클립 쟁반
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 28), M.brassDark);
  tray.position.set(X, DESK + 0.01, Z);
  const trayGroup = new THREE.Group();
  trayGroup.add(tray);
  trayGroup.position.set(0, 0, 0);
  root.add(trayGroup);

  // ── 못(쇠막대)과 감은 전선 ──
  const nailMat = M.iron;
  const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, NAIL_TOP - NAIL_BOT, 12), nailMat);
  nail.position.set(X, (NAIL_TOP + NAIL_BOT) / 2, Z);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 14), nailMat);
  head.position.set(X, NAIL_TOP + 0.004, Z);
  const core = new THREE.Group();
  core.add(nail, head);
  root.add(core);
  const woodRod = c.P.get('tg:woodRod', () => new THREE.MeshStandardMaterial({ color: 0xa77a4c, roughness: 0.6 }));
  const coilGroup = new THREE.Group();
  root.add(coilGroup);
  const coilMesh = new THREE.Mesh(new THREE.BufferGeometry(), M.coil);
  coilGroup.add(coilMesh);
  const bareMat = c.P.get('tg:bareCu', () => new THREE.MeshStandardMaterial({ color: 0xe08a4f, metalness: 0.95, roughness: 0.2 }));
  let coilPts: THREE.Vector3[] = [];
  function buildCoil(turns: number): void {
    const n = turns * 14;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = u * turns * TAU;
      pts.push(new THREE.Vector3(X + Math.cos(a) * 0.026, COIL_TOP - u * (COIL_TOP - COIL_BOT), Z + Math.sin(a) * 0.026));
    }
    coilPts = pts;
    coilMesh.geometry.dispose();
    const curve = new PolyCurve(pts);
    coilMesh.geometry = new THREE.TubeGeometry(curve, Math.min(900, n), turns > 40 ? 0.0028 : 0.0036, 5, false);
  }
  buildCoil(10);

  // ── 전지 상자(유리 단지 셋 — 쓰는 개수만 보임) ──
  const bat = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.74), M.woodDark);
  box.position.set(BX, DESK + 0.05, Z);
  bat.add(box);
  const jars: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const j = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.15, 16), M.glassJar);
    glass.position.y = 0.075;
    const zin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), M.zinc);
    zin.position.set(-0.02, 0.085, 0);
    const cu = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), M.copper);
    cu.position.set(0.02, 0.085, 0);
    j.add(glass, zin, cu);
    j.position.set(BX, DESK + 0.1, Z - 0.22 + i * 0.22);
    bat.add(j);
    jars.push(j);
  }
  root.add(bat);
  // 단자(+ 앞쪽 끝, − 뒤쪽 끝)와 이름표
  const tPlus: [number, number, number] = [BX, DESK + 0.13, Z - 0.34];
  const tMinus: [number, number, number] = [BX, DESK + 0.13, Z + 0.34];
  for (const t of [tPlus, tMinus]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 10), M.brass);
    s.position.set(t[0], t[1] - 0.025, t[2]);
    c.statics.add(s);
  }

  // ── 단추(황동 받침 + 눌리는 단추) ──
  const keyG = new THREE.Group();
  const keyBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.12), M.woodDark);
  keyBase.position.set(KX, DESK + 0.02, WZ);
  const keyPost = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8), M.brass);
  keyPost.position.set(KX, DESK + 0.07, WZ);
  const keyBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), M.brass);
  keyBtn.position.set(KX, DESK + 0.12, WZ);
  keyG.add(keyBase, keyPost, keyBtn);
  root.add(keyG);

  // ── 나침반(되돌이 전선 아래) ──
  const compX = X - 0.15;
  const comp = makeCompass(c, root, compX, DESK + 0.002, WZ, 0.085);
  comp.set(Math.PI / 2);
  const compMark = new THREE.Group();
  compMark.position.set(compX, DESK + 0.03, WZ);
  root.add(compMark);

  // ── 전선(닫힌 길): + → 위로 돌아 감은 전선 위 끝 → (감은 전선) → 아래 끝 → 단추 → 나침반 위 → − ──
  // 공중에 뜬 선이 되지 않게: 상자 끝 → 책상 위 → 받침 기둥을 따라 위로 → 팔 위 → 감은 전선 위 끝
  const yHi = NAIL_TOP + 0.075;
  const leadA: [number, number, number][] = [
    tPlus,
    [BX, DESK + 0.13, Z - 0.4],
    [BX, DESK + 0.006, Z - 0.4],
    [X + 0.056, DESK + 0.006, Z - 0.4],
    [X + 0.056, DESK + 0.006, Z - 0.3],
    [X + 0.056, yHi, Z - 0.3],
    [X + 0.034, yHi, Z - 0.3],
    [X + 0.034, yHi, Z],
    [X + 0.026, COIL_TOP, Z]
  ];
  const wireTop = polyWire(leadA, 0.0045, M.copper);
  mergeStatic(wireTop);
  root.add(wireTop);
  const wireBot = new THREE.Group();
  root.add(wireBot);
  let flowCurve: PolyCurve | null = null;
  function buildBottomLead(): void {
    const e = coilPts[coilPts.length - 1]!;
    const pts: [number, number, number][] = [
      [e.x, e.y, e.z],
      [e.x + 0.03, COIL_BOT - 0.04, Z + 0.02],
      [e.x + 0.03, COIL_BOT - 0.05, WZ],
      [KX, COIL_BOT - 0.05, WZ],
      [KX, DESK + 0.145, WZ]
    ];
    const back: [number, number, number][] = [[KX, DESK + 0.075, WZ], [KX + 0.09, DESK + 0.075, WZ], [KX + 0.09, DESK + 0.075, WZ + 0.12], [BX + 0.13, DESK + 0.075, WZ + 0.12], [BX + 0.13, DESK + 0.075, tMinus[2]], [tMinus[0], DESK + 0.075, tMinus[2]], tMinus];
    while (wireBot.children.length) {
      const o = wireBot.children[0] as THREE.Group;
      o.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
      wireBot.remove(o);
    }
    wireBot.add(polyWire(pts, 0.0045, M.copper), polyWire(back, 0.0045, M.copper));
    mergeStatic(wireBot);
    // 전류가 도는 길(닫힘): + → 위 끝 → 감은 선 → 아래 끝 → 단추 → − → 전지 속 → +
    const loop: [number, number, number][] = [
      ...leadA.map((p) => [...p] as [number, number, number]),
      ...coilPts.map((p) => [p.x, p.y, p.z] as [number, number, number]),
      ...pts.slice(1),
      ...back.slice(0),
      [tMinus[0], tMinus[1] - 0.02, tMinus[2]],
      [tPlus[0], tPlus[1] - 0.02, tPlus[2]]
    ];
    flowCurve = polyPath(loop, true);
    flow.setPath(flowCurve);
  }
  const flow = new Flow(14, 0.0095, M.current);
  root.add(flow.mesh);
  buildBottomLead();

  // ── 쇠 클립 ──
  const clipGeo = new THREE.TorusGeometry(0.011, 0.0017, 5, 12);
  clipGeo.scale(1.7, 1, 1);
  const clipMat = c.P.get('tg:clip', () => new THREE.MeshStandardMaterial({ color: 0xcfd4d9, metalness: 0.9, roughness: 0.3 }));
  const clips = new THREE.InstancedMesh(clipGeo, clipMat, NCLIP);
  clips.frustumCulled = false;
  root.add(clips);
  const rnd = rng(11);
  const rest: THREE.Vector3[] = [];
  const cur: THREE.Vector3[] = [];
  const ang: number[] = [];
  const att: number[] = [];
  for (let i = 0; i < NCLIP; i++) {
    const a = rnd() * TAU;
    const rr = 0.03 + rnd() * 0.11;
    rest.push(new THREE.Vector3(X + Math.cos(a) * rr, TRAY_Y + 0.004 + (i % 3) * 0.003, Z + Math.sin(a) * rr));
    cur.push(rest[i]!.clone());
    ang.push(rnd() * TAU);
    att.push(0);
  }
  const attachPos = (i: number): THREE.Vector3 => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return new THREE.Vector3(X + (col - 1) * 0.02, TIP_Y - 0.03 - row * 0.024 - (col === 1 ? 0 : 0.012), Z + (col === 1 ? 0 : (col - 1) * 0.004));
  };

  // ── 이름표(정적) ──
  const L = T.labels;
  tags.add(L.core, [X + 0.1, NAIL_TOP + 0.03, Z + 0.05], { color: A_COLOR });
  tags.add(L.coil, [X + 0.16, 1.4, Z + 0.12], { color: A_COLOR });
  tags.add(L.battery, [BX, DESK + 0.36, Z], { color: A_COLOR });
  tags.add(L.button, [KX, DESK + 0.3, WZ + 0.1], { color: A_COLOR });
  tags.add(L.clips, [X + 0.25, DESK + 0.2, Z - 0.12], { color: A_COLOR });
  tags.add(L.compass, [compX, DESK + 0.2, WZ + 0.06], { color: A_COLOR });
  const sz = note3d('size', c.bright, 0.07);
  sz.position.set(X + 0.55, DESK + 0.1, Z - 0.35);
  root.add(sz);
  light(c, [X, 5.6, Z + 1.4], [X, 1.2, Z], { intensity: 170, angle: 0.42, lens: 'warm', color: OIL });

  const frames: THREE.Group[] = [];
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + frames.length * 1.0, 1.8, 13.85);
      f.rotation.y = Math.PI;
      k.root.add(f);
      frames.push(f);
    }
  }

  // ── 분해 보기(감은 전선을 풀어 쇠막대만 남기기) ──
  const ex = new Explode(
    [
      { obj: core, label: L.core, labelOffset: [0.13, 0.08, 0] },
      { obj: coilGroup, dir: [1, 0, 0], dist: 0.42, label: L.coil, labelOffset: [0, 0.2, 0] },
      { obj: bat, label: L.battery, labelOffset: [0, 0.25, 0] },
      { obj: keyG, label: L.button, labelOffset: [0, 0.14, 0] },
      { obj: trayGroup, label: L.clips, labelOffset: [0.2, 0.05, 0] },
      { obj: compMark, label: L.compass, labelOffset: [0, 0.12, 0.05] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.05 }
  );
  root.add(ex.labels);

  // ── 상태 ──
  let active = false;
  let mode = 0;
  let turns = 10;
  let cells = 1;
  let iron = true;
  let insulated = true;
  let connected = false;
  let goal = 4;
  let wasOn = false;
  let compDev = 0;
  let demo = false;
  let demoT = 0;
  let demoStep = 0;
  let ui: { status: ReturnType<typeof statusBox>; meter: ReturnType<ExpPanel['meter']>; turnsSlider: { set(v: number): void } } | null = null;
  let btnConn: HTMLButtonElement | undefined;
  let spreadK = 0;

  const nClips = (): number => clipsFor(turns, cells, iron, insulated);

  function apply(report = true): void {
    jars.forEach((j, i) => (j.visible = i < cells));
    core.children.forEach((m) => ((m as THREE.Mesh).material = iron ? M.iron : woodRod));
    coilMesh.material = insulated ? M.coil : bareMat;
    keyBtn.position.y = DESK + (connected ? 0.108 : 0.12);
    if (btnConn) btnConn.textContent = connected ? TX.disconnect : T.exp.connect;
    if (btnConn) btnConn.classList.toggle('is-on', connected);
    const n = connected ? nClips() : 0;
    ui?.meter.set(n / NCLIP, fill(UI.count, { n }));
    if (!ui || !report) return;
    if (!connected) {
      ui.status.set(wasOn ? T.exp.failOpen : mode === 0 ? `${T.exp.easy} ${fill(T.exp.task, { n: goal })}` : fill(T.exp.task, { n: goal }), wasOn ? 'bad' : 'info');
      hint(btnConn, mode === 0);
      return;
    }
    hint(btnConn, false);
    if (!iron) ui.status.set(T.exp.failWood, 'bad');
    else if (!insulated) ui.status.set(`${T.exp.failBare} (${fill(UI.count, { n })})`, 'bad');
    else if (n >= goal) ui.status.set(`${T.exp.success} · ${T.exp.successMore} (${fill(UI.count, { n })})`, 'ok');
    else ui.status.set(`${fill(T.exp.task, { n: goal })} (${fill(UI.count, { n })})`, 'info');
  }

  function setConn(on: boolean): void {
    if (on === connected) return;
    wasOn = connected;
    connected = on;
    apply();
    if (on) wasOn = false;
  }

  function rebuild(): void {
    buildCoil(turns);
    buildBottomLead();
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.5, 2.2, Z + 3.0], target: [X + 0.1, 1.2, Z] },
    orbit: [1.2, 6],
    build(_x, p) {
      active = true;
      mode = 0;
      goal = 4;
      turns = 10;
      cells = 1;
      iron = true;
      insulated = true;
      connected = false;
      wasOn = false;
      p.choices(TX.levels, (i) => {
        mode = i;
        goal = i === 0 ? 4 : T.exp.goal;
        wasOn = false;
        connected = false;
        apply();
      });
      const status = statusBox(p, `${T.exp.easy} ${fill(T.exp.task, { n: goal })}`);
      p.text(T.exp.core, 'mk-exp-note');
      p.choices([T.exp.coreIron, T.exp.coreWood], (i) => {
        iron = i === 0;
        apply();
      });
      const turnsSlider = p.slider({
        label: T.exp.turns,
        min: 5,
        max: 60,
        step: 5,
        value: turns,
        format: (v) => fill(UI.turns, { n: v }),
        ends: UI.fewMany,
        onInput: (v) => {
          turns = v;
          rebuild();
          apply();
        }
      });
      p.text(T.exp.cells, 'mk-exp-note');
      p.choices(['1', '2', '3'], (i) => {
        cells = i + 1;
        apply();
      });
      p.text(T.exp.insulate, 'mk-exp-note');
      p.choices(UI.onOff, (i) => {
        insulated = i === 0;
        buildCoil(turns);
        buildBottomLead();
        apply();
      });
      const row = btnRow(p, [
        { label: T.exp.connect, primary: true, onClick: () => !demo && setConn(!connected) },
        {
          label: TX.demo,
          onClick: () => {
            demo = true;
            demoStep = 0;
            demoT = 0;
            connected = false;
            iron = true;
            insulated = true;
            cells = 2;
            turns = 5;
            rebuild();
            turnsSlider.set(5);
            status.set(T.exp.demo, 'info');
            apply(false);
          }
        }
      ]);
      btnConn = row[0];
      const meter = p.meter(T.exp.clips);
      const c1 = p.card();
      const [t1a, t1b] = T.exp.card1.split(': ');
      c1.set(t1b ?? '', t1a ?? '', '');
      const c2 = p.card();
      const [t2a, t2b] = T.exp.card2.split(': ');
      c2.set(t2b ?? '', t2a ?? '', '');
      p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        step: 1,
        value: 0,
        format: (v) => `${v}%`,
        ends: UI.explodeEnds,
        onInput: (v) => {
          spreadK = v / 100;
          ex.set(spreadK);
        }
      });
      addNote(p, 'exp');
      ui = { status, meter, turnsSlider };
      apply();
    },
    tail(_x, p) {
      const d = p.text(T.also, 'mk-exp-note');
      d.appendChild(noteEl('exp'));
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
    },
    exit() {
      active = false;
      demo = false;
      connected = false;
      turns = 10;
      cells = 1;
      iron = true;
      insulated = true;
      rebuild();
      apply(false);
      ex.set(0, true);
      spreadK = 0;
      ui = null;
      btnConn = undefined;
      flow.on = false;
    }
  });

  c.kit.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.3, experience: exp });

  const q = new THREE.Quaternion();
  const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const m4 = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  apply(false);

  return {
    update(dt) {
      if (!active) {
        // 쟁반 위 클립은 제자리
      }
      ex.update(dt);
      if (demo) {
        demoT -= dt;
        if (demoT <= 0) {
          if (demoStep === 0) connected = true;
          else if (demoStep === 1) { turns = 10; rebuild(); ui?.turnsSlider.set(10); }
          else if (demoStep === 2) { turns = 20; rebuild(); ui?.turnsSlider.set(20); }
          else if (demoStep === 3) { turns = 40; rebuild(); ui?.turnsSlider.set(40); }
          else demo = false;
          demoStep++;
          demoT = 1.6;
          apply(false);
        }
      }
      const n = connected && iron ? nClips() : 0;
      // 클립: 끌려 올라가거나 떨어진다
      for (let i = 0; i < NCLIP; i++) {
        const on = i < n && connected;
        const tgt = on ? attachPos(i) : rest[i]!;
        cur[i]!.x = ease(cur[i]!.x, tgt.x, dt, on ? 9 : 6);
        cur[i]!.z = ease(cur[i]!.z, tgt.z, dt, on ? 9 : 6);
        // 올라올 때는 부드럽게, 떨어질 때는 중력처럼 빠르게
        cur[i]!.y = on ? ease(cur[i]!.y, tgt.y, dt, 7) : Math.max(tgt.y, cur[i]!.y - dt * (0.6 + (cur[i]!.y - tgt.y) * 5));
        const h = (cur[i]!.y - TRAY_Y) / (TIP_Y - TRAY_Y);
        att[i] = ease(att[i]!, on ? 1 : 0, dt, 8);
        const rz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang[i]!);
        q.copy(q0).premultiply(rz).slerp(new THREE.Quaternion(), Math.max(0, Math.min(1, att[i]! * 0.9 + h * 0.1)));
        m4.compose(cur[i]!, q, one);
        clips.setMatrixAt(i, m4);
      }
      clips.instanceMatrix.needsUpdate = true;
      // 나침반 바늘(전선 곁에서 전류가 흐르면 기운다)
      const devTo = connected ? 0.38 * cells : 0;
      compDev = ease(compDev, devTo, dt, 5);
      comp.set(Math.PI / 2 + compDev);
      flow.on = connected && spreadK < 0.05;
      flow.speed = 0.1 + 0.04 * cells;
      flow.update(dt);
    }
  };
}
