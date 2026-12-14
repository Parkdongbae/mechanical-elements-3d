// 「공장 물건 분류 게임」: 컨베이어로 볼트·기어·배터리 셀이 온다. 위의 카메라가 찍은 영상을 신경망이 보고 종류를 추측해 화면에 보여 준다.
// 학생이 종류를 고르면(또는 신경망에게 맡기면) 로봇이 물건을 집어 알맞은 상자에 넣는다. 맞힌 개수가 점수. 로봇 팔은 두 뼈 역운동학으로 움직인다.
// 이 게임은 이 전시의 모형이다(실제 공장 작업·실제 신경망이 아니다). 좌표: 이 그룹 원점 = 판 위 가운데, 학생이 보는 쪽이 +z, 로봇은 뒤(-z)에서 +z 를 본다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { darkMetal, emissive, gloss, stainless } from '../../kit/mats';
import { mergeStatic } from '../../kit/merge';
import { textPlane, FONT } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { BODY, HIP_Y, RobotRig } from './robot';
import { gearGeometry } from './gears';
import { TEXT } from './data';

const T = TEXT.sort;
const BENCH_Y = 0.85;
const BELT_Y = 0.875;
const LANE_Z = 0.2;
const GATE_X = 0;
const ROBOT_Z = -0.3;
const BIN_X = [-0.42, 0, 0.42];
const BIN_Z = 0.5;
const BIN_TOP = 0.99;
const START_X = -1.5;
const N_ITEMS = 10;
const HAND_ITEM = new THREE.Vector3(0, -0.075, 0.05);
/** 손바닥이 아래를 보고 손가락이 앞(+z)을 볼 때, 손목에서 물건 가운데까지(세계 방향) */
const WRIST_TO_ITEM = new THREE.Vector3(0, -0.05, 0.075);

const ITEM_COLOR = [0xcfd5dc, 0xd9a23b, 0x3f8fe0];
const ITEM_CSS = ['#cfd5dc', '#d9a23b', '#3f8fe0'];

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

interface Item {
  kind: number;
  obj: THREE.Group;
  probs: number[];
  guess: number;
  tilt: number;
  half: number;
}

interface Key {
  pos: THREE.Vector3 | null; // null = 쉬는 자리
  down: number; // 손바닥을 아래로(0~1)
  dur: number;
  bend: number;
  /** 이 마디가 끝날 때 할 일 */
  on?: 'grab' | 'release';
}

type Phase = 'idle' | 'arrive' | 'wait' | 'pick' | 'after' | 'done';

function makeItem(kind: number, mats: { metal: THREE.Material; gold: THREE.Material; blue: THREE.Material; dark: THREE.Material }): { g: THREE.Group; half: number } {
  const g = new THREE.Group();
  if (kind === 0) {
    // 볼트(육각 머리 + 나사산 있는 몸)
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 6), mats.metal);
    head.rotation.z = Math.PI / 2;
    head.position.x = -0.058;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.11, 18), mats.metal);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.012;
    g.add(head, shaft);
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.0182, 0.0035, 6, 18), mats.dark);
      r.rotation.y = Math.PI / 2;
      r.position.x = -0.02 + i * 0.016;
      g.add(r);
    }
    return { g, half: 0.036 };
  }
  if (kind === 1) {
    // 기어(톱니바퀴)
    const gear = new THREE.Mesh(gearGeometry(14, 0.066, 0.052, 0.03, 0.017), mats.gold);
    gear.rotation.x = -Math.PI / 2;
    g.add(gear);
    return { g, half: 0.017 };
  }
  // 배터리 셀(원통형)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 28), mats.blue);
  body.rotation.x = Math.PI / 2;
  const capA = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.012, 28), mats.metal);
  capA.rotation.x = Math.PI / 2;
  capA.position.z = 0.073;
  const capB = capA.clone();
  capB.position.z = -0.073;
  const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 16), mats.metal);
  nub.rotation.x = Math.PI / 2;
  nub.position.z = 0.084;
  g.add(body, capA, capB, nub);
  return { g, half: 0.041 };
}

/** 물건 하나를 장면에서 떼고 모양을 버린다(재질은 함께 쓰므로 남긴다) */
function disposeItem(o: THREE.Object3D): void {
  o.removeFromParent();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}

export class SortStation {
  readonly group = new THREE.Group();
  readonly rig: RobotRig;
  private belt: THREE.Mesh;
  private beltTex: THREE.CanvasTexture;
  private scan: THREE.Mesh;
  private screenCv: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D;
  private screenTex: THREE.CanvasTexture;
  private screenT = 0;
  private bins: { glow: THREE.Mesh; mat: THREE.MeshBasicMaterial; flash: number; color: number }[] = [];
  private itemMats;
  private cur: Item | null = null;
  private falling: { item: Item; vy: number; floor: number; t: number }[] = [];
  private phase: Phase = 'idle';
  private pt = 0;
  private game = false;
  private mode = 0;
  private queue: number[] = [];
  private asked = 0;
  private ok = 0;
  private netOk = 0;
  private choice = 0;
  private keys: Key[] = [];
  private ki = 0;
  private armI = 1;
  private attached = false;
  private tween = 0;
  private rnd = Math.random;
  private msg = '';
  private result: boolean | null = null;
  private restSh = [new THREE.Vector3(), new THREE.Vector3()];
  onState: (() => void) | null = null;

  constructor() {
    this.rig = new RobotRig(undefined, { palmForward: true });
    this.rig.root.position.set(0, 0, ROBOT_Z);
    this.group.add(this.rig.root);
    const metal = stainless({ rough: 0.25 });
    const dk = darkMetal({ color: 0x2c323b, rough: 0.35 });
    this.itemMats = {
      metal,
      gold: new THREE.MeshStandardMaterial({ color: 0xd9a23b, metalness: 0.9, roughness: 0.3 }),
      blue: gloss(0x3f8fe0, 0.3),
      dark: darkMetal({ color: 0x23272e })
    };
    // ── 고정 부분(합쳐서 그리기 호출을 줄인다) ──
    const fixed = new THREE.Group();
    const topMat = new THREE.MeshPhysicalMaterial({ color: 0x9aa3ae, metalness: 0.55, roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.05, 1.1), topMat);
    bench.position.set(0, BENCH_Y - 0.025, 0.42);
    fixed.add(bench);
    for (const sx of [-1.65, 1.65]) {
      for (const sz of [-0.08, 0.92]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, BENCH_Y - 0.05, 0.07), dk);
        leg.position.set(sx, (BENCH_Y - 0.05) / 2, sz);
        fixed.add(leg);
      }
    }
    const apron = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.03), topMat);
    apron.position.set(0, BENCH_Y - 0.12, 0.95);
    fixed.add(apron);
    // 컨베이어 틀: 양쪽 가이드와 끝 롤러
    for (const sz of [LANE_Z - 0.17, LANE_Z + 0.17]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.045, 0.02), metal);
      rail.position.set(0, BELT_Y + 0.012, sz);
      fixed.add(rail);
    }
    for (const sx of [-1.65, 1.65]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 20), metal);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(sx, BELT_Y - 0.02, LANE_Z);
      fixed.add(roller);
    }
    // 카메라 문(아치): 컨베이어 위, 집는 자리 위에서 아래를 찍는다
    for (const sz of [LANE_Z - 0.26, LANE_Z + 0.26]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), dk);
      post.position.set(GATE_X, BELT_Y + 0.26, sz);
      fixed.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), dk);
    beam.position.set(GATE_X, BELT_Y + 0.54, LANE_Z);
    fixed.add(beam);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.13), dk);
    cam.position.set(GATE_X, BELT_Y + 0.46, LANE_Z);
    fixed.add(cam);
    // 상자 세 개(속이 보이는 쟁반)
    const binMat = new THREE.MeshStandardMaterial({ color: 0x5c6774, metalness: 0.45, roughness: 0.42 });
    for (let i = 0; i < 3; i++) {
      const x = BIN_X[i]!;
      const w = 0.34;
      const d = 0.26;
      const h = 0.12;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), binMat);
      floor.position.set(x, BENCH_Y + 0.006, BIN_Z);
      fixed.add(floor);
      for (const [bw, bd, bx, bz] of [
        [w, 0.014, 0, d / 2],
        [w, 0.014, 0, -d / 2],
        [0.014, d, w / 2, 0],
        [0.014, d, -w / 2, 0]
      ] as const) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, h, bd), binMat);
        wall.position.set(x + bx, BENCH_Y + h / 2, BIN_Z + bz);
        fixed.add(wall);
      }
    }
    mergeStatic(fixed);
    this.group.add(fixed);
    // 상자 테두리 빛(맞았나 틀렸나 번쩍)과 이름표
    for (let i = 0; i < 3; i++) {
      const x = BIN_X[i]!;
      const mat = new THREE.MeshBasicMaterial({ color: ITEM_COLOR[i]!, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.23), mat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(x, BENCH_Y + 0.016, BIN_Z);
      this.group.add(glow);
      this.bins.push({ glow, mat, flash: 0, color: ITEM_COLOR[i]! });
      const lab = textPlane(T.bins[i]!, 0.065, { size: 64, weight: 800, color: '#ffffff', glow: ITEM_CSS[i]! });
      lab.position.set(x, BENCH_Y + 0.075, BIN_Z + 0.142);
      this.group.add(lab);
    }
    // 띠(컨베이어 벨트): 움직이는 줄무늬
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#16191f';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#2a2f38';
    g.fillRect(0, 0, 4, 64);
    g.fillStyle = '#20252d';
    g.fillRect(8, 0, 24, 64);
    this.beltTex = new THREE.CanvasTexture(cv);
    this.beltTex.wrapS = this.beltTex.wrapT = THREE.RepeatWrapping;
    this.beltTex.repeat.set(3.3 / 0.14, 1);
    this.beltTex.colorSpace = THREE.SRGBColorSpace;
    this.belt = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.3), new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.7, metalness: 0.2 }));
    this.belt.rotation.x = -Math.PI / 2;
    this.belt.position.set(0, BELT_Y, LANE_Z);
    this.group.add(this.belt);
    // 카메라가 보는 곳 표시(빛줄기)
    this.scan = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.27),
      new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.scan.rotation.x = -Math.PI / 2;
    this.scan.position.set(GATE_X, BELT_Y + 0.004, LANE_Z);
    this.group.add(this.scan);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), emissive(0x6fd8ff, 4));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(GATE_X, BELT_Y + 0.399, LANE_Z);
    this.group.add(lens);
    // 화면(카메라 영상 + 신경망 추측)
    this.screenCv = document.createElement('canvas');
    this.screenCv.width = 640;
    this.screenCv.height = 420;
    this.screenCtx = this.screenCv.getContext('2d')!;
    this.screenTex = new THREE.CanvasTexture(this.screenCv);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.anisotropy = 4;
    const mon = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.92, 0.05), dk);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.853), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    scr.position.z = 0.028;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.0, 14), dk);
    pole.position.set(0, -0.96, -0.05);
    mon.add(frame, scr, pole);
    mon.position.set(-1.35, 1.62, -0.35);
    mon.rotation.y = 0.35;
    this.group.add(mon);
    const monGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    monGlow.position.set(0, 0, -0.04);
    mon.add(monGlow);
    this.drawScreen(0);
    // 로봇은 고개를 숙이고 일하는 자세로 서 있다
    this.pose(0, 0);
  }

  // ───────── 바깥에서 쓰는 것 ─────────

  setActive(on: boolean): void {
    if (!on) this.abort();
  }
  get busy(): boolean {
    return this.phase === 'pick';
  }
  get waiting(): boolean {
    return this.phase === 'wait' && this.game && this.mode === 0;
  }
  get playing(): boolean {
    return this.game;
  }
  getMessage(): string {
    return this.msg;
  }
  stats(): { asked: number; ok: number; netOk: number; done: boolean; result: boolean | null } {
    return { asked: this.asked, ok: this.ok, netOk: this.netOk, done: this.phase === 'done', result: this.result };
  }
  currentGuess(): number {
    return this.cur?.guess ?? -1;
  }

  /** 게임 시작(mode 0 = 내가 고르기, 1 = 신경망에게 맡기기) */
  start(mode: number): void {
    this.abort();
    this.mode = mode;
    this.game = true;
    this.asked = 0;
    this.ok = 0;
    this.netOk = 0;
    this.result = null;
    // 종류가 고르게 섞이게
    const q: number[] = [];
    for (let i = 0; i < N_ITEMS; i++) q.push(i % 3);
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [q[i], q[j]] = [q[j]!, q[i]!];
    }
    this.queue = q;
    this.msg = T.waiting;
    this.next();
  }

  /** 학생이 종류를 골랐다 */
  choose(bin: number): void {
    if (!this.waiting) return;
    this.decide(bin);
  }

  /** 진행 중인 것을 멈추고 처음(전시 모드)으로 */
  abort(): void {
    if (this.cur) {
      disposeItem(this.cur.obj);
      this.cur = null;
    }
    for (const f of this.falling) disposeItem(f.item.obj);
    this.falling = [];
    this.game = false;
    this.phase = 'idle';
    this.attached = false;
    this.keys = [];
    this.rig.waist.rotation.set(0, 0, 0);
    this.msg = '';
    this.scan.visible = true;
  }

  // ───────── 흐름 ─────────

  private next(): void {
    if (this.game) {
      const k = this.queue.shift();
      if (k === undefined) {
        this.phase = 'done';
        this.pt = 0;
        this.msg = T.done(this.ok, N_ITEMS);
        this.onState?.();
        return;
      }
      this.spawn(k);
    } else this.spawn(Math.floor(this.rnd() * 3));
  }

  private spawn(kind: number): void {
    const { g, half } = makeItem(kind, this.itemMats);
    g.rotation.y = (this.rnd() - 0.5) * 1.2 * (kind === 1 ? 0 : 1);
    g.position.set(START_X, BELT_Y + half, LANE_Z);
    this.group.add(g);
    // 신경망의 추측: 대부분 맞지만 가끔 헷갈린다
    const probs = [0, 0, 0];
    const hard = this.rnd() < 0.26;
    let top = kind;
    if (hard) top = (kind + 1 + Math.floor(this.rnd() * 2)) % 3;
    const pTop = hard ? 0.42 + this.rnd() * 0.2 : 0.62 + this.rnd() * 0.33;
    probs[top] = pTop;
    const rest = 1 - pTop;
    const others = [0, 1, 2].filter((i) => i !== top);
    if (hard) {
      const pTrue = rest * (0.55 + this.rnd() * 0.3);
      probs[kind] = pTrue;
      const o = others.find((i) => i !== kind)!;
      probs[o] = rest - pTrue;
    } else {
      const a = rest * (0.3 + this.rnd() * 0.4);
      probs[others[0]!] = a;
      probs[others[1]!] = rest - a;
    }
    this.cur = { kind, obj: g, probs, guess: top, tilt: g.rotation.y, half };
    this.phase = 'arrive';
    this.pt = 0;
    this.result = null;
    if (this.game) this.msg = T.waiting;
    this.onState?.();
  }

  private decide(bin: number): void {
    const it = this.cur!;
    this.choice = bin;
    this.asked++;
    if (it.guess === it.kind) this.netOk++;
    // 팔 하나만 쓴다: 오른쪽(학생이 보는 왼쪽) 상자는 로봇의 오른팔, 오른쪽 상자는 왼팔
    this.armI = bin === 2 ? 0 : 1;
    this.planPick(it, bin);
    this.phase = 'pick';
    this.pt = 0;
    this.ki = 0;
    this.attached = false;
    this.tween = 0;
    this.onState?.();
  }

  /** 팔이 지나갈 자리 */
  private planPick(it: Item, bin: number): void {
    const itemPos = new THREE.Vector3(GATE_X, BELT_Y + it.half, LANE_Z);
    const off = new THREE.Vector3().copy(WRIST_TO_ITEM).negate(); // 손목 = 물건 - WRIST_TO_ITEM
    const w = (p: THREE.Vector3, dy = 0): THREE.Vector3 => p.clone().add(off).add(new THREE.Vector3(0, dy, 0));
    const binPos = new THREE.Vector3(BIN_X[bin]!, BIN_TOP + 0.04, BIN_Z);
    const mk = (pos: THREE.Vector3 | null, down: number, dur: number, on?: 'grab' | 'release'): Key => ({ pos, down, dur, bend: 0, on });
    this.keys = [
      // 물건 하나 약 4~5초(들어옴 1.0 + 판단 0.7 + 집어 옮기기 2.0 + 쉼 0.45)
      mk(w(itemPos, 0.15), 1, 0.38),
      mk(w(itemPos, 0.0), 1, 0.22, 'grab'),
      mk(w(itemPos, 0.2), 1, 0.24),
      mk(w(binPos, 0.2), 1, 0.42),
      mk(w(binPos, 0.02), 1, 0.18, 'release'),
      mk(w(binPos, 0.18), 1, 0.17),
      mk(null, 0, 0.42)
    ];
  }

  private finishPick(): void {
    const it = this.cur!;
    const good = this.choice === it.kind;
    if (good) this.ok++;
    this.result = good;
    this.msg = good ? T.correct : T.wrong;
    const b = this.bins[this.choice]!;
    b.flash = 1;
    b.mat.color.setHex(good ? 0x4cf29a : 0xff5a4a);
    sfx(good ? 'ok' : 'wrong', 0.8);
    this.cur = null;
    this.phase = 'after';
    this.pt = 0;
    this.onState?.();
  }

  // ───────── 매 프레임 ─────────

  update(dt: number, t: number): void {
    this.pt += dt;
    // 화면 갱신(약 15번/초)
    this.screenT += dt;
    if (this.screenT > 0.066) {
      this.screenT = 0;
      this.drawScreen(t);
    }
    // 번쩍이는 상자
    for (const b of this.bins) {
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 1.4);
      b.mat.opacity = 0.18 + 0.6 * b.flash;
      if (b.flash === 0) b.mat.color.setHex(b.color);
    }
    // 떨어지는 물건
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]!;
      f.t += dt;
      f.vy -= 5.5 * dt;
      f.item.obj.position.y = Math.max(f.floor, f.item.obj.position.y + f.vy * dt);
      if (f.item.obj.position.y <= f.floor) {
        f.vy = 0;
        if (f.t > 0.9) {
          disposeItem(f.item.obj);
          this.falling.splice(i, 1);
        } else if (f.t > 0.55) f.item.obj.scale.setScalar(Math.max(0.01, 1 - (f.t - 0.55) / 0.35));
      }
    }
    const cur = this.cur;
    (this.scan.material as THREE.MeshBasicMaterial).opacity = this.phase === 'wait' || this.phase === 'arrive' ? 0.16 + 0.1 * Math.sin(t * 8) : 0;
    switch (this.phase) {
      case 'idle':
        if (!this.game) this.next();
        break;
      case 'arrive': {
        if (!cur) break;
        const sp = 1.5;
        const x = Math.min(GATE_X, cur.obj.position.x + sp * dt);
        cur.obj.position.x = x;
        this.beltTex.offset.x -= (sp * dt) / 0.14;
        if (x >= GATE_X) {
          this.phase = 'wait';
          this.pt = 0;
          sfx('blip', 0.5);
          if (this.game && this.mode === 0) this.msg = T.pickLabel;
          this.onState?.();
        }
        break;
      }
      case 'wait':
        // 신경망에게 맡기거나(자동) 전시 중이면 잠시 뒤 추측대로
        if (!cur) break;
        if (this.game ? this.mode === 1 : true) {
          if (this.pt > 0.7) this.decide(cur.guess);
        }
        break;
      case 'pick':
        this.pickStep(dt);
        break;
      case 'after':
        if (this.pt > 0.45) this.next();
        break;
      case 'done':
        break;
    }
    // 일하는 로봇: 물건 쪽을 본다
    if (this.phase !== 'pick') this.pose(dt, 0);
  }

  private bendFor(target: THREE.Vector3, armI: number): number {
    const s = armI === 0 ? 1 : -1;
    for (let b = 0; b <= 58; b += 3) {
      const r = (b * Math.PI) / 180;
      const sh = new THREE.Vector3(s * BODY.shoulderX, HIP_Y + BODY.waistUp + BODY.shoulderUp * Math.cos(r), BODY.shoulderUp * Math.sin(r));
      if (sh.distanceTo(target) <= (BODY.upperArm + BODY.forearm) * 0.97) return r;
    }
    return (58 * Math.PI) / 180;
  }

  private downQ = (() => {
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0));
    return new THREE.Quaternion().setFromRotationMatrix(m);
  })();

  private restQ(i: number): THREE.Quaternion {
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i === 0 ? -Math.PI / 2 : Math.PI / 2);
  }

  /** 팔을 쉬는 자세로(손은 몸 옆) + 허리 곧게, 고개는 물건 쪽 */
  private pose(_dt: number, bend: number): void {
    const r = this.rig;
    r.waist.rotation.set(bend, 0, 0);
    const it = this.cur;
    r.neck.rotation.set(0.28, it ? clamp(Math.atan2(it.obj.position.x - 0, 0.9) * 0.5, -0.5, 0.5) : 0, 0);
    r.root.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      if (this.phase === 'pick' && i === this.armI) continue;
      const sh = r.shoulderPos(i, this.restSh[i]!);
      r.ikArm(i, new THREE.Vector3(sh.x + (i === 0 ? 0.02 : -0.02), sh.y - 0.54, sh.z + 0.06), this.restQ(i));
    }
  }

  private pickStep(dt: number): void {
    const r = this.rig;
    const i = this.armI;
    const key = this.keys[this.ki];
    if (!key) {
      this.finishPick();
      return;
    }
    // 시작 자리(이전 마디의 끝)
    r.root.updateMatrixWorld(true);
    const sh0 = r.shoulderPos(i, new THREE.Vector3());
    const restPos = new THREE.Vector3(sh0.x + (i === 0 ? 0.02 : -0.02), 0.9, 0.06);
    const prev = this.ki === 0 ? null : this.keys[this.ki - 1]!;
    const toLocal = (p: THREE.Vector3 | null): THREE.Vector3 => (p ? p.clone().sub(new THREE.Vector3(0, 0, ROBOT_Z)) : restPos);
    // 마디마다 허리 굽힘은 도착 자리 기준으로 한 번만 정한다
    if (key.bend === 0 && key.pos) key.bend = this.bendFor(toLocal(key.pos), i);
    const f = clamp(this.pt / key.dur, 0, 1);
    const e = smooth(f);
    const aPos = this.ki === 0 ? toLocal(null) : toLocal(prev!.pos);
    const bPos = toLocal(key.pos);
    const aBend = this.ki === 0 ? 0 : prev!.bend;
    const bBend = key.pos ? key.bend : 0;
    const aDown = prev ? prev.down : 0;
    const pos = aPos.clone().lerp(bPos, e);
    const bend = aBend + (bBend - aBend) * e;
    const down = aDown + (key.down - aDown) * e;
    r.waist.rotation.set(bend, 0, 0);
    r.neck.rotation.set(0.3, 0, 0);
    r.root.updateMatrixWorld(true);
    // 쉬는 자리를 향할 때는 어깨 아래로
    if (!key.pos && f > 0) {
      const sh = r.shoulderPos(i, new THREE.Vector3());
      pos.lerpVectors(aPos, new THREE.Vector3(sh.x + (i === 0 ? 0.02 : -0.02), sh.y - 0.54, sh.z + 0.06), e);
    }
    const q = this.restQ(i).slerp(this.downQ, down);
    r.ikArm(i, pos, q);
    // 다른 팔은 쉬는 자세
    const o = 1 - i;
    const sho = r.shoulderPos(o, new THREE.Vector3());
    r.ikArm(o, new THREE.Vector3(sho.x + (o === 0 ? 0.02 : -0.02), sho.y - 0.54, sho.z + 0.06), this.restQ(o));
    // 집은 물건은 손에 붙어 올라간다
    if (this.attached && this.cur) {
      this.tween = Math.min(1, this.tween + dt / 0.25);
      const it = this.cur.obj;
      it.position.lerp(HAND_ITEM, 0.2 + 0.0 * this.tween);
      it.quaternion.slerp(new THREE.Quaternion(), 0.2);
    }
    if (f >= 1) {
      if (key.on === 'grab' && this.cur) {
        // 세계 자리를 지킨 채 손목에 붙인다
        r.wristNode[i]!.attach(this.cur.obj);
        this.attached = true;
        sfx('blip', 0.6);
      } else if (key.on === 'release' && this.cur) {
        const it = this.cur;
        this.group.attach(it.obj);
        const floor = BENCH_Y + it.half + 0.012;
        this.falling.push({ item: { ...it }, vy: 0, floor, t: 0 });
        this.attached = false;
        sfx('whoosh', 0.3);
      }
      this.ki++;
      this.pt = 0;
      if (this.ki >= this.keys.length) {
        // 끝: 놓은 물건은 falling 에서 사라진다
        this.finishPick();
      }
    }
  }

  // ───────── 화면 ─────────

  private drawScreen(t: number): void {
    const g = this.screenCtx;
    const W = 640;
    const H = 420;
    g.fillStyle = '#071019';
    g.fillRect(0, 0, W, H);
    // 머리글
    g.fillStyle = '#0f2233';
    g.fillRect(0, 0, W, 44);
    g.fillStyle = '#6fd8ff';
    g.font = `800 24px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText(T.camLabel + '  ·  ' + T.netLabel, 18, 23);
    // 카메라 영상 칸
    const vx = 18;
    const vy = 62;
    const vw = 330;
    const vh = 280;
    const gr = g.createLinearGradient(vx, vy, vx, vy + vh);
    gr.addColorStop(0, '#1c2733');
    gr.addColorStop(1, '#0d141b');
    g.fillStyle = gr;
    g.fillRect(vx, vy, vw, vh);
    g.strokeStyle = '#2b4a63';
    g.lineWidth = 2;
    g.strokeRect(vx, vy, vw, vh);
    // 벨트 줄무늬
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let k = 0; k < 8; k++) g.fillRect(vx + ((k * 46 + (t * 30) % 46) % vw), vy, 18, vh);
    const it = this.cur;
    const show = it && (this.phase === 'wait' || this.phase === 'arrive' || this.phase === 'pick');
    if (it && show && this.phase !== 'pick') {
      const cx = vx + vw / 2 + (this.phase === 'arrive' ? (it.obj.position.x - GATE_X) * 160 : 0);
      const cy = vy + vh / 2;
      this.drawGlyph(g, it.kind, cx, cy, 1.0, it.tilt);
      if (this.phase === 'wait') {
        // 인식 상자
        const pc = it.probs[it.guess]!;
        g.strokeStyle = pc > 0.6 ? '#4cf29a' : '#ffc34a';
        g.lineWidth = 3;
        const bw = 150;
        const bh = 120;
        g.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
        g.fillStyle = g.strokeStyle;
        g.fillRect(cx - bw / 2, cy - bh / 2 - 26, bw, 26);
        g.fillStyle = '#04101a';
        g.font = `800 18px ${FONT}`;
        g.fillText(`${T.items[it.guess]!} ${Math.round(pc * 100)}%`, cx - bw / 2 + 8, cy - bh / 2 - 12);
      }
    } else {
      g.fillStyle = '#4b6479';
      g.font = `700 22px ${FONT}`;
      g.fillText(T.camHint, vx + 100, vy + vh / 2);
    }
    // 신경망 막대
    const bx = 372;
    g.fillStyle = '#9fb8cc';
    g.font = `700 20px ${FONT}`;
    g.fillText(T.netLabel, bx, 78);
    for (let i = 0; i < 3; i++) {
      const y = 108 + i * 78;
      const p = it && show && (this.phase === 'wait' || this.phase === 'pick') ? it.probs[i]! : 0;
      g.fillStyle = '#e6f2ff';
      g.font = `800 22px ${FONT}`;
      g.fillText(T.items[i]!, bx, y + 8);
      g.fillStyle = '#16212c';
      g.fillRect(bx, y + 26, 240, 20);
      g.fillStyle = ITEM_CSS[i]!;
      g.fillRect(bx, y + 26, 240 * p, 20);
      g.fillStyle = '#e6f2ff';
      g.font = `700 18px ${FONT}`;
      g.fillText(`${Math.round(p * 100)}%`, bx + 190, y + 8);
    }
    // 아래 점수줄
    g.fillStyle = '#0f2233';
    g.fillRect(0, 356, W, 64);
    g.fillStyle = '#e6f2ff';
    g.font = `800 24px ${FONT}`;
    const line = this.game ? `${T.score}  ${this.ok} / ${this.asked}` : T.learn;
    g.fillText(line, 18, 388);
    if (this.game && it && it.probs[it.guess]! < 0.6 && this.phase === 'wait') {
      g.fillStyle = '#ffc34a';
      g.font = `800 20px ${FONT}`;
      g.fillText(T.unsure, 400, 388);
    }
    this.screenTex.needsUpdate = true;
  }

  private drawGlyph(g: CanvasRenderingContext2D, kind: number, cx: number, cy: number, s: number, tilt: number): void {
    g.save();
    g.translate(cx, cy);
    g.rotate(kind === 1 ? 0 : tilt);
    g.scale(s, s);
    g.fillStyle = ITEM_CSS[kind]!;
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 3;
    if (kind === 0) {
      // 볼트: 육각 머리 + 몸
      g.fillRect(-10, -18, 100, 36);
      g.strokeRect(-10, -18, 100, 36);
      g.fillStyle = '#9aa3ad';
      for (let i = 0; i < 6; i++) g.fillRect(10 + i * 14, -18, 3, 36);
      g.fillStyle = ITEM_CSS[0]!;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        g.lineTo(-40 + Math.cos(a) * 42, Math.sin(a) * 42);
      }
      g.closePath();
      g.fill();
      g.stroke();
    } else if (kind === 1) {
      // 기어
      g.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const p = Math.PI / 14;
        g.lineTo(Math.cos(a - p * 0.55) * 52, Math.sin(a - p * 0.55) * 52);
        g.lineTo(Math.cos(a - p * 0.3) * 64, Math.sin(a - p * 0.3) * 64);
        g.lineTo(Math.cos(a + p * 0.3) * 64, Math.sin(a + p * 0.3) * 64);
        g.lineTo(Math.cos(a + p * 0.55) * 52, Math.sin(a + p * 0.55) * 52);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#071019';
      g.beginPath();
      g.arc(0, 0, 18, 0, Math.PI * 2);
      g.fill();
    } else {
      // 배터리 셀
      g.beginPath();
      g.roundRect(-70, -38, 140, 76, 12);
      g.fill();
      g.stroke();
      g.fillStyle = '#cfd5dc';
      g.fillRect(-70, -38, 12, 76);
      g.fillRect(58, -38, 12, 76);
      g.fillRect(70, -14, 10, 28);
    }
    g.restore();
  }
}

/** 체험 */
export class SortExp implements Experience {
  private mode = 0;
  private gameBox: HTMLElement | null = null;
  private startBox: HTMLElement | null = null;
  private btns: HTMLButtonElement[] = [];
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private msg: HTMLElement | null = null;
  private again: HTMLButtonElement | null = null;
  private note: HTMLElement | null = null;
  private tick = 0;

  constructor(private st: SortStation, private center: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const p = x.panel;
    const st = this.st;
    st.setActive(true);
    p.text(T.intro);
    // 시작 칸
    const sb = (this.startBox = document.createElement('div'));
    p.body.appendChild(sb);
    sb.appendChild(p.text(T.mode, 'mk-exp-small'));
    sb.appendChild(p.choices(T.modes, (i) => {
      this.mode = i;
      if (this.note) this.note.textContent = T.modeNote[i]!;
    }, this.mode).el);
    this.note = p.text(T.modeNote[this.mode]!, 'mk-exp-small');
    sb.appendChild(this.note);
    sb.appendChild(p.button(T.start, () => this.begin(), true));
    // 게임 칸
    const gb = (this.gameBox = document.createElement('div'));
    gb.style.display = 'none';
    p.body.appendChild(gb);
    this.card = p.card();
    gb.appendChild(this.card.el);
    gb.appendChild(p.text(T.pickLabel, 'mk-exp-small'));
    this.btns = [];
    for (let i = 0; i < 3; i++) {
      const b = p.button(T.items[i]!, () => st.choose(i));
      gb.appendChild(b);
      this.btns.push(b);
    }
    this.msg = p.text('', 'mk-exp-note');
    gb.appendChild(this.msg);
    this.again = p.button(T.restart, () => this.begin(), true);
    gb.appendChild(this.again);
    this.again.style.display = 'none';
    p.text(T.learn, 'mk-exp-small');
    p.text(T.model, 'mk-exp-small');
    st.onState = () => this.refresh();
    this.refresh();
    x.setOrbitLimits(2.2, 8);
    const c = this.center;
    // 앞 오른쪽 위에서: 카메라 문 기둥이 로봇을 가리지 않고, 띠·상자·로봇이 한눈에 보인다
    x.focus({ pos: [c.x + 1.75, c.y + 1.85, c.z + 3.3], target: [c.x + 0.35, c.y + 0.92, c.z + 0.12] }, 1.0);
  }

  private begin(): void {
    this.st.start(this.mode);
    if (this.startBox) this.startBox.style.display = 'none';
    if (this.gameBox) this.gameBox.style.display = '';
    this.refresh();
  }

  private refresh(): void {
    const st = this.st;
    if (!this.card) return;
    const s = st.stats();
    this.card.set(`${s.ok}`, T.score, T.scoreFmt(s.ok, s.asked, 10));
    const manual = st.waiting;
    for (const b of this.btns) b.disabled = !manual;
    if (this.msg) this.msg.textContent = st.getMessage() + (s.done ? ` ${T.doneNet} ${T.netScore}: ${s.netOk} / ${s.asked}` : '');
    if (this.again) this.again.style.display = s.done ? '' : 'none';
    if (this.gameBox && this.gameBox.style.display !== 'none') for (const b of this.btns) b.style.display = this.mode === 0 && !s.done ? '' : 'none';
  }

  update(dt: number): void {
    this.tick += dt;
    if (this.tick > 0.2) {
      this.tick = 0;
      this.refresh();
    }
  }

  exit(): void {
    this.st.onState = null;
    this.st.setActive(false);
    this.gameBox = null;
    this.startBox = null;
  }
}
