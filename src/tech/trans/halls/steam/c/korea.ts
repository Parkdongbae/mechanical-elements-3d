// steam-korea 「경인선과 서울의 전차」 — 네모 받침 위 작은 철길 모형(단순하게 그린 모형).
//   뒤쪽 철길: 노량진(동쪽, 보는 사람 왼쪽) → 제물포(서쪽, 오른쪽)로 달리는 모갈형 기관차 + 손님 차 + 짐 차.
//   앞쪽 철길: 서울의 전차(전기로 가는 차) — 전선 · 전기를 받는 막대.
// 체험 ① 처음 갖춘 차의 수를 맞춘 뒤(4대·6량·28량) 열차를 보내 걸린 시간을 읽는다(틀린 수·틀린 시간은 까닭 글).
//     ② 전선에 전기를 흘리고 전차를 보낸다(전기가 없으면 멈춘다는 까닭 글).
// 움직이는 것(열차·전차·바퀴·김·전선)은 kit.root 아래에 따로, 받침·철길·역은 c.statics 에 둔다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Part, TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, boxPlinth, ease, C_COLOR, GAS } from '../common';
import { KOREA, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const X = KOREA.expTrain;
const T = KOREA.expTram;

const H = 0.8;
const RAIL_TOP = 0.035; // 받침 윗면 위 레일 윗면 높이
const TRAIN_FRONT_START = 16.84;
const TRAIN_FRONT_END = 15.45;
const RUN_SECS = 7;

function addBox(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function addCyl(g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, seg = 14): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, seg), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** 바퀴 묶음: 원판(어두운 쇠)과 크랭크 핀(황동) 두 개의 InstancedMesh — 굴러 가는 것이 보이게 */
class Wheels {
  readonly group = new THREE.Group();
  private disc: THREE.InstancedMesh;
  private pin: THREE.InstancedMesh;
  private d = new THREE.Object3D();
  constructor(c: Ctx, readonly list: { x: number; z: number; r: number }[]) {
    const dg = new THREE.CylinderGeometry(1, 1, 0.1, 16);
    dg.rotateX(Math.PI / 2);
    const pg = new THREE.CylinderGeometry(0.16, 0.16, 0.17, 8);
    pg.rotateX(Math.PI / 2);
    pg.translate(0.62, 0, 0);
    this.disc = new THREE.InstancedMesh(dg, c.M.ironDark, list.length);
    this.pin = new THREE.InstancedMesh(pg, c.M.brass, list.length);
    this.disc.frustumCulled = false;
    this.pin.frustumCulled = false;
    this.group.add(this.disc, this.pin);
    this.set(0, 0);
  }
  /** travel: 달린 거리(+x 방향이 양수) */
  set(_x: number, travel: number): void {
    this.list.forEach((w, i) => {
      this.d.position.set(w.x, RAIL_TOP + w.r, w.z);
      this.d.rotation.set(0, 0, -travel / w.r);
      this.d.scale.set(w.r, w.r, 0.12);
      this.d.updateMatrix();
      this.disc.setMatrixAt(i, this.d.matrix);
      this.pin.setMatrixAt(i, this.d.matrix);
    });
    this.disc.instanceMatrix.needsUpdate = true;
    this.pin.instanceMatrix.needsUpdate = true;
  }
}

/** 모갈형 기관차 + 손님 차 둘 + 짐 차 둘(앞이 −x, 몸 길이는 +x 방향. 원점 = 맨 앞) */
function buildTrain(c: Ctx): { body: THREE.Group; wheels: { x: number; z: number; r: number }[] } {
  const M = c.M;
  const g = new THREE.Group();
  const wheels: { x: number; z: number; r: number }[] = [];
  const wz = 0.07;
  const addW = (x: number, r: number): void => {
    wheels.push({ x, z: -wz, r }, { x, z: wz, r });
  };
  // 기관차(0 ~ 0.5)
  addBox(g, M.ironDark, 0.5, 0.03, 0.17, 0.25, 0.07, 0);
  addCyl(g, M.green, 0.065, 0.065, 0.36, 'x', 0.2, 0.15, 0);
  addCyl(g, M.ironDark, 0.067, 0.067, 0.04, 'x', 0.03, 0.15, 0);
  addCyl(g, M.ironDark, 0.022, 0.034, 0.14, 'y', 0.05, 0.28, 0);
  addCyl(g, M.brass, 0.04, 0.04, 0.012, 'y', 0.05, 0.352, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), M.brass);
  dome.position.set(0.2, 0.225, 0);
  g.add(dome);
  addBox(g, M.green, 0.14, 0.17, 0.16, 0.42, 0.175, 0);
  addBox(g, M.ironDark, 0.17, 0.02, 0.19, 0.42, 0.275, 0);
  addBox(g, M.paper, 0.003, 0.05, 0.05, 0.42, 0.2, 0.082);
  addBox(g, M.paper, 0.003, 0.05, 0.05, 0.42, 0.2, -0.082);
  addBox(g, M.red, 0.2, 0.07, 0.03, 0.22, 0.12, 0.09);
  addBox(g, M.red, 0.2, 0.07, 0.03, 0.22, 0.12, -0.09);
  addBox(g, M.iron, 0.018, 0.03, 0.17, 0.0, 0.07, 0);
  addW(0.07, 0.03);
  addW(0.2, 0.048);
  addW(0.3, 0.048);
  addW(0.4, 0.048);
  // 손님 차 둘
  let s = 0.5 + 0.06;
  for (let i = 0; i < 2; i++) {
    const cx = s + 0.15;
    addBox(g, M.woodDark, 0.3, 0.025, 0.14, cx, 0.065, 0);
    addBox(g, M.wood, 0.3, 0.1, 0.14, cx, 0.13, 0);
    addBox(g, M.red, 0.3, 0.015, 0.142, cx, 0.085, 0);
    addBox(g, M.ironDark, 0.32, 0.015, 0.16, cx, 0.188, 0);
    for (let k = 0; k < 3; k++) {
      for (const sg of [-1, 1]) addBox(g, M.paper, 0.05, 0.045, 0.003, cx - 0.09 + k * 0.09, 0.15, sg * 0.0715);
    }
    addW(cx - 0.09, 0.03);
    addW(cx + 0.09, 0.03);
    s += 0.36;
  }
  // 짐 차 둘
  for (let i = 0; i < 2; i++) {
    const cx = s + 0.13;
    addBox(g, M.woodDark, 0.26, 0.02, 0.14, cx, 0.075, 0);
    addBox(g, M.woodDark, 0.26, 0.05, 0.012, cx, 0.108, 0.064);
    addBox(g, M.woodDark, 0.26, 0.05, 0.012, cx, 0.108, -0.064);
    addBox(g, M.woodDark, 0.012, 0.05, 0.14, cx - 0.124, 0.108, 0);
    addBox(g, M.woodDark, 0.012, 0.05, 0.14, cx + 0.124, 0.108, 0);
    addBox(g, M.coal, 0.22, 0.03, 0.11, cx, 0.1, 0);
    addW(cx - 0.08, 0.03);
    addW(cx + 0.08, 0.03);
    s += 0.32;
  }
  // 연결 고리
  for (const sx of [0.53, 0.89, 1.25]) addBox(g, M.iron, 0.06, 0.012, 0.012, sx, 0.085, 0);
  mergeStatic(g);
  return { body: g, wheels };
}

function buildTram(c: Ctx): { body: THREE.Group; wheels: { x: number; z: number; r: number }[] } {
  const M = c.M;
  const g = new THREE.Group();
  const wheels: { x: number; z: number; r: number }[] = [];
  for (const wx of [-0.13, 0.13]) {
    wheels.push({ x: wx, z: -0.06, r: 0.03 }, { x: wx, z: 0.06, r: 0.03 });
  }
  addBox(g, M.ironDark, 0.4, 0.02, 0.14, 0, 0.072, 0);
  addBox(g, M.white, 0.42, 0.12, 0.15, 0, 0.14, 0);
  addBox(g, M.red, 0.422, 0.025, 0.152, 0, 0.1, 0);
  addBox(g, M.red, 0.44, 0.015, 0.17, 0, 0.21, 0);
  for (let k = 0; k < 4; k++) {
    for (const sg of [-1, 1]) addBox(g, M.ironDark, 0.05, 0.05, 0.003, -0.13 + k * 0.087, 0.16, sg * 0.0765);
  }
  for (const sx of [-0.215, 0.215]) addBox(g, M.lensWarm, 0.006, 0.03, 0.04, sx, 0.13, 0);
  // 전기를 받는 막대(양쪽 팔이 위 전선에 닿는다)
  for (const sg of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), M.ironDark);
    a.position.set(sg * 0.035, 0.31, 0);
    a.rotation.z = -sg * 0.34;
    g.add(a);
  }
  addBox(g, M.brassDark, 0.12, 0.012, 0.014, 0, 0.405, 0);
  mergeStatic(g);
  return { body: g, wheels };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [x0, z0] = s.pos;
  const top = H;
  boxPlinth(c, x0, z0, 2.0, 0.95, H, true, M.glowC);
  const zFar = z0 + 0.34; // 경인선(뒤쪽 철길)
  const zNear = z0 - 0.28; // 전차(앞쪽 철길)
  const xL = x0 - 1.9; // 제물포 쪽(서)
  const xR = x0 + 1.9; // 노량진 쪽(동)

  // 철길 두 줄(받침 위 정적)
  const track = (z: number, xa: number, xb: number): void => {
    const len = xb - xa;
    const cx = (xa + xb) / 2;
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.2), M.stone);
    ballast.position.set(cx, top + 0.006, z);
    c.statics.add(ballast);
    for (const sg of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.014, 0.012), M.rail);
      r.position.set(cx, top + RAIL_TOP - 0.007, z + sg * 0.07);
      c.statics.add(r);
    }
    for (let sx = xa + 0.04; sx < xb; sx += 0.07) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.18), M.sleeper);
      sl.position.set(sx, top + 0.018, z);
      c.statics.add(sl);
    }
  };
  track(zFar, xL, xR);
  track(zNear, x0 - 1.0, x0 + 0.9);

  // 역(노량진·제물포): 승강장 + 작은 역사
  const station = (cx: number): void => {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.14), M.woodLight);
    plat.position.set(cx, top + 0.018, zFar - 0.17);
    const bld = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.2), M.brick);
    bld.position.set(cx, top + 0.1, zFar + 0.33);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.26), M.ironDark);
    roof.position.set(cx, top + 0.215, zFar + 0.33);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.01), M.woodDark);
    door.position.set(cx, top + 0.06, zFar + 0.225);
    c.statics.add(plat, bld, roof, door);
  };
  station(xR - 0.3);
  station(xL + 0.3);

  // 전선·전봇대(전차 줄 뒤쪽)
  const wireY = top + 0.4;
  for (const px of [x0 - 0.95, x0 - 0.05, x0 + 0.85]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 8), M.woodDark);
    pole.position.set(px, top + 0.21, zNear + 0.14);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.15), M.woodDark);
    arm.position.set(px, wireY + 0.005, zNear + 0.065);
    c.statics.add(pole, arm);
  }
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, emissive: 0xffd24a, emissiveIntensity: 0, metalness: 0.4, roughness: 0.5 });
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.9, 6), wireMat);
  wire.rotation.z = Math.PI / 2;
  wire.position.set(x0 - 0.05, wireY + 0.004, zNear);
  c.kit.root.add(wire);

  // ── 열차 ──
  const tr = buildTrain(c);
  const trainG = new THREE.Group();
  trainG.add(tr.body);
  const trainW = new Wheels(c, tr.wheels);
  trainG.add(trainW.group);
  trainG.position.set(TRAIN_FRONT_START, top, zFar);
  c.kit.root.add(trainG);
  // 굴뚝 김(몇 방울이 올라가며 사라진다)
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), M.steamMat, 6);
  puffs.frustumCulled = false;
  trainG.add(puffs);
  const pd = new THREE.Object3D();
  // 열차 이름표(열차를 따라간다)
  const tb = new TagBag(0.042);
  tb.add(KOREA.labels.loco, [0.2, 0.5, 0.05], { yaw: s.yaw, color: C_COLOR });
  tb.add(KOREA.labels.coach, [0.9, 0.38, 0.05], { yaw: s.yaw, color: C_COLOR });
  tb.add(KOREA.labels.goods, [1.58, 0.3, 0.05], { yaw: s.yaw, color: C_COLOR });
  const trainTags = tb.flush(trainG, 'korea:trainTags')!;

  // ── 전차 ──
  const tm = buildTram(c);
  const tramG = new THREE.Group();
  tramG.add(tm.body);
  const tramW = new Wheels(c, tm.wheels);
  tramG.add(tramW.group);
  tramG.position.set(x0 - 0.5, top, zNear);
  c.kit.root.add(tramG);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M.lens);
  spark.position.set(0, 0.405, 0);
  spark.visible = false;
  tramG.add(spark);
  const tt = new TagBag(0.042);
  // 전차 이름표는 전차 옆 낮은 자리(위로 높이 두면 위에서 볼 때 뒤 선로의 열차 위에 겹쳐 보인다)
  tt.add(KOREA.labels.tram, [0.5, 0.2, -0.12], { yaw: s.yaw, color: C_COLOR });
  const tramTags = tt.flush(tramG, 'korea:tramTag')!;

  tags.add(KOREA.title, [x0, top + 0.92, z0 + 0.05], { yaw: s.yaw, color: C_COLOR });
  tags.add(X.ends[0], [xR - 0.3, top + 0.4, zFar + 0.35], { yaw: s.yaw, color: C_COLOR });
  tags.add(X.ends[1], [xL + 0.3, top + 0.4, zFar + 0.35], { yaw: s.yaw, color: C_COLOR });
  light(c, [x0, 5.6, z0 - 2.0], [x0, top + 0.2, z0], { intensity: 180, angle: 0.42, lens: 'warm', color: GAS });

  // ── 상태 ──
  const st = {
    n: [0, 0, 0],
    trainT: -1, // 달리는 중이면 0 ~ 1
    trainX: TRAIN_FRONT_START,
    arrived: false,
    powered: true,
    tramRun: 0, // 전차가 더 달릴 시간(체험)
    tramX: x0 - 0.5,
    tramDir: -1,
    tramTravel: 0,
    puffT: 0,
    demo: 0,
    demoT: 0
  };
  let inExp = false;
  let easy = true;
  let resT: ReturnType<typeof resultLine> | null = null;
  let resM: ReturnType<typeof resultLine> | null = null;
  let counts: HTMLElement[] = [];
  let rows: HTMLElement[] = [];
  let card: ReturnType<ExpPanelLike['card']> | null = null;
  let askBox: HTMLElement | null = null;
  let powerBtn: HTMLButtonElement | null = null;
  let runBtn: HTMLButtonElement | null = null;
  type ExpPanelLike = { card(): { el: HTMLElement; set(big: string, title: string, note?: string): void } };

  const paintCounts = (): void => {
    counts.forEach((e, i) => {
      const unit = i === 0 ? X.unitLoco : X.unitCar;
      e.textContent = fill(X.count, { 수: st.n[i]! }) + unit;
    });
    rows.forEach((r) => r.style.outline = '');
  };
  const resetTrain = (): void => {
    st.trainT = -1;
    st.arrived = false;
    st.trainX = TRAIN_FRONT_START;
    resT?.set('', '');
    if (card) card.el.style.display = 'none';
    if (askBox) askBox.innerHTML = '';
    if (runBtn) runBtn.disabled = false;
  };
  const sendTrain = (): void => {
    if (st.trainT >= 0) return;
    const goal = X.goal;
    const wrong = st.n.findIndex((v, i) => v !== goal[i]);
    if (wrong >= 0) {
      resT?.set('bad', X.failCount);
      rows.forEach((r, i) => (r.style.outline = st.n[i] !== goal[i] ? '2px solid #ff7a5c' : ''));
      return;
    }
    rows.forEach((r) => (r.style.outline = ''));
    resetTrain();
    st.trainT = 0;
  };
  const arrive = (): void => {
    st.arrived = true;
    const showCard = (): void => {
      if (!card) return;
      card.el.style.display = '';
      card.set(X.time, X.took, X.route);
    };
    if (easy || st.demo > 0) {
      showCard();
      resT?.set('ok', X.success);
      return;
    }
    // 보통: 걸린 시간 카드는 답을 고른 뒤에 보인다(먼저 보이면 답이 드러난다)
    // 보통: 걸린 시간 고르기
    if (!askBox) return;
    askBox.innerHTML = '';
    askBox.appendChild(el('div', 'st-sec', X.ask));
    const row = el('div', 'st-grid2');
    X.askChoices.forEach((t, i) => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (i === 1) {
          resT?.set('ok', X.okTime);
          showCard();
        } else resT?.set('bad', X.failTime);
      });
      row.appendChild(b);
    });
    askBox.appendChild(row);
  };
  const sendTram = (): void => {
    if (!st.powered) {
      resM?.set('bad', T.fail);
      return;
    }
    st.tramRun = 6;
    resM?.set('ok', T.success);
  };
  const setPower = (on: boolean): void => {
    st.powered = on;
    if (powerBtn) {
      powerBtn.textContent = on ? T.powerOff : T.power;
      powerBtn.classList.toggle('is-on', on);
    }
    if (!on) resM?.set('', '');
  };

  const counterRow = (parent: HTMLElement, i: number): HTMLElement => {
    const row = el('div', 'st-row');
    row.style.cssText = 'align-items:center;border-radius:8px;padding:2px 4px;';
    const lab = el('span', '', easy ? `${X.cars[i]!} (${X.goal[i]})` : X.cars[i]!);
    lab.style.cssText = 'flex:1 1 40%;font-weight:800;font-size:13.5px;';
    const mk = (t: string, d: number): HTMLButtonElement => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.setAttribute('aria-label', `${X.cars[i]} ${d > 0 ? '늘리기' : '줄이기'}`);
      b.style.cssText = 'flex:0 0 40px;min-height:36px;';
      b.addEventListener('click', () => {
        st.demo = 0;
        st.n[i] = Math.max(0, Math.min(40, st.n[i]! + d));
        resetTrain();
        paintCounts();
      });
      return b;
    };
    const out = el('output', '', '');
    out.style.cssText = 'flex:0 0 64px;text-align:center;font-weight:900;';
    counts[i] = out;
    row.append(lab, mk('−', -1), out, mk('+', 1));
    parent.appendChild(row);
    return row;
  };

  const exp = new Exp({
    title: X.title,
    line: KOREA.line,
    desc: KOREA.desc,
    view: { pos: [x0, top + 1.55, z0 - 3.0], target: [x0, top + 0.25, z0 + 0.05] },
    orbit: [1.6, 5.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      const fleet = el('div');
      levelRow(p, X.easy, X.normal, (e) => {
        easy = e;
        fleet.innerHTML = '';
        counts = [];
        rows = [0, 1, 2].map((i) => counterRow(fleet, i));
        paintCounts();
        resetTrain();
      });
      p.text(X.how);
      p.body.appendChild(el('div', 'st-sec', X.fleet));
      p.body.appendChild(el('p', 'mk-exp-note', X.trainNote));
      p.body.appendChild(fleet);
      counts = [];
      rows = [0, 1, 2].map((i) => counterRow(fleet, i));
      paintCounts();
      runBtn = p.button(X.run, () => {
        st.demo = 0;
        sendTrain();
      }, true);
      card = p.card();
      card.el.style.display = 'none';
      askBox = el('div');
      p.body.appendChild(askBox);
      resT = resultLine(p.body);
      const row = el('div', 'st-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        resetTrain();
        st.n = [0, 0, 0];
        paintCounts();
        st.demo = 1;
        st.demoT = 0;
        resT?.set('info', X.demoLine);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        st.demo = 0;
        st.n = [0, 0, 0];
        paintCounts();
        resetTrain();
      });
      row.append(demo, again);
      p.body.appendChild(row);
      p.body.appendChild(noteEl('simple'));
      // 서울의 전차
      p.body.appendChild(el('div', 'st-sec', T.title));
      p.text(T.how);
      p.body.appendChild(el('div', 'st-tip', T.line));
      const r2 = el('div', 'st-row');
      powerBtn = el('button', 'mk-btn', T.power);
      powerBtn.type = 'button';
      powerBtn.addEventListener('click', () => setPower(!st.powered));
      const send = el('button', 'mk-btn', T.send);
      send.type = 'button';
      send.addEventListener('click', sendTram);
      r2.append(powerBtn, send);
      p.body.appendChild(r2);
      resM = resultLine(p.body);
      inExp = true;
      st.tramRun = 0;
      setPower(false);
      st.tramX = x0 - 0.5;
    },
    after: (_x, p) => infoInto(p, STATIONS[KOREA.id], C_COLOR),
    exit: () => {
      inExp = false;
      st.demo = 0;
      st.n = [0, 0, 0];
      st.trainT = -1;
      st.trainX = TRAIN_FRONT_START;
      st.arrived = false;
      st.powered = true;
      st.tramRun = 0;
      resT = resM = null;
      counts = [];
      rows = [];
      card = null;
      askBox = null;
      powerBtn = null;
      runBtn = null;
    }
  });
  const stn = STATIONS[KOREA.id];
  c.kit.station({ id: KOREA.id, title: KOREA.title, pos: [x0, z0 - 1.75], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc: stn.desc });

  const tramMin = x0 - 0.98;
  const tramMax = x0 + 0.88;
  return {
    update(dt, t) {
      // 멀리서(위에서 관 전체를 볼 때)는 잔 부품을 그리지 않는다
      const far = c.kit.camera.position.distanceTo(trainG.position) > 18;
      trainW.group.visible = tramW.group.visible = puffs.visible = !far;
      trainTags.visible = tramTags.visible = !far;
      // 열차
      if (st.trainT >= 0) {
        st.trainT += dt / RUN_SECS;
        const k = Math.min(1, st.trainT);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const ek = e * 0.9 + k * 0.1;
        st.trainX = TRAIN_FRONT_START + (TRAIN_FRONT_END - TRAIN_FRONT_START) * ek;
        if (st.trainT >= 1) {
          st.trainT = -1;
          arrive();
        }
      }
      trainG.position.x = st.trainX;
      trainW.set(0, st.trainX);
      // 김
      st.puffT += dt;
      for (let i = 0; i < 6; i++) {
        const ph = ((st.puffT * (st.trainT >= 0 ? 0.9 : 0.35) + i / 6) % 1);
        pd.position.set(0.05 + ph * 0.1, 0.36 + ph * 0.22, 0);
        const sc = 0.4 + ph * 1.1;
        pd.scale.setScalar(ph > 0.92 ? 0.001 : sc);
        pd.updateMatrix();
        puffs.setMatrixAt(i, pd.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
      // 전차: 체험 밖에서는 계속 오가고, 체험 중에는 보낸 동안만(전기가 있어야)
      const moving = st.powered && (inExp ? st.tramRun > 0 : true);
      if (inExp && st.tramRun > 0 && st.powered) st.tramRun -= dt;
      if (moving) {
        st.tramX += st.tramDir * 0.32 * dt;
        st.tramTravel += st.tramDir * 0.32 * dt;
        if (st.tramX < tramMin) {
          st.tramX = tramMin;
          st.tramDir = 1;
        } else if (st.tramX > tramMax) {
          st.tramX = tramMax;
          st.tramDir = -1;
        }
      }
      tramG.position.x = st.tramX;
      tramW.set(0, st.tramTravel);
      wireMat.emissiveIntensity = ease(wireMat.emissiveIntensity, st.powered ? 1.4 : 0, dt, 6);
      spark.visible = moving && st.powered && Math.sin(t * 40) > -0.2;
      // 데모
      if (st.demo > 0) {
        st.demoT += dt;
        const steps = [0.5, 1.1, 1.8];
        const goal = X.goal;
        for (let i = 0; i < 3; i++) {
          if (st.demoT > steps[i]! && st.n[i] !== goal[i]) {
            st.n[i] = goal[i]!;
            paintCounts();
          }
        }
        if (st.demoT > 2.6 && st.trainT < 0 && !st.arrived) sendTrain();
        if (st.arrived) st.demo = 0;
      }
      if (inExp && runBtn) runBtn.disabled = st.trainT >= 0;
    },
    dispose() {
      exp.exit();
    }
  };
}
