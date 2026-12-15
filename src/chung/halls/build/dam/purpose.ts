// 전시대 「다목적댐의 뜻」: 저수지 · 수문(수문 위쪽 홈으로 흘러넘침) · 수압관 → 수차 → 발전기 → 마을.
// 수위는 들어오는 물과 내보내는 물의 차로 오르내린다. 수문을 열면 수위가 내려가고(홍수 조절), 가물 때는 닫아 모은다. 수차를 지나는 물이 많고 수위(낙차)가 높을수록 전기가 많다.
// 단면은 원리를 보이려고 단순하게 나타낸 모형이다(댐 종류와 무관).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { boxPlinth, light, speckle, clamp01, labelSheet, type Ctx, type Zone } from '../common';
import { TEXT } from '../data';
import { colorGeo } from '../road/vehicles';
/** 모형 배율과 받침 높이 */
const S = 2.2;
const PH = 0.55;

const DZ = 0.5;
const HC = 0.5; // 마루 높이
const SILL = 0.36; // 수문 홈 바닥
const GX0 = -1.85;
const GX1 = 1.95;
const xu = (y: number): number => -0.9 + (0.62 * y) / HC; // 위쪽 면
const xd = (y: number): number => 0.9 - (0.62 * y) / HC; // 아래쪽 면
const L_MAX = 0.48; // 수위 1.0 일 때 높이

function poly(pts: [number, number][], depth: number, zc = 0): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, zc - depth / 2);
  return g;
}

type Weather = 0 | 1 | 2; // 보통, 홍수, 가뭄
const INFLOW = [0.06, 0.2, 0.012];

export class PurposeModel {
  readonly group = new THREE.Group();
  /** 저수지 수위(0~1.05) */
  level = 0.55;
  gateOpen = 0.4;
  weather: Weather = 0;
  turbineFlow = 0;
  gateFlow = 0;
  power = 0;
  private content = new THREE.Group();
  private water: THREE.Mesh;
  private gate: THREE.Mesh;
  private wheel: THREE.Mesh;
  private windows: THREE.MeshStandardMaterial;
  private river: THREE.Mesh;
  private chute: FlowDots;
  private pipe: FlowDots;
  private riverDots: FlowDots;
  private line: FlowDots;
  private lastLevel = -1;
  onMsg: (m: string, kind: 'normal' | 'flood' | 'drought' | 'full' | 'empty') => void = () => {};
  private lastKind = '';
  private msgT = 0;

  constructor(
    private bright: boolean,
    k = 1
  ) {
    const gtex = speckle('#6e675c', '#3f3a32', '#9a9183', { n: 900, blob: [2, 9], rep: [4, 1] });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(GX1 - GX0, 0.05, DZ + 0.12), new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }));
    ground.position.set((GX0 + GX1) / 2, 0.025, 0);
    this.group.add(ground);
    this.content.position.y = 0.05;
    this.group.add(this.content);
    const rockM = new THREE.MeshStandardMaterial({ map: speckle('#c4c7cb', '#9ca0a6', '#e3e5e8', { n: 1400, blob: [0.8, 3] }), roughness: 0.85 });
    // 댐 몸체: 앞뒤 두 쪽은 마루까지, 가운데(|z| < 0.15)는 홈(수문 자리)까지만
    const prof: [number, number][] = [[-0.9, 0], [0.9, 0], [xd(HC), HC], [xu(HC), HC]];
    const prof2: [number, number][] = [[-0.9, 0], [0.9, 0], [xd(SILL), SILL], [xu(SILL), SILL]];
    const dam = mergeGeometries([poly(prof, 0.1, 0.2), poly(prof, 0.1, -0.2), poly(prof2, 0.3, 0)], false)!;
    this.content.add(new THREE.Mesh(dam, rockM));
    // 수문(홈 안에서 위아래로 움직이는 판)
    this.gate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.296), new THREE.MeshStandardMaterial({ color: 0xf08a2a, roughness: 0.35, metalness: 0.4 }));
    this.gate.position.set(xu(SILL) + 0.1, SILL + 0.08, 0);
    this.content.add(this.gate);
    // 저수지 물
    this.water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x2f8fff, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    this.water.renderOrder = 2;
    this.content.add(this.water);
    // 수압관(단면 앞면에 반쯤 묻힌 관)
    const pp = [new THREE.Vector3(-0.76, 0.14, DZ / 2), new THREE.Vector3(-0.3, 0.14, DZ / 2), new THREE.Vector3(0.45, 0.1, DZ / 2), new THREE.Vector3(0.82, 0.095, DZ / 2), new THREE.Vector3(1.06, 0.1, DZ / 2)];
    const pcurve = new THREE.CatmullRomCurve3(pp, false, 'catmullrom', 0.2);
    const pipeMesh = new THREE.Mesh(new THREE.TubeGeometry(pcurve, 40, 0.024, 10, false), new THREE.MeshStandardMaterial({ color: 0x2e6f9e, roughness: 0.35, metalness: 0.5 }));
    this.content.add(pipeMesh);
    this.pipe = new FlowDots(pcurve, { count: 22, color: 0x7ad6ff, size: 0.05 * k, speed: 0.5 });
    this.content.add(this.pipe);
    // 발전소(뒷벽 + 지붕 판) · 수차 · 발전기
    const hp: THREE.BufferGeometry[] = [];
    const bx = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      return colorGeo(g, hex);
    };
    hp.push(bx(0.54, 0.3, 0.02, 1.25, 0.15, -0.11, 0xc9cdd2)); // 뒷벽
    hp.push(bx(0.58, 0.02, 0.26, 1.25, 0.31, -0.02, 0x8d949c)); // 지붕
    hp.push(bx(0.54, 0.02, 0.26, 1.25, 0.01, 0.0, 0x6a7078)); // 바닥
    for (const x of [0.99, 1.51]) hp.push(bx(0.02, 0.3, 0.26, x, 0.15, 0.0, 0xc9cdd2));
    const gen = new THREE.CylinderGeometry(0.075, 0.075, 0.14, 24);
    gen.rotateX(Math.PI / 2);
    gen.translate(1.36, 0.1, -0.03);
    hp.push(colorGeo(gen, 0x2e7f86));
    const shaft = new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10);
    shaft.rotateZ(Math.PI / 2);
    shaft.translate(1.22, 0.1, -0.03);
    hp.push(colorGeo(shaft, 0xb9bec6));
    const hall = new THREE.Mesh(mergeGeometries(hp, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
    this.content.add(hall);
    // 수차(날개 바퀴) — 축은 z
    const bl: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      const g = new THREE.BoxGeometry(0.012, 0.085, 0.1);
      g.translate(0, 0.055, 0);
      g.rotateZ((i / 10) * Math.PI * 2);
      bl.push(colorGeo(g, 0xd9dde2));
    }
    const hub = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 14);
    hub.rotateX(Math.PI / 2);
    bl.push(colorGeo(hub, 0x555c66));
    this.wheel = new THREE.Mesh(mergeGeometries(bl, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }));
    this.wheel.position.set(1.1, 0.1, -0.03);
    this.content.add(this.wheel);
    // 수문 홈에서 아래쪽 비탈로 흘러내리는 물, 강(앞쪽 길)
    const chuteC = new THREE.CatmullRomCurve3([new THREE.Vector3(xd(SILL) - 0.1, SILL + 0.012, 0), new THREE.Vector3(xd(0.24), 0.24 + 0.012, 0), new THREE.Vector3(xd(0.08), 0.08 + 0.012, 0), new THREE.Vector3(0.95, 0.012, 0.05), new THREE.Vector3(1.08, 0.012, 0.19)]);
    this.chute = new FlowDots(chuteC, { count: 26, color: 0x7ad6ff, size: 0.05 * k, speed: 0.6 });
    this.content.add(this.chute);
    this.river = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x2f8fff, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false }));
    this.river.rotation.x = -Math.PI / 2;
    this.river.position.set(1.4, 0.004, 0.19);
    this.river.renderOrder = 2;
    this.content.add(this.river);
    const rv = new THREE.CatmullRomCurve3([new THREE.Vector3(0.82, 0.012, 0.19), new THREE.Vector3(1.9, 0.012, 0.19)]);
    this.riverDots = new FlowDots(rv, { count: 18, color: 0x7ad6ff, size: 0.04 * k, speed: 0.5 });
    this.content.add(this.riverDots);
    // 마을(집 셋과 창문 불빛) + 송전선
    this.windows = new THREE.MeshStandardMaterial({ color: 0x3a3320, emissive: 0xffd27a, emissiveIntensity: 0 });
    const hs: THREE.BufferGeometry[] = [];
    const ws: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[1.62, -0.14], [1.78, -0.1], [1.9, -0.15]] as const) {
      hs.push(bx(0.1, 0.085, 0.1, x, 0.045, z, 0xe9e4d8));
      const roof = new THREE.ConeGeometry(0.085, 0.05, 4);
      roof.rotateY(Math.PI / 4);
      roof.translate(x, 0.11, z);
      hs.push(colorGeo(roof, 0xb5532f));
      const w = new THREE.PlaneGeometry(0.03, 0.03);
      w.translate(x, 0.05, z + 0.053);
      ws.push(w);
    }
    this.content.add(new THREE.Mesh(mergeGeometries(hs, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));
    this.content.add(new THREE.Mesh(mergeGeometries(ws.map((g) => g.toNonIndexed()), false)!, this.windows));
    const lineC = new THREE.CatmullRomCurve3([new THREE.Vector3(1.4, 0.32, -0.03), new THREE.Vector3(1.52, 0.34, -0.08), new THREE.Vector3(1.66, 0.2, -0.12), new THREE.Vector3(1.78, 0.14, -0.1)]);
    this.line = new FlowDots(lineC, { count: 16, color: 0xffd23a, size: 0.04 * k, speed: 0.6 });
    this.content.add(this.line);
    const sheet = labelSheet(
      [
        { text: TEXT.dam.purposeTags.reservoir, pos: [-1.35, 0.58, DZ / 2 + 0.03] },
        { text: TEXT.dam.purposeTags.gate, pos: [xu(SILL) + 0.25, 0.7, 0.0] },
        { text: TEXT.dam.purposeTags.pipe, pos: [0.15, 0.05, DZ / 2 + 0.03] },
        { text: TEXT.dam.purposeTags.turbine, pos: [1.08, 0.3, DZ / 2 + 0.03] },
        { text: TEXT.dam.purposeTags.generator, pos: [1.38, 0.4, DZ / 2 + 0.03] },
        { text: TEXT.dam.purposeTags.town, pos: [1.76, 0.27, DZ / 2 + 0.03] }
      ],
      0.06
    );
    this.content.add(sheet);
    this.refreshWater();
    this.gate.position.y = SILL + 0.08;
    void this.bright;
  }

  private refreshWater(): void {
    const ly = Math.min(HC, this.level * L_MAX);
    this.water.geometry.dispose();
    if (ly < 0.004) {
      this.water.visible = false;
      return;
    }
    this.water.visible = true;
    this.water.geometry = poly([[-1.8, 0], [-0.9, 0], [xu(ly), ly], [-1.8, ly]], DZ - 0.02);
  }

  setGate(v: number): void {
    this.gateOpen = clamp01(v);
  }
  setWeather(w: Weather): void {
    this.weather = w;
  }

  update(dt: number): void {
    const L = this.level;
    // 물 흐름(수위 단위/초)
    this.turbineFlow = L > 0.04 ? 0.045 * Math.sqrt(L) : 0;
    const head = L * L_MAX;
    this.gateFlow = head > SILL ? this.gateOpen * 0.28 * Math.sqrt((head - SILL) / (L_MAX - SILL + 1e-6) * 0.7 + 0.001) : 0;
    const d = (INFLOW[this.weather]! - this.turbineFlow - this.gateFlow) * dt;
    this.level = Math.max(0, Math.min(1.08, L + d * 1.0));
    // 수위 높이가 달라질 때만 물 모양을 다시 만든다
    if (Math.abs(this.level - this.lastLevel) > 0.003) {
      this.lastLevel = this.level;
      this.refreshWater();
    }
    // 수문 판은 열릴수록 올라간다(홈 바닥 위 0 → 0.14 m)
    this.gate.position.y += (SILL + 0.08 + this.gateOpen * 0.14 - this.gate.position.y) * Math.min(1, dt * 6);
    // 전기 = 수차를 지나는 물 × 낙차(수위)
    this.power = clamp01((this.turbineFlow * (0.4 + this.level)) / (0.045 * 1.4));
    const out = this.turbineFlow + this.gateFlow;
    this.wheel.rotation.z -= dt * (1.0 + this.turbineFlow * 120);
    const flowK = clamp01(out / 0.18);
    this.pipe.speed = 0.15 + this.turbineFlow * 9;
    this.pipe.visible = this.turbineFlow > 0.002;
    this.pipe.update(dt);
    this.chute.visible = this.gateFlow > 0.004;
    this.chute.speed = 0.3 + this.gateFlow * 4;
    this.chute.update(dt);
    this.riverDots.speed = 0.2 + flowK * 0.9;
    this.riverDots.update(dt);
    this.river.scale.y = 0.7 + 0.9 * flowK;
    this.line.speed = this.power * 0.9;
    this.line.visible = this.power > 0.02;
    this.line.update(dt);
    this.windows.emissiveIntensity = this.power * 3.2;
    // 안내 글
    this.msgT -= dt;
    if (this.msgT <= 0) {
      this.msgT = 0.4;
      const kind = this.level > 0.95 ? 'full' : this.level < 0.1 ? 'empty' : this.weather === 1 ? 'flood' : this.weather === 2 ? 'drought' : 'normal';
      if (kind !== this.lastKind) {
        this.lastKind = kind;
        this.onMsg(
          kind === 'full' ? TEXT.dam.msgFull : kind === 'empty' ? TEXT.dam.msgEmpty : kind === 'flood' ? TEXT.dam.msgFlood : kind === 'drought' ? TEXT.dam.msgDrought : TEXT.dam.msgNormal,
          kind
        );
      }
    }
  }
}

class PurposeExp implements Experience {
  private meters: { level: ReturnType<ExperienceCtx['panel']['meter']>; out: ReturnType<ExperienceCtx['panel']['meter']>; power: ReturnType<ExperienceCtx['panel']['meter']> } | null = null;
  private note: HTMLElement | null = null;
  constructor(
    private m: PurposeModel,
    private pos: [number, number]
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.dam;
    x.panel.title(TEXT.names.damPurpose, T.kicker);
    x.panel.text(T.purposeIntro);
    x.panel.slider({ label: T.gate, min: 0, max: 100, value: Math.round(this.m.gateOpen * 100), format: (v) => `${v}%`, onInput: (v) => this.m.setGate(v / 100) });
    x.panel.text(T.weatherLabel, 'mk-exp-note');
    x.panel.choices(T.weather, (i) => this.m.setWeather(i as 0 | 1 | 2), this.m.weather);
    this.meters = { level: x.panel.meter(T.reservoir), out: x.panel.meter(T.outflow), power: x.panel.meter(T.power) };
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.purposeHow);
    x.panel.text(T.purposePrinciple);
    x.panel.text(T.purposeKnow, 'mk-exp-note');
    x.panel.text(TEXT.scaleNote, 'mk-exp-note');
    this.m.onMsg = (msg) => {
      if (this.note) this.note.textContent = msg;
    };
    const [sx, sz] = this.pos;
    x.focus({ pos: [sx + 0.5, PH + 3.2, sz + 7.0], target: [sx, PH + 0.6, sz] });
    x.setOrbitLimits(3, 14);
  }
  update(): void {
    const m = this.m;
    this.meters?.level.set(clamp01(m.level), `${Math.round(m.level * 100)}%`);
    this.meters?.out.set(clamp01((m.turbineFlow + m.gateFlow) / 0.2), '');
    this.meters?.power.set(m.power, `${Math.round(m.power * 100)}%`);
  }
  exit(): void {
    this.m.onMsg = () => {};
  }
}

export function buildDamPurpose(c: Ctx, pos: [number, number]): Zone {
  boxPlinth(c, pos[0], pos[1], 1.95 * S, 0.33 * S, PH, true);
  const obj = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(S);
  obj.add(inner);
  const model = new PurposeModel(c.kit.bright, S);
  inner.add(model.group);
  c.kit.station({ id: 'dam-purpose', title: TEXT.names.damPurpose, pos, object: obj, pedestal: 'none', collide: 0, reach: 3.8, spot: false, experience: new PurposeExp(model, pos), verb: TEXT.verbs.damPurpose });
  obj.position.y = PH;
  light(c, [pos[0] - 1.6, 8.2, pos[1] + 3.6], [pos[0] - 0.2, PH + 0.4, pos[1]], { angle: 0.5, intensity: 190 });
  return {
    stations: 1,
    update(dt) {
      model.update(dt);
    },
    dispose() {}
  };
}
