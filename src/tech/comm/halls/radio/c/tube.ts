// radio-tube 진공관과 방송의 시작 — 이극관과 삼극관을 나란히 놓은 모형(실제보다 크게 그렸어요)과 신호 그래프.
// 모형 규칙(단순하게 그린 모형): 필라멘트가 달아올라야 전자가 판 쪽으로 가고, 이극관은 교류의 한쪽 물결만 통과시킨다.
// 삼극관은 그리드 전압의 작은 변화가 판 전류의 큰 변화(약 3배 넘게 — 체험용 숫자)가 된다. 방송의 시작 카드는 data.ts 의 글만 쓴다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, OK_COLOR, clamp01, creamBack, inkCss, light, statusLine, subHead, levelChoice, Demo, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { CX } from './text';
import { Exp3, type Part, box, cyl, loc, mergePieces, mesh, panelView, stand, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.tube;
const T = CX.tube;
const SLOT = SLOTS['radio-tube']!;
const PH = 0.8;
const OMEGA = (Math.PI * 2) / 3;
const GAIN = 3.2;
const N_E = 36;

interface Tube {
  group: THREE.Group;
  glass: THREE.Group;
  filament: THREE.Mesh;
  fMat: THREE.MeshStandardMaterial;
  plate: THREE.Group;
  grid: THREE.Group | null;
  elec: THREE.InstancedMesh;
  r: number;
}

export function buildTube(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.15, 0.5, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const eMat = c.P.get('rd:electron', () => new THREE.MeshBasicMaterial({ color: 0x6fd2ff, toneMapped: false }));
  const plateMat = c.P.get('rd:plateMetal', () => new THREE.MeshStandardMaterial({ color: 0x8b9199, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide }));

  // 받침 판 + 뒤판 틀
  box(2.3, 0.04, 0.9, M.woodLight, 0, 0.02, 0, st);
  box(2.1, 1.0, 0.05, M.frame, 0, 1.05, -0.3, st);
  box(2.18, 0.05, 0.08, M.brass, 0, 1.56, -0.3, st);
  box(2.18, 0.05, 0.08, M.brass, 0, 0.54, -0.3, st);

  const makeTube = (x: number, withGrid: boolean): Tube => {
    const g = new THREE.Group();
    g.position.set(x, 0.04, 0.12);
    // 소켓(받침)
    cyl(0.1, 0.12, 0.07, M.ebonite, 0, 0.035, 0, g, 20);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      cyl(0.006, 0.006, 0.05, M.brass, Math.cos(a) * 0.07, -0.0, Math.sin(a) * 0.07, g, 6);
    }
    // 유리관(속은 진공): 몸통과 둥근 머리
    const glass = new THREE.Group();
    const body = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.38, 24, 1, true), M.glass, 0, 0.26, 0, glass);
    void body;
    const top = mesh(new THREE.SphereGeometry(0.115, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, 0, 0.45, 0, glass);
    void top;
    g.add(glass);
    // 필라멘트(가운데 막대 — 켜면 주황빛)
    const fMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, emissive: 0xff7a1a, emissiveIntensity: 0, roughness: 0.5, metalness: 0.4 });
    const filament = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 8), fMat, 0, 0.26, 0, g);
    // 판(바깥 쪽 금속 통, 속이 비어 있음)
    const plate = new THREE.Group();
    const pl = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 24, 1, true), plateMat, 0, 0.26, 0, plate);
    void pl;
    g.add(plate);
    // 그리드(철사 고리를 간격을 두고 감은 것)
    let grid: THREE.Group | null = null;
    if (withGrid) {
      grid = new THREE.Group();
      const rings: { geo: THREE.BufferGeometry; p: [number, number, number]; r: [number, number, number] }[] = [];
      for (let i = 0; i < 9; i++) rings.push({ geo: new THREE.TorusGeometry(0.04, 0.0035, 5, 18), p: [0, 0.14 + i * 0.026, 0], r: [Math.PI / 2, 0, 0] });
      mesh(mergePieces(rings), M.brass, 0, 0, 0, grid);
      g.add(grid);
    }
    // 전자(필라멘트에서 판 쪽으로 — 작은 파란 알갱이)
    const elec = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0065, 6, 5), eMat, N_E);
    elec.frustumCulled = false;
    elec.count = 0;
    g.add(elec);
    dyn.add(g);
    return { group: g, glass, filament, fMat, plate, grid, elec, r: x };
  };
  const diode = makeTube(-0.55, false);
  const triode = makeTube(0.55, true);

  // 그림판(넣은 신호·판 전류)
  const board = new Board(1536, 760, 1.64, 0.81, () => {}, c.bright ? 0.12 : 0.55); // 밝은 모드에서 그래프가 하얗게 날아가지 않게
  board.mesh.position.set(0, 1.05, -0.26);
  dyn.add(board.mesh);

  const st2 = {
    active: false,
    lv: 0 as 0 | 1,
    which: 0 as 0 | 1,
    fil: true,
    ac: false,
    grid: 0,
    gridMoved: 0,
    t: 0,
    hist: new Float32Array(240),
    histIn: new Float32Array(240),
    done: false,
    pulse: 0,
    cur: 0,
    acc: 0,
    flush: false,
    msg: ''
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  let filBtn: HTMLButtonElement | null = null;
  let acBtn: HTMLButtonElement | null = null;
  let gridCtl: { set(v: number): void; input: HTMLInputElement } | null = null;
  let whichCtl: { set(i: number): void } | null = null;
  const demo = new Demo();

  const setMsg = (t: string, k: 'ok' | 'bad' | 'info'): void => {
    if (st2.msg === t) return;
    st2.msg = t;
    status?.set(t, k);
  };

  // 입력·출력 값(시각 t)
  const signal = (t: number): { vin: number; i: number } => {
    const s = st2.ac ? Math.sin(OMEGA * t) : 0;
    if (st2.which === 0) {
      const vin = 0.8 * s;
      return { vin, i: st2.fil ? Math.max(0, vin) : 0 };
    }
    const vg = st2.grid * 0.5 + (st2.ac ? 0.12 * s : 0);
    return { vin: vg, i: st2.fil ? Math.max(0, Math.min(1.1, 0.5 + GAIN * vg)) : 0 };
  };

  const drawBoard = (): void => {
    board.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const ink = inkCss(c.bright);
      const x0 = 70;
      const pw = w - 130;
      const rows = [
        { y: 110, name: st2.which === 0 ? T.rows[0]! : T.inTitle, hh: 200, col: c.bright ? '#c2681a' : '#e0903a' },
        { y: 420, name: st2.which === 0 ? T.rows[1]! : T.outTitle, hh: 270, col: c.bright ? '#1f9a58' : '#2fb36f' }
      ];
      g.textBaseline = 'middle';
      rows.forEach((r, ri) => {
        g.fillStyle = ink;
        g.font = `800 34px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(r.name, x0, r.y - 30);
        g.strokeStyle = 'rgba(127,127,127,0.4)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x0, r.y + r.hh / 2);
        g.lineTo(x0 + pw, r.y + r.hh / 2);
        g.stroke();
        g.strokeStyle = r.col;
        g.lineWidth = 6;
        g.beginPath();
        const arr = ri === 0 ? st2.histIn : st2.hist;
        for (let i = 0; i < arr.length; i++) {
          const x = x0 + (i / (arr.length - 1)) * pw;
          // 두 줄이 같은 눈금(±1)이라 크기를 바로 견줄 수 있다
          const v = ri === 0 ? arr[i]! : arr[i]! - (st2.which === 0 ? 0 : 0.5);
          const y = r.y + r.hh / 2 - v * (r.hh / 2) * 0.9;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      });
      g.fillStyle = ink;
      g.font = `700 26px ${FONT}`;
      g.fillText(st2.which === 0 ? T.diodeOne : S.exp.okTriode, x0, h - 28);
    });
  };

  const evaluate = (): void => {
    if (!st2.active) return;
    if (!st2.fil) {
      setMsg(S.exp.noFilament, 'bad');
      return;
    }
    if (st2.which === 0) {
      if (st2.ac) {
        if (!st2.done) st2.done = true;
        setMsg(S.exp.okDiode, 'ok');
      } else setMsg(T.hintAc, 'info');
    } else if (st2.ac && st2.gridMoved >= 2) {
      st2.done = true;
      setMsg(S.exp.okTriode, 'ok');
    } else if (!st2.ac) setMsg(T.hintAc, 'info');
    else setMsg(T.gridHint, 'info');
  };

  // 떼어 보기: 유리관을 위로 열어 필라멘트·판·그리드를 보인다
  const ex = new Explode(
    [
      { obj: triode.glass, dir: [0, 1, 0], dist: 0.45, label: S.tags.glass, labelOffset: [0, 0.5, 0] },
      { obj: triode.plate, dir: [1, 0.3, 0], dist: 0.18, label: S.tags.plate, labelOffset: [0.04, 0.2, 0] },
      { obj: triode.grid!, dir: [-1, 0.3, 0], dist: 0.18, label: S.tags.grid, labelOffset: [0, 0.2, 0] },
      { obj: triode.filament, dir: [0, 0.2, 0.8], dist: 0.16, label: S.tags.filament, labelOffset: [0, 0.22, 0] },
      { obj: diode.glass, dir: [0, 1, 0], dist: 0.45 }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.05 }
  );
  triode.group.add(ex.labels);

  const TG = S.tags;
  tags.add(TG.glass, loc(px, PH, pz, yaw, 0.55, 0.78, 0.12), { yaw, color: C_COLOR });
  tags.add(TG.filament, loc(px, PH, pz, yaw, 0.4, 0.42, 0.28), { yaw, color: C_COLOR });
  tags.add(TG.plate, loc(px, PH, pz, yaw, 0.82, 0.38, 0.28), { yaw, color: C_COLOR });
  tags.add(TG.grid, loc(px, PH, pz, yaw, 0.55, 0.62, 0.3), { yaw, color: C_COLOR });
  tags.add(T.pick[0]!, loc(px, PH, pz, yaw, -0.55, 0.78, 0.12), { yaw, color: C_COLOR });
  tags.add(T.pick[1]!, loc(px, PH, pz, yaw, 0.55, 0.9, 0.12), { yaw, color: C_COLOR });
  const gate = tagGate(c, 'radio:ctags');
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.7, pz], { intensity: 150, angle: 0.5, lens: 'warm', color: 0xffe0b8 });

  const reset = (): void => {
    demo.stop();
    st2.fil = st2.lv === 0;
    st2.ac = false;
    st2.grid = 0;
    st2.gridMoved = 0;
    st2.done = false;
    st2.msg = '';
    filBtn?.classList.toggle('is-on', st2.fil);
    if (filBtn) filBtn.textContent = `${S.exp.filament}${st2.fil ? ` — ${T.filamentOn}` : ''}`;
    acBtn?.classList.remove('is-on');
    gridCtl?.set(0);
    st2.hist.fill(0);
    st2.histIn.fill(0);
    evaluate();
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    cards: S.cards,
    also: S.also,
    more: S.more,
    notes: ['bigger', 'simple', 'exp'],
    get view() {
      return panelView(px, PH + 0.3, pz, yaw, 3.3, 0.9, 0.12);
    },
    get viewPhone() {
      return panelView(px, PH + 0.5, pz, yaw, 3.5, 0.85, 0);
    },
    orbit: [1.6, 6],
    build(x, p) {
      st2.active = true;
      levelChoice(p, (lv) => {
        st2.lv = lv;
        reset();
      }, st2.lv);
      status = statusLine(p);
      whichCtl = p.choices(T.pick, (i) => {
        st2.which = i === 0 ? 0 : 1;
        st2.msg = '';
        evaluate();
      }, st2.which);
      filBtn = p.button(S.exp.filament, () => {
        demo.stop();
        st2.fil = !st2.fil;
        filBtn!.classList.toggle('is-on', st2.fil);
        filBtn!.textContent = `${S.exp.filament}${st2.fil ? ` — ${T.filamentOn}` : ''}`;
        evaluate();
      }, true);
      acBtn = p.button(S.exp.ac, () => {
        demo.stop();
        st2.ac = !st2.ac;
        acBtn!.classList.toggle('is-on', st2.ac);
        evaluate();
      }, true);
      subHead(p, S.exp.grid);
      gridCtl = p.slider({
        label: S.exp.grid,
        min: -1,
        max: 1,
        step: 0.1,
        value: st2.grid,
        format: (v) => v.toFixed(1),
        ends: [T.gridLow, T.gridHigh],
        onInput: (v) => {
          if (Math.abs(v - st2.grid) > 1e-6) st2.gridMoved++;
          st2.grid = v;
          if (st2.which === 0) {
            st2.which = 1;
            whichCtl?.set(1);
          }
          evaluate();
        }
      });
      meter = p.meter(T.plate);
      explodeSlider(p, ex);
      p.button(TEXT.ui.demo, () => startDemo());
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt, t) {
      void t;
      demo.update(dt);
      ex.update(dt);
      st2.t += dt;
      st2.pulse += dt;
      const { vin, i } = signal(st2.t);
      st2.cur += (i - st2.cur) * Math.min(1, dt * 12);
      // 그래프 기록(오른쪽으로 흘러가듯 — 앞을 밀고 새 값을 끝에)
      const step = 1 / 60;
      let acc = st2.acc + dt;
      while (acc >= step) {
        acc -= step;
        st2.hist.copyWithin(0, 1);
        st2.histIn.copyWithin(0, 1);
        const s2 = signal(st2.t - acc);
        st2.hist[st2.hist.length - 1] = s2.i;
        st2.histIn[st2.histIn.length - 1] = s2.vin;
        st2.flush = true;
      }
      st2.acc = acc;
      if (st2.flush) {
        st2.flush = false;
        drawBoard();
      }
      meter?.set(clamp01(st2.cur / 1.1), '');
      // 필라멘트 달아오름
      for (const tb of [diode, triode]) {
        const target = st2.fil ? 1 : 0;
        const cur = tb.fMat.emissiveIntensity;
        tb.fMat.emissiveIntensity = cur + (target * 3 - cur) * Math.min(1, dt * 4);
      }
      // 전자 알갱이: 지금 전류가 클수록 많이, 판 쪽으로만
      const live = st2.which === 0 ? diode : triode;
      const other = st2.which === 0 ? triode : diode;
      other.elec.count = 0;
      const k = clamp01(st2.cur / 1.1);
      live.elec.count = Math.round(k * N_E);
      const m = new THREE.Matrix4();
      for (let n = 0; n < live.elec.count; n++) {
        const u = (st2.t * 0.9 + n / N_E) % 1;
        const a = (n * 2.399963) % (Math.PI * 2);
        const r = 0.012 + u * (0.068 - 0.012);
        const y = 0.14 + ((n * 0.37) % 1) * 0.24;
        m.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
        live.elec.setMatrixAt(n, m);
      }
      live.elec.instanceMatrix.needsUpdate = true;
      // 고른 관을 조금 앞으로
      live.group.position.z += (0.14 - live.group.position.z) * Math.min(1, dt * 6);
      other.group.position.z += (0.04 - other.group.position.z) * Math.min(1, dt * 6);
      void vin;
    },
    exit() {
      st2.active = false;
      demo.stop();
      ex.set(0, true);
      for (const tb of [diode, triode]) {
        tb.elec.count = 0;
        tb.fMat.emissiveIntensity = 0;
      }
      status = null;
      meter = null;
      filBtn = null;
      acBtn = null;
      gridCtl = null;
      whichCtl = null;
      gate(true);
    }
  });

  function startDemo(): void {
    reset();
    status?.set(S.exp.demo, 'info');
    demo.start([
      { at: 0.4, run: () => { st2.which = 0; whichCtl?.set(0); st2.fil = true; filBtn?.classList.add('is-on'); } },
      { at: 1.2, run: () => { st2.ac = true; acBtn?.classList.add('is-on'); evaluate(); } },
      { at: 5.5, run: () => { st2.which = 1; whichCtl?.set(1); st2.msg = ''; evaluate(); } },
      { at: 6.5, run: () => { st2.grid = 0.3; st2.gridMoved = 3; gridCtl?.set(0.3); evaluate(); } },
      { at: 9.5, run: () => { st2.grid = -0.2; gridCtl?.set(-0.2); } },
      { at: 12, run: () => status?.set(TEXT.ui.demoEnd, 'info') }
    ]);
  }

  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.1, experience: exp });
  void OK_COLOR;
  return { stations: 1, update() {} };
}
