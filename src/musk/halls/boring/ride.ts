// 전시대 3: 지하 루프 탑승 — 전기차를 타고 터널 속을 역 A 에서 역 B 까지 달리는 짧은 체험(전용 장면).
// 속도 막대로 가속·감속하고, 역이 가까우면 차가 알아서 속도를 줄여 선다. 터널 조명이 지나가는 것으로 속도를 느낀다.

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import type { Experience, ExperienceCtx } from '../../types';
import { Drone, sfx } from '../../kit/audio';
import { emissive, gloss, matte } from '../../kit/mats';
import { textPlane } from '../../kit/text';
import { Particles } from '../../kit/fx';
import { buildLoopCar, type LoopCar } from './car';
import { person } from './props';
import { concreteMat } from './gfx';
import { TEXT } from './data';
import { mergeStatic } from '../../kit/merge';
import { ORANGE } from './consts';

const TR = 1.8; // 터널 안 반지름
const ROAD_Y = -1.05; // 길 바닥 높이(터널 가운데가 y = 0)
const STOP_A = 14; // 역 A 에서 서는 자리(길 따라 거리)
/** 가운데 화면 지도에서 역 A·B 의 가로 자리(0~1) */
const MAP_X0 = 0.14;
const MAP_X1 = 0.86;
const ST_LEN = 30; // 역 방 길이
const VMAX = 19; // 체험용 최대 속도(m/s) — 화면 속 모형의 값

function pathPoints(): THREE.Vector3[] {
  const p: [number, number][] = [
    [-30, 0],
    [40, 0],
    [100, 7],
    [150, 32],
    [200, 50],
    [252, 33],
    [292, 8],
    [345, 0],
    [420, 0]
  ];
  return p.map(([x, z]) => new THREE.Vector3(x, 0, z));
}

/** 전시대 위 모형: 터널 입구(벽 + 둥근 구멍) 앞 길 위를 작은 전기차가 터널 속으로 들어간다 */
export function buildRideMini(): { object: THREE.Group; tick(dt: number, t: number): void } {
  const g = new THREE.Group();
  const S = 0.3;
  const R = TR * S;
  const car = buildLoopCar(0xe6eaef);
  car.group.scale.setScalar(S);
  car.group.rotation.y = Math.PI; // 앞(+z)이 터널 쪽(-z)
  g.add(car.group);
  // 입구 벽(구멍 뚫린 콘크리트 판)
  const shape = new THREE.Shape();
  shape.moveTo(-0.95, 0);
  shape.lineTo(0.95, 0);
  shape.lineTo(0.95, 1.55);
  shape.lineTo(-0.95, 1.55);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, R + 0.0, R, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false, curveSegments: 32 }), concreteMat(0x6c727b));
  wall.position.set(0, 0, -0.5);
  g.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.012, 0.012, 6, 48), emissive(ORANGE, 4));
  rim.position.set(0, R, -0.5 + 0.125);
  g.add(rim);
  // 터널 속(안쪽 면)과 끝의 어둠
  const tun = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.7, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x4c5159, roughness: 0.9, side: THREE.BackSide }));
  tun.rotation.x = Math.PI / 2;
  tun.position.set(0, R, -0.5 - 0.35 + 0.06);
  g.add(tun);
  const endCap = new THREE.Mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshBasicMaterial({ color: 0x030405 }));
  endCap.position.set(0, R, -0.5 - 0.7 + 0.06);
  g.add(endCap);
  const stripM = emissive(0xffe8c0, 5);
  for (let i = 0; i < 3; i++) {
    for (const sx of [-1, 1]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.1), stripM);
      s.position.set(sx * R * 0.76, R + R * 0.62, -0.62 - i * 0.2);
      s.rotation.z = sx * -0.9;
      g.add(s);
    }
  }
  // 길
  const road = new THREE.Mesh(new THREE.BoxGeometry(R * 1.55, 0.02, 2.0), matte(0x16181c, 0.6));
  road.position.set(0, 0.012, 0.2);
  g.add(road);
  const dashM = new THREE.MeshBasicMaterial({ color: 0xdfe4ea });
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.004, 0.12), dashM);
    d.position.set(0, 0.025, -0.5 + 0.18 + i * 0.22);
    g.add(d);
  }
  mergeStatic(g, [car.group]);
  const lamp = new THREE.PointLight(0xffe0b0, 1.8, 3.2, 2);
  lamp.position.set(0.2, 1.1, 0.9);
  g.add(lamp);
  return {
    object: g,
    tick(dt: number, t: number): void {
      const k = (t * 0.2) % 1; // 한 번 들어가는 데 5초
      const z = lerpN(0.85, -0.95, k);
      car.group.position.set(0, 0.014, z);
      const fade = Math.min(1, Math.max(0, (z + 1.05) / 0.25)) * Math.min(1, (1 - k) * 8);
      car.group.scale.setScalar(S * Math.max(0.001, fade));
      for (const w of car.wheels) w.rotation.x -= (dt * 0.55) / (0.34 * S);
    }
  };
}

const lerpN = (a: number, b: number, t: number): number => a + (b - a) * t;

interface Ride {
  car: LoopCar;
  car2: LoopCar | null;
}

export class RideExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private curve = new THREE.CatmullRomCurve3(pathPoints(), false, 'centripetal', 0.5);
  private L = 1;
  private ride: Ride | null = null;
  private s = STOP_A; // 길 따라 거리
  private v = 0;
  private dir = 1; // +1: A → B, -1: B → A
  private target = 0;
  private slider: { set(v: number): void; input: HTMLInputElement } | null = null;
  private ui: {
    status: HTMLElement;
    speed: ReturnType<ExperienceCtx['panel']['meter']>;
    left: ReturnType<ExperienceCtx['panel']['meter']>;
    back: HTMLButtonElement;
    stop: HTMLButtonElement;
  } | null = null;
  private lastMsg = '';
  private view = 0;
  private cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 62, init: false };
  private saved: { bg: THREE.Color | THREE.Texture | null; fog: THREE.Fog | THREE.FogExp2 | null; floors: number[]; env: number; exposure: number; fov: number; near: number; far: number } | null = null;
  private drone = new Drone('sine', 0.08);
  private whine = new Drone('triangle', 0.15);
  private lights: THREE.PointLight[] = [];
  private head: THREE.SpotLight | null = null;
  private arrived = false;
  private t = 0;
  private bob = 0;
  private cabin = new THREE.Group();
  private wheel: THREE.Object3D | null = null;
  private mapDot: THREE.Object3D | null = null;
  private tmpV = new THREE.Vector3();
  private tmpT = new THREE.Vector3();

  constructor(private kit: HallKit) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    const kit = this.kit;
    const scene = kit.scene;
    const cam = kit.camera;
    this.saved = { bg: scene.background as THREE.Color | THREE.Texture | null, fog: scene.fog, floors: kit.floors.map((f) => f.strength), env: scene.environmentIntensity, exposure: kit.renderer.toneMappingExposure, fov: cam.fov, near: cam.near, far: cam.far };
    for (const f of kit.floors) f.strength = 0;
    scene.background = new THREE.Color(0x040507);
    scene.fog = new THREE.FogExp2(0x050608, 0.024);
    scene.environmentIntensity = 0.12;
    kit.renderer.toneMappingExposure = 1.2;
    cam.near = 0.06;
    cam.far = 220;
    cam.updateProjectionMatrix();

    this.L = this.curve.getLength();
    const world = new THREE.Group();
    world.name = 'ride-world';
    this.world = world;
    this.buildTunnel(world);
    const car = buildLoopCar(0xe6eaef);
    world.add(car.group);
    this.buildCabin(world);
    this.ride = { car, car2: null };
    // 조명: 차를 따라다니는 불
    world.add(new THREE.HemisphereLight(0x8fa2c0, 0x1b130d, 0.5));
    for (const [c, it, d] of [
      [0xffe2b8, 9, 11],
      [0xcfe0ff, 4, 8]
    ] as const) {
      const l = new THREE.PointLight(c, it, d, 2);
      world.add(l);
      this.lights.push(l);
    }
    const sp = new THREE.SpotLight(0xf4f8ff, 90, 45, 0.5, 0.6, 1.6);
    world.add(sp, sp.target);
    this.head = sp;
    x.isolate(world);
    this.s = STOP_A;
    this.v = 0;
    this.dir = 1;
    this.arrived = false;
    this.cam.init = false;
    this.placeCar(0);
    this.updateCamera(0);
    x.setOrbitLimits(3, 9);

    const R = TEXT.ride;
    x.panel.title(TEXT.names.ride, TEXT.kicker);
    x.panel.text(R.intro);
    const status = x.panel.text('', 'mk-exp-note');
    this.slider = x.panel.slider({ label: R.sliderSpeed, min: 0, max: 100, step: 1, value: 0, format: R.pct, ends: R.sliderEnds, onInput: (v) => (this.target = v / 100) });
    this.ui = {
      status,
      speed: x.panel.meter(R.meterSpeed),
      left: x.panel.meter(R.meterLeft),
      back: x.panel.button(R.btnBack, () => this.turnBack(), true),
      stop: x.panel.button(R.btnStop, () => this.setSlider(0))
    };
    this.ui.back.style.display = 'none';
    x.panel.choices([R.viewBack, R.viewIn], (i) => (this.view = i), 0);
    x.panel.text(R.principle);
    x.panel.text(R.note, 'mk-exp-note');
    this.render(true);
  }

  /** 차 안에서 보기: 차체(보닛·앞유리 둘레는 차체 그대로 보인다) 안쪽에 계기판·운전대·가운데 화면·앞 기둥을 더한다 */
  private buildCabin(world: THREE.Group): void {
    const c = new THREE.Group();
    const soft = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.72, metalness: 0.05 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.3, metalness: 0.85 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.55, metalness: 0.1 });
    // 계기판: 옆모습(앞뒤 z, 높이 y) 윤곽을 차 폭만큼 밀어 만든다
    const sh = new THREE.Shape();
    const P: [number, number][] = [
      [0.6, 0.6],
      [0.6, 0.84],
      [0.63, 0.905],
      [0.72, 0.94],
      [0.95, 0.955],
      [1.18, 0.95],
      [1.3, 0.925],
      [1.3, 0.6]
    ];
    sh.moveTo(-P[0]![0], P[0]![1]);
    for (let i = 1; i < P.length; i++) sh.lineTo(-P[i]![0], P[i]![1]);
    sh.closePath();
    const W = 1.58;
    const dg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 8 });
    dg.rotateY(Math.PI / 2);
    dg.translate(-W / 2, 0, 0);
    c.add(new THREE.Mesh(dg, soft));
    // 계기판 앞면을 가로지르는 금속 띠 + 그 아래 은은한 실내등 띠
    const strip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.022, 0.012), trim);
    strip.position.set(0, 0.845, 0.575);
    c.add(strip);
    const amb = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.006, 0.006), emissive(0x9fc4ff, 1.6));
    amb.position.set(0, 0.826, 0.572);
    c.add(amb);
    // 운전대(왼쪽 운전석 앞 — 차 앞이 +z 라서 운전자 왼쪽은 +x. 운전자 쪽으로 기울어짐)
    const sw = new THREE.Group();
    sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.017, 12, 48), leather));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 24), soft);
    hub.rotation.x = Math.PI / 2;
    sw.add(hub);
    for (const a of [0, Math.PI, -Math.PI / 2]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.016), trim);
      sp.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
      sp.rotation.z = a;
      sw.add(sp);
    }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 14), soft);
    col.rotation.x = Math.PI / 2;
    col.position.z = 0.16;
    sw.add(col);
    sw.position.set(0.28, 0.84, 0.5);
    sw.rotation.x = -0.5;
    c.add(sw);
    this.wheel = sw;
    // 가운데 가로 화면(길 지도: 지금 자리를 빛 점으로)
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 320;
    const g = cv.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 320);
    grd.addColorStop(0, '#0d1824');
    grd.addColorStop(1, '#060b11');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 320);
    g.strokeStyle = 'rgba(120,160,200,0.18)';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 320);
      g.stroke();
    }
    for (let y = 0; y < 320; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    g.strokeStyle = '#f08a24';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(MAP_X0 * 512, 200);
    g.bezierCurveTo(200, 200, 300, 120, MAP_X1 * 512, 120);
    g.stroke();
    for (const [x, y] of [
      [MAP_X0 * 512, 200],
      [MAP_X1 * 512, 120]
    ]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x!, y!, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f08a24';
      g.beginPath();
      g.arc(x!, y!, 7, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Group();
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.018), soft);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.2375), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.rotation.y = Math.PI;
    face.position.z = -0.0095;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.009, 16), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, toneMapped: false }));
    dot.rotation.y = Math.PI;
    dot.position.z = -0.011;
    scr.add(bezel, face, dot);
    scr.position.set(-0.02, 1.06, 0.72); // 차 가운데(운전대 오른쪽)
    scr.rotation.x = 0.16;
    c.add(scr);
    this.mapDot = dot;
    // 앞 기둥(앞유리 양옆), 지붕 앞 테, 룸미러, 문 위 턱
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh => {
      const d = new THREE.Vector3().subVectors(b, a);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), m);
      t.position.copy(a).addScaledVector(d, 0.5);
      t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return t;
    };
    for (const sx of [-1, 1]) {
      c.add(tube(new THREE.Vector3(sx * 0.79, 0.95, 1.22), new THREE.Vector3(sx * 0.66, 1.36, 0.5), 0.035, soft));
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.2), soft);
      sill.position.set(sx * 0.82, 0.93, 0.05);
      c.add(sill);
    }
    c.add(tube(new THREE.Vector3(-0.66, 1.39, 0.44), new THREE.Vector3(0.66, 1.39, 0.44), 0.03, soft));
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.025), soft);
    mirror.position.set(0, 1.29, 0.52); // 앞유리 가운데 위(운전자에게는 오른쪽 위)
    mirror.rotation.x = -0.15;
    c.add(mirror);
    c.visible = false;
    this.cabin = c;
    world.add(c);
  }

  private setSlider(v: number): void {
    this.slider?.set(v);
    this.target = v / 100;
  }

  private turnBack(): void {
    this.dir = -this.dir;
    this.arrived = false;
    this.cam.init = false;
    sfx('whoosh', 0.6);
    this.setSlider(0);
  }

  // ───────── 터널과 역 만들기 ─────────

  private buildTunnel(world: THREE.Group): void {
    const L = this.L;
    const low = this.kit.quality === 'low';
    // 벽 고리(한 번에 그린다)
    const spacing = 1.5;
    const n = Math.ceil(L / spacing);
    const rg = new THREE.CylinderGeometry(TR, TR, spacing + 0.03, low ? 18 : 30, 1, true);
    rg.rotateX(Math.PI / 2); // 축 z
    const rm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0, side: THREE.BackSide });
    const rings = new THREE.InstancedMesh(rg, rm, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    let nr = 0;
    for (let i = 0; i < n; i++) {
      const sc = i * spacing + spacing / 2;
      if (sc < ST_LEN || sc > L - ST_LEN) continue;
      const u = Math.min(1, sc / L);
      const p = this.curve.getPointAt(u);
      const t = this.curve.getTangentAt(u);
      q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), t, up));
      m4.compose(p, q, new THREE.Vector3(1, 1, 1));
      rings.setMatrixAt(nr, m4);
      const k = i % 2 === 0 ? 0.5 : 0.44;
      rings.setColorAt(nr, col.setRGB(k * 0.96, k, k * 1.04));
      nr++;
    }
    rings.count = nr;
    rings.frustumCulled = false;
    world.add(rings);

    // 길(띠)
    const pts = 400;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const hw = 1.42;
    for (let i = 0; i <= pts; i++) {
      const u = i / pts;
      const p = this.curve.getPointAt(u);
      const t = this.curve.getTangentAt(u);
      const nx = -t.z;
      const nz = t.x;
      pos.push(p.x + nx * hw, ROAD_Y, p.z + nz * hw, p.x - nx * hw, ROAD_Y, p.z - nz * hw);
      uv.push(0, u * L * 0.25, 1, u * L * 0.25);
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const rgeo = new THREE.BufferGeometry();
    rgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rgeo.setIndex(idx);
    rgeo.computeVertexNormals();
    const road = new THREE.Mesh(rgeo, new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }));
    world.add(road);

    // 가운데 점선, 천장 조명, 비상구 표지, 아래 빛 점
    const dashN = Math.floor(L / 3);
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.012, 1.1), new THREE.MeshBasicMaterial({ color: 0xdfe4ea }), dashN);
    const stripN = Math.floor(L / 4.5);
    const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 1.9), new THREE.MeshBasicMaterial({ color: 0xfff0d2 }), stripN * 2);
    const exitN = Math.floor(L / 40);
    const exits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.34, 0.5), new THREE.MeshBasicMaterial({ color: 0x3dffa0 }), exitN);
    const ledN = Math.floor(L / 2);
    const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 0.3), new THREE.MeshBasicMaterial({ color: 0xffa24a }), ledN * 2);
    const dummy = new THREE.Object3D();
    const place = (mesh: THREE.InstancedMesh, i: number, u: number, off: number, y: number, yaw = 0): void => {
      const p = this.curve.getPointAt(Math.min(1, u));
      const t = this.curve.getTangentAt(Math.min(1, u));
      const nx = -t.z;
      const nz = t.x;
      dummy.position.set(p.x + nx * off, y, p.z + nz * off);
      dummy.rotation.set(0, Math.atan2(t.x, t.z) + yaw, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    };
    for (let i = 0; i < dashN; i++) place(dash, i, (i * 3 + 1.5) / L, 0, ROAD_Y + 0.008);
    for (let i = 0; i < stripN; i++) {
      for (const [k, sx] of [-1, 1].entries()) {
        let u = (i * 4.5 + 2.2) / L;
        if (u * L < ST_LEN || u * L > L - ST_LEN) u = 0.5;
        const p = this.curve.getPointAt(u);
        const t = this.curve.getTangentAt(u);
        const nx = -t.z;
        const nz = t.x;
        const off = sx * 1.38;
        dummy.position.set(p.x + nx * off, 1.12, p.z + nz * off);
        dummy.rotation.set(0, Math.atan2(t.x, t.z), sx * 0.9);
        dummy.updateMatrix();
        strips.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    }
    for (let i = 0; i < exitN; i++) place(exits, i, (i * 40 + 30) / L, 1.74, -0.2);
    for (let i = 0; i < ledN; i++) {
      for (const [k, sx] of [-1, 1].entries()) {
        let u = (i * 2 + 1) / L;
        if (u * L < ST_LEN || u * L > L - ST_LEN) u = 0.5;
        const p = this.curve.getPointAt(u);
        const t = this.curve.getTangentAt(u);
        const nx = -t.z;
        const nz = t.x;
        dummy.position.set(p.x + nx * sx * 1.5, -0.88, p.z + nz * sx * 1.5);
        dummy.rotation.set(0, Math.atan2(t.x, t.z), sx * -0.6);
        dummy.updateMatrix();
        leds.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    }
    for (const m of [dash, strips, exits, leds]) {
      m.frustumCulled = false;
      world.add(m);
    }

    // 역 둘 (길 시작·끝 직선 부분)
    this.buildStation(world, ST_LEN, TEXT.ride.stationA, -1);
    this.buildStation(world, L - ST_LEN, TEXT.ride.stationB, 1);
  }

  /** 역: 터널 입구 벽(wallS)에서 길이 30 m 방. away = -1 이면 길 시작 쪽(역 A), +1 이면 끝 쪽(역 B) */
  private buildStation(world: THREE.Group, wallS: number, name: string, away: number): void {
    const u = wallS / this.L;
    const p = this.curve.getPointAt(u);
    const t = this.curve.getTangentAt(u);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = -Math.atan2(t.z, t.x); // 지역 +x = 길 방향
    world.add(g);
    const len = 30;
    const backX = away * len;
    const cx = backX / 2;
    const W = 4.6;
    const top = 3.4;
    const concrete = concreteMat(0x6c727b);
    const floorM = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.32, metalness: 0.25 });
    const f = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, W * 2), floorM);
    f.position.set(cx, ROAD_Y - 0.12, 0);
    g.add(f);
    // 승강장(오른쪽 = +z)
    const plat = new THREE.Mesh(new THREE.BoxGeometry(len - 2, 0.32, W - 1.5), new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.4, metalness: 0.2 }));
    plat.position.set(cx, ROAD_Y + 0.16, (W + 1.5) / 2);
    g.add(plat);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(len - 2, 0.02, 0.16), emissive(ORANGE, 3));
    edge.position.set(cx, ROAD_Y + 0.33, 1.6);
    g.add(edge);
    // 천장·벽
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, W * 2), concrete);
    ceil.position.set(cx, top + 0.1, 0);
    g.add(ceil);
    for (const sz of [-1, 1]) {
      const wallM = new THREE.Mesh(new THREE.BoxGeometry(len, top - ROAD_Y, 0.2), concrete);
      wallM.position.set(cx, (top + ROAD_Y) / 2, sz * W);
      g.add(wallM);
      const band = new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.06, 0.04), emissive(ORANGE, 3.2));
      band.position.set(cx, 0.6, sz * (W - 0.12));
      g.add(band);
    }
    // 터널 입구 벽(원형 구멍)
    const shape = new THREE.Shape();
    shape.moveTo(-W, ROAD_Y);
    shape.lineTo(W, ROAD_Y);
    shape.lineTo(W, top + 0.2);
    shape.lineTo(-W, top + 0.2);
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, TR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 32 }), concrete);
    mouth.rotation.y = Math.PI / 2; // 압출 z → x
    mouth.position.x = away < 0 ? -0.2 : 0;
    g.add(mouth);
    const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(TR + 0.03, 0.05, 8, 48), emissive(ORANGE, 4));
    mouthRing.rotation.y = Math.PI / 2;
    mouthRing.position.x = -away * 0.02;
    g.add(mouthRing);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.2, top - ROAD_Y + 0.2, W * 2), concrete);
    back.position.set(backX, (top + ROAD_Y) / 2 + 0.1, 0);
    g.add(back);
    // 천장 조명
    const lightN = Math.floor(len / 2.2);
    const ceilLights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.04, 0.2), new THREE.MeshBasicMaterial({ color: 0xfff3dc }), lightN * 3);
    const d = new THREE.Object3D();
    for (let i = 0; i < lightN; i++) {
      for (const [k, z] of [-2.6, 0, 2.6].entries()) {
        d.position.set(away * (1.2 + i * 2.2), top - 0.02, z);
        d.updateMatrix();
        ceilLights.setMatrixAt(i * 3 + k, d.matrix);
      }
    }
    g.add(ceilLights);
    // 이름판 둘: 입구 위(방 쪽을 봄), 뒤 벽(입구를 봄)
    const mk = (): THREE.Mesh => textPlane(name, 0.6, { size: 120, color: '#ffe3b5', glow: '#f08a24', weight: 900, pad: 20 });
    const s1 = mk();
    s1.position.set(-away * 0.15, 2.7, 0);
    s1.rotation.y = away > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(s1);
    const s2 = mk();
    s2.position.set(backX + away * -0.16, 1.9, 0);
    s2.rotation.y = away > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(s2);
    // 사람·의자
    const spots: [number, number][] = [
      [-7, 3.2],
      [-6.3, 3.7],
      [3, 3.4],
      [9, 3.1],
      [10, 3.7]
    ];
    spots.forEach(([dx, z], i) => {
      const pr = person(1.5 + (i % 3) * 0.12, [0xd9dde4, 0xf08a24, 0x6ea8ff, 0xe9edf2, 0x7a8696][i]!);
      pr.position.set(cx + dx, ROAD_Y + 0.32, z);
      pr.rotation.y = -Math.PI / 2 + (i % 2 ? 0.4 : -0.4);
      g.add(pr);
    });
    for (const dx of [-2, 6]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.5), gloss(0xf08a24));
      bench.position.set(cx + dx, ROAD_Y + 0.82, W - 0.5);
      g.add(bench);
      for (const sx of [-0.6, 0.6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), matte(0x20242b));
        leg.position.set(cx + dx + sx, ROAD_Y + 0.55, W - 0.5);
        g.add(leg);
      }
    }
    for (const dx of [-9, 0, 9]) {
      const l = new THREE.PointLight(0xffe9cc, 16, 14, 2);
      l.position.set(cx + dx, 2.8, 0);
      g.add(l);
    }
  }

  // ───────── 달리기 ─────────

  private placeCar(dt: number): void {
    const car = this.ride!.car;
    const u = Math.max(0, Math.min(1, this.s / this.L));
    const p = this.curve.getPointAt(u);
    const t = this.curve.getTangentAt(u).multiplyScalar(this.dir);
    car.group.position.set(p.x, ROAD_Y, p.z);
    car.group.rotation.y = Math.atan2(t.x, t.z);
    // 속도에 따른 아주 작은 흔들림
    this.bob += dt * (6 + this.v);
    car.group.rotation.z = Math.sin(this.bob * 0.7) * 0.003 * Math.min(1, this.v / 8);
    car.group.position.y = ROAD_Y + Math.sin(this.bob * 1.3) * 0.004 * Math.min(1, this.v / 8);
    for (const w of car.wheels) w.rotation.x += (this.v * dt) / 0.34;
    // 따라다니는 불
    const fwd = t.clone();
    this.lights[0]!.position.set(p.x + fwd.x * 2.5, 0.9, p.z + fwd.z * 2.5);
    this.lights[1]!.position.set(p.x - fwd.x * 4.5, 0.5, p.z - fwd.z * 4.5);
    if (this.head) {
      this.head.position.set(p.x + fwd.x * 2.0, ROAD_Y + 0.7, p.z + fwd.z * 2.0);
      this.head.target.position.set(p.x + fwd.x * 22, ROAD_Y + 0.3, p.z + fwd.z * 22);
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.kit.camera;
    const car = this.ride!.car;
    const g = car.group;
    const vk = Math.min(1, this.v / VMAX);
    const yaw = g.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    let pos: THREE.Vector3;
    let look: THREE.Vector3;
    if (this.view === 0) {
      const dist = 6.2 + vk * 1.4;
      pos = this.tmpV.set(g.position.x - fx * dist, ROAD_Y + 2.0 - vk * 0.25, g.position.z - fz * dist).clone();
      look = new THREE.Vector3(g.position.x + fx * 6, ROAD_Y + 0.95, g.position.z + fz * 6);
    } else {
      const e = car.eye;
      pos = g.localToWorld(this.tmpV.copy(e)).clone();
      look = g.localToWorld(this.tmpT.set(e.x, e.y - 0.12, e.z + 12)).clone();
    }
    this.cabin.visible = this.view === 1;
    this.cabin.position.copy(g.position);
    this.cabin.rotation.copy(g.rotation);
    // 차 안에서도 차체는 보인다(겉면만 그려서 안쪽 면은 보이지 않고, 보닛과 앞유리 둘레가 창밖에 보인다)
    car.group.visible = true;
    if (this.view === 1) {
      if (this.mapDot) {
        // 지도 위 지금 자리: 화면 지도의 곡선(베지어)을 따라
        const u = Math.max(0, Math.min(1, (this.s - STOP_A) / Math.max(1, this.L - 2 * STOP_A)));
        const bz = (p0: number, p1: number, p2: number, p3: number): number => (1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * p1 + 3 * (1 - u) * u * u * p2 + u ** 3 * p3;
        const px = bz(MAP_X0 * 512, 200, 300, MAP_X1 * 512) / 512;
        const py = bz(200, 200, 120, 120) / 320;
        this.mapDot.position.set(-(px - 0.5) * 0.38, (0.5 - py) * 0.2375, -0.011);
      }
      if (this.wheel) this.wheel.rotation.z = Math.sin(this.t * 0.7) * 0.03;
    }
    const c = this.cam;
    if (!c.init || this.view === 1) {
      c.pos.copy(pos);
      c.look.copy(look);
      c.init = true;
    } else {
      c.pos.lerp(pos, 1 - Math.exp(-dt * 7));
      c.look.lerp(look, 1 - Math.exp(-dt * 10));
    }
    const sh = (this.view === 0 ? 0.006 : 0.004) * vk;
    cam.position.set(c.pos.x + Math.sin(this.t * 31) * sh, c.pos.y + Math.sin(this.t * 23 + 1) * sh, c.pos.z);
    cam.lookAt(c.look);
    cam.updateMatrixWorld();
    const want = (this.view === 0 ? 58 : 70) + 16 * Math.pow(vk, 1.2);
    c.fov += (want - c.fov) * Math.min(1, dt * 3);
    if (Math.abs(cam.fov - c.fov) > 0.01) {
      cam.fov = c.fov;
      cam.updateProjectionMatrix();
    }
  }

  update(dt: number, t: number): void {
    if (!this.ride || !this.ui) return;
    this.t = t;
    const R = TEXT.ride;
    // 목표 지점까지 남은 길
    const stop = this.dir > 0 ? this.L - STOP_A : STOP_A;
    const remain = Math.max(0, this.dir > 0 ? stop - this.s : this.s - stop);
    const vWant = this.arrived ? 0 : this.target * VMAX;
    const brakeV = Math.sqrt(2 * 3.6 * Math.max(0, remain - 0.15));
    const limit = Math.min(vWant, brakeV);
    const braking = vWant > brakeV + 0.5;
    const a = limit > this.v ? 3.2 : braking || this.target === 0 ? 5.2 : 3.6;
    if (this.v < limit) this.v = Math.min(limit, this.v + a * dt);
    else this.v = Math.max(limit, this.v - a * dt);
    if (remain < 0.2 && this.v < 0.6 && !this.arrived && this.target > 0) {
      this.arrived = true;
      this.v = 0;
      this.s = stop * 1 + (this.dir > 0 ? 0 : 0);
      sfx('ok');
      this.setSlider(0);
    }
    this.s += this.dir * this.v * dt;
    this.s = Math.max(0, Math.min(this.L, this.s));
    this.placeCar(dt);
    this.updateCamera(dt);
    this.drone.set(this.v > 0.2 ? 0.25 + 0.5 * (this.v / VMAX) : 0, 70 + this.v * 8);
    this.whine.set(this.v > 0.3 ? 0.35 * (this.v / VMAX) : 0, 340 + this.v * 38);
    void R;
    this.render(false, braking, remain);
  }

  private render(force: boolean, braking = false, remain = 0): void {
    const ui = this.ui;
    if (!ui) return;
    const R = TEXT.ride;
    const stationName = (this.dir > 0 ? this.s < STOP_A + 6 : this.s > this.L - STOP_A - 6) ? (this.dir > 0 ? R.stationA : R.stationB) : '';
    ui.speed.set(this.v / VMAX, R.pct(Math.round((this.v / VMAX) * 100)));
    ui.left.set(1 - Math.min(1, remain / (this.L - 2 * STOP_A)), R.left(Math.round(remain)));
    let msg: string;
    if (this.arrived) msg = R.states.arrive(this.dir > 0 ? R.stationB : R.stationA);
    else if (this.v < 0.3 && remain > this.L - 2 * STOP_A - 2) msg = R.states.wait(this.dir > 0 ? R.stationA : R.stationB);
    else if (braking) msg = R.states.brake;
    else msg = R.states.run;
    void stationName;
    if (msg !== this.lastMsg || force) {
      this.lastMsg = msg;
      ui.status.textContent = msg;
    }
    ui.back.style.display = this.arrived ? '' : 'none';
  }

  exit(): void {
    this.drone.stop();
    this.whine.stop();
    const x = this.x;
    if (x && this.saved) {
      const kit = this.kit;
      const sv = this.saved;
      kit.scene.background = sv.bg;
      kit.scene.fog = sv.fog;
      kit.scene.environmentIntensity = sv.env;
      kit.renderer.toneMappingExposure = sv.exposure;
      kit.camera.fov = sv.fov;
      kit.camera.near = sv.near;
      kit.camera.far = sv.far;
      kit.camera.updateProjectionMatrix();
      kit.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
      window.dispatchEvent(new Event('resize'));
    }
    this.saved = null;
    if (this.world) {
      this.world.removeFromParent();
      this.world.traverse((o) => {
        if (o instanceof Particles) o.dispose();
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (mat) {
          for (const mm of Array.isArray(mat) ? mat : [mat]) {
            for (const v of Object.values(mm)) if (v instanceof THREE.Texture && !v.userData.keep) v.dispose();
            mm.dispose();
          }
        }
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
    }
    this.world = null;
    this.ride = null;
    this.cabin = new THREE.Group();
    this.wheel = null;
    this.mapDot = null;
    this.lights = [];
    this.head = null;
    this.ui = null;
    this.slider = null;
    this.x = null;
    this.target = 0;
    this.v = 0;
    this.view = 0;
    this.arrived = false;
    this.lastMsg = '';
  }
}
