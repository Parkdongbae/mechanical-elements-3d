// blend-wear 「웨어러블 로봇」 — 할 일(의자에서 일어나기 · 상자 들어 올리기)에 맞는 관절 장치와 돕는 세기, 움직임 알아채기를 맞춘다(FV-017).
// 실패: 다른 관절 · 약함 · 셈 · 알아채지 못함(보통). 두 가지 일을 모두 도우면 성공. 넘어지거나 다치는 장면은 없다(도중에 멈췄다가 천천히 돌아온다).
// 사람은 얼굴 없는 나무 인형 꼴, 옆모습(오른쪽을 봄). 팔다리는 막대 하나(원기둥)를 늘려 쓰는 InstancedMesh.
// 그리기 호출: 팔다리 1 · 둥근 마디 1 · 장치 막대 1 · 장치 관절 1 · 의자 1 · 상자 1 · 판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, lerp, paint as dye, smooth } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, backBoard, boardBg, boardBox, boardText, pBox, pCyl, pickSeg, stage, v3 } from '../kit';

const D = EXP.wear;
const T = STATIONS['blend-wear'];
const FX = -0.62;
const FZ = 0.12;
const SHIN = 0.27;
const THIGH = 0.27;
const TORSO = 0.33;
const UARM = 0.18;
const FARM = 0.17;
const NEED = [2, 0];
const RIGHT = 1;

/** 막대·공을 두 점 사이에 놓는 InstancedMesh */
class Sticks {
  readonly mesh: THREE.InstancedMesh;
  private o = new THREE.Object3D();
  private up = v3(0, 1, 0);
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  rod(i: number, a: THREE.Vector3, b: THREE.Vector3, rx: number, rz = rx): void {
    const d = b.clone().sub(a);
    const len = Math.max(1e-4, d.length());
    this.o.position.copy(a).add(b).multiplyScalar(0.5);
    this.o.quaternion.setFromUnitVectors(this.up, d.divideScalar(len));
    this.o.scale.set(rx, len, rz);
    this.put(i);
  }
  ball(i: number, p: THREE.Vector3, r: number, ry = r): void {
    this.o.position.copy(p);
    this.o.quaternion.identity();
    this.o.scale.set(r, ry, r);
    this.put(i);
  }
  hide(i: number): void {
    this.o.scale.setScalar(1e-6);
    this.put(i);
  }
  private put(i: number): void {
    this.o.updateMatrix();
    this.mesh.setMatrixAt(i, this.o.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  let task = 0;
  let joint = 0;
  let power = 1;
  let sense = true;
  /** 움직이는 정도(0 앉음·내림 ~ 1 섬·올림), 쏠림, 내 힘, 로봇 힘 */
  let k = 0;
  let lean = 0;
  let mine = 0;
  let robot = 0;
  let running = 0;
  let got = [false, false];

  const board = backBoard(st, { pw: 900, ph: 760, w: 1.2, y: 0.72, x: 0.6, z: -0.42 }, (q, w, h) => {
    boardBg(q, w, h, '#2b2320');
    boardText(q, D.tasks[task]!, 36, 56, 54, '#ffffff', 'left', w - 72);
    const barRow = (y: number, label: string, v: number, col: string): void => {
      boardText(q, label, 36, y, 40, 'rgba(255,255,255,.85)', 'left', w - 72);
      boardBox(q, 36, y + 30, w - 72, 56, 16, 'rgba(255,255,255,.12)');
      if (v > 0.02) boardBox(q, 36, y + 30, (w - 72) * clamp01(v), 56, 16, col);
    };
    barRow(136, D.self, mine, '#e2b48e');
    barRow(268, D.help, robot, '#e07b2e');
    const lit = [joint === NEED[task], power === RIGHT, sense];
    const cols = ['#3fb06a', '#e07b2e', '#8b5cd6'];
    D.tech.forEach((t, i) => {
      const y = 402 + i * 116;
      boardBox(q, 36, y, w - 72, 100, 20, lit[i] ? cols[i]! : 'rgba(255,255,255,.08)');
      boardText(q, t, 66, y + 50, 46, '#ffffff', 'left', 280);
      boardText(q, D.techWhat[i]!, w - 66, y + 50, 38, 'rgba(255,255,255,.92)', 'right', w - 72 - 350);
    });
  });
  // 바닥 판
  st.put([pBox(0xe9d9c4, 1.1, 0.03, 0.9, FX, 0.015, FZ)], M.paint);
  const stool = st.mesh([pBox(0xb98a5a, 0.28, 0.035, 0.34, 0, 0.262, 0), ...[-0.11, 0.11].flatMap((x) => [-0.14, 0.14].map((z) => pBox(0x7a553a, 0.03, 0.245, 0.03, x, 0.1225, z)))], M.paint, FX - 0.31, 0.03, FZ);
  const box = st.mesh([pBox(0xc99a62, 0.2, 0.16, 0.24), pBox(0xe8d3a8, 0.202, 0.162, 0.04), pBox(0x8a6238, 0.05, 0.05, 0.002, 0.03, -0.02, 0.121)], M.paint);

  const body = 0xd9c3a3;
  const limbs = new Sticks(dye(new THREE.CylinderGeometry(1, 0.86, 1, 18), body), M.paint, 13);
  const balls = new Sticks(dye(new THREE.SphereGeometry(1, 20, 14), body), M.paint, 16);
  const bars = new Sticks(dye(new THREE.BoxGeometry(1, 1, 1), 0x3a4048), M.paint, 7);
  const disc = pCyl(0xffffff, 1, 1, 'z', 0, 0, 0, 26);
  const discs = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ toneMapped: false }), 2);
  discs.frustumCulled = false;
  st.g.add(limbs.mesh, balls.mesh, bars.mesh, discs);
  const o = new THREE.Object3D();
  const col = new THREE.Color();

  const pose = (): void => {
    // 옆모습 각도: 정강이(앞으로 +), 넓적다리(뒤로 +), 몸통(앞으로 +)
    let sh = 0.03;
    let th = 0.05;
    let to = 0.03 + lean;
    let ua = 0.12;
    let fa = 0.4;
    if (task === 0) {
      const mid = Math.sin(clamp01(k) * Math.PI);
      sh = 0.02 + mid * 0.24;
      th = lerp(1.5, 0.04, smooth(0.05, 1, k));
      to = 0.1 * (1 - k) + mid * 0.55 + lean;
      ua = 0.35 + mid * 0.5;
      fa = 0.7;
    } else {
      ua = lerp(0.15, 2.05, smooth(0, 1, k));
      fa = lerp(1.45, 0.3, smooth(0, 1, k));
      to = -0.06 + lean;
    }
    const ank = v3(FX + (task ? 0.02 : 0), 0.075, FZ);
    const knee = v3(ank.x + Math.sin(sh) * SHIN, ank.y + Math.cos(sh) * SHIN, FZ);
    const hip = v3(knee.x - Math.sin(th) * THIGH, knee.y + Math.cos(th) * THIGH, FZ);
    const neck = v3(hip.x + Math.sin(to) * TORSO, hip.y + Math.cos(to) * TORSO, FZ);
    const head = v3(neck.x + Math.sin(to * 0.5) * 0.115, neck.y + 0.115, FZ);
    const sho = v3(neck.x - Math.sin(to) * 0.03, neck.y - 0.03, FZ);
    const elb = v3(sho.x + Math.sin(ua) * UARM, sho.y - Math.cos(ua) * UARM, FZ);
    const wa = ua + fa;
    const han = v3(elb.x + Math.sin(wa) * FARM, elb.y - Math.cos(wa) * FARM, FZ);
    const Z = (p: THREE.Vector3, z: number): THREE.Vector3 => v3(p.x, p.y, FZ + z);
    let i = 0;
    let j = 0;
    for (const z of [-1, 1]) {
      limbs.rod(i++, Z(ank, z * 0.065), Z(knee, z * 0.065), 0.036);
      limbs.rod(i++, Z(knee, z * 0.065), Z(hip, z * 0.06), 0.046);
      limbs.rod(i++, Z(elb, z * 0.125), Z(sho, z * 0.12), 0.03);
      limbs.rod(i++, Z(han, z * 0.11), Z(elb, z * 0.125), 0.026);
      // 발
      limbs.rod(i++, v3(ank.x - 0.035, 0.052, FZ + z * 0.065), v3(ank.x + 0.1, 0.05, FZ + z * 0.065), 0.024, 0.032);
      balls.ball(j++, Z(ank, z * 0.065), 0.034);
      balls.ball(j++, Z(knee, z * 0.065), 0.045);
      balls.ball(j++, Z(hip, z * 0.055), 0.052);
      balls.ball(j++, Z(sho, z * 0.11), 0.042);
      balls.ball(j++, Z(elb, z * 0.125), 0.031);
      balls.ball(j++, Z(han, z * 0.11), 0.033);
    }
    limbs.rod(i++, hip, neck, 0.062, 0.088);
    limbs.rod(i++, neck, head, 0.028);
    limbs.rod(i++, Z(sho, -0.1), Z(sho, 0.1), 0.036);
    balls.ball(j++, head, 0.062, 0.078);
    balls.ball(j++, neck, 0.055, 0.04);
    balls.ball(j++, hip, 0.075, 0.06);
    while (j < 16) balls.hide(j++);
    // 장치: 고른 관절의 앞뒤 뼈대를 따라 붙는 막대 둘 × 양쪽 + 등판
    const seg: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number] = joint === 2 ? [ank, knee, hip, 0.12] : joint === 0 ? [hip, sho, elb, 0.165] : [sho, elb, han, 0.168];
    let b = 0;
    [-1, 1].forEach((z, n) => {
      const A = Z(seg[0].clone().lerp(seg[1], 0.25), z * seg[3]);
      const B = Z(seg[1], z * seg[3]);
      const C = Z(seg[1].clone().lerp(seg[2], 0.75), z * seg[3]);
      bars.rod(b++, A, B, 0.026, 0.014);
      bars.rod(b++, B, C, 0.026, 0.014);
      o.position.set(B.x, B.y, B.z + z * 0.012);
      o.scale.set(0.04, 0.04, 0.026);
      o.updateMatrix();
      discs.setMatrixAt(n, o.matrix);
      discs.setColorAt(n, col.set(robot > 0.05 ? 0xffb14a : 0x9c5a24));
    });
    // 등판(허리에서 어깨 뒤)
    const back = v3(-Math.cos(to) * 0.085, Math.sin(to) * 0.085, 0);
    bars.rod(b++, hip.clone().lerp(neck, 0.15).add(back), hip.clone().lerp(neck, 0.8).add(back), 0.05, 0.15);
    while (b < 7) bars.hide(b++);
    discs.instanceMatrix.needsUpdate = true;
    if (discs.instanceColor) discs.instanceColor.needsUpdate = true;
    stool.visible = task === 0;
    box.visible = task === 1;
    if (task === 1) box.position.set(han.x + 0.075, han.y + 0.05, FZ);
  };

  let segs: Seg[] = [];
  let senseBox: HTMLElement | null = null;
  const sync = (): void => {
    segs[0]?.set(task);
    segs[1]?.set(joint);
    segs[2]?.set(power);
    segs[3]?.set(sense ? 1 : 0);
    if (senseBox) senseBox.style.display = lab.easy ? 'none' : '';
    board.redraw();
  };
  const clear = (): void => {
    running = 0;
    k = 0;
    lean = mine = robot = 0;
    lab.res?.set('', '');
    sync();
  };
  /** 0 성공 · 1 다른 관절 · 2 약함 · 3 셈 · 4 알아채지 못함 */
  const verdict = (): number => (!sense ? 4 : joint !== NEED[task] ? 1 : power === 0 ? 2 : power === 2 ? 3 : 0);
  const go = (): void => {
    k = 0;
    lean = mine = robot = 0;
    running = 0.0001;
    lab.res?.set('', '');
  };
  const finish = (): void => {
    const v = verdict();
    if (v === 0) {
      got[task] = true;
      lab.res?.set('ok', got.every(Boolean) ? `${D.ok[task]} ${D.success}` : `${D.ok[task]} ${D.more}`);
    } else if (v === 1) lab.res?.set('bad', D.badJoint[task]!.replace('{관절}', D.joints[joint]!));
    else lab.res?.set('bad', v === 2 ? D.weak : v === 3 ? D.strong : D.late);
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'exp'],
    view: { pos: st.W(0.05, 1.05, 2.75), target: st.W(0, 0.62, 0) },
    bubbleY: st.top + 1.45,
    controls: (p) => {
      const a = pickSeg(p, D.task, D.tasks, 'task', (i) => (lab.user(), (task = i), clear()));
      const b = pickSeg(p, D.joint, D.joints, 'joint', (i) => (lab.user(), (joint = i), clear()));
      const e = pickSeg(p, D.power, D.powers, 'power', (i) => (lab.user(), (power = i), clear()));
      const n0 = p.body.childElementCount;
      const f = pickSeg(p, D.sense, D.senses, 'sense', (i) => (lab.user(), (sense = i === 1), clear()));
      senseBox = el('div');
      senseBox.append(...[...p.body.children].slice(n0));
      p.body.appendChild(senseBox);
      segs = [a, b, e, f];
      const r = el('div', 'bl-row');
      r.appendChild(btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(r);
    },
    reset: () => {
      task = 0;
      joint = 0;
      power = lab.easy ? 0 : 2;
      sense = lab.easy;
      got = [false, false];
      clear();
    },
    demo: () => {
      const keep = (): void => sync();
      lab.after(0.8, () => ((joint = 2), keep()));
      lab.after(1.7, () => ((power = 1), keep()));
      lab.after(2.4, () => ((sense = true), keep()));
      lab.after(3.2, go);
    },
    exit: () => {
      segs = [];
      senseBox = null;
    }
  });

  let auto = 0;
  let drawn = '';
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 두 가지 일을 번갈아 돕는다
        auto = (auto + d) % 12;
        const n = auto < 6 ? 0 : 1;
        const u = auto % 6;
        task = n;
        joint = NEED[n]!;
        power = RIGHT;
        sense = true;
        lean = 0;
        k = u < 0.8 ? 0 : u < 2.8 ? smooth(0.8, 2.8, u) : u < 4.2 ? 1 : 1 - smooth(4.2, 5.8, u);
        const move = u > 0.8 && u < 2.8 ? 1 : 0;
        mine = ease(mine, move * 0.45, d, 5);
        robot = ease(robot, move * 0.55, d, 5);
      } else if (running > 0) {
        running += d;
        const v = verdict();
        const u = running;
        // 맞으면 끝까지, 아니면 도중에 멈췄다가 천천히 제자리로
        const peak = v === 0 ? 1 : v === 3 ? 0.9 : v === 2 ? 0.55 : 0.35;
        const up = v === 3 ? 0.9 : 2.0;
        k = u < up ? peak * smooth(0, up, u) : v === 0 ? 1 : peak * (1 - smooth(up + 0.7, up + 2.2, u));
        lean = v === 3 ? 0.42 * Math.sin(clamp01(u / 2.2) * Math.PI) : 0;
        // 상자를 든 채로는 힘이 계속 든다
        const on = u < up ? 1 : v === 0 ? (task ? 0.8 : 0.12) : u < up + 0.7 ? 1 : 0.1;
        mine = ease(mine, on * (v === 0 ? 0.42 : v === 3 ? 0.2 : v === 2 ? 0.85 : 1), d, 6);
        robot = ease(robot, on * (v === 0 ? 0.55 : v === 3 ? 1 : v === 2 ? 0.18 : 0), d, 6);
        if (u >= (v === 0 ? up + 0.2 : up + 0.6) && u - d < (v === 0 ? up + 0.2 : up + 0.6)) finish();
        if (u > up + 2.4) running = 0;
      } else {
        const holding = task === 1 && k > 0.95;
        mine = ease(mine, holding ? 0.34 : 0.08, d, 4);
        robot = ease(robot, holding ? 0.44 : 0, d, 4);
      }
      pose();
      const key = `${task}${joint}${power}${sense}${mine.toFixed(2)}${robot.toFixed(2)}`;
      if (key !== drawn) {
        drawn = key;
        board.redraw();
      }
      void t;
    },
    dispose: () => lab.dispose()
  };
}
