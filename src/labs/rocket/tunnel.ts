// 에어로켓 — 바람 시험(풍동) 장면. 바람은 화면 오른쪽(+x) 에서 왼쪽으로 불고, 로켓 머리는 바람이 오는 오른쪽을 본다.
// Tunnel: 시험 구간(바닥·뒤벽 눈금·바람 나오는 격자·송풍기·받침 핀)과 흐름선(짧은 연기 줄). 단위는 장면 단위(로켓 1 cm = TS).
// ForceViz: 로켓 묶음(root, 원점 = 무게중심, 1 = 1 cm) 안에 붙는 힘 화살표·무게중심/공력중심 표지·자·남긴 자리.
// 흐름은 정밀 유체 계산이 아니라 로켓 축을 비켜 흐르게 휘게 하고 뒤쪽에서 흩어지게 한 그럴듯한 모습이다.

import * as THREE from 'three';
import { K } from './data';
import type { AeroKey } from './physics';

export const TS = 0.05; // 풍동에서 로켓 크기(1 cm → 0.05)
const R = K.d / 2;

/** 풍동 시험 구간 — 길이·높이는 로켓이 핀 둘레로 돌 수 있는 원에 맞춰 setSize 로 바꾼다 */
export class Tunnel {
  readonly root = new THREE.Group();
  private readonly mats: THREE.Material[] = [];
  private readonly fan = new THREE.Group();
  private readonly floor: THREE.Mesh;
  private readonly wall: THREE.Mesh;
  private readonly grid: THREE.LineSegments;
  private readonly honey: THREE.LineSegments;
  private readonly frame = new THREE.Group();
  private readonly frameM: THREE.MeshStandardMaterial;
  private readonly pin: THREE.Mesh;
  private readonly foot: THREE.Mesh;
  private readonly flow: THREE.LineSegments;
  private pos: Float32Array;
  private col: Float32Array;
  // 흐름선: 줄(lane)마다 처음 높이 y0·깊이 z 가 정해져 있고, 짧은 줄 조각(dash)이 줄을 따라 흘러간다
  private readonly lanes: { y0: number; z: number; phase: number }[] = [];
  private readonly perLane = 9;
  private dashX: Float32Array;
  private seed = 7;
  /** 시험 구간 반 길이(x)·반 높이(y) */
  half = 1.4;
  halfH = 1.4;
  /** 바람 세기(1 = 중) */
  windK = 1;
  private t = 0;

  constructor(readonly axisY: number) {
    this.root.name = 'rocketTunnel';
    const m = <T extends THREE.Material>(x: T): T => {
      this.mats.push(x);
      return x;
    };
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m(new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.8 })));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m(new THREE.MeshStandardMaterial({ color: 0xe8eef5, roughness: 0.9 })));
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry(), m(new THREE.LineBasicMaterial({ color: 0x9fb0c4, transparent: true, opacity: 0.5 })));
    this.honey = new THREE.LineSegments(new THREE.BufferGeometry(), m(new THREE.LineBasicMaterial({ color: 0x64748b })));
    this.frameM = m(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.3 }));
    // 송풍기(바람 내보내는 쪽 끝): 작은 통 + 날개 5장. 너무 크고 검은 덩어리로 보이지 않게 밝은 회색·작은 크기
    const housM = m(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
    const hous = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 40, 1, true), housM);
    hous.rotation.z = Math.PI / 2;
    const bladeM = m(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.5 }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), bladeM);
    hub.rotation.z = Math.PI / 2;
    const blades = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, 0.12), bladeM);
      bl.position.y = 0.2;
      bl.rotation.y = 0.5;
      const arm = new THREE.Group();
      arm.add(bl);
      arm.rotation.x = (i * 2 * Math.PI) / 5;
      blades.add(arm);
    }
    this.fanBlades = blades;
    this.fan.add(hous, hub, blades);
    const pinM = m(new THREE.MeshStandardMaterial({ color: 0x2f6fe4, roughness: 0.4, metalness: 0.3 }));
    this.pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 12), pinM);
    this.foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.04, 24), pinM);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 12), pinM);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(0, axisY, 0);
    this.root.add(this.floor, this.wall, this.grid, this.honey, this.frame, this.fan, this.pin, this.foot, axle);

    // 줄 34 개(높이 고르게) × 줄마다 조각 9 개
    const nl = 34;
    for (let i = 0; i < nl; i++) this.lanes.push({ y0: (i + 0.5) / nl, z: 0.02 + this.rnd() * 0.16, phase: this.rnd() });
    const n = nl * this.perLane;
    this.dashX = new Float32Array(n);
    for (let i = 0; i < n; i++) this.dashX[i] = ((i % this.perLane) + this.lanes[Math.floor(i / this.perLane)]!.phase) / this.perLane;
    this.pos = new Float32Array(n * 6);
    this.col = new Float32Array(n * 8);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    fg.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    this.flow = new THREE.LineSegments(fg, m(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })));
    this.flow.frustumCulled = false;
    this.flow.renderOrder = 5;
    this.root.add(this.flow);
    this.setSize(1.4, 1.4);
  }
  private readonly fanBlades: THREE.Group;

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** 시험 구간 크기(반 길이 h, 반 높이 v) — 로켓이 돌 수 있는 원보다 조금 크게 */
  setSize(h: number, v: number): void {
    this.half = h;
    this.halfH = v;
    const ay = this.axisY;
    const floorY = ay - v;
    const top = ay + v;
    const zb = -0.7;
    const L = 2 * h;
    this.floor.scale.set(L, 1.0, 1);
    this.floor.position.set(0, floorY, zb + 0.5);
    this.wall.scale.set(L, 2 * v, 1);
    this.wall.position.set(0, ay, zb);
    // 뒤벽 눈금 0.25 칸
    const gp: number[] = [];
    for (let x = -Math.floor(h / 0.25) * 0.25; x <= h + 1e-6; x += 0.25) gp.push(x, floorY, zb + 0.005, x, top, zb + 0.005);
    for (let y = floorY; y <= top + 1e-6; y += 0.25) gp.push(-h, y, zb + 0.005, h, y, zb + 0.005);
    this.grid.geometry.dispose();
    this.grid.geometry = new THREE.BufferGeometry();
    this.grid.geometry.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    // 바람 나오는 격자(오른쪽 끝)
    const hp: number[] = [];
    for (let z = zb; z <= 0.3 + 1e-6; z += 0.125) hp.push(h, floorY, z, h, top, z);
    for (let y = floorY; y <= top + 1e-6; y += 0.14) hp.push(h, y, zb, h, y, 0.3);
    this.honey.geometry.dispose();
    this.honey.geometry = new THREE.BufferGeometry();
    this.honey.geometry.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
    // 모서리 틀
    for (const c of this.frame.children) (c as THREE.Mesh).geometry.dispose();
    this.frame.clear();
    for (const x of [-h, h]) {
      for (const [y, z, w, hh, dd] of [
        [floorY, zb + 0.5, 0.06, 0.06, 1.0],
        [top, zb + 0.5, 0.06, 0.06, 1.0],
        [ay, zb, 0.06, 2 * v, 0.06],
      ] as const) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dd), this.frameM);
        b.position.set(x, y, z);
        this.frame.add(b);
      }
    }
    // 송풍기는 왼쪽 끝 바로 바깥, 축 높이
    this.fan.position.set(-h - 0.14, ay, 0);
    this.pin.scale.y = ay - floorY;
    this.pin.position.set(0, (ay + floorY) / 2, -0.11);
    this.foot.position.set(0, floorY + 0.02, -0.11);
  }

  /** 송풍기·바람 나오는 곳 이름표 자리(장면 좌표) */
  fanPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.set(-this.half - 0.14, this.axisY - 0.42, 0.1);
  }

  inletPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.half, this.axisY + this.halfH * 0.72, 0.2);
  }

  /**
   * 흐름 한 걸음. tip·tail = 로켓 머리 끝·꼬리 끝(장면 좌표 x·y), rw = 로켓 반지름(날개 포함 여유, 장면 단위).
   * 줄의 높이는 「처음 높이 y0 → 지금 높이」 대응으로 정한다(줄마다 따로 움직이지 않으므로 서로 엇갈리지 않는다):
   *   로켓 앞에서 갈림 높이(ySplit) 위의 줄은 위로, 아래 줄은 아래로 비켜 가고, 가까운 줄일수록 많이 밀린다.
   *   로켓 뒤(바람 그늘)에서는 줄을 옅게 하고 잔물결만 둔다.
   */
  update(dt: number, tip: THREE.Vector2, tail: THREE.Vector2, rw: number): void {
    this.t += dt;
    const k = this.windK;
    this.fanBlades.rotation.x += dt * 9 * k;
    const h = this.half;
    const ay = this.axisY;
    const v = this.halfH - 0.05;
    // 로켓이 x 방향으로 차지하는 구간과 그 안의 축 높이
    const xa = Math.min(tip.x, tail.x);
    const xb = Math.max(tip.x, tail.x);
    const dxs = tip.x - tail.x;
    const ySeg = (x: number): number => {
      if (Math.abs(dxs) < 1e-4) return (tip.y + tail.y) / 2;
      const tt = Math.min(1, Math.max(0, (x - tail.x) / dxs));
      return tail.y + (tip.y - tail.y) * tt;
    };
    // x 가 같으면(세로로 선 로켓) 축 위·아래 끝까지가 다 가린다
    const yMin = Math.min(tip.y, tail.y) - rw;
    const yMax = Math.max(tip.y, tail.y) + rw;
    // 갈림 높이: 바람이 먼저 닿는 쪽(오른쪽) 끝의 높이. 두 끝이 같은 x 쯤이면 가운데로 부드럽게
    const wTip = 1 / (1 + Math.exp(-(tip.x - tail.x) / 0.08));
    const yUp = tip.y * wTip + tail.y * (1 - wTip);
    const segLen = Math.max(Math.hypot(tip.x - tail.x, tip.y - tail.y), 1e-6);
    const vert = Math.abs(tip.y - tail.y) / segLen; // |sin α|
    const cosA = Math.abs(tip.x - tail.x) / segLen;
    // 조금 기울면 앞 끝 근처에서, 세로로 서면 가운데에서 갈린다(갈림점이 앞 끝 → 가운데로 옮겨 감)
    const yMid = (tip.y + tail.y) / 2;
    const ySplit = yMid + (yUp - yMid) * cosA * cosA;
    const yTop = ay + v;
    const yBot = ay - v;
    const dUp = Math.max(0.05, yTop - ySplit);
    const dDn = Math.max(0.05, ySplit - yBot);
    // 위·아래 덮개(envelope): x 에서 로켓이 가리는 맨 위·맨 아래
    const env = (x: number): [number, number] => {
      if (xb - xa < 2 * rw) return [yMax, yMin];
      const y = ySeg(Math.min(xb, Math.max(xa, x)));
      return [y + rw, y - rw];
    };
    let aMax = 0;
    for (const x of [xa, (xa + xb) / 2, xb]) {
      const [u, d] = env(x);
      aMax = Math.max(aMax, u - ySplit, ySplit - d);
    }
    const gap = 0.05;
    const upW = 0.22 + 0.7 * aMax; // 앞(바람 오는 쪽)에서 미리 비켜 가기 시작하는 거리
    const dnW = 0.35 + 1.1 * aMax; // 뒤에서 다시 제 높이로 돌아오는 거리
    // x 에서 위·아래로 열어야 할 크기 A(x)·B(x)
    const openAt = (x: number): [number, number] => {
      let fx = 1;
      let xc = x;
      if (x > xb) {
        fx = Math.exp(-(((x - xb) / upW) ** 2));
        xc = xb;
      } else if (x < xa) {
        fx = Math.exp(-(((xa - x) / dnW) ** 2));
        xc = xa;
      }
      const [ul, dl] = env(xc);
      // 세로에 가깝게 서면 x 폭이 좁아 자리마다 열림이 급히 바뀌므로, 로켓 전체가 가리는 위·아래 끝을 함께 쓴다
      const wv = vert * vert;
      const u = ul * (1 - wv) + yMax * wv;
      const d = dl * (1 - wv) + yMin * wv;
      // 벽까지 남은 자리의 85 % 를 넘게 열지 않는다(줄 간격이 고르게 좁아질 뿐 겹치지 않게)
      return [Math.min(Math.max(0, u - ySplit + gap), dUp * 0.85) * fx, Math.min(Math.max(0, ySplit - d + gap), dDn * 0.85) * fx];
    };
    const mapY = (y0: number, x: number): number => {
      const [A, B] = openAt(x);
      // 가까운 줄일수록 많이, 벽 쪽 줄일수록 적게(벽에서 0) — 곧은 비례라 줄 차례가 바뀌지 않는다
      if (y0 >= ySplit) return y0 + A * Math.max(0, 1 - (y0 - ySplit) / dUp);
      return y0 - B * Math.max(0, 1 - (ySplit - y0) / dDn);
    };
    const U = 1.5 * k;
    const span = 2 * h;
    const len = 0.2 + 0.08 * k;
    const shadowY0 = Math.min(yMin, ySplit);
    const shadowY1 = Math.max(yMax, ySplit);
    let o = 0;
    let c = 0;
    for (let li = 0; li < this.lanes.length; li++) {
      const lane = this.lanes[li]!;
      const y0 = ay - v + lane.y0 * 2 * v;
      for (let j = 0; j < this.perLane; j++) {
        const idx = li * this.perLane + j;
        let s = this.dashX[idx]! - (U * dt) / span;
        if (s < 0) s += 1;
        this.dashX[idx] = s;
        const x1 = -h + s * span;
        const x2 = Math.min(h, x1 + len);
        let y1 = mapY(y0, x1);
        let y2 = mapY(y0, x2);
        // 바람 그늘: 로켓 뒤, 로켓이 가린 높이 안 — 옅게 + 잔물결
        let alpha = 0.95;
        const inShadow = (x: number, y: number): number => {
          if (x > xa) return 0;
          const fade = Math.exp(-((xa - x) / (0.6 + 1.4 * vert)));
          const pad = 0.04 + 0.1 * vert;
          return y > shadowY0 - pad && y < shadowY1 + pad ? fade * Math.min(1, vert * 2.5 + 0.15) : 0;
        };
        const sh = Math.max(inShadow(x1, y1), inShadow(x2, y2));
        if (sh > 0) {
          alpha *= 1 - 0.8 * sh;
          const wob = Math.sin(this.t * 7 + x1 * 14 + li) * 0.03 * sh;
          y1 += wob;
          y2 += wob;
        }
        // 양 끝에서 나타나고 사라지게
        alpha *= Math.min(1, (h - x1) / 0.25, (x1 + h) / 0.25);
        this.pos[o] = x1;
        this.pos[o + 1] = y1;
        this.pos[o + 2] = lane.z;
        this.pos[o + 3] = x2;
        this.pos[o + 4] = y2;
        this.pos[o + 5] = lane.z;
        o += 6;
        for (let q = 0; q < 2; q++) {
          this.col[c] = 0.08;
          this.col[c + 1] = 0.3;
          this.col[c + 2] = 0.86;
          this.col[c + 3] = Math.max(0, alpha);
          c += 4;
        }
      }
    }
    const g = this.flow.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.root.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
    this.mats.forEach((x) => x.dispose());
    this.root.removeFromParent();
  }
}

// ───────────────────────── 힘 화살표·표지·자 ─────────────────────────

const ARROW_COLOR: Record<AeroKey | 'total', number> = { nose: 0xf97316, body: 0x6b7280, fins: 0x8b5cf6, total: 0xdc2626 };

/** 화살표 하나: 밑동이 (x, 몸통 겉면)에 있고 로켓 축에 수직(+y 또는 −y)으로 뻗는다. 단위 cm */
class Arrow {
  readonly g = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly headL: number;

  constructor(color: number, r: number, mats: THREE.Material[], geos: THREE.BufferGeometry[]) {
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    mats.push(mat);
    const sg = new THREE.CylinderGeometry(r, r, 1, 12);
    sg.translate(0, 0.5, 0);
    this.headL = r * 4.2;
    const hg = new THREE.ConeGeometry(r * 2.6, this.headL, 16);
    hg.translate(0, this.headL / 2, 0);
    geos.push(sg, hg);
    this.shaft = new THREE.Mesh(sg, mat);
    this.head = new THREE.Mesh(hg, mat);
    this.shaft.renderOrder = 14;
    this.head.renderOrder = 14;
    this.g.add(this.shaft, this.head);
  }

  /** len = 부호 있는 길이(cm). 0 이면 숨긴다 */
  set(x: number, len: number, z: number, opacity = 1): void {
    const a = Math.abs(len);
    this.g.visible = a > 0.05;
    if (!this.g.visible) return;
    const L = Math.max(a, this.headL * 1.2);
    this.shaft.scale.y = L - this.headL;
    this.head.position.y = L - this.headL;
    // 밑동은 힘이 향하는 쪽 몸통 겉면
    this.g.position.set(x, len >= 0 ? R + 0.15 : -R - 0.15, z);
    this.g.rotation.z = len >= 0 ? 0 : Math.PI;
    (this.shaft.material as THREE.MeshBasicMaterial).opacity = opacity;
  }
}

export interface ForcePartView {
  key: AeroKey;
  cn: number; // 화면에 보이는(부드럽게 옮겨 가는) 값
  x: number;
}

/** 로켓 root(원점 = 무게중심, +x = 머리 쪽, 1 = 1 cm)에 붙이는 힘·표지 묶음 */
export class ForceViz {
  readonly g = new THREE.Group();
  private readonly mats: THREE.Material[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly arrows: Record<AeroKey | 'total', Arrow>;
  private readonly cpDot: THREE.Mesh;
  private readonly cgDot: THREE.Mesh;
  private readonly drop: THREE.Line;
  private ruler: THREE.Mesh | null = null;
  private rulerTex: THREE.CanvasTexture | null = null;
  private readonly marks = new THREE.Group();
  private markGeo: THREE.BufferGeometry;
  private markMat: THREE.MeshBasicMaterial;
  private cg = 0; // 머리 끝에서 무게중심 cm
  private total = 36;
  readonly zf = R + 0.45; // 표지·화살표를 몸통 앞(카메라 쪽)에 둔다
  readonly rulerY = -R - 3.4;

  constructor() {
    this.g.name = 'rocketForces';
    this.arrows = {
      nose: new Arrow(ARROW_COLOR.nose, 0.32, this.mats, this.geos),
      body: new Arrow(ARROW_COLOR.body, 0.32, this.mats, this.geos),
      fins: new Arrow(ARROW_COLOR.fins, 0.32, this.mats, this.geos),
      total: new Arrow(ARROW_COLOR.total, 0.62, this.mats, this.geos)
    };
    for (const a of Object.values(this.arrows)) this.g.add(a.g);
    const dot = (color: number): THREE.Mesh => {
      const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
      const geo = new THREE.SphereGeometry(0.75, 20, 14);
      this.mats.push(mat);
      this.geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 15;
      return m;
    };
    this.cpDot = dot(0xe0413a);
    this.cgDot = dot(0x2f6fe4);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    this.geos.push(lg);
    const lm = new THREE.LineBasicMaterial({ color: 0xe0413a, depthTest: false, transparent: true });
    this.mats.push(lm);
    this.drop = new THREE.Line(lg, lm);
    this.drop.renderOrder = 15;
    this.markGeo = new THREE.ConeGeometry(0.7, 1.4, 3);
    this.markGeo.rotateZ(Math.PI); // 아래를 가리킨다
    this.geos.push(this.markGeo);
    this.markMat = new THREE.MeshBasicMaterial({ color: 0x9a3412, depthTest: false, transparent: true, opacity: 0.6 });
    this.mats.push(this.markMat);
    this.g.add(this.cpDot, this.cgDot, this.drop, this.marks);
  }

  /** 설계가 바뀌면: 무게중심·전체 길이·자를 다시 */
  setDesign(cg: number, total: number): void {
    this.cg = cg;
    this.total = total;
    this.cgDot.position.set(0, 0, this.zf);
    if (this.ruler) {
      this.ruler.geometry.dispose();
      this.ruler.removeFromParent();
    }
    this.rulerTex?.dispose();
    // 자: 머리 끝(0) 에서 꼬리 끝까지 cm 눈금, 5 cm 마다 숫자
    const L = Math.ceil(total) + 1;
    const ppc = 24; // 1 cm 당 그림 칸
    const c = document.createElement('canvas');
    c.width = L * ppc + 40;
    c.height = 72;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(255,253,240,0.95)';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#334155';
    g.fillStyle = '#1f2937';
    g.lineWidth = 2;
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    // 그림 왼쪽 = 꼬리 쪽, 오른쪽 끝(20 px 안쪽) = 머리 끝 0
    const xr = c.width - 20;
    for (let k = 0; k <= L; k++) {
      const x = xr - k * ppc;
      const h = k % 5 === 0 ? 30 : 14;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
      if (k % 5 === 0) g.fillText(String(k), x, 68);
    }
    this.rulerTex = new THREE.CanvasTexture(c);
    this.rulerTex.colorSpace = THREE.SRGBColorSpace;
    const w = c.width / ppc;
    const h = c.height / ppc;
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = this.rulerMat ?? new THREE.MeshBasicMaterial({ transparent: true, depthTest: false });
    if (!this.rulerMat) {
      this.rulerMat = mat;
      this.mats.push(mat);
    }
    mat.map = this.rulerTex;
    mat.needsUpdate = true;
    this.ruler = new THREE.Mesh(geo, mat);
    this.ruler.renderOrder = 13;
    // 머리 끝(지역 x = cg)이 그림의 xr 칸에 오게
    const xTip = cg;
    this.ruler.position.set(xTip + 20 / ppc - w / 2, this.rulerY - h / 2, this.zf);
    this.g.add(this.ruler);
  }
  private rulerMat: THREE.MeshBasicMaterial | null = null;

  /** 머리 끝에서 cm → 지역 x */
  lx(station: number): number {
    return this.cg - station;
  }

  /**
   * 화살표·공력중심 갱신. scale = cm/힘 계수, faint = 힘이 없을 때(기울기 0°) 공력중심을 옅게
   */
  update(parts: ForcePartView[], cp: number, scale: number, faint: boolean): void {
    let sum = 0;
    for (const k of ['nose', 'body', 'fins'] as const) {
      const p = parts.find((x) => x.key === k);
      const len = p ? p.cn * scale : 0;
      // 아주 작은 힘도 0 이 아니면 머리 모양이 보이는 최소 길이(1.4 cm)
      const shown = p && Math.abs(p.cn) > 0.02 ? Math.sign(len) * Math.max(Math.abs(len), 1.4) : 0;
      this.arrows[k].set(p ? this.lx(p.x) : 0, shown, this.zf);
      if (p) sum += p.cn;
    }
    const tl = sum * scale;
    const tShown = Math.abs(sum) > 1e-4 ? Math.sign(tl) * Math.max(Math.abs(tl), 3) : 0;
    this.arrows.total.set(this.lx(cp), tShown, this.zf + 0.3);
    this.cpDot.position.set(this.lx(cp), 0, this.zf + 0.2);
    (this.cpDot.material as THREE.MeshBasicMaterial).opacity = faint ? 0.4 : 1;
    const p = this.drop.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, this.lx(cp), 0, this.zf);
    p.setXYZ(1, this.lx(cp), this.rulerY, this.zf);
    p.needsUpdate = true;
    (this.drop.material as THREE.LineBasicMaterial).opacity = faint ? 0.35 : 1;
  }

  /** 남긴 자리 표지(자 위 세모) */
  setMarks(list: number[]): void {
    this.marks.clear();
    for (const st of list) {
      const m = new THREE.Mesh(this.markGeo, this.markMat);
      m.position.set(this.lx(st), this.rulerY + 0.75, this.zf + 0.1);
      m.renderOrder = 14;
      this.marks.add(m);
    }
  }

  /** 이름표 자리(root 지역 좌표, cm) */
  anchorLocal(key: 'cp' | 'cg', cp: number, out: THREE.Vector3): THREE.Vector3 {
    return key === 'cg' ? out.set(0, 0, this.zf) : out.set(this.lx(cp), 0, this.zf);
  }

  markLocal(station: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.lx(station), this.rulerY + 1.4, this.zf);
  }

  get length(): number {
    return this.total;
  }

  dispose(): void {
    this.marks.clear();
    this.ruler?.geometry.dispose();
    this.rulerTex?.dispose();
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.g.removeFromParent();
  }
}
