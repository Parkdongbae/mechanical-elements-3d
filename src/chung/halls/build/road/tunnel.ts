// 전시대 「산을 뚫는 순서」: 산 단면 모형. 뚫기 → 버팀(강철 틀 + 뿜어 붙인 콘크리트) → 안벽(콘크리트 아치).
// 순서를 어기면 천장이 내려앉는다(안벽을 버팀 없이 쌓으려 할 때). 아치를 따라 위에서 누르는 힘이 옆으로 흐르는 것을 점으로 보인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots, Particles } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { light, speckle, clamp01, smooth, type Ctx, type Zone } from '../common';
import { TEXT } from '../data';
import { colorGeo } from './vehicles';

/** 모형 배율: 사람이 걸어 들어갈 수 있는 크기(안쪽 폭 약 3 m, 높이 약 2.9 m) */
const S = 4.5;
/** 모형 가운데를 전시대 자리보다 북쪽으로(전시대 자리는 남쪽 터널 입구 앞) */
const BACK = 2.8;
const MW = 1.2; // 산 반 너비
const DEPTH = 0.9;
const Y0 = 0.14; // 길바닥 높이
const SPRING = 0.3;
const R_BORE = 0.42;

/** 터널 단면 윤곽(아치): 왼쪽 바닥 → 위로 → 반원 → 오른쪽 바닥 */
function archPts(r: number, y0: number, segs = 28, noise = 0): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [new THREE.Vector2(-r, y0), new THREE.Vector2(-r, y0 + SPRING)];
  for (let i = 1; i < segs; i++) {
    const a = Math.PI - (Math.PI * i) / segs;
    // 거친 암석 면: 바깥쪽으로만 조금씩 들쭉날쭉
    const n = noise ? noise * (0.5 + 0.5 * Math.sin(i * 12.9898 + 1.7) * Math.cos(i * 4.1)) : 0;
    pts.push(new THREE.Vector2(Math.cos(a) * (r + n), y0 + SPRING + Math.sin(a) * (r + n)));
  }
  pts.push(new THREE.Vector2(r, y0 + SPRING), new THREE.Vector2(r, y0));
  return pts;
}

function ringShape(rOut: number, rIn: number): THREE.Shape {
  const o = archPts(rOut, Y0);
  const i = archPts(rIn, Y0).reverse();
  return new THREE.Shape([...o, ...i]);
}

function extrude(shape: THREE.Shape, depth: number, z0: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, z0);
  return g;
}

function strataTex(k: number): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#8b8479';
  g.fillRect(0, 0, S, S);
  // 층리(옆으로 퍼진 줄무늬)
  let seed = 11;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 26; i++) {
    const y = rnd() * S;
    const h = 6 + rnd() * 26;
    g.fillStyle = rnd() < 0.5 ? 'rgba(70,64,56,0.32)' : 'rgba(190,180,160,0.28)';
    g.fillRect(0, y, S, h);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 0.8 + rnd() * 3;
    g.fillStyle = rnd() < 0.5 ? 'rgba(50,46,40,0.32)' : 'rgba(205,198,182,0.3)';
    g.beginPath();
    g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.9 * k, 0.9 * k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class TunnelModel {
  readonly group = new THREE.Group();
  dug = false;
  supported = false;
  lined = false;
  collapsed = false;
  private plugPivot = new THREE.Group();
  private plug: THREE.Mesh;
  private ribs: THREE.Mesh;
  private shotcrete: THREE.Mesh;
  private lining: THREE.Mesh;
  private floorRock: THREE.Mesh;
  private road: THREE.Mesh;
  private lamp: THREE.Mesh;
  private rocks: THREE.InstancedMesh;
  private dust: Particles;
  private flows: FlowDots[] = [];
  private anim: { kind: 'dig' | 'support' | 'line' | 'fall'; t: number } | null = null;
  private sinceDug = 0;
  private warned = false;
  private rockData: { p: THREE.Vector3; v: THREE.Vector3; s: number; to: THREE.Vector3; delay: number; spin: THREE.Vector3; started: boolean; landed: boolean }[] = [];
  private fallT = 0;
  onMsg: (m: string) => void = () => {};
  onChange: () => void = () => {};

  constructor(k = 1) {
    const rockTex = strataTex(k > 1 ? 2.2 : 1);
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95, side: THREE.DoubleSide });
    // 산: 바깥 윤곽(산 모양) 에서 뚫릴 자리(들쭉날쭉 아치)를 구멍으로 뺀다
    const outline = new THREE.Shape([
      new THREE.Vector2(-MW, 0),
      new THREE.Vector2(MW, 0),
      new THREE.Vector2(MW, 0.55),
      new THREE.Vector2(0.85, 0.98),
      new THREE.Vector2(0.4, 1.22),
      new THREE.Vector2(-0.15, 1.3),
      new THREE.Vector2(-0.62, 1.12),
      new THREE.Vector2(-MW, 0.6)
    ]);
    const hole = new THREE.Path(archPts(R_BORE, Y0, 30, 0.026).reverse());
    outline.holes.push(hole);
    const mountain = new THREE.Mesh(extrude(outline, DEPTH, -DEPTH / 2), rockMat);
    this.group.add(mountain);
    // 뚫기 전 암석(구멍을 채운 덩어리) — 뒤쪽 끝을 축으로 오그라들며 사라진다
    this.plugPivot.position.z = -DEPTH / 2;
    const plugShape = new THREE.Shape(archPts(R_BORE, Y0, 30, 0.026));
    this.plug = new THREE.Mesh(extrude(plugShape, DEPTH, 0), rockMat);
    this.plugPivot.add(this.plug);
    this.group.add(this.plugPivot);
    // 구멍 안 바닥(암반)과 길
    this.floorRock = new THREE.Mesh(new THREE.PlaneGeometry(R_BORE * 2, DEPTH), new THREE.MeshStandardMaterial({ color: 0x6f6a62, roughness: 1 }));
    this.floorRock.rotation.x = -Math.PI / 2;
    this.floorRock.position.set(0, Y0 + 0.004, 0);
    this.floorRock.visible = false;
    this.group.add(this.floorRock);
    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 512;
    const rg = rc.getContext('2d')!;
    rg.fillStyle = '#2b2d32';
    rg.fillRect(0, 0, 256, 512);
    rg.fillStyle = '#e7e7e0';
    for (let y = 20; y < 512; y += 90) rg.fillRect(122, y, 12, 48);
    rg.fillStyle = '#f2c230';
    rg.fillRect(6, 0, 7, 512);
    rg.fillRect(243, 0, 7, 512);
    const roadTex = new THREE.CanvasTexture(rc);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(0.72, DEPTH + 0.02), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }));
    this.road.rotation.x = -Math.PI / 2;
    this.road.rotation.z = Math.PI / 2;
    this.road.position.set(0, Y0 + 0.012, 0);
    this.road.visible = false;
    this.group.add(this.road);
    // 버팀: 강철 틀(아치 모양 가는 관 다섯 줄) + 뿜어 붙인 콘크리트
    const ribGeos: THREE.BufferGeometry[] = [];
    const rib = archPts(0.39, Y0 + 0.004, 24);
    const path = new THREE.CatmullRomCurve3(rib.map((p) => new THREE.Vector3(p.x, p.y, 0)));
    for (let k = 0; k < 5; k++) {
      const z = -0.36 + k * 0.18;
      const tube = new THREE.TubeGeometry(path, 40, 0.016, 6, false);
      tube.translate(0, 0, z);
      ribGeos.push(colorGeo(tube, 0xd0502a));
    }
    const ribGeo = mergeGeometries(ribGeos, false)!;
    ribGeos.forEach((g) => g.dispose());
    this.ribs = new THREE.Mesh(ribGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }));
    this.ribs.visible = false;
    this.group.add(this.ribs);
    this.shotcrete = new THREE.Mesh(extrude(ringShape(0.44, 0.385), DEPTH + 0.004, -DEPTH / 2 - 0.0), new THREE.MeshStandardMaterial({ map: speckle('#9d9486', '#6b6458', '#c8c0b0', { n: 1400, blob: [1, 5] }), roughness: 1, side: THREE.DoubleSide }));
    this.shotcrete.visible = false;
    this.group.add(this.shotcrete);
    // 안벽: 매끈한 콘크리트 아치(앞 끝이 산 앞면보다 2 mm 앞으로)
    // 안벽은 뿜어 붙인 콘크리트·산 구멍 바닥과 같은 면에 겹치지 않게 앞으로 3 mm, 위로 2 mm 띄운다(모형 단위)
    this.lining = new THREE.Mesh(extrude(ringShape(0.446, 0.335), DEPTH + 0.01, -DEPTH / 2 - 0.003), new THREE.MeshStandardMaterial({ color: 0xd2d5d8, roughness: 0.78, side: THREE.DoubleSide }));
    this.lining.position.y = 0.002;
    this.lining.visible = false;
    this.group.add(this.lining);
    // 천장 조명 띠
    this.lamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, DEPTH - 0.1), new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe6a8, emissiveIntensity: 3 }));
    this.lamp.position.set(0, Y0 + SPRING + 0.335 - 0.008, 0);
    this.lamp.visible = false;
    this.group.add(this.lamp);
    // 떨어지는 돌
    const rg2 = new THREE.DodecahedronGeometry(0.05, 0);
    this.rocks = new THREE.InstancedMesh(rg2, new THREE.MeshStandardMaterial({ map: rockTex, roughness: 1 }), 16);
    this.rocks.frustumCulled = false;
    this.rocks.visible = false;
    this.group.add(this.rocks);
    let seed = 5;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (0.15 + 0.7 * rnd());
      const r = 0.36;
      this.rockData.push({
        p: new THREE.Vector3(Math.cos(a) * r, Y0 + SPRING + Math.sin(a) * r, -0.35 + rnd() * 0.7 + 0.1),
        v: new THREE.Vector3(),
        s: 0.7 + rnd() * 1.1,
        to: new THREE.Vector3(-0.3 + rnd() * 0.6, Y0 + 0.03 + rnd() * 0.07, -0.3 + rnd() * 0.7),
        delay: rnd() * 0.45,
        spin: new THREE.Vector3(rnd() * 6, rnd() * 6, rnd() * 6),
        started: false,
        landed: false
      });
    }
    this.dust = new Particles({ kind: 'smoke', count: 40, rate: 0, life: [0.8, 1.6], size: [0.08 * k, 0.26 * k], velocity: [0, 0.1 * k, 0.1 * k], spread: 0.12 * k, gravity: 0.01 * k, drag: 0.8, radius: 0.18 * k, opacity: 0.5, color: 0xaaa190 });
    this.dust.position.set(0, Y0 + 0.1, DEPTH / 2);
    this.group.add(this.dust);
    // 아치를 따라 흐르는 힘: 위(맨 위)에서 양옆 아래로
    for (const sgn of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI / 2 + (sgn * Math.PI * i) / 36;
        pts.push(new THREE.Vector3(Math.cos(a) * 0.39, Y0 + SPRING + Math.sin(a) * 0.39, DEPTH / 2 + 0.01));
      }
      for (let i = 1; i <= 5; i++) pts.push(new THREE.Vector3(sgn * 0.39, Y0 + SPRING - (i * SPRING) / 5, DEPTH / 2 + 0.01));
      const f = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 12, color: 0xffd23a, size: 0.05 * k, speed: 0.4 });
      f.visible = false;
      this.group.add(f);
      this.flows.push(f);
    }
    this.hideRocks();
    this.setComplete();
  }

  private hideRocks(): void {
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 16; i++) this.rocks.setMatrixAt(i, m);
    this.rocks.instanceMatrix.needsUpdate = true;
  }

  get busy(): boolean {
    return this.anim !== null;
  }

  dig(): void {
    if (this.anim || this.collapsed) return;
    if (this.dug) return;
    this.anim = { kind: 'dig', t: 0 };
    sfx('whoosh', 0.5);
  }
  support(): void {
    if (this.anim || this.collapsed) return;
    if (!this.dug) {
      this.onMsg(TEXT.tunnel.needDig);
      return;
    }
    if (this.supported) return;
    this.ribs.visible = true;
    this.shotcrete.visible = true;
    this.anim = { kind: 'support', t: 0 };
    sfx('blip', 0.7);
  }
  line(): void {
    if (this.anim || this.collapsed) return;
    if (!this.dug) {
      this.onMsg(TEXT.tunnel.needDig);
      return;
    }
    if (!this.supported) {
      this.startFall();
      this.onMsg(TEXT.tunnel.needSupport);
      return;
    }
    if (this.lined) return;
    this.lining.visible = true;
    this.anim = { kind: 'line', t: 0 };
    sfx('blip', 0.7);
  }
  private startFall(): void {
    this.collapsed = true;
    this.anim = { kind: 'fall', t: 0 };
    this.fallT = 0;
    this.rocks.visible = true;
    for (const r of this.rockData) {
      r.started = false;
      r.landed = false;
      r.v.set(0, 0, 0);
    }
    sfx('wrong', 0.8);
  }
  /** 전시 기본 모습: 완성된 터널 */
  setComplete(): void {
    this.anim = null;
    this.dug = this.supported = this.lined = true;
    this.collapsed = false;
    this.plugPivot.visible = false;
    this.floorRock.visible = false;
    for (const o of [this.road, this.ribs, this.shotcrete, this.lining, this.lamp]) o.visible = true;
    this.ribs.scale.set(1, 1, 1);
    this.lining.scale.set(1, 1, 1);
    this.lining.position.z = 0;
    this.rocks.visible = false;
    this.hideRocks();
    for (const f of this.flows) f.visible = true;
  }
  reset(): void {
    this.dug = this.supported = this.lined = this.collapsed = false;
    this.anim = null;
    this.sinceDug = 0;
    this.warned = false;
    this.plugPivot.visible = true;
    this.plug.scale.set(1, 1, 1);
    this.plugPivot.scale.z = 1;
    for (const o of [this.floorRock, this.road, this.ribs, this.shotcrete, this.lining, this.lamp, this.rocks]) o.visible = false;
    for (const f of this.flows) f.visible = false;
    this.hideRocks();
    this.onChange();
  }

  update(dt: number): void {
    this.dust.update(dt);
    for (const f of this.flows) if (f.visible) f.update(dt);
    if (this.dug && !this.supported && !this.collapsed && !this.anim) {
      this.sinceDug += dt;
      if (this.sinceDug > 5 && !this.warned) {
        this.warned = true;
        this.onMsg(TEXT.tunnel.late);
        // 작은 돌 몇 개가 떨어진다(경고)
        this.rocks.visible = true;
        this.fallT = 0;
        for (const [i, r] of this.rockData.entries()) {
          r.started = false;
          r.landed = i > 4;
          r.v.set(0, 0, 0);
        }
        this.anim = { kind: 'fall', t: -1 };
      }
    }
    const a = this.anim;
    if (!a) return;
    a.t += dt;
    if (a.kind === 'dig') {
      const k = clamp01(a.t / 2.4);
      this.plugPivot.scale.z = Math.max(0.001, 1 - smooth(0, 1, k));
      if (k > 0.08) this.floorRock.visible = true;
      if (Math.random() < 0.5) this.dust.burst(1);
      if (k >= 1) {
        this.plugPivot.visible = false;
        this.dug = true;
        this.anim = null;
        this.sinceDug = 0;
        this.onChange();
      }
    } else if (a.kind === 'support') {
      const k = smooth(0, 1, a.t / 1.4);
      this.ribs.scale.set(1, 1, 0.2 + 0.8 * k);
      this.ribs.position.z = 0;
      if (a.t >= 1.4) {
        this.ribs.scale.set(1, 1, 1);
        this.supported = true;
        this.anim = null;
        this.onChange();
      }
    } else if (a.kind === 'line') {
      const k = smooth(0, 1, a.t / 1.6);
      this.lining.scale.set(1, 1, 0.1 + 0.9 * k);
      this.lining.position.z = -DEPTH / 2 * (1 - (0.1 + 0.9 * k));
      if (a.t >= 1.6) {
        this.lining.scale.set(1, 1, 1);
        this.lining.position.z = 0;
        this.lined = true;
        this.road.visible = true;
        this.floorRock.visible = false;
        this.lamp.visible = true;
        this.flows.forEach((f) => (f.visible = true));
        this.anim = null;
        this.onMsg(TEXT.tunnel.done);
        sfx('ok', 0.7);
        this.onChange();
      }
    } else if (a.kind === 'fall') {
      this.fallT += dt;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      let allLanded = true;
      for (const [i, r] of this.rockData.entries()) {
        if (r.landed) {
          // 떨어진 자리에 남는다
        } else if (this.fallT >= r.delay) {
          if (!r.started) {
            r.started = true;
            this.dust.position.set(r.p.x * 0.5, Y0 + 0.1, 0.35);
            this.dust.burst(2);
          }
          r.v.y -= 2.6 * dt;
          r.p.addScaledVector(r.v, dt);
          if (r.p.y <= r.to.y) {
            r.p.y = r.to.y;
            r.p.x += (r.to.x - r.p.x) * 0.5;
            r.landed = true;
          } else allLanded = false;
        } else allLanded = false;
        e.set(this.fallT * r.spin.x * (r.landed ? 0.2 : 1), this.fallT * r.spin.y * (r.landed ? 0.2 : 1), r.spin.z);
        q.setFromEuler(e);
        m.compose(r.p, q, new THREE.Vector3(r.s, r.s, r.s));
        this.rocks.setMatrixAt(i, m);
      }
      this.rocks.instanceMatrix.needsUpdate = true;
      if (allLanded && this.fallT > 0.6) {
        this.anim = null;
        if (this.collapsed) this.onChange();
      }
    }
  }
}

class TunnelExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private note: HTMLElement | null = null;
  private btns: HTMLButtonElement[] = [];
  constructor(
    private m: TunnelModel,
    private pos: [number, number]
  ) {}
  private step(): number {
    const m = this.m;
    return m.lined ? 3 : m.supported ? 2 : m.dug ? 1 : 0;
  }
  private refresh(): void {
    const s = this.step();
    const T = TEXT.tunnel;
    if (this.m.collapsed) this.card?.set(...(T.collapsed as [string, string, string]));
    else if (s === 0) this.card?.set(...(T.idle as [string, string, string]));
    else this.card?.set(`${s}`, T.stepTitles[s - 1]!, T.stepNotes[s - 1]!);
    for (const b of this.btns) b.disabled = this.m.busy;
  }
  enter(x: ExperienceCtx): void {
    const T = TEXT.tunnel;
    x.panel.title(TEXT.names.tunnel, T.kicker);
    x.panel.text(T.intro);
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    this.btns = [
      x.panel.button(`1  ${T.steps[0]}`, () => this.act(() => this.m.dig()), true),
      x.panel.button(`2  ${T.steps[1]}`, () => this.act(() => this.m.support())),
      x.panel.button(`3  ${T.steps[2]}`, () => this.act(() => this.m.line()))
    ];
    row.append(...this.btns);
    x.panel.button(T.reset, () => {
      this.m.reset();
      if (this.note) this.note.textContent = '';
      this.refresh();
    });
    this.card = x.panel.card();
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(T.know, 'mk-exp-note');
    x.panel.text(T.scaleNote, 'mk-exp-note');
    this.m.reset();
    this.m.onMsg = (msg) => {
      if (this.note) this.note.textContent = msg;
    };
    this.m.onChange = () => this.refresh();
    const [sx, sz] = this.pos;
    x.focus({ pos: [sx + 3.2, 3.6, sz + 9.5], target: [sx, 2.3, sz - BACK + 1.5] });
    x.setOrbitLimits(5, 18);
    this.refresh();
  }
  private act(fn: () => void): void {
    if (this.note) this.note.textContent = '';
    fn();
    this.refresh();
  }
  update(): void {
    for (const b of this.btns) b.disabled = this.m.busy;
  }
  exit(): void {
    this.m.onMsg = () => {};
    this.m.onChange = () => {};
    this.m.setComplete();
    this.btns = [];
  }
}

export function buildTunnel(c: Ctx, pos: [number, number]): Zone {
  // 받침 없이 바닥에 놓는다. 모형 속 길바닥(Y0)이 방 바닥과 같은 높이가 되게 내린다(산 밑동은 바닥 아래로 숨는다)
  const obj = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(S);
  inner.position.z = -BACK;
  obj.add(inner);
  const model = new TunnelModel(S);
  inner.add(model.group);
  c.kit.station({ id: 'road-tunnel', title: TEXT.names.tunnel, pos, object: obj, pedestal: 'none', collide: 0, reach: 3.6, spot: false, experience: new TunnelExp(model, pos), verb: TEXT.verbs.tunnel });
  obj.position.y = -(Y0 - 0.004) * S;
  // 산 양쪽(터널 구멍 밖)만 막는다 — 완성된 터널 안은 걸어서 지나갈 수 있다(안쪽 폭 약 3 m)
  const zc = pos[1] - BACK;
  const inW = 0.335 * S;
  const half = (MW * S - inW) / 2;
  c.kit.collider.addBox(pos[0] - inW - half, zc, half, (DEPTH * S) / 2);
  c.kit.collider.addBox(pos[0] + inW + half, zc, half, (DEPTH * S) / 2);
  light(c, [pos[0] - 3.0, 8.4, pos[1] + 5.5], [pos[0] - 1.2, 2.4, zc + DEPTH * S * 0.5], { angle: 0.4, intensity: 210 });
  light(c, [pos[0] + 3.4, 8.4, pos[1] + 5.0], [pos[0] + 2.4, 3.2, zc + DEPTH * S * 0.5], { angle: 0.36, intensity: 170 });
  return {
    stations: 1,
    update(dt) {
      model.update(dt);
    },
    dispose() {}
  };
}
