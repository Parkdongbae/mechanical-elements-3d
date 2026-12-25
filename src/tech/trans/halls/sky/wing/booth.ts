// ★ 바람 굴 시험실(셋째 구역 북쪽 벽 앞, x 2.8 ~ 9.2 · z −13 ~ −7.9) — 겉모습과 안의 바람 굴 장면.
// 방 안에 그대로 짓는다(전용 장면으로 옮기지 않아 체험에 들어갈 때 조명 수가 바뀌지 않는다 — 첫 체험이 멈칫하지 않게).
// 앞면은 큰 유리창이라 걸으면서도 안의 바람 굴과 흐름선이 보인다.
// 바람 굴: 서쪽 끝 팬 → 벌집 거름망 → 시험 구간(투명 통로, 뒤에 짙은 남색 눈금판) → 동쪽 끝 출구. 바람은 왼쪽(서)에서 오른쪽(동)으로 분다.
// 시험 구간 가운데에 날개 단면(위가 볼록한 날개 · 위아래가 같은 날개 — sim.ts 의 주코프스키 꼴과 같은 윤곽)이 받음각만큼 머리를 든다.
// 흐름선은 띠 한 묶음(그리기 호출 1), 연기 점은 점 한 묶음, 실속 소용돌이 점 한 묶음. 셋째 단계에서는 날개 대신 비행기 옆모습과 네 힘 화살표가 나온다.

import * as THREE from 'three';
import { type Ctx, Arrow, Board, canvasTex, tagSheet, tag, C_COLOR, FLOW, LIFT, DRAG, WEIGHT, THRUST, SKY_COLOR } from '../common';
import { WING, fill } from '../data';
import { BOOTH_X, BOOTH_FRONT, BOOTH_W } from '../zone';
import { traceAll, outline, cl, cd, STALL, type Shape, type Streamline } from './sim';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { mergeStatic } from '../../../../../musk/kit/merge';

/** 날개 가운데(돌림 축) */
export const WX = BOOTH_X;
export const WY = 1.55;
export const WZ = -10.6;
/** 흐름선을 그리는 면(날개 앞 끝면 바로 앞) */
const LZ = -10.18;
/** 날개 평면 1 단위 = S m(날개 길이 4 단위 = 0.8 m) */
export const S = 0.2;
const X0 = -9;
const X1 = 9.6;
const SEEDS = Array.from({ length: 13 }, (_, i) => -2.7 + (i * 5.4) / 12);
/** 덕트(시험 구간) */
const DX0 = BOOTH_X - 2.7;
const DX1 = BOOTH_X + 2.7;
const DY0 = 0.87;
const DY1 = 2.23;
const DZ0 = -11.4;
const DZ1 = -9.85;
/** 화살표 길이(힘 1 = ARROW m), 가로 화살표(항력·추력)는 세 배 */
export const ARROW = 0.5;
export const H_MUL = 3;
const PUFFS = 8;
const RELEASE = 1.3;
/** 실속 소용돌이: 소용돌이 수 × 소용돌이마다 점 수 */
const VORT_EDDIES = 9;
const VORT_PTS = 9;

export interface RigState {
  shape: Shape;
  alpha: number;
  /** 바람 빠르기 단계 1 ~ 5 */
  speed: number;
  easy: boolean;
  stage: number;
  /** 1단계 목표 양력(쉬움에서 선을 그린다) */
  goal: number;
  showGoal: boolean;
  /** 셋째 단계 */
  thrust: number;
  lift3: number;
  weight3: number;
  drag3: number;
  /** 셋째 단계 날려 보기 중 비행기 자리 */
  fly: [number, number];
}

export class WingRig {
  readonly st: RigState = { shape: 'cam', alpha: 6, speed: 4, easy: true, stage: 0, goal: 0.5, showGoal: false, thrust: 0, lift3: 0, weight3: 1, drag3: 0, fly: [0, 0] };
  private lines: Streamline[] = [];
  private key = '';
  private ribbon: THREE.Mesh;
  private ribPos: Float32Array;
  private dots: THREE.Points;
  private dotPos: Float32Array;
  private dotCol: Float32Array;
  private vort: THREE.Points;
  private vortPos: Float32Array;
  private wingCam: THREE.Mesh;
  private wingSym: THREE.Mesh;
  private wingG = new THREE.Group();
  private plane = new THREE.Group();
  private prop: THREE.Mesh;
  private fan: THREE.Group;
  private board: Board;
  private boardKey = '';
  readonly liftA = new Arrow(LIFT, 0.02, 0.09);
  readonly dragA = new Arrow(DRAG, 0.02, 0.09);
  readonly pA = { L: new Arrow(LIFT, 0.02, 0.09), W: new Arrow(WEIGHT, 0.02, 0.09), T: new Arrow(THRUST, 0.02, 0.09), D: new Arrow(DRAG, 0.02, 0.09) };
  private tags: Record<'lift' | 'drag' | 'sec' | 'L' | 'W' | 'T' | 'D', THREE.Mesh>;
  private goalBar: THREE.Mesh;
  private goalMat: THREE.MeshBasicMaterial;
  private t = 0;
  private wob = 0;
  /** 실속 때 고친 흐름선 높이·흔들림 크기(흐름선마다) */
  private yMod: Float32Array[] = [];
  private amp: Float32Array[] = [];
  /** 실속 때 떨어진 흐름 구역(윗면 떨어지는 자리 → 뒤끝 뒤) */
  private wake: { x0: number; x1: number; top: (x: number) => number; bot: (x: number) => number } | null = null;
  /** 1단계 목표에 닿으면 양력 화살표를 초록으로(쉬움) */
  goalHit = false;

  constructor(c: Ctx) {
    const M = c.M;
    const root = c.kit.root;
    // ── 겉모습(정적) ──
    const back = -13 + 0.06;
    const front = BOOTH_FRONT;
    const W = BOOTH_W;
    const bx = BOOTH_X;
    const Hh = 3.4;
    const D = front - back;
    const facade = new THREE.Group();
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = M.block): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      facade.add(m);
    };
    for (const sx of [-1, 1]) box(0.3, Hh, D, bx + (sx * (W - 0.3)) / 2, Hh / 2, (front + back) / 2);
    box(W + 0.3, 0.2, D + 0.3, bx, Hh + 0.1, (front + back) / 2 + 0.05, M.steelDark);
    box(W - 0.6, 0.62, 0.3, bx, 0.31, front - 0.15);
    box(W - 0.6, Hh - 2.9, 0.3, bx, 2.9 + (Hh - 2.9) / 2, front - 0.15);
    // 앞 유리창(창살 둘) — 비침 없는 옅은 판(어두운 모드에서 주변 빛이 비쳐 안이 뿌옇게 보이지 않게)
    const glass = c.P.get('sky:boothGlass', () => new THREE.MeshBasicMaterial({ color: 0xbfe0f4, transparent: true, opacity: 0.07, depthWrite: false }));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 2.28), glass);
    gl.position.set(bx, 0.62 + 1.14, front - 0.1);
    facade.add(gl);
    for (const dx of [-(W - 0.6) / 2, (W - 0.6) / 2]) box(0.06, 2.3, 0.1, bx + dx, 1.76, front - 0.1, M.steelDark);
    box(W - 0.6, 0.06, 0.12, bx, 0.64, front - 0.1, M.steelDark);
    // 안쪽 바닥 판·천장 판(짙은 남색)
    const inner = c.P.get('sky:boothInner', () => new THREE.MeshStandardMaterial({ color: 0x1a2c44, roughness: 0.85, metalness: 0.1 }));
    box(W - 0.6, 0.02, D - 0.4, bx, 0.012, (front + back) / 2 - 0.1, inner);
    box(W - 0.6, 0.02, D - 0.4, bx, Hh - 0.02, (front + back) / 2 - 0.1, inner);
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, Hh), inner);
    backWall.position.set(bx, Hh / 2, back + 0.04);
    facade.add(backWall);
    // 바람 굴 몸: 서쪽 팬 통(둥근 통 + 받침) · 벌집 거름망 · 동쪽 출구 깔때기 · 다리
    const ductMat = M.red;
    const fanX = DX0 - 0.3;
    const fanR = 0.72;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(fanR + 0.06, fanR + 0.06, 0.5, 32, 1, true), ductMat);
    can.rotation.z = Math.PI / 2;
    can.position.set(fanX, WY, (DZ0 + DZ1) / 2);
    facade.add(can);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(fanR + 0.06, 0.05, 6, 32), M.steelDark);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(fanX + 0.25, WY, (DZ0 + DZ1) / 2);
    facade.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16), M.steelDark);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(fanX - 0.1, WY, (DZ0 + DZ1) / 2);
    facade.add(hub);
    // 벌집 거름망(얇은 판 격자)
    for (let k = -3; k <= 3; k++) {
      box(0.12, DY1 - DY0, 0.012, DX0 + 0.06, WY, (DZ0 + DZ1) / 2 + k * 0.2, M.steelDark);
      box(0.12, 0.012, DZ1 - DZ0, DX0 + 0.06, WY + k * 0.19, (DZ0 + DZ1) / 2, M.steelDark);
    }
    // 시험 구간 틀(모서리 막대)
    for (const y of [DY0, DY1])
      for (const z of [DZ0, DZ1]) box(DX1 - DX0, 0.05, 0.05, (DX0 + DX1) / 2, y, z, M.steelDark);
    for (const x of [DX0, DX1])
      for (const z of [DZ0, DZ1]) box(0.05, DY1 - DY0, 0.05, x, WY, z, M.steelDark);
    // 바닥 판(시험 구간 아래)·다리
    box(DX1 - DX0, 0.04, DZ1 - DZ0, (DX0 + DX1) / 2, DY0 - 0.02, (DZ0 + DZ1) / 2, M.steel);
    for (const x of [DX0 + 0.2, DX1 - 0.2]) for (const z of [DZ0 + 0.1, DZ1 - 0.1]) box(0.06, DY0 - 0.04, 0.06, x, (DY0 - 0.04) / 2, z, M.steelDark);
    // 출구 깔때기
    const out = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 0.5, 24, 1, true), ductMat);
    out.rotation.z = -Math.PI / 2;
    out.position.set(DX1 + 0.25, WY, (DZ0 + DZ1) / 2);
    facade.add(out);
    // 날개 받침대(시험 구간 뒤판에서 나온 축)
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, WZ - 0.4 - DZ0 + 0.1, 10), M.chrome);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(WX, WY, (DZ0 + WZ - 0.4) / 2);
    facade.add(axle);
    // 간판
    const signTex = canvasTex(1024, 160, (q) => {
      q.fillStyle = '#121c28';
      roundRect(q, 0, 0, 1024, 160, 22);
      q.fill();
      q.strokeStyle = css(C_COLOR);
      q.lineWidth = 8;
      roundRect(q, 10, 10, 1004, 140, 16);
      q.stroke();
      q.fillStyle = '#f2f8fc';
      q.font = `900 56px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(WING.boothTag, 512, 84);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.72), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
    sign.position.set(bx, Hh - 0.25, front + 0.01);
    facade.add(sign);
    facade.traverse((o) => o.updateMatrix());
    c.statics.add(facade);
    c.kit.collider.addBox(bx, (front + back) / 2, W / 2 + 0.1, D / 2 + 0.05);

    // ── 움직이는 것 ──
    // 팬 날개
    this.fan = new THREE.Group();
    this.fan.position.set(fanX + 0.08, WY, (DZ0 + DZ1) / 2);
    for (let k = 0; k < 6; k++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, fanR * 0.9, 0.16), M.alu);
      bl.position.y = fanR * 0.48;
      const arm = new THREE.Group();
      arm.rotation.x = (k * Math.PI * 2) / 6;
      bl.rotation.y = 0.5;
      arm.add(bl);
      this.fan.add(arm);
    }
    mergeStatic(this.fan); // 함께 도는 날개 여섯 → 한 메시
    root.add(this.fan);
    // 뒤판(눈금판 + 받음각 눈금)
    this.board = new Board(2048, 516, DX1 - DX0, DY1 - DY0, (q, w, h) => this.drawBoard(q, w, h), 0.9);
    this.board.mesh.position.set((DX0 + DX1) / 2, WY, DZ0 + 0.02);
    root.add(this.board.mesh);
    // 날개 두 꼴
    const mkWing = (shape: Shape): THREE.Mesh => {
      const pts = outline(shape, 140);
      const sh = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px * S, py * S)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false, curveSegments: 1 });
      geo.translate(0, 0, -0.4);
      const m = new THREE.Mesh(geo, c.P.get('sky:wingMat', () => new THREE.MeshStandardMaterial({ color: 0xe9eef3, metalness: 0.35, roughness: 0.35 })));
      return m;
    };
    this.wingCam = mkWing('cam');
    this.wingSym = mkWing('sym');
    this.wingG.add(this.wingCam, this.wingSym);
    this.wingG.position.set(WX, WY, WZ);
    root.add(this.wingG);
    // 흐름선 띠(한 묶음)
    const NP = 420;
    const nl = SEEDS.length;
    this.ribPos = new Float32Array(nl * NP * 2 * 3);
    const idx: number[] = [];
    for (let l = 0; l < nl; l++)
      for (let i = 0; i < NP - 1; i++) {
        const a = (l * NP + i) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.ribPos, 3));
    rg.setIndex(idx);
    this.ribbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: FLOW, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.ribbon.frustumCulled = false;
    this.ribbon.renderOrder = 4;
    root.add(this.ribbon);
    // 연기 점
    const dotTex = canvasTex(64, 64, (q) => {
      const gr = q.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.6, 'rgba(255,255,255,.8)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      q.fillStyle = gr;
      q.fillRect(0, 0, 64, 64);
    });
    this.dotPos = new Float32Array(nl * PUFFS * 3);
    this.dotCol = new Float32Array(nl * PUFFS * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(this.dotPos, 3));
    dg.setAttribute('color', new THREE.BufferAttribute(this.dotCol, 3));
    this.dots = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.07, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 5;
    root.add(this.dots);
    // 실속 소용돌이 점
    this.vortPos = new Float32Array(VORT_EDDIES * VORT_PTS * 3);
    const vg = new THREE.BufferGeometry();
    vg.setAttribute('position', new THREE.BufferAttribute(this.vortPos, 3));
    this.vort = new THREE.Points(vg, new THREE.PointsMaterial({ size: 0.075, map: dotTex, color: 0xffd28a, transparent: true, depthWrite: false, toneMapped: false }));
    this.vort.frustumCulled = false;
    this.vort.visible = false;
    root.add(this.vort);
    // 날개 힘 화살표(양력 · 항력)
    for (const a of [this.liftA, this.dragA]) {
      a.group.position.set(WX, WY, LZ + 0.02);
      root.add(a.group);
    }
    this.dragA.set(0.1, new THREE.Vector3(1, 0, 0));
    // 목표선(1단계 쉬움)
    this.goalMat = new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.9, toneMapped: false });
    this.goalBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.01), this.goalMat);
    this.goalBar.visible = false;
    root.add(this.goalBar);
    // 비행기 옆모습(셋째 단계)
    {
      const P = this.plane;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 1.0, 6, 14), M.white);
      body.rotation.z = Math.PI / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 14), M.red);
      nose.rotation.z = Math.PI / 2;
      nose.position.x = -0.62;
      const wingShape = new THREE.Shape(outline('cam', 60).map(([px, py]) => new THREE.Vector2(px * 0.075, py * 0.075)));
      const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 1.0, bevelEnabled: false });
      wg.translate(-0.05, 0.02, -0.5);
      const wing = new THREE.Mesh(wg, M.red);
      const tailH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.42), M.red);
      tailH.position.set(0.52, 0.03, 0);
      const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.015), M.red);
      tailV.position.set(0.52, 0.13, 0);
      tailV.rotation.z = -0.25;
      this.prop = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.36, 0.04), M.steelDark);
      this.prop.position.x = -0.7;
      const win = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.glass);
      win.scale.set(1.6, 0.8, 1);
      win.position.set(-0.32, 0.06, 0.04);
      P.add(body, nose, wing, tailH, tailV, this.prop, win);
      P.position.set(WX, WY, WZ);
      P.visible = false;
      root.add(P);
      for (const a of Object.values(this.pA)) {
        a.group.position.set(WX, WY, LZ + 0.05);
        a.group.visible = false;
        root.add(a.group);
      }
    }
    // 이름표: 정적(한 판) + 화살표를 따라다니는 넷
    const L = WING.labels;
    const st = tagSheet(
      [
        { text: L.tunnel, pos: [DX0 + 0.9, DY1 + 0.14, DZ1 + 0.02], color: C_COLOR },
        { text: L.fan, pos: [fanX + 0.75, WY - fanR - 0.12, DZ1 + 0.1], color: C_COLOR },
        { text: L.smoke, pos: [DX0 + 0.8, DY1 - 0.1, LZ + 0.03], color: C_COLOR },
        { text: L.wind, pos: [DX0 + 0.45, WY + 0.5, LZ + 0.03], color: SKY_COLOR },
        { text: L.dial, pos: [DX0 + 1.5, DY0 + 0.1, DZ0 + 0.06], color: C_COLOR }
      ],
      0.06
    );
    st.name = 'sky:wingTags';
    root.add(st);
    const mk = (text: string, col: number): THREE.Mesh => {
      const m = tag(text, 0.055, col);
      m.renderOrder = 7;
      (m.material as THREE.MeshBasicMaterial).depthTest = false;
      root.add(m);
      return m;
    };
    this.tags = { lift: mk(L.lift, LIFT), drag: mk(L.drag, DRAG), sec: mk(L.wing, C_COLOR), L: mk(L.lift, LIFT), W: mk(L.weight, WEIGHT), T: mk(L.thrust, THRUST), D: mk(L.drag, DRAG) };
    for (const k of ['L', 'W', 'T', 'D'] as const) this.tags[k].visible = false;
    this.tags.sec.position.set(WX + 0.62, DY0 + 0.12, LZ + 0.03);
    this.retrace();
  }

  /** 양력(힘 단위: 양력 계수 × (빠르기/5)²) */
  liftNow(): number {
    const q = (this.st.speed / 5) ** 2;
    return cl(this.st.shape, this.st.alpha, this.wob) * q;
  }
  dragNow(): number {
    const q = (this.st.speed / 5) ** 2;
    return cd(this.st.shape, this.st.alpha) * q;
  }

  private retrace(): void {
    const s = this.st;
    const c0 = cl(s.shape, Math.min(s.alpha, STALL));
    const cEff = s.alpha > STALL ? cl(s.shape, s.alpha) : c0;
    const r = traceAll({ shape: s.shape, alphaDeg: s.alpha, seeds: SEEDS, x0: X0, x1: X1, downwash: 0.075, cl: cEff });
    this.lines = r.lines;
    this.shapeStall(r.te);
  }

  /**
   * 실속(받음각 15도 넘음): 윗면 흐름이 떨어지는 자리(15도를 넘을수록 뒤끝에서 앞끝 쪽으로 옮겨 감, 18도면 앞끝 가까이)부터
   * 윗면 흐름선은 윗면을 따라 내려가지 않고 바람 쪽으로 곧게 나아간다(떨어진 층 = 위 경계).
   * 그 아래 — 윗면 뒤쪽부터 뒤끝 뒤까지 — 는 소용돌이치는 넓은 흐트러진 띠다. 윗면에 가장 가까운 흐름선(연기)은 그 띠 안에서 크게 흔들린다.
   * 아랫면 흐름은 그대로 붙어 흐른다. 15도 아래에서는 고치지 않는다(흐름이 윗면을 따라 붙어 흐름).
   */
  private shapeStall(te: [number, number]): void {
    const s = this.st;
    this.yMod = this.lines.map((l) => l.y.slice());
    this.amp = this.lines.map((l) => new Float32Array(l.y.length));
    this.wake = null;
    if (s.alpha <= STALL) return;
    const a = (s.alpha * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // 화면 좌표의 윗면 높이(가로 칸마다 가장 높은 윤곽 점)
    const NB = 90;
    const XL = -2.4;
    const XR = 2.4;
    const surf = new Float32Array(NB).fill(-99);
    for (const [px, py] of outline(s.shape, 200)) {
      const sx = px * ca + py * sa;
      const sy = -px * sa + py * ca;
      const b = Math.round(((sx - XL) / (XR - XL)) * (NB - 1));
      if (b >= 0 && b < NB) surf[b] = Math.max(surf[b]!, sy);
    }
    // 빈 칸은 옆 칸 값으로 메운다
    let last = -99;
    for (let b = 0; b < NB; b++) {
      if (surf[b]! > -98) last = surf[b]!;
      else if (last > -98) surf[b] = last;
    }
    for (let b = NB - 1; b >= 0; b--) {
      if (surf[b]! > -98) last = surf[b]!;
      else surf[b] = last;
    }
    const surfAt = (x: number): number => {
      const f = ((Math.min(XR, Math.max(XL, x)) - XL) / (XR - XL)) * (NB - 1);
      const b = Math.floor(f);
      const b2 = Math.min(NB - 1, b + 1);
      return surf[b]! + (surf[b2]! - surf[b]!) * (f - b);
    };
    const prog = Math.min(1, (s.alpha - STALL) / 3);
    const sepX = (-2 + 4 * (1 - 0.86 * prog)) * ca;
    const sepY = surfAt(sepX) + 0.04;
    const teX = te[0];
    const teY = te[1];
    // 떨어진 층(위 경계): 바람 쪽으로 조금 올라가며 곧게, 뒤끝을 지나면 거의 평평하게
    const top = (x: number): number => sepY + Math.min(Math.max(0, x - sepX), teX + 1.2 - sepX) * 0.085 +Math.max(0, x - teX - 1.2) * 0.01;
    // 아래 경계: 날개 위에서는 윗면, 뒤끝 뒤에서는 뒤끝 높이에서 천천히 좁아짐
    const bot = (x: number): number => (x <= teX ? surfAt(x) : teY + Math.min(0.5, (x - teX) * 0.05));
    this.wake = { x0: sepX, x1: Math.min(X1, teX + 5.5), top, bot };
    for (let l = 0; l < this.lines.length; l++) {
      const ln = this.lines[l]!;
      if (!ln.upper) continue;
      let j = -1;
      for (let i = 0; i < ln.n; i++)
        if (ln.x[i]! >= sepX) {
          j = i;
          break;
        }
      if (j < 0) continue;
      const h0 = Math.max(0, ln.y[j]! - sepY);
      const inWake = h0 < 0.28;
      const dec = Math.exp(-h0 / 2.4);
      const ym = this.yMod[l]!;
      const am = this.amp[l]!;
      for (let i = j; i < ln.n; i++) {
        const x = ln.x[i]!;
        const y = ln.y[i]!;
        const dx = x - sepX;
        const ramp = Math.min(1, dx / 0.5);
        const tp = top(x);
        const bt = bot(x);
        if (inWake) {
          // 떨어진 흐름 띠 가운데를 따라 끝까지 간다(띠 뒤쪽은 흔들림이 조금씩 잦아듦)
          const mid = bt + (tp - bt) * 0.5;
          const calm = Math.max(0.45, 1 - Math.max(0, x - this.wake.x1) / 4);
          ym[i] = y + (mid - y) * ramp;
          am[i] = (tp - bt) * 0.34 * ramp * calm;
        } else {
          const target = tp + h0 + 0.05;
          ym[i] = y + Math.max(0, target - y) * dec * ramp;
          am[i] = 0.07 * dec * ramp;
        }
      }
    }
  }

  /** 실속 흔들림(흐름선 l, 떨어진 자리에서 dx 만큼, 시간 t) */
  private static wobble(dx: number, t: number, l: number): number {
    return Math.sin(dx * 2.3 - t * 5.5 + l * 1.3) + 0.55 * Math.sin(dx * 5.1 - t * 8.2 + l * 2.1);
  }

  private drawBoard(q: CanvasRenderingContext2D, w: number, h: number): void {
    q.fillStyle = '#0d1a2b';
    q.fillRect(0, 0, w, h);
    // 눈금(10 cm 칸)
    const pxm = w / (DX1 - DX0);
    q.strokeStyle = 'rgba(120,170,220,.16)';
    q.lineWidth = 2;
    for (let x = 0; x < w; x += pxm * 0.1) {
      q.beginPath();
      q.moveTo(x, 0);
      q.lineTo(x, h);
      q.stroke();
    }
    for (let y = h / 2 % (pxm * 0.1); y < h; y += pxm * 0.1) {
      q.beginPath();
      q.moveTo(0, y);
      q.lineTo(w, y);
      q.stroke();
    }
    // 받음각 눈금(왼쪽 위): 0 ~ 20도 반원 + 바늘
    const cxp = 240;
    const cyp = h - 110;
    const R = 310;
    q.strokeStyle = 'rgba(210,230,250,.75)';
    q.lineWidth = 4;
    // 눈금은 바늘이 오른쪽(바람 쪽 수평)에서 위로 올라가는 각
    q.beginPath();
    q.arc(cxp, cyp, R, -(22 * Math.PI) / 180, 0.02, false);
    q.stroke();
    q.font = `800 30px ${FONT}`;
    q.fillStyle = '#d6e6f6';
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    for (let d = 0; d <= 20; d += 5) {
      const a = (-d * Math.PI) / 180;
      q.beginPath();
      q.moveTo(cxp + Math.cos(a) * (R - 18), cyp + Math.sin(a) * (R - 18));
      q.lineTo(cxp + Math.cos(a) * (R + 10), cyp + Math.sin(a) * (R + 10));
      q.stroke();
      if (d % 10 === 0) q.fillText(String(d), cxp + Math.cos(a) * (R + 46), cyp + Math.sin(a) * (R + 40));
    }
    if (this.st.easy) {
      const a = (-STALL * Math.PI) / 180;
      q.strokeStyle = '#ff7a5a';
      q.lineWidth = 6;
      q.beginPath();
      q.moveTo(cxp, cyp);
      q.lineTo(cxp + Math.cos(a) * (R + 14), cyp + Math.sin(a) * (R + 14));
      q.stroke();
    }
    const a = (-this.st.alpha * Math.PI) / 180;
    q.strokeStyle = this.st.alpha > STALL ? '#ffb070' : '#7fe0a8';
    q.lineWidth = 9;
    q.beginPath();
    q.moveTo(cxp, cyp);
    q.lineTo(cxp + Math.cos(a) * (R - 6), cyp + Math.sin(a) * (R - 6));
    q.stroke();
    q.fillStyle = '#f4f8fc';
    q.font = `900 44px ${FONT}`;
    q.textAlign = 'left';
    q.fillText(fill(WING.deg, { 도: this.st.alpha }), cxp + 20, cyp + 52);
  }

  setVisibleStage(stage: number): void {
    const three = stage === 2;
    this.plane.visible = three;
    for (const a of Object.values(this.pA)) a.group.visible = three;
    for (const k of ['L', 'W', 'T', 'D'] as const) this.tags[k].visible = three;
    this.wingG.visible = !three;
    this.ribbon.visible = !three;
    this.dots.visible = !three;
    this.liftA.group.visible = !three;
    this.dragA.group.visible = !three;
    this.tags.lift.visible = !three;
    this.tags.drag.visible = !three;
    this.tags.sec.visible = !three;
    if (three) {
      this.vort.visible = false;
      this.goalBar.visible = false;
    }
  }

  update(dt: number): void {
    const s = this.st;
    this.t += dt;
    const k = `${s.shape}|${s.alpha}`;
    if (k !== this.key) {
      this.key = k;
      this.retrace();
    }
    const bk = `${s.alpha}|${s.easy}`;
    if (bk !== this.boardKey) {
      this.boardKey = bk;
      this.board.redraw();
    }
    this.fan.rotation.x += dt * (2 + s.speed * 3);
    this.wob = s.alpha > STALL ? Math.sin(this.t * 7.3) * 0.6 + Math.sin(this.t * 3.1) * 0.4 : 0;
    const three = s.stage === 2;
    if (three) {
      this.updatePlane(dt);
      return;
    }
    this.wingCam.visible = s.shape === 'cam';
    this.wingSym.visible = s.shape === 'sym';
    this.wingG.rotation.z = (-s.alpha * Math.PI) / 180 + (s.alpha > STALL ? Math.sin(this.t * 9) * 0.004 * (s.alpha - STALL) : 0);
    this.fillRibbon();
    this.fillDots(dt);
    // 화살표
    const L = this.liftNow();
    const D = this.dragNow();
    this.liftA.set(Math.max(0, L) * ARROW, new THREE.Vector3(0, 1, 0));
    this.dragA.set(D * ARROW * H_MUL, new THREE.Vector3(1, 0, 0));
    this.liftA.group.position.set(WX - 0.02, WY + 0.03, LZ + 0.02);
    this.dragA.group.position.set(WX + 0.02, WY + 0.03, LZ + 0.02);
    this.goalHit = s.showGoal && L >= s.goal;
    this.liftA.color(s.easy && this.goalHit ? 0x7dff9a : LIFT);
    this.goalBar.visible = s.showGoal && s.stage === 0;
    this.goalBar.position.set(WX - 0.02, WY + 0.03 + s.goal * ARROW, LZ + 0.03);
    this.goalMat.color.setHex(this.goalHit ? 0x7dff9a : 0xffd25a);
    this.tags.lift.position.set(WX - 0.02 + 0.16, WY + 0.03 + Math.max(0.12, L * ARROW) + 0.02, LZ + 0.04);
    this.tags.drag.position.set(WX + 0.06 + Math.max(0.1, D * ARROW * H_MUL) + 0.12, WY + 0.06, LZ + 0.04);
  }

  private fillRibbon(): void {
    const p = this.ribPos;
    const NP = 420;
    const hw = 0.006;
    const T = this.t;
    const wk = this.wake;
    let vi = 0;
    for (let l = 0; l < this.lines.length; l++) {
      const ln = this.lines[l]!;
      const ym = this.yMod[l]!;
      const am = this.amp[l]!;
      let px = 0;
      let py = 0;
      for (let i = 0; i < NP; i++) {
        const j = Math.min(i, ln.n - 1);
        const x = ln.x[j]!;
        let y = ym[j]!;
        if (wk && am[j]! > 0) y += am[j]! * WingRig.wobble(x - wk.x0, T, l);
        // 띠: 진행 방향에 수직으로 폭
        const nx = i === 0 ? ln.x[1]! - x : x - px;
        const ny = i === 0 ? ln.y[1]! - y : y - py;
        const nl = Math.hypot(nx, ny) || 1;
        const ox = (-ny / nl) * hw;
        const oy = (nx / nl) * hw;
        const wx = WX + x * S;
        const wy = WY + y * S;
        p[vi++] = wx + ox;
        p[vi++] = wy + oy;
        p[vi++] = LZ;
        p[vi++] = wx - ox;
        p[vi++] = wy - oy;
        p[vi++] = LZ;
        px = x;
        py = y;
      }
    }
    // 떨어진 흐름 구역의 소용돌이: 윗면 뒤쪽부터 뒤끝 뒤까지 소용돌이 여러 개가 시계 방향으로 돌며(윗쪽 흐름이 오른쪽으로 가므로) 천천히 흘러간다
    this.vortPos.fill(0);
    if (wk) {
      const NE = VORT_EDDIES;
      const NPt = VORT_PTS;
      for (let k = 0; k < NE; k++) {
        const ph = (k / NE + T * 0.045) % 1;
        const xc = wk.x0 + 0.35 + ph * (wk.x1 - wk.x0 - 0.35);
        const tp = wk.top(xc);
        const bt = wk.bot(xc);
        const thick = Math.max(0.12, tp - bt);
        const yc = bt + thick * (0.45 + 0.1 * Math.sin(k * 2.7));
        const r = thick * (0.26 + 0.08 * Math.sin(k * 1.9));
        const w = 2.4 + (k % 3) * 0.5;
        for (let q = 0; q < NPt; q++) {
          const ang = -T * w + (q / NPt) * Math.PI * 2 + k;
          const n = (k * NPt + q) * 3;
          this.vortPos[n] = WX + (xc + Math.cos(ang) * r) * S;
          this.vortPos[n + 1] = WY + (yc + Math.sin(ang) * r * 0.8) * S;
          this.vortPos[n + 2] = LZ + 0.01;
        }
      }
    }
    this.vort.visible = !!wk;
    (this.vort.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.ribbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private fillDots(_dt: number): void {
    const s = this.st;
    // 바깥 바람 빠르기(화면에서 보기 좋게 느리게): 단계 1 → 0.16 m/s … 5 → 0.8 m/s
    const rate = (0.16 * s.speed) / S;
    const p = this.dotPos;
    const col = this.dotCol;
    let k = 0;
    const T = this.t;
    for (let l = 0; l < this.lines.length; l++) {
      const ln = this.lines[l]!;
      const tEnd = ln.t[ln.n - 1]!;
      for (let pf = 0; pf < PUFFS; pf++) {
        // 같은 때에 놓아 보낸 한 줄(모든 흐름선 같은 번호)
        const age = ((T + pf * RELEASE) % (PUFFS * RELEASE)) * rate;
        const row = Math.floor((T + pf * RELEASE) / (PUFFS * RELEASE));
        const marked = (pf + row) % 3 === 0;
        let x = 0;
        let y = 0;
        let vis = age < tEnd;
        if (vis) {
          // 시간 → 자리(이분 찾기)
          let lo = 0;
          let hi = ln.n - 1;
          while (hi - lo > 1) {
            const m = (lo + hi) >> 1;
            if (ln.t[m]! < age) lo = m;
            else hi = m;
          }
          const f = (age - ln.t[lo]!) / Math.max(1e-6, ln.t[hi]! - ln.t[lo]!);
          const ym = this.yMod[l]!;
          const am = this.amp[l]!;
          x = ln.x[lo]! + (ln.x[hi]! - ln.x[lo]!) * f;
          y = ym[lo]! + (ym[hi]! - ym[lo]!) * f;
          // 실속 때 떨어진 흐름 속의 점은 흐름선과 함께 흐트러진다
          const a = am[lo]! + (am[hi]! - am[lo]!) * f;
          if (this.wake && a > 0) y += a * WingRig.wobble(x - this.wake.x0, T, l);
        }
        p[k * 3] = vis ? WX + x * S : 0;
        p[k * 3 + 1] = vis ? WY + y * S : -50;
        p[k * 3 + 2] = LZ + 0.012;
        const c0 = marked ? [1, 0.82, 0.35] : [0.92, 0.97, 1];
        col[k * 3] = c0[0]!;
        col[k * 3 + 1] = c0[1]!;
        col[k * 3 + 2] = c0[2]!;
        k++;
      }
    }
    (this.dots.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.dots.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  private updatePlane(dt: number): void {
    const s = this.st;
    const P = this.plane;
    P.rotation.z = (-s.alpha * Math.PI) / 180;
    P.position.set(WX + s.fly[0], WY + s.fly[1], WZ);
    this.prop.rotation.x += dt * (6 + s.thrust * 3);
    const o = new THREE.Vector3(WX + s.fly[0], WY + s.fly[1], LZ + 0.06);
    const { L, W, T, D } = this.pA;
    L.group.position.copy(o);
    W.group.position.copy(o);
    // 추력은 기수에서 앞으로, 항력은 꼬리에서 뒤로(몸통에 가리지 않게)
    const ax = new THREE.Vector3(Math.cos(P.rotation.z), Math.sin(P.rotation.z), 0);
    const nose = o.clone().addScaledVector(ax, -0.62);
    const tail = o.clone().addScaledVector(ax, 0.62);
    T.group.position.copy(nose);
    D.group.position.copy(tail);
    L.set(s.lift3 * ARROW * 0.62, new THREE.Vector3(0, 1, 0));
    W.set(s.weight3 * ARROW * 0.62, new THREE.Vector3(0, -1, 0));
    T.set(s.thrust * ARROW * 0.62 * H_MUL, new THREE.Vector3(-1, 0, 0));
    D.set(s.drag3 * ARROW * 0.62 * H_MUL, new THREE.Vector3(1, 0, 0));
    const e = 0.05;
    this.tags.L.position.set(o.x + 0.16, o.y + s.lift3 * ARROW * 0.62 + e, o.z + 0.02);
    this.tags.W.position.set(o.x + 0.16, o.y - s.weight3 * ARROW * 0.62 - e, o.z + 0.02);
    this.tags.T.position.set(nose.x - Math.max(0.1, s.thrust * ARROW * 0.62 * H_MUL) - 0.12, nose.y + 0.13, o.z + 0.02);
    this.tags.D.position.set(tail.x + Math.max(0.1, s.drag3 * ARROW * 0.62 * H_MUL) + 0.12, tail.y - 0.13, o.z + 0.02);
  }

  /** 1단계 목표를 받음각·빠르기와 상관없이 보이게 */
  get stallNow(): boolean {
    return this.st.alpha > STALL;
  }
}
