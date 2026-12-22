// 전시대 phone-ap: 두뇌 칩(AP)을 크게 키운 모형 — 열 개의 코어가 일을 나누어 하는 모습과, 전류 통로를 사방에서 감싸는 구조(게이트)의 확대 모형.
// 성능 숫자는 없다(값: 10코어, 2 나노 공정, M209). 「일 12개·한 개에 한 칸」은 모형 값이라고 화면에 밝힌다.
// 조작: 코어 개수(1~10) · 「나눌 수 있는 일 / 앞 결과가 필요한 일」 · 일 시작 · 게이트 조이기.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT, radialTexture, roundRect } from '../../../../musk/kit/text';
import type { Ctx } from '../common';
import { canvasTex, tagSheet, type TagItem } from '../common';
import { NOW } from '../data';
import { DemoSeq } from '../demoSeq';
import { Bag, vcMat } from './bag';
import { PH, SPOTS, clamp, type Disp } from './nowCommon';

const S = SPOTS.ap;
const NPK = 12;
const TAU = 0.9; // 일 하나가 코어에서 걸리는 시간(초) = 모형의 한 칸
const CHIP_X = 0.4;
const CHIP_Z = -0.05;
const DIE_Y = PH + 0.2;
const COL_IDLE = new THREE.Color(0x19b7a8);
const COL_WORK = new THREE.Color(0xffb020);
const COL_OFF = new THREE.Color(0x56606c);

const corePos = (i: number): [number, number] => [CHIP_X + ((i % 5) - 2) * 0.31, CHIP_Z - 0.52 + Math.floor(i / 5) * 0.42];
const inSlot = (i: number): [number, number] => [-2.4 + (i % 2) * 0.27, -0.8 + Math.floor(i / 2) * 0.3];
const outSlot = (i: number): [number, number] => [2.18 + (i % 2) * 0.27, -0.8 + Math.floor(i / 2) * 0.3];

interface Job {
  core: number;
  start: number;
  end: number;
}

function schedule(n: number, chain: boolean): Job[] {
  const jobs: Job[] = [];
  const free = new Array<number>(n).fill(0);
  let prevEnd = 0;
  for (let k = 0; k < NPK; k++) {
    let c = 0;
    let t: number;
    if (chain) {
      c = k % n;
      t = Math.max(free[c]!, prevEnd);
    } else {
      for (let i = 1; i < n; i++) if (free[i]! < free[c]!) c = i;
      t = free[c]!;
    }
    const end = t + 1;
    free[c] = end;
    prevEnd = end;
    jobs.push({ core: c, start: t, end });
  }
  return jobs;
}

function dieTex(): THREE.CanvasTexture {
  return canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#1a2b44';
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(120,190,255,0.16)';
    g.lineWidth = 2;
    for (let i = 0; i <= 32; i++) {
      g.beginPath();
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32, 1024);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * 32);
      g.lineTo(1024, i * 32);
      g.stroke();
    }
    // 그 밖의 회로(아래쪽 칸 — 이름 없이 모양만)
    const blocks: [number, number, number, number, string][] = [
      [60, 600, 400, 360, '#2d4d73'],
      [490, 600, 220, 160, '#325a82'],
      [490, 790, 220, 170, '#2a4569'],
      [740, 600, 230, 360, '#2d4d73']
    ];
    for (const [x, y, w, h, c] of blocks) {
      g.fillStyle = c;
      roundRect(g, x, y, w, h, 18);
      g.fill();
      g.strokeStyle = 'rgba(170,220,255,0.35)';
      g.lineWidth = 3;
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,200,120,0.4)';
    g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(80 + i * 76, 590);
      g.lineTo(80 + i * 76, 540);
      g.stroke();
    }
    g.fillStyle = 'rgba(200,230,255,0.55)';
    g.font = `800 38px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  });
}

export const AP_W = S.hw * 2;
export const AP_D = S.hd * 2;

export function buildAp(_c: Ctx): Disp {
  const T = NOW.ap;
  const g = new THREE.Group();
  g.name = 'now-ap';
  const sx = S.x;
  const sz = S.z;
  void sx;
  void sz;

  // ── 칩 몸통(기판 + 칩 + 윗면 무늬) ──
  // 실제 칩 꼴: 납작한 네모 기판(패키지) 아래에 작은 땜납 볼이 바둑판처럼 붙고(볼 격자), 위에는 칩을 덮은 판과 작은 부품.
  // 윗면 표식은 글자 없이 모서리의 1번 표시 점 하나만.
  const body = new Bag();
  const BALL_R = 0.042;
  const SUB_Y = PH + BALL_R * 2 + 0.002; // 기판 아랫면(볼 위)
  body.box(2.5, 0.15 - (SUB_Y - PH), 2.5, CHIP_X, SUB_Y, CHIP_Z, 0x1b3a2f);
  for (let i = 0; i < 12; i++)
    for (let k = 0; k < 12; k++) {
      const ball = new THREE.SphereGeometry(BALL_R, 8, 6);
      body.push(ball, 0xc9ccd2, new THREE.Matrix4().makeTranslation(CHIP_X - 1.1 + i * 0.2, PH + 0.002 + BALL_R, CHIP_Z - 1.1 + k * 0.2));
    }
  // 칩 둘레의 작은 부품(축전기 꼴: 몸통 + 양 끝 금속)
  for (let i = 0; i < 6; i++)
    for (const side of [-1, 1]) {
      const x = CHIP_X - 0.75 + i * 0.3;
      const z = CHIP_Z + side * 1.02;
      body.box(0.1, 0.035, 0.05, x, PH + 0.15, z, 0x8a7a62);
      body.box(0.022, 0.037, 0.052, x - 0.05, PH + 0.15, z, 0xb8bcc4);
      body.box(0.022, 0.037, 0.052, x + 0.05, PH + 0.15, z, 0xb8bcc4);
    }
  // 1번 표시(모서리 작은 점)
  body.push(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 16), 0xd8dde4, new THREE.Matrix4().makeTranslation(CHIP_X - 1.08, PH + 0.153, CHIP_Z - 1.08));
  body.box(1.7, 0.05, 1.7, CHIP_X, PH + 0.15, CHIP_Z, 0x2c333d);
  // 입력·출력 쟁반
  body.box(0.78, 0.04, 1.8, -2.25, PH, 0.0, 0x39434f);
  body.box(0.78, 0.04, 1.8, 2.3, PH, 0.0, 0x39434f);
  const bodyM = body.mesh(vcMat(0.5, 0.35));
  if (bodyM) g.add(bodyM);
  const die = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.64), new THREE.MeshBasicMaterial({ map: dieTex(), toneMapped: false }));
  die.rotation.x = -Math.PI / 2;
  die.position.set(CHIP_X, DIE_Y + 0.002, CHIP_Z);
  g.add(die);

  // ── 코어 10개 ──
  const coreG = new THREE.BoxGeometry(0.26, 0.07, 0.34);
  const cores = new THREE.InstancedMesh(coreG, new THREE.MeshBasicMaterial({ toneMapped: false }), 10);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 10; i++) {
    const [x, z] = corePos(i);
    m4.makeTranslation(x, DIE_Y + 0.04, z);
    cores.setMatrixAt(i, m4);
    cores.setColorAt(i, COL_IDLE);
  }
  g.add(cores);

  // ── 일감 12개 ──
  const pk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.14, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 }), NPK);
  const pcol = new THREE.Color();
  for (let i = 0; i < NPK; i++) pk.setColorAt(i, pcol.setHSL(0.08 + (i / NPK) * 0.12, 0.85, 0.55));
  g.add(pk);

  // ── 전류 통로를 사방에서 감싸는 구조(크게 키운 모형) ──
  const gaa = new THREE.Group();
  gaa.position.set(-1.55, PH + 0.002, 1.28); // 아랫면이 받침 윗면과 겹치지 않게 2 mm 띄움
  g.add(gaa);
  const gb = new Bag();
  gb.box(1.3, 0.04, 0.84, 0, 0, 0, 0x39434f);
  gb.box(0.22, 0.52, 0.64, -0.55, 0.04, 0, 0x19b7a8);
  gb.box(0.22, 0.52, 0.64, 0.55, 0.04, 0, 0x19b7a8);
  for (let k = 0; k < 3; k++) gb.box(0.9, 0.04, 0.44, 0, 0.17 + k * 0.14, 0, 0x2f86e8);
  // 게이트: 아래판·사이판·윗판 + 뒤벽
  for (const y of [0.09, 0.23, 0.37]) gb.box(0.5, 0.045, 0.56, 0, y, 0, 0xf08a24);
  gb.box(0.5, 0.05, 0.56, 0, 0.51, 0, 0xf08a24);
  gb.box(0.5, 0.47, 0.04, 0, 0.07, -0.26, 0xd9731a);
  gb.box(0.04, 0.47, 0.56, -0.23, 0.07, 0, 0xd9731a);
  gb.box(0.04, 0.47, 0.56, 0.23, 0.07, 0, 0xd9731a);
  const gm = gb.mesh(vcMat(0.45, 0.3));
  if (gm) gaa.add(gm);
  // 앞벽(유리) — 안이 보이게
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.41, 0.45, 0.025), // 옆벽(안쪽면 ±0.21)과 면이 겹치지 않게 그 사이에 둔다
    new THREE.MeshPhysicalMaterial({ color: 0xffd29a, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false })
  );
  glass.position.set(0, 0.07 + 0.235, 0.27);
  glass.renderOrder = 2;
  gaa.add(glass);
  // 전류 알갱이(통로 셋을 따라 흐름)
  const ND = 36;
  const dp = new Float32Array(ND * 3);
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dots = new THREE.Points(
    dgeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, sizeAttenuation: true, toneMapped: false, map: radialTexture(), transparent: true, depthWrite: false, alphaTest: 0.05 })
  );
  dots.frustumCulled = false;
  gaa.add(dots);

  // ── 이름표 ──
  const tg = T.tags;
  const items: TagItem[] = [
    { text: tg.cores, pos: [CHIP_X, DIE_Y + 0.34, CHIP_Z - 0.55] },
    { text: tg.others, pos: [CHIP_X, DIE_Y + 0.28, CHIP_Z + 0.55] },
    { text: tg.queue, pos: [-2.25, PH + 0.34, -1.12] },
    { text: tg.done, pos: [2.3, PH + 0.34, -1.12] },
    { text: tg.gaa, pos: [-1.55, PH + 0.9, 1.28] },
    { text: tg.gaaScale, pos: [-1.55, PH + 0.78, 1.28] },
    { text: tg.source, pos: [-2.2, PH + 0.78, 1.58], color: 0x19b7a8 },
    { text: tg.drain, pos: [-0.9, PH + 0.78, 1.58], color: 0x19b7a8 },
    { text: tg.gate, pos: [-1.55, PH + 0.62, 1.7], color: 0xf08a24 }
  ];
  g.add(tagSheet(items, 0.085));
  const scaleTag = tagSheet([{ text: T.chipScale, pos: [0, 0, 0] }], 0.08);
  scaleTag.position.set(0.7, 0.012, 1.7);
  scaleTag.rotation.x = -Math.PI / 2 + 0.35;
  g.add(scaleTag);

  // ── 상태 ──
  const st = {
    n: 10,
    chain: 0,
    squeeze: 0,
    running: false,
    t: 0,
    jobs: [] as Job[],
    result: null as null | { n: number; chain: number; t: number },
    dotT: 0
  };
  const posOf = (i: number, t: number): [number, number, number] => {
    const a = inSlot(i);
    const o = outSlot(i);
    if (!st.running && !st.result) return [a[0], PH + 0.11, a[1]];
    const j = st.jobs[i]!;
    const cp = corePos(j.core);
    const lift = DIE_Y + 0.5;
    const mv = 0.45;
    if (t < j.start - mv) return [a[0], PH + 0.11, a[1]];
    if (t < j.start) {
      const k = (t - (j.start - mv)) / mv;
      const s = k * k * (3 - 2 * k);
      return [a[0] + (cp[0] - a[0]) * s, PH + 0.11 + (lift - PH - 0.11) * Math.sin(s * Math.PI) + (DIE_Y + 0.15 - PH - 0.11) * s, a[1] + (cp[1] - a[1]) * s];
    }
    if (t < j.end) return [cp[0], DIE_Y + 0.15, cp[1]];
    if (t < j.end + mv) {
      const k = (t - j.end) / mv;
      const s = k * k * (3 - 2 * k);
      return [cp[0] + (o[0] - cp[0]) * s, DIE_Y + 0.15 + (PH + 0.11 - DIE_Y - 0.15) * s + (lift - DIE_Y - 0.15) * Math.sin(s * Math.PI), cp[1] + (o[1] - cp[1]) * s];
    }
    return [o[0], PH + 0.11, o[1]];
  };
  const paint = (): void => {
    const t = st.t;
    for (let i = 0; i < NPK; i++) {
      const p = posOf(i, t);
      m4.makeTranslation(p[0], p[1], p[2]);
      pk.setMatrixAt(i, m4);
    }
    pk.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 10; i++) {
      let col = i < st.n ? COL_IDLE : COL_OFF;
      if (st.running && i < st.n) for (const j of st.jobs) if (j.core === i && t >= j.start && t < j.end) col = COL_WORK;
      cores.setColorAt(i, col);
    }
    if (cores.instanceColor) cores.instanceColor.needsUpdate = true;
  };
  paint();

  const setN = (n: number): void => {
    st.n = n;
    st.running = false;
    st.result = null;
    st.t = 0;
    paint();
  };

  const exp = new ApExperience(g, st, (n) => setN(n), () => {
    st.jobs = schedule(st.n, st.chain === 1);
    st.t = 0;
    st.running = true;
    st.result = null;
    sfx('whoosh', 0.35);
    paint();
  }, paint);

  return {
    object: g,
    experience: exp,
    update(dt) {
      if (st.running) {
        st.t += dt / TAU;
        const total = Math.max(...st.jobs.map((j) => j.end)) + 0.45;
        if (st.t >= total) {
          st.running = false;
          st.result = { n: st.n, chain: st.chain, t: Math.max(...st.jobs.map((j) => j.end)) };
          exp.finished();
        }
        paint();
      }
      // 전류 알갱이
      st.dotT += dt * (0.35 + 0.9 * (1 - st.squeeze));
      const vis = Math.max(0, Math.round(ND * (1 - st.squeeze * 0.9)));
      dgeo.setDrawRange(0, vis);
      for (let i = 0; i < ND; i++) {
        const lane = i % 3;
        const ph = (st.dotT * 0.9 + i * 0.137) % 1;
        dp[i * 3] = -0.5 + ph * 1.0;
        dp[i * 3 + 1] = 0.19 + lane * 0.14;
        dp[i * 3 + 2] = (Math.floor(i / 3) % 4 - 1.5) * 0.09;
      }
      (dgeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() {
      coreG.dispose();
      void clamp;
    }
  };
}

class ApExperience implements Experience {
  private time: { set(k: number, text?: string): void } | null = null;
  private msg: HTMLElement | null = null;
  private cur: { set(k: number, text?: string): void } | null = null;
  private demo: DemoSeq | null = null;

  constructor(
    private obj: THREE.Group,
    private st: { n: number; chain: number; squeeze: number; running: boolean; result: null | { n: number; chain: number; t: number } },
    private setN: (n: number) => void,
    private start: () => void,
    private paint: () => void
  ) {
    void this.paint;
  }

  finished(): void {
    const T = NOW.ap;
    const r = this.st.result;
    if (!r) return;
    this.time?.set(r.t / 12, T.timeFmt(r.t));
    if (this.msg) this.msg.textContent = r.chain ? T.doneChain(r.n, r.t) : T.doneSplit(r.n, r.t);
  }

  enter(x: ExperienceCtx): void {
    const T = NOW.ap;
    x.panel.title(T.title, T.kicker);
    x.panel.text([T.desc[0]!]);
    const coreS = x.panel.slider({
      label: T.cores,
      min: 1,
      max: 10,
      step: 1,
      value: this.st.n,
      ends: ['1', '10'],
      format: (v) => T.coreFmt(v),
      onInput: (v) => {
        this.demo?.stop();
        this.setN(v);
        if (this.msg) this.msg.textContent = T.idle;
        this.time?.set(0, '');
      }
    });
    const modeC = x.panel.choices(
      [...T.modes],
      (i) => {
        this.demo?.stop();
        this.st.chain = i;
        this.setN(this.st.n);
        if (this.msg) this.msg.textContent = T.idle;
        this.time?.set(0, '');
        sfx('blip', 0.5);
      },
      this.st.chain
    );
    x.panel.button(
      T.run,
      () => {
        if (this.msg) this.msg.textContent = T.running;
        this.time?.set(0, '');
        this.start();
      },
      true
    );
    this.time = x.panel.meter(T.time);
    // 시범 보기: 코어 10개로 나눌 수 있는 일 → 코어 3개 → 코어 10개로 앞 결과가 필요한 일(시간이 줄지 않음)
    const run = (n: number, chain: number) => (): void => {
      this.st.chain = chain;
      modeC.set(chain);
      coreS.set(n);
      this.setN(n);
      if (this.msg) this.msg.textContent = T.running;
      this.time?.set(0, '');
      this.start();
    };
    this.demo = new DemoSeq([run(10, 0), run(3, 0), run(10, 1), () => {}], [3.2, 4.6, 11.6]);
    x.panel.button(T.demo, () => this.demo?.start());
    this.msg = x.panel.text(T.idle, 'mk-exp-note');
    x.panel.text(T.modelNote, 'mk-exp-note');
    x.panel.text([T.desc[1]!]);
    x.panel.text(T.gateText, 'mk-exp-note');
    x.panel.slider({
      label: T.gateLabel,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.st.squeeze * 100),
      ends: [T.gateEnds[0]!, T.gateEnds[1]!],
      format: (v) => `${v}%`,
      onInput: (v) => {
        this.st.squeeze = v / 100;
        this.cur?.set(1 - this.st.squeeze, this.st.squeeze > 0.6 ? '아주 적어요' : this.st.squeeze > 0.15 ? '줄었어요' : '많이 지나가요');
      }
    });
    this.cur = x.panel.meter(T.gateMeter);
    this.cur.set(1 - this.st.squeeze, '많이 지나가요');
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    const w = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    x.focus({ pos: [w.x - 0.3, PH + 6.0, w.z + 3.5], target: [w.x, PH + 0.1, w.z - 0.1] }, 1.1);
    x.setOrbitLimits(3, 8);
  }

  update(dt: number): void {
    this.demo?.tick(dt);
  }

  exit(): void {
    this.demo?.stop();
    this.demo = null;
    this.st.squeeze = 0;
    this.st.chain = 0;
    this.setN(10);
    this.time = null;
    this.msg = null;
    this.cur = null;
  }
}
