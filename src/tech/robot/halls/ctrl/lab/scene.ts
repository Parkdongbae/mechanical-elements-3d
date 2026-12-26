// ★ 선 따라가는 운반 차량의 장면 — Rover3D(차 모형: 몸통·두 바퀴·센서 막대·불 넷·짐), 길 그림(courseTex), LineScene(전용 공장 통로).
// 셈(sim.ts)의 [x, y] 는 여기서 (x, 0, −y) 이다. 차의 앞 = 로컬 +x, 차의 왼쪽 = 로컬 −z. 바퀴는 셈의 바퀴 각도 그대로 돈다.

import * as THREE from 'three';
import { type Ctx, C_COLOR, canvasTex, tagSheet } from '../common';
import { X_LINE as X } from '../data';
import { COL, box, cylY, cylZ, join, paint, ringG } from '../mech';
import { FONT } from '../../../../../musk/kit/text';
import { BOX_HALF, BOX_S, COURSES, LINE_HALF, NOSE, SENSE_X, SENSE_Y, TRACK, WHEEL_R, type Course, type Rover } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);

export class Rover3D {
  readonly group = new THREE.Group();
  private wheels: THREE.Mesh[];
  private lamps: THREE.InstancedMesh;
  private key = '';
  constructor(c: Ctx) {
    const add = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.group.add(m);
      return m;
    };
    const bw = TRACK - 0.06;
    add(
      join([
        paint(box(0.27, 0.045, bw, 0.0, 0.082, 0), COL.blue),
        paint(box(0.29, 0.014, bw + 0.03, 0.0, 0.112, 0), COL.white),
        paint(box(0.012, 0.04, bw + 0.03, -0.142, 0.085, 0), COL.navy),
        // 짐칸과 짐
        paint(box(0.15, 0.09, 0.15, -0.055, 0.164, 0), COL.wood),
        paint(box(0.154, 0.012, 0.154, -0.055, 0.164, 0), COL.woodDark),
        // 앞 굴림 바퀴
        paint(new THREE.SphereGeometry(0.022, 16, 12).translate(0.11, 0.0225, 0), COL.steel),
        paint(cylY(0.018, 0.024, 0.11, 0.05, 0, 14), COL.dark),
        // 바닥 센서 막대와 센서 셋
        ...[-1, 1].map((s) => paint(box(0.09, 0.012, 0.016, 0.165, 0.066, s * 0.06), COL.dark)),
        paint(box(0.036, 0.016, SENSE_Y * 2 + 0.05, SENSE_X, 0.066, 0), COL.navy),
        ...[-1, 0, 1].map((k) => paint(cylY(0.013, 0.03, SENSE_X, 0.044, k * SENSE_Y, 14), COL.dark)),
        // 앞 센서: 몸통 앞 가장자리에 세운 상자 — 차에서 가장 앞은 NOSE
        paint(box(0.02, 0.05, 0.02, 0.125, 0.14, 0), COL.dark),
        paint(box(0.034, 0.034, 0.07, 0.128, 0.18, 0), COL.navy),
        ...[-1, 1].map((s) => paint(box(0.008, 0.016, 0.018, 0.148, 0.18, s * 0.018), COL.black)),
        paint(box(NOSE - SENSE_X - 0.018, 0.012, 0.11, (NOSE + SENSE_X + 0.018) / 2, 0.066, 0), COL.orange),
        paint(cylZ(0.008, TRACK - 0.03, 0, WHEEL_R, 0, 14), COL.steel)
      ])
    );
    const wheel = (): THREE.BufferGeometry => join([paint(ringG(0.04, WHEEL_R, 0.03), COL.black), paint(cylZ(0.041, 0.024, 0, 0, 0, 22), COL.steel), ...[0, 1, 2].map((i) => paint(box(0.076, 0.012, 0.027, 0, 0, 0).rotateZ((i / 3) * Math.PI), i ? COL.dark : COL.red))]);
    this.wheels = [-1, 1].map((s) => add(wheel(), 0, WHEEL_R, (s * TRACK) / 2));
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0165, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 4);
    const m4 = new THREE.Matrix4();
    // 0 왼쪽 · 1 가운데 · 2 오른쪽 · 3 앞
    [-1, 0, 1].forEach((k, i) => this.lamps.setMatrixAt(i, m4.makeTranslation(SENSE_X, 0.083, k * SENSE_Y)));
    this.lamps.setMatrixAt(3, m4.makeTranslation(0.128, 0.208, 0));
    for (let i = 0; i < 4; i++) this.lamps.setColorAt(i, new THREE.Color(0x59657a));
    this.lamps.frustumCulled = false;
    this.group.add(this.lamps);
  }
  show(r: Rover): void {
    this.group.position.set(r.x, 0, -r.y);
    this.group.rotation.y = r.h;
    this.wheels[0]!.rotation.z = -r.wl;
    this.wheels[1]!.rotation.z = -r.wr;
    const see = [...r.see, r.seeFront];
    const k = see.map(Number).join('');
    if (k === this.key) return;
    this.key = k;
    see.forEach((v, i) => this.lamps.setColorAt(i, new THREE.Color(v ? 0xff4a2c : 0x59657a)));
    this.lamps.instanceColor!.needsUpdate = true;
  }
  report(): Record<string, unknown> {
    return { 왼바퀴: this.wheels[0]!.rotation.z, 오른바퀴: this.wheels[1]!.rotation.z, 자리: this.group.position.toArray(), low: Math.min(...this.wheels.map((w) => w.position.y - WHEEL_R)) };
  }
}

/** 길 그림: 바탕은 비치게 두고 검은 선만(또는 출발·도착 표시까지) */
export function courseTex(co: Course, w: number, h: number, px: number, o: { until?: number; marks?: boolean }): THREE.CanvasTexture {
  return canvasTex(Math.round(w * px), Math.round(h * px), (g) => {
    const P = (x: number, y: number): [number, number] => [(x + w / 2) * px, (h / 2 - y) * px];
    g.lineWidth = LINE_HALF * 2 * px;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.strokeStyle = '#14171c';
    g.beginPath();
    co.pts.forEach(([x, y], i) => {
      if (o.until && co.s[i]! > o.until + 0.02) return;
      g[i ? 'lineTo' : 'moveTo'](...P(x, y));
    });
    g.stroke();
    if (!o.marks) return;
    const sign = (i: number, text: string, color: string, dx: number): void => {
      const [x, y] = co.pts[i]!;
      const [cx, cy] = P(x, y);
      g.save();
      g.translate(cx, cy);
      g.rotate(-co.h[i]!);
      g.fillStyle = color;
      g.fillRect(-0.02 * px, -0.2 * px, 0.04 * px, 0.4 * px);
      g.restore();
      g.fillStyle = color;
      g.font = `900 ${Math.round(0.12 * px)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, cx + dx * px, cy + 0.3 * px);
    };
    sign(0, X.labels.start, '#2456b8', 0.12);
    sign(co.pts.length - 1, X.labels.goal, '#1f7a45', -0.08);
  });
}

const FW = 5.6;
const FH = 2.3;

export class LineScene {
  readonly group = new THREE.Group();
  readonly rover: Rover3D;
  private roads: THREE.Mesh[];
  private crate: THREE.Group;
  private tags: THREE.Mesh;
  private trail: THREE.Line;
  private trailN = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'ctrl:lineScene';
    const tint = c.bright ? 0xffffff : 0x9a9ea6;
    // 강철판 바닥 · 골판 벽
    const plate = canvasTex(256, 256, (q) => {
      q.fillStyle = '#cfd6de';
      q.fillRect(0, 0, 256, 256);
      q.strokeStyle = '#a9b3be';
      q.lineWidth = 3;
      q.strokeRect(1, 1, 254, 254);
      q.fillStyle = '#a9b3be';
      for (const x of [16, 240]) for (const y of [16, 240]) {
        q.beginPath();
        q.arc(x, y, 5, 0, 7);
        q.fill();
      }
    });
    const rib = canvasTex(128, 8, (q) => {
      for (let x = 0; x < 128; x++) {
        const v = 0.9 + 0.1 * Math.sin((x / 128) * Math.PI * 8);
        q.fillStyle = `rgb(${96 * v},${128 * v},${182 * v})`;
        q.fillRect(x, 0, 1, 8);
      }
    });
    for (const t of [plate, rib]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const plane = (map: THREE.Texture, w: number, h: number, u: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / u, (uv.getY(k) * h) / u);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: tint, roughness: 0.85 }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      m.receiveShadow = true;
      g.add(m);
    };
    plane(plate, 18, 14, 0.8, 0, 0, 3.8, -Math.PI / 2, 0);
    plane(rib, 18, 6, 1.4, 0, 3, -2.9, 0, 0);
    plane(rib, 14, 6, 1.4, -9, 3, 3.8, 0, Math.PI / 2);
    plane(rib, 14, 6, 1.4, 9, 3, 3.8, 0, -Math.PI / 2);
    // 벽가의 선반과 상자, 통로 가장자리 띠
    const deco: THREE.BufferGeometry[] = [];
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      for (const s of [-1, 1]) for (const z of [-2.65, -2.15]) deco.push(paint(box(0.06, 1.7, 0.06, x + s * 1.1, 0.85, z), COL.navy));
      for (const y of [0.25, 0.85, 1.45]) {
        deco.push(paint(box(2.3, 0.05, 0.62, x, y, -2.4), COL.steel));
        for (let i = 0; i < 4; i++) {
          const h = 0.24 + 0.06 * ((i * 7 + Math.round(x * 5 + y * 10)) % 3);
          deco.push(paint(box(0.38, h, 0.4, x - 0.8 + i * 0.53, y + 0.026 + h / 2, -2.4), [COL.wood, 0xc79a62, COL.teal, COL.wood][(i + Math.round(y * 2)) % 4]!));
        }
      }
    }
    for (const z of [-1.5, 1.5]) deco.push(paint(box(12, 0.008, 0.05, 0, 0.004, z), COL.gold));
    const dm = new THREE.Mesh(join(deco), c.M.vc);
    dm.receiveShadow = true;
    g.add(dm);
    this.roads = [0, 1].map((i) => {
      const t = courseTex(COURSES[i]!, FW, FH, 360, { marks: true });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false }));
      m.position.y = 0.004;
      m.receiveShadow = true;
      m.renderOrder = 1;
      g.add(m);
      return m;
    });
    // 차(바닥 센서)가 지나간 자취
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2400 * 3), 3));
    tg.setDrawRange(0, 0);
    this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xe8541c }));
    this.trail.frustumCulled = false;
    this.trail.position.y = 0.01;
    g.add(this.trail);
    this.rover = new Rover3D(c);
    g.add(this.rover.group);
    // 상자
    const co = COURSES[1]!;
    const i = Math.round((BOX_S / co.total) * (co.pts.length - 1));
    this.crate = new THREE.Group();
    this.crate.position.set(co.pts[i]![0], 0, -co.pts[i]![1]);
    this.crate.rotation.y = co.h[i]!;
    const b = BOX_HALF * 2;
    const cm = new THREE.Mesh(join([paint(box(b, 0.26, 0.32, 0, 0.13, 0), 0xc79a62), ...[0.03, 0.23].map((y) => paint(box(b + 0.008, 0.035, 0.328, 0, y, 0), COL.woodDark))]), c.M.vc);
    cm.castShadow = true;
    const ct = tagSheet([{ text: X.labels.box, pos: [0, 0.36, 0], color: C_COLOR }], 0.07);
    this.crate.add(cm, ct);
    g.add(this.crate);
    // 이름표: 멈춰 있을 때만, 차 곁에
    this.tags = tagSheet(
      [
        { text: X.labels.front, pos: [0.42, 0.34, 0], color: C_COLOR },
        { text: X.labels.wheel, pos: [-0.1, 0.36, 0], color: C_COLOR },
        { text: X.labels.floor, pos: [0.52, 0.06, 0.26], color: C_COLOR },
        { text: X.labels.line, pos: [1.05, 0.06, 0.2], color: C_COLOR }
      ],
      0.062
    );
    g.add(this.tags);
    g.add(new THREE.HemisphereLight(0xf4f8ff, 0x6a7078, c.bright ? 2.5 : 1.5));
    const key = new THREE.SpotLight(0xfff4e2, c.bright ? 230 : 165, 0, 0.75, 0.6, 2);
    key.position.set(-1.6, 5.2, 2.6);
    key.target.position.set(0, 0, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
    this.course(0);
    this.box(false);
  }
  course(i: number): void {
    this.roads.forEach((m, k) => (m.visible = k === i));
  }
  box(on: boolean): void {
    this.crate.visible = on;
  }
  clear(): void {
    this.trailN = 0;
    this.trail.geometry.setDrawRange(0, 0);
  }
  show(r: Rover, still: boolean): void {
    this.rover.show(r);
    this.tags.visible = still;
    this.tags.position.set(r.x, 0, -r.y);
    if (still || this.trailN >= 2400) return;
    const p = this.trail.geometry.attributes.position as THREE.BufferAttribute;
    const n = this.trailN;
    // 바닥 센서가 지나간 자리를 남긴다(선을 넘나드는 것이 그대로 보인다)
    const [sx, sy] = r.world(SENSE_X, 0);
    if (n && Math.hypot(p.getX(n - 1) - sx, p.getZ(n - 1) + sy) < 0.012) return;
    p.setXYZ(n, sx, 0, -sy);
    p.needsUpdate = true;
    this.trail.geometry.setDrawRange(0, ++this.trailN);
  }
}
