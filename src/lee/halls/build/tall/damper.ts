// build-damper 「흔들림을 줄이는 추」(다른 건물의 예 — 타이베이 101): 80분의 1 탑 모형(주인 west/towers.ts 의 makeTaipei) +
// 추가 있는 층을 크게 본 모형(바닥판·기둥 틀 안에 줄로 매단 금빛 강철 추, 아래 받침 장치) + 흔들림 그래프 판.
// 계산(모형 값): 건물 하나 + 매단 추 하나(두 질량 용수철). 추를 끄면 추가 건물에 묶여 함께 움직인다(흔들림이 오래 감).
// 화살표: 건물(파랑) = 건물이 지금 움직이는 쪽, 추(주황) = 건물 안에서 추가 치우친 쪽 — 대부분 서로 반대(검증: 계산의 약 4분의 3이 반대).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, type TagItem, roundPlinth, boxPlinth, light, ACCENT, WIND_COL } from '../common';
import { TALL } from '../data';
import { Board, Demo, demoButton, focusFit, head, tail, txt } from '../ui';
import { makeTaipei, TOWER_H } from '../west/towers';
import { Arrow3, type Disp, rr } from './util';

const T = TALL.damper;
const U = TALL.ui.damper;

export const DAMPER_POS: [number, number] = [2.2, 3.4];
const TX = 0.6; // 탑 x
const TZ = 3.4;
const BX = 3.5; // 확대 모형 x
const BZ = 3.4;
const PL_H = 0.3; // 탑 받침
const BOX_H = 0.75; // 확대 모형 받침
const FW = 1.7; // 틀 폭
const FD = 1.2;
const FH = 1.9;

/** 두 질량 계산(모형 값) */
class Sim {
  xb = 0;
  vb = 0;
  xd = 0;
  vd = 0;
  on = true;
  private wb = 2 * Math.PI * 0.42;
  private zb = 0.012;
  private mu = 0.08;
  private wd = this.wb / (1 + this.mu);
  private zd = Math.sqrt((3 * this.mu) / (8 * (1 + this.mu) ** 3));
  push(v: number): void {
    this.vb += v;
    if (!this.on) this.vd = this.vb;
  }
  reset(): void {
    this.xb = this.vb = this.xd = this.vd = 0;
  }
  step(dt: number): void {
    const n = 8;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      if (this.on) {
        const rel = this.xd - this.xb;
        const relv = this.vd - this.vb;
        const fd = this.wd * this.wd * rel + 2 * this.zd * this.wd * relv;
        const ab = -this.wb * this.wb * this.xb - 2 * this.zb * this.wb * this.vb + this.mu * fd;
        const ad = -fd;
        this.vb += ab * h;
        this.vd += ad * h;
        this.xb += this.vb * h;
        this.xd += this.vd * h;
      } else {
        const ab = -this.wb * this.wb * this.xb - 2 * this.zb * this.wb * this.vb;
        this.vb += ab * h;
        this.xb += this.vb * h;
        this.xd = this.xb;
        this.vd = this.vb;
      }
    }
  }
}

const N = 260; // 그래프 점 수(약 13초)

export function buildDamper(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  const sim = new Sim();
  // ── 탑 모형(80분의 1) ──
  roundPlinth(c, TX, TZ, 0.62, PL_H, true);
  const tower = makeTaipei(c);
  const tw = new THREE.Group();
  tw.position.set(TX, PL_H, TZ);
  tw.add(tower);
  kit.root.add(tw);
  const H = TOWER_H.taipei;
  const bandY = H * 0.735;
  // 추가 있는 층 표시 띠(빛나는 테)
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, H * 0.03, 4, 1, true), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false }));
  band.rotation.y = Math.PI / 4;
  band.position.y = bandY;
  tw.add(band);

  // ── 확대 모형: 받침 + 움직이는 층 틀 ──
  boxPlinth(c, BX, BZ, FW / 2 + 0.25, FD / 2 + 0.2, BOX_H, true);
  const frame = new THREE.Group();
  frame.position.set(BX, BOX_H, BZ);
  kit.root.add(frame);
  const steel = c.M.steel;
  const slabMat = c.M.concrete;
  const slab = (y: number, t: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(FW, t, FD), slabMat);
    m.position.y = y;
    frame.add(m);
  };
  slab(0.06, 0.12);
  slab(FH - 0.06, 0.12);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.09, FH - 0.24, 0.09), steel);
    col.position.set((sx * (FW - 0.1)) / 2, FH / 2, (sz * (FD - 0.1)) / 2);
    frame.add(col);
  }
  // 뒤쪽 유리벽(어렴풋이)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(FW - 0.12, FH - 0.24), c.P.get('bd:tallBackGlass', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fb8cc : 0x34506a, transparent: true, opacity: 0.35, roughness: 0.2, metalness: 0.3, depthWrite: false })));
  back.position.set(0, FH / 2, -FD / 2 + 0.05);
  frame.add(back);
  // 매단 곳(윗판 아래 보 두 개)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(FW - 0.2, 0.08, 0.1), steel);
  beam.position.set(0, FH - 0.16, 0);
  frame.add(beam);
  // 추 + 줄(줄은 매 프레임 다시 그린다) + 아래 받침 장치(유압 통)
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a63a, metalness: 0.85, roughness: 0.28 });
  const ballR = 0.36;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(ballR, 36, 24), gold);
  frame.add(ball);
  const ropeGeo = new THREE.BufferGeometry();
  ropeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 2 * 3), 3));
  const ropes = new THREE.LineSegments(ropeGeo, new THREE.LineBasicMaterial({ color: c.bright ? 0x2a2f36 : 0xd8dee6 }));
  frame.add(ropes);
  const ropeTop: [number, number][] = [
    [-0.5, -0.25],
    [0.5, -0.25],
    [-0.5, 0.25],
    [0.5, 0.25]
  ];
  const hangY = FH - 0.2;
  const ballY0 = 0.78;
  const dampGeo = new THREE.BufferGeometry();
  dampGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 2 * 3), 3));
  const damps = new THREE.LineSegments(dampGeo, new THREE.LineBasicMaterial({ color: ACCENT }));
  frame.add(damps);

  // 화살표
  const aB = new Arrow3(WIND_COL, 0.035);
  const aD = new Arrow3(ACCENT, 0.035);
  kit.root.add(aB.group, aD.group);

  // ── 흔들림 그래프 판 ──
  const trace: number[] = new Array(N).fill(0);
  let last: { on: boolean; data: number[] } | null = null;
  let sampleT = 0;
  const GW = 2.1;
  const GH = 1.25;
  const board = new Board(840, 500, GW, GH, (g, w, h) => {
    g.fillStyle = 'rgba(10,16,24,0.92)';
    rr(g, 0, 0, w, h, 26);
    g.fill();
    txt(g, U.graph, 28, 56, 36, '#ffffff');
    const x0 = 40;
    const x1 = w - 30;
    const y0 = 110;
    const y1 = h - 50;
    const mid = (y0 + y1) / 2;
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, mid);
    g.lineTo(x1, mid);
    g.stroke();
    txt(g, U.graphTime, x1, h - 16, 24, 'rgba(255,255,255,0.7)', 'right', 600);
    const plot = (data: number[], col: string, lw: number): void => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      data.forEach((v, i) => {
        const px = x0 + ((x1 - x0) * i) / (N - 1);
        const py = mid - Math.max(-1, Math.min(1, v / 1.1)) * (mid - y0);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
    };
    const cOn = '#5be07a';
    const cOff = '#ff8a5a';
    if (last) plot(last.data, last.on ? 'rgba(91,224,122,0.45)' : 'rgba(255,138,90,0.45)', 3);
    plot(trace, sim.on ? cOn : cOff, 5);
    // 범례
    g.fillStyle = cOn;
    g.fillRect(w - 420, 34, 26, 8);
    txt(g, U.graphOn, w - 386, 46, 24, '#ffffff', 'left', 700);
    g.fillStyle = cOff;
    g.fillRect(w - 220, 34, 26, 8);
    txt(g, U.graphOff, w - 186, 46, 24, '#ffffff', 'left', 700);
  });
  board.mesh.position.set(BX, BOX_H + FH + 0.95, BZ - 0.1);
  kit.root.add(board.mesh);
  // 받침(그래프 판 다리) — 정적
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), c.M.frame);
    leg.position.set(BX + s * (GW / 2 - 0.15), BOX_H + FH + 0.12, BZ - 0.12);
    c.statics.add(leg);
  }

  // 이름표
  tags.push(
    { text: U.tagTower, pos: [TX, 0.16, TZ + 0.9], pitch: 0.6, color: ACCENT },
    { text: U.tagBand, pos: [TX - 0.75, PL_H + bandY, TZ + 0.1], color: ACCENT },
    { text: U.tagBox, pos: [BX, 0.18, BZ + FD / 2 + 0.42], pitch: 0.6, color: ACCENT },
    { text: U.tagBall, pos: [BX + FW / 2 + 0.55, BOX_H + 0.9, BZ + 0.2], color: 0xd9a63a },
    { text: U.scale, pos: [DAMPER_POS[0], 0.12, BZ + 1.55], pitch: 0.7, color: 0x8a9aa0 }
  );
  light(c, [TX + 0.4, 12.4, TZ + 3.2], [TX, H * 0.55, TZ], { intensity: 520, angle: 0.22, lens: 'mid', color: 0xfff1dc });
  light(c, [BX + 0.6, 12.4, BZ + 3.6], [BX, BOX_H + 1.2, BZ], { intensity: 520, angle: 0.24, lens: 'mid', color: 0xfff1dc });

  // ── 그리기 ──
  const ropeArr = ropeGeo.attributes.position!.array as Float32Array;
  const dampArr = dampGeo.attributes.position!.array as Float32Array;
  let bodyScale = 1; // 흔들림을 보이게 키우는 배율
  const draw = (): void => {
    const xb = sim.xb;
    const rel = sim.xd - sim.xb;
    tw.rotation.z = -xb * 0.018 * bodyScale;
    frame.position.x = BX + xb * 0.16 * bodyScale;
    // 추: 줄에 매달려 흔들리며 약간 오른다
    const dx = rel * 0.32 * bodyScale;
    const Lr = hangY - ballY0;
    const dy = Lr - Math.sqrt(Math.max(0, Lr * Lr - dx * dx));
    ball.position.set(dx, ballY0 + dy, 0);
    ropeTop.forEach(([ax, az], i) => {
      const o = i * 6;
      ropeArr[o] = ax * 0.5;
      ropeArr[o + 1] = hangY;
      ropeArr[o + 2] = az;
      ropeArr[o + 3] = dx + ax * 0.34;
      ropeArr[o + 4] = ballY0 + dy + 0.12;
      ropeArr[o + 5] = az * 0.8;
    });
    ropeGeo.attributes.position!.needsUpdate = true;
    // 아래 받침 장치(유압 통) — 추와 바닥판을 잇는 비스듬한 선
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ].forEach(([sx, sz], i) => {
      const o = i * 6;
      dampArr[o] = sx! * 0.62;
      dampArr[o + 1] = 0.13;
      dampArr[o + 2] = sz! * 0.4;
      dampArr[o + 3] = dx + sx! * 0.22;
      dampArr[o + 4] = ballY0 + dy - 0.22;
      dampArr[o + 5] = sz! * 0.16;
    });
    dampGeo.attributes.position!.needsUpdate = true;
    damps.visible = sim.on;
    // 화살표: 건물(파랑) = 건물이 지금 움직이는 쪽(속도), 추(주황) = 건물 안에서 추가 치우친 쪽.
    // 추가 맞춰져 있으면 추는 건물이 움직이는 쪽의 반대쪽에 치우쳐 건물을 끌어당긴다(흔들림을 줄이는 까닭). 자리끼리 견주면 반 박자 어긋나 같은 쪽을 가리키는 때가 많다.
    const ay = BOX_H + FH + 0.08;
    const vb = sim.vb / (2 * Math.PI * 0.42); // 속도를 자리 크기로 맞춤
    aB.set([frame.position.x, ay, BZ + FD / 2 + 0.05], [vb * 0.9 * bodyScale, 0, 0]);
    aD.set([frame.position.x + dx, BOX_H + ballY0 + dy, BZ + FD / 2 + 0.15], [rel * 0.9 * bodyScale, 0, 0]);
    aD.show(sim.on && Math.abs(rel) > 0.03);
    aB.show(Math.abs(vb) > 0.03);
  };

  // ── 체험 ──
  let x: ExperienceCtx | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  let modeSel: { set(i: number): void } | null = null;
  let sayEl: HTMLElement | null = null;
  const demo = new Demo();
  let env = 0;
  let idleT = 0;
  const say = (s: string): void => {
    if (sayEl) sayEl.textContent = s;
  };
  const setMode = (on: boolean): void => {
    if (sim.on !== on) {
      sim.on = on;
      if (!on) {
        sim.xd = sim.xb;
        sim.vd = sim.vb;
      }
    }
    modeSel?.set(on ? 0 : 1);
  };
  const push = (): void => {
    // 그래프를 새로 — 앞 그래프는 옅게 남긴다(켰을 때와 껐을 때 견주기)
    if (trace.some((v) => Math.abs(v) > 0.05)) last = { on: sim.on, data: [...trace] };
    trace.fill(0);
    sim.reset();
    sim.push(2.6);
    sfx('whoosh', 0.5);
    say(sim.on ? U.sayOn : U.sayOff);
  };
  const exp: Experience = {
    enter(cx) {
      x = cx;
      bodyScale = 1;
      head(cx, T, TALL.common.kickerNext);
      modeSel = cx.panel.choices(U.modes, (i) => setMode(i === 0), sim.on ? 0 : 1);
      cx.panel.button(U.push, () => {
        demo.stop();
        push();
      }, true);
      demoButton(cx, () => {
        last = null;
        demo.start([
          [0, () => (setMode(false), push(), say(U.demo[0]!))],
          [8.5, () => (setMode(true), push(), say(U.demo[1]!))],
          [12, () => say(U.demo[2]!)]
        ]);
      });
      meter = cx.panel.meter(U.meter);
      sayEl = cx.panel.text([U.idle], 'mk-exp-note');
      tail(cx, T);
      cx.panel.text([U.scale], 'mk-exp-note');
      sim.reset();
      trace.fill(0);
      last = null;
      setMode(true);
      focusFit(cx, { pos: [BX - 0.2, 3.6, BZ + 7.2], target: [BX - 0.9, 2.6, BZ] }, [BX - 0.6, 2.6, BZ]);
      if (import.meta.env.DEV) (window as unknown as { __damper?: unknown }).__damper = { push, setMode, state: () => ({ on: sim.on, xb: sim.xb, rel: sim.xd - sim.xb, env }) };
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      x = null;
      meter = null;
      modeSel = null;
      sayEl = null;
      if (import.meta.env.DEV) delete (window as unknown as { __damper?: unknown }).__damper;
    }
  };

  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt) {
      const h = Math.min(dt, 0.05);
      // 체험 밖: 가끔 바람에 밀린 듯 살짝 흔들리고 추가 줄여 준다
      if (!x) {
        idleT += h;
        if (idleT > 9) {
          idleT = 0;
          sim.on = true;
          sim.push(1.6);
        }
      }
      sim.step(h);
      env = Math.max(Math.abs(sim.xb), env * Math.exp(-h * 0.8));
      sampleT += h;
      if (sampleT >= 0.05) {
        sampleT = 0;
        trace.shift();
        trace.push(sim.xb);
        board.redraw();
      }
      meter?.set(env / 1.1, `${Math.round(env * 100)} (${TALL.ui.modelTag})`);
      draw();
    },
    dispose() {
      board.dispose();
    }
  };
}
