// 에어로켓 — 바람 시험(풍동) 장면. 바람은 화면 오른쪽(+x) 에서 왼쪽으로 불고, 로켓 머리는 바람이 오는 오른쪽을 본다.
// Tunnel: 시험 구간(바닥·뒤벽 눈금·바람 나오는 격자·송풍기·받침 핀)과 흐름선(짧은 연기 줄). 단위는 장면 단위(로켓 1 cm = TS).
// ForceViz: 로켓 묶음(root, 원점 = 무게중심, 1 = 1 cm) 안에 붙는 힘 화살표·무게중심/공력중심 표지·자·남긴 자리.
// 흐름은 정밀 유체 계산이 아니라 로켓 축을 비켜 흐르게 휘게 하고 뒤쪽에서 흩어지게 한 그럴듯한 모습이다.

import * as THREE from 'three';
import { K } from './data';
import type { AeroKey } from './physics';

export const TS = 0.05; // 풍동에서 로켓 크기(1 cm → 0.05)
const R = K.d / 2;

/** 풍동 시험 구간 */
export class Tunnel {
  readonly root = new THREE.Group();
  private readonly mats: THREE.Material[] = [];
  private readonly fan = new THREE.Group();
  private readonly flow: THREE.LineSegments;
  private readonly pos: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly n = 340;
  private readonly x0 = -2.15;
  private readonly x1 = 2.1;
  private seed = 7;
  /** 바람 세기(1 = 중) */
  windK = 1;

  constructor(readonly axisY: number) {
    this.root.name = 'rocketTunnel';
    const m = <T extends THREE.Material>(x: T): T => {
      this.mats.push(x);
      return x;
    };
    const floorY = axisY - 2.05;
    const top = axisY + 2.05;
    const zb = -0.95;
    // 바닥
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.9), m(new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.8 })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, floorY, 0);
    floor.receiveShadow = true;
    // 뒤벽(옅은 판) + 눈금(합친 선)
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4.3, top - floorY), m(new THREE.MeshStandardMaterial({ color: 0xe8eef5, roughness: 0.9 })));
    wall.position.set(0, (top + floorY) / 2, zb);
    const gp: number[] = [];
    for (let x = -2; x <= 2.001; x += 0.25) gp.push(x, floorY, zb + 0.005, x, top, zb + 0.005);
    for (let y = floorY; y <= top + 0.001; y += 0.25) gp.push(-2.15, y, zb + 0.005, 2.15, y, zb + 0.005);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    const grid = new THREE.LineSegments(gg, m(new THREE.LineBasicMaterial({ color: 0x9fb0c4, transparent: true, opacity: 0.55 })));
    // 바람 나오는 격자(오른쪽 끝, 벌집 칸을 선으로)
    const hp: number[] = [];
    const xi = 2.1;
    for (let z = -0.9; z <= 0.901; z += 0.15) hp.push(xi, floorY, z, xi, top, z);
    for (let y = floorY; y <= top + 0.001; y += 0.15) hp.push(xi, y, -0.9, xi, y, 0.9);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
    const honey = new THREE.LineSegments(hg, m(new THREE.LineBasicMaterial({ color: 0x64748b })));
    // 테두리 틀(시험 구간 모서리)
    const frameM = m(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.4 }));
    const beams = new THREE.Group();
    for (const x of [-2.15, 2.15]) {
      for (const [y, z, w, h, dd] of [
        [floorY, 0, 0.08, 0.08, 1.9],
        [top, 0, 0.08, 0.08, 1.9],
        [(floorY + top) / 2, -0.95, 0.08, top - floorY, 0.08],
        [(floorY + top) / 2, 0.95, 0.08, top - floorY, 0.08]
      ] as const) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), frameM);
        b.position.set(x, y, z);
        beams.add(b);
      }
    }
    // 송풍기(왼쪽 끝, 바람을 빨아들여 내보낸다)
    const hous = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 40, 1, true), m(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })));
    hous.rotation.z = Math.PI / 2;
    hous.position.set(-2.5, axisY, 0);
    const bladeM = m(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.6 }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 20), bladeM);
    hub.rotation.z = Math.PI / 2;
    this.fan.add(hub);
    for (let i = 0; i < 5; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.22), bladeM);
      bl.position.y = 0.5;
      const arm = new THREE.Group();
      arm.add(bl);
      arm.rotation.x = (i * 2 * Math.PI) / 5;
      bl.rotation.y = 0.5;
      this.fan.add(arm);
    }
    this.fan.position.set(-2.45, axisY, 0);
    // 받침 핀(무게중심 자리에 꽂힘): 바닥에서 로켓 축까지
    const pinM = m(new THREE.MeshStandardMaterial({ color: 0x2f6fe4, roughness: 0.4, metalness: 0.3 }));
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, axisY - floorY, 12), pinM);
    pin.position.set(0, (axisY + floorY) / 2, -0.11);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 24), pinM);
    foot.position.set(0, floorY + 0.025, -0.11);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 12), pinM);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(0, axisY, 0);
    this.root.add(floor, wall, grid, honey, beams, hous, this.fan, pin, foot, axle);

    // 흐름선(짧은 연기 줄): 점 n 개, 줄 하나 = 꼭짓점 2 개
    this.px = new Float32Array(this.n);
    this.py = new Float32Array(this.n);
    this.pz = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) this.spawn(i, this.x0 + this.rnd() * (this.x1 - this.x0));
    this.pos = new Float32Array(this.n * 6);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.flow = new THREE.LineSegments(fg, m(new THREE.LineBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.7, depthWrite: false })));
    this.flow.frustumCulled = false;
    this.flow.renderOrder = 5;
    this.root.add(this.flow);
  }

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private spawn(i: number, x: number): void {
    this.px[i] = x;
    this.py[i] = this.axisY + (this.rnd() * 2 - 1) * 1.15;
    this.pz[i] = (this.rnd() * 2 - 1) * 0.55;
  }

  /**
   * 흐름 한 걸음. tip·tail = 로켓 머리 끝·꼬리 끝(장면 좌표, x·y). rw = 로켓 반지름(장면 단위).
   * 로켓 축 가까이 오면 축을 비켜(축에 수직으로) 밀려나고, 바람이 닿지 않는 뒤쪽에서는 흩어진다.
   */
  update(dt: number, tip: THREE.Vector2, tail: THREE.Vector2, rw: number, spin = true): void {
    const U = 1.6 * this.windK; // 화면 흐름 속도(장면 단위/초)
    if (spin) this.fan.rotation.x += dt * 9 * this.windK;
    const ax = tip.x - tail.x;
    const ay = tip.y - tail.y;
    const len2 = Math.max(ax * ax + ay * ay, 1e-9);
    const len = Math.sqrt(len2);
    const ux = ax / len;
    const uy = ay / len;
    const cross = Math.abs(uy); // 축이 바람(−x)과 이루는 각의 sin
    const streak = 0.16 + 0.1 * this.windK;
    for (let i = 0; i < this.n; i++) {
      let x = this.px[i]!;
      let y = this.py[i]!;
      const z = this.pz[i]!;
      let vx = -U;
      let vy = 0;
      // 축 위 가장 가까운 점
      const t = Math.min(1, Math.max(0, ((x - tail.x) * ax + (y - tail.y) * ay) / len2));
      const cx = tail.x + ax * t;
      const cy = tail.y + ay * t;
      let dx = x - cx;
      let dy = y - cy;
      const d = Math.hypot(dx, dy) + 1e-6;
      const near = Math.max(0, 1 - Math.abs(z) / 0.45); // 로켓 앞뒤로 먼 줄은 그대로 지나간다
      if (near > 0 && d < 0.5) {
        dx /= d;
        dy /= d;
        // 바람이 축에 부딪치는 쪽(바람 받는 면)인지: 바람 방향(−x)과 바깥 방향(dx,dy)의 내적이 양수면 바람 받는 면
        const facing = dx * 1 > 0 || t >= 1 ? 1 : 0;
        const along = Math.abs(dx * -uy + dy * ux); // 축에 수직인 정도
        const push = U * (0.25 + 1.6 * cross) * Math.exp(-d / 0.12) * near * along;
        vx += dx * push;
        vy += dy * push;
        // 바람이 가려지는 뒤쪽(축 아래·위 바람 반대편): 느려지고 흩어진다
        if (!facing && cross > 0.05) {
          const k = cross * near * Math.exp(-d / 0.25);
          vx *= 1 - 0.45 * k;
          vy += (this.rnd() - 0.5) * U * 2.2 * k;
        }
        // 몸통 안으로는 들어가지 않는다
        if (d < rw * 1.15 && t > 0 && t < 1) {
          x = cx + dx * rw * 1.15;
          y = cy + dy * rw * 1.15;
        }
      }
      x += vx * dt;
      y += vy * dt;
      if (x < this.x0 || y < this.axisY - 1.9 || y > this.axisY + 1.9) {
        this.spawn(i, this.x1 - this.rnd() * 0.1);
        x = this.px[i]!;
        y = this.py[i]!;
      }
      this.px[i] = x;
      this.py[i] = y;
      const sp = Math.hypot(vx, vy) + 1e-6;
      const o = i * 6;
      this.pos[o] = x;
      this.pos[o + 1] = y;
      this.pos[o + 2] = z;
      this.pos[o + 3] = x - (vx / sp) * streak;
      this.pos[o + 4] = y - (vy / sp) * streak;
      this.pos[o + 5] = z;
    }
    (this.flow.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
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
