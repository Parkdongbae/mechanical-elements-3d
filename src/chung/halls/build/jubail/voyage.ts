// ★ 「바다 건너 나르기」 체험(전용 장면): 1 싣기(울산 부두, 무게중심과 기울기) → 2 항해(지구본 위 항로, 거리·19항차) → 3 세우기(주베일, 크레인·말뚝 박기·부두).
// 장면 세 개를 한 묶음(world)에 두고 단계마다 하나만 보인다. 카메라는 이 체험이 매 프레임 직접 놓는다(끌어 돌리기·휠 확대는 덧붙임).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { backdrop } from '../../../../musk/kit/env';
import { Particles, glowSprite } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { JUBAIL_TEXT } from './data';
import { JubailHud } from './hud';
import { Sea, waterCut, soilTexture, sandTexture, waveH } from './sea';
import { buildGlobe, type GlobeScene } from './globe';
import {
  BARGE,
  bargePair,
  crawlerCrane,
  deckSlabGeo,
  floatingCrane,
  hammerModel,
  jacketGeo,
  jacketMesh,
  JK,
  legAxis,
  legPoint,
  stretch,
  tube,
  tugModel,
  merge,
  type CraneRig,
  type JacketGeo
} from './models';

const T = JUBAIL_TEXT.voyage;

/**
 * 주베일 앞바다 배경: 캔바로 만든 사막 바닷가 그림(public/chung/bg/desert.jpg, 2048×1024, 수평선이 세로 가운데).
 * 키트의 backdrop() 은 public/musk/bg 의 정해진 그림만 받으므로 같은 방식으로 여기서 만든다(구 안쪽, 거울 반복 두 번).
 */
function desertBackdrop(radius: number, rotate: number): THREE.Mesh {
  const tex = new THREE.TextureLoader().load('/chung/bg/desert.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.repeat.x = 2;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), mat);
  m.rotation.y = rotate;
  m.renderOrder = -10;
  m.userData.noAO = true;
  return m;
}

type Phase = 'load' | 'sail' | 'raise';
type LoadSub = 'hang' | 'lowering' | 'placed' | 'lifting' | 'lashed';
type SailSub = 'ready' | 'sailing' | 'arrived' | 'trips' | 'done';
type RaiseSub = 'arrive' | 'ready' | 'lifting' | 'lifted' | 'upending' | 'upended' | 'lowering' | 'stab' | 'piles' | 'pilesDone' | 'decking' | 'done';

/** 기울기 모형(단순화): 좌우 1 m 치우치면 0.5°, 앞뒤 1 m 치우치면 0.07° */
const K_ROLL = 0.5;
const K_PITCH = 0.07;
const TILT_OK = 0.4;
const TILT_BAD = 1.5;
const TILT_RANGE = 3.2;
/** 화면에서는 기울기를 크게 그린다 */
const VIS = 2.4;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

const Y = new THREE.Vector3(0, 1, 0);

/** 재킷 자세: 위 끝 가운데 top, 수평에서 든 각 th(0 = 누움, 90° = 섬). 누운 재킷은 +x 쪽이 위 끝 */
function poseJacket(o: THREE.Object3D, top: THREE.Vector3, th: number): void {
  const axis = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
  o.position.copy(top).addScaledVector(axis, -JK.h);
  o.quaternion.setFromUnitVectors(Y, axis);
}

interface Cam {
  focus: THREE.Vector3;
  yaw: number;
  pitch: number;
  dist: number;
}

export class VoyageExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private hud: JubailHud | null = null;
  private phase: Phase = 'load';
  private demo = false;
  private demoT = 0;
  private time = 0;
  private jgeo: JacketGeo | null = null;
  private steel: THREE.MeshStandardMaterial | null = null;
  private nodeMat: THREE.MeshStandardMaterial | null = null;

  // 카메라
  private cam: Cam = { focus: new THREE.Vector3(), yaw: 0, pitch: 0.3, dist: 100 };
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;

  // ── 1 싣기
  private sLoad!: THREE.Group;
  private seaLoad!: Sea;
  private crane!: CraneRig;
  private bargeRoot!: THREE.Group;
  private bargeTilt!: THREE.Group;
  private deckY = 0;
  private jLoad!: THREE.Group;
  private slings: THREE.Mesh[] = [];
  private moor: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private lashes!: THREE.Group;
  private arrowW!: THREE.Group;
  private arrowB!: THREE.Group;
  private target!: THREE.Mesh;
  private tugLoad!: THREE.Group;
  private towLoad!: THREE.Mesh;
  private loadSub: LoadSub = 'hang';
  private fore = 16;
  private side = 4;
  private jPos = new THREE.Vector3(16, 0, 4);
  private hangK = 1;
  private loadOn = 0;
  private roll = 0;
  private rollV = 0;
  private pitch = 0;
  private pitchV = 0;
  private sliders: { fore?: { set(v: number): void }; side?: { set(v: number): void } } = {};

  // ── 2 항해
  private sSail!: THREE.Group;
  private globe!: GlobeScene;
  private sailSub: SailSub = 'ready';
  private sailK = 0;
  private sailSpeed = 1;
  private trip = 0;
  private tripT = 0;

  // ── 3 세우기
  private sRaise!: THREE.Group;
  private seaRaise!: Sea;
  private fc!: ReturnType<typeof floatingCrane>;
  private fcRoot!: THREE.Group;
  private rBarge!: THREE.Group;
  private rTug!: THREE.Group;
  private rTow!: THREE.Mesh;
  private jRaise!: THREE.Group;
  private piles: THREE.Mesh[] = [];
  private pileK = [0, 0, 0, 0];
  private pileStab = [0, 0, 0, 0];
  private pileShow = [0, 0, 0, 0];
  private pileIdx = 0;
  private hammer!: THREE.Group;
  private ram = 0;
  private ringT = 0;
  private extra: { j: THREE.Group; slab: THREE.Mesh; x: number }[] = [];
  private mainSlab!: THREE.Mesh;
  private splash!: Particles;
  private raiseSub: RaiseSub = 'arrive';
  private rT = 0;
  private bargeX = 300;
  private top = new THREE.Vector3();
  private th = 0;

  // 되돌릴 장면 값
  private saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog']; env: THREE.Texture | null; exposure: number; near: number; far: number; floors: number[] } | null = null;

  constructor(private kit: HallKit) {}

  // ───────── 장면 만들기 ─────────

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'jubail-voyage';
    this.jgeo = jacketGeo(10);
    this.steel = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.42, metalness: 0.55 });
    this.nodeMat = new THREE.MeshStandardMaterial({ color: 0xe8a23a, roughness: 0.5, metalness: 0.4 });
    this.sLoad = this.buildLoad();
    this.sSail = this.buildSail();
    this.sRaise = this.buildRaise();
    w.add(this.sLoad, this.sSail, this.sRaise);
    return w;
  }

  private jacket(): THREE.Group {
    return jacketMesh(this.jgeo!, this.steel!, this.nodeMat!);
  }

  private lights(g: THREE.Group, sun: THREE.Vector3): void {
    const d = new THREE.DirectionalLight(0xfff1dc, 2.7);
    d.position.copy(sun).multiplyScalar(400);
    g.add(d, d.target);
    g.add(new THREE.HemisphereLight(0xcfe2ff, 0x6a5e4c, 1.05));
  }

  private buildLoad(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'load';
    const sun = new THREE.Vector3(0.45, 0.62, 0.55).normalize();
    g.add(backdrop('day', { radius: 2600, rotate: 0.6 }));
    this.lights(g, sun);
    this.seaLoad = new Sea({ sun, horizon: 0xc7d6e2, sky: 0xa9c8e2 });
    g.add(this.seaLoad.mesh);

    // 부두(콘크리트 안벽 + 마당)
    const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a59c, roughness: 0.92 });
    const quay = new THREE.Mesh(new THREE.BoxGeometry(420, 16, 240), concrete);
    quay.position.set(0, 3 - 8, -20 - 120);
    g.add(quay);
    const misc: THREE.BufferGeometry[] = [];
    for (let x = -190; x <= 190; x += 14) {
      const f = new THREE.CylinderGeometry(0.9, 0.9, 4.2, 12);
      f.translate(x, 0.9, -19.2);
      misc.push(f);
    }
    g.add(new THREE.Mesh(merge(misc), new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9 })));
    const iron: THREE.BufferGeometry[] = [];
    const bollards: THREE.Vector3[] = [];
    for (let x = -105; x <= 105; x += 35) {
      const b = new THREE.CylinderGeometry(0.5, 0.65, 1.1, 12);
      b.translate(x, 3.55, -22.5);
      iron.push(b);
      const cap = new THREE.CylinderGeometry(0.8, 0.8, 0.25, 12);
      cap.translate(x, 4.15, -22.5);
      iron.push(cap);
      bollards.push(new THREE.Vector3(x, 4, -22.5));
    }
    g.add(new THREE.Mesh(merge(iron), new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.5, metalness: 0.6 })));
    const line = new THREE.Mesh(new THREE.BoxGeometry(410, 0.06, 0.45), new THREE.MeshStandardMaterial({ color: 0xe6c02a, roughness: 0.6 }));
    line.position.set(0, 3.035, -24.5);
    g.add(line);
    // 마당: 만들고 있는 다른 재킷(받침 위에 누움)과 강관 더미
    const other = this.jacket();
    poseJacket(other, new THREE.Vector3(-70, 3 + 10.5, -88), 0);
    g.add(other);
    const sup: THREE.BufferGeometry[] = [];
    for (const x of [-102, -92, -82, -74]) {
      const b = new THREE.BoxGeometry(2, 1.5, 24);
      b.translate(x, 3.75, -88);
      sup.push(b);
    }
    for (let i = 0; i < 9; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2;
      const k = i < 4 ? i : i < 7 ? i - 4 : i - 7;
      const p = new THREE.CylinderGeometry(0.75, 0.75, 30, 16, 1, false);
      p.rotateZ(Math.PI / 2);
      p.translate(70, 3.75 + row * 1.35, -80 + k * 1.55 + row * 0.78);
      sup.push(p);
    }
    g.add(new THREE.Mesh(merge(sup), new THREE.MeshStandardMaterial({ color: 0x8c7f6c, roughness: 0.7, metalness: 0.3 })));

    // 크레인
    this.crane = crawlerCrane(84);
    this.crane.group.position.set(-6, 3, -46);
    g.add(this.crane.group);

    // 바지선 두 척(기울기 축 = 가운데 흘수선)
    const bp = bargePair();
    this.deckY = bp.deckY;
    this.bargeRoot = new THREE.Group();
    this.bargeTilt = new THREE.Group();
    this.bargeRoot.add(this.bargeTilt);
    this.bargeTilt.add(bp.group);
    g.add(this.bargeRoot);
    // 재킷(누움)
    this.jLoad = new THREE.Group();
    const jl = this.jacket();
    jl.name = 'jacket';
    this.jLoad.add(jl);
    this.bargeTilt.add(this.jLoad);
    // 걸이 줄 4개
    const lineMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, metalness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5, 1, true), lineMat);
      this.slings.push(s);
      g.add(s);
    }
    // 계류 줄(바지선 ↔ 부두 계선주)
    const moorPts: [number, number][] = [
      [-44, -70],
      [-20, -35],
      [20, 35],
      [44, 70]
    ];
    for (const [bx, qx] of moorPts) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 5, 1, true), lineMat);
      g.add(m);
      this.moor.push({ m, a: new THREE.Vector3(bx, this.deckY + 0.2, -BARGE.beam / 2 + 0.6), b: new THREE.Vector3(qx, 4.1, -22.5) });
    }
    // 묶는 사슬(묶기 뒤에 보임)
    this.lashes = new THREE.Group();
    const chain = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.4, metalness: 0.8 });
    const lg: THREE.BufferGeometry[] = [];
    for (const sx of [-14, -4, 6, 16])
      for (const sz of [-1, 1]) lg.push(tube(new THREE.Vector3(sx, 7, sz * 6), new THREE.Vector3(sx + 3, 0, sz * 12.5), 0.12, 5));
    this.lashes.add(new THREE.Mesh(merge(lg), chain));
    this.lashes.visible = false;
    this.jLoad.add(this.lashes);

    // 무게·부력 화살표, 가운데 표시
    this.arrowW = arrow(0xff5a4a, 14);
    this.arrowW.rotation.z = Math.PI;
    this.arrowB = arrow(0x4aa8ff, 14);
    this.bargeTilt.add(this.arrowW, this.arrowB);
    this.target = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.4, 48),
      new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide })
    );
    this.target.rotation.x = -Math.PI / 2;
    this.target.position.set(0, this.deckY + 0.15, 0);
    this.target.renderOrder = 9;
    this.bargeTilt.add(this.target);

    // 기다리는 예인선
    const tug = tugModel();
    this.tugLoad = tug.group;
    this.tugLoad.position.set(bp.len / 2 + 90, -3.2, 0);
    g.add(this.tugLoad);
    this.towLoad = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 5, 1, true), lineMat);
    g.add(this.towLoad);
    return g;
  }

  private towModel(): THREE.Group {
    // 지구본 위 표시: 예인선 + 줄 + 바지선(재킷 실음). 실물 m 로 만들고 크게 줄인다
    const g = new THREE.Group();
    const tug = tugModel();
    tug.group.position.set(110, -3.2, 0);
    const bp = bargePair();
    const j = this.jacket();
    poseJacket(j, new THREE.Vector3(18, bp.deckY + 9.3, 0), 0);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    stretch(line, new THREE.Vector3(48, 2, 0), new THREE.Vector3(110 - 11.6, 1.4, 0));
    g.add(tug.group, bp.group, j, line);
    g.position.x = -40;
    const s = new THREE.Group();
    s.add(g);
    s.scale.setScalar(0.0085);
    return s;
  }

  private buildSail(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'sail';
    g.add(backdrop('space', { radius: 900 }));
    this.globe = buildGlobe(this.towModel(), 10);
    g.add(this.globe.group);
    return g;
  }

  private buildRaise(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'raise';
    const sun = new THREE.Vector3(-0.35, 0.7, 0.6).normalize();
    g.add(desertBackdrop(2600, 2.2));
    this.lights(g, sun);
    this.seaRaise = new Sea({ sun, cutZ: 0, horizon: 0xd9d5c8, sky: 0xb4cce0, shallow: 0x1f7d86, deep: 0x0c4458 });
    this.seaRaise.mat.side = THREE.DoubleSide;
    g.add(this.seaRaise.mesh);
    const u = this.seaRaise.mat.uniforms;
    g.add(waterCut(6000, 30, 0, u.uAmp as { value: number }, u.uTime as { value: number }));
    // 바다 밑바닥(모래) + 땅 단면
    const sand = sandTexture();
    sand.repeat.set(160, 40);
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(6000, 1500), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, -30, -750);
    g.add(bed);
    const soil = soilTexture();
    soil.repeat.set(60, 1);
    // 땅 단면: 반투명(속에 박힌 말뚝이 비쳐 보이게) + 뒤에 어두운 땅 판
    const soilFace = new THREE.Mesh(new THREE.PlaneGeometry(6000, 34), new THREE.MeshStandardMaterial({ map: soil, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }));
    soilFace.position.set(0, -47, 0);
    soilFace.renderOrder = 4;
    g.add(soilFace);
    const deepSoil = new THREE.Mesh(new THREE.PlaneGeometry(6000, 300), new THREE.MeshStandardMaterial({ color: 0x4e4134, roughness: 1 }));
    deepSoil.position.set(0, -214, 0.01);
    g.add(deepSoil);
    const soilBack = new THREE.Mesh(new THREE.PlaneGeometry(6000, 40), new THREE.MeshStandardMaterial({ color: 0x5c4b39, roughness: 1 }));
    soilBack.position.set(0, -50, -46);
    g.add(soilBack);
    const soilBot = new THREE.Mesh(new THREE.PlaneGeometry(6000, 46), new THREE.MeshStandardMaterial({ color: 0x3f342a, roughness: 1 }));
    soilBot.rotation.x = -Math.PI / 2;
    soilBot.position.set(0, -64, -23);
    g.add(soilBot);
    // 물속 먼 곳 가림막(바다 밑 수평선이 하늘로 뚫려 보이지 않게)
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(6000, 31), new THREE.MeshBasicMaterial({ color: 0x0a3346, fog: false }));
    curtain.position.set(0, -15, -330);
    g.add(curtain);
    // 먼 바닷가(사막 해안선)
    const shore = new THREE.Mesh(new THREE.BoxGeometry(5000, 6, 400), new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 1 }));
    shore.position.set(0, -1.5, -1250);
    g.add(shore);

    // 해상 크레인(뒤쪽, 붐이 +z 로)
    this.fc = floatingCrane();
    this.fcRoot = new THREE.Group();
    this.fcRoot.add(this.fc.group);
    this.fcRoot.position.set(0, 0, -100);
    this.fcRoot.rotation.y = -Math.PI / 2;
    this.fc.boom.rotation.order = 'YZX';
    g.add(this.fcRoot);
    // 바지선 + 예인선(도착)
    const bp = bargePair();
    this.rBarge = new THREE.Group();
    this.rBarge.add(bp.group);
    this.rBarge.position.set(300, 0, -42);
    g.add(this.rBarge);
    const tug = tugModel();
    this.rTug = new THREE.Group();
    this.rTug.add(tug.group);
    this.rTug.rotation.y = Math.PI;
    g.add(this.rTug);
    this.rTow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 5, 1, true), new THREE.MeshStandardMaterial({ color: 0x15161a }));
    g.add(this.rTow);
    // 재킷
    this.jRaise = new THREE.Group();
    this.jRaise.add(this.jacket());
    g.add(this.jRaise);
    // 말뚝(다리 축을 따라)
    const pileMat = new THREE.MeshStandardMaterial({ color: 0xb4bac2, roughness: 0.4, metalness: 0.5, emissive: 0x30343a });
    for (let i = 0; i < 4; i++) {
      const { dir } = legAxis(i);
      const len = 57.8 / dir.y;
      const geo = new THREE.CylinderGeometry(0.55, 0.55, len, 12);
      geo.translate(0, len / 2, 0);
      const m = new THREE.Mesh(geo, pileMat);
      m.quaternion.setFromUnitVectors(Y, dir);
      m.visible = false;
      this.piles.push(m);
      this.jRaise.add(m);
    }
    this.hammer = hammerModel();
    this.hammer.visible = false;
    this.jRaise.add(this.hammer);
    // 바닥판(이 재킷 위) + 줄지어 설 다른 재킷들
    const slabGeo = deckSlabGeo(28, 24, 2);
    const slabMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.mainSlab = new THREE.Mesh(slabGeo, slabMat);
    this.mainSlab.visible = false;
    g.add(this.mainSlab);
    const pileGeoAll = merge([0, 1, 2, 3].map((i) => {
      const { base, dir } = legAxis(i);
      const lo = base.clone().addScaledVector(dir, -20 / dir.y);
      const hi = base.clone().addScaledVector(dir, 37.8 / dir.y);
      return tube(lo, hi, 0.55, 10, true);
    }));
    for (const x of [-56, -28, 28, 56]) {
      const j = this.jacket();
      j.add(new THREE.Mesh(pileGeoAll, pileMat));
      j.visible = false;
      g.add(j);
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.visible = false;
      g.add(slab);
      this.extra.push({ j, slab, x });
    }
    this.splash = new Particles({ kind: 'smoke', count: 260, rate: 0, life: [0.8, 2.0], size: [3, 12], velocity: [0, 9, 0], spread: 7, gravity: -9, drag: 0.6, radius: 9, opacity: 0.8, color: 0xf2f6f8 });
    this.splash.emitting = false;
    g.add(this.splash);
    return g;
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    const w = this.world;
    w.visible = false;
    x.isolate(w);
    w.visible = true;
    const k = this.kit;
    const cam = k.camera;
    this.saved = {
      bg: k.scene.background,
      fog: k.scene.fog,
      env: k.scene.environment,
      exposure: k.renderer.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      floors: k.floors.map((f) => f.strength)
    };
    for (const f of k.floors) f.strength = 0;
    k.scene.environment = null;
    cam.near = 0.3;
    cam.far = 9000;
    cam.updateProjectionMatrix();
    this.hud = new JubailHud(x.layer);
    this.hud.onRing = () => this.strike();
    window.addEventListener('keydown', this.onKey, true);
    const cv = k.renderer.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.demo = false;
    this.startLoad();
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.renderer.toneMappingExposure = sv.exposure;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    window.removeEventListener('keydown', this.onKey, true);
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.hud?.dispose();
    this.hud = null;
    delete (window as unknown as { __jubail?: unknown }).__jubail;
    if (this.world) this.world.visible = false;
    this.x = null;
  }

  dispose(): void {
    // 모든 자원은 kit.root 아래(world) — 키트가 버린다
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && this.phase === 'raise' && this.raiseSub === 'piles') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) this.strike();
    }
  };
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -1.2, 1.2);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.25, 0.6);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.5, 1.8);
  };

  // ───────── 단계 전환 ─────────

  private scenes(p: Phase): void {
    this.phase = p;
    this.sLoad.visible = p === 'load';
    this.sSail.visible = p === 'sail';
    this.sRaise.visible = p === 'raise';
    const sc = this.kit.scene;
    if (p === 'sail') {
      sc.background = new THREE.Color(0x02040a);
      sc.fog = null;
      this.kit.renderer.toneMappingExposure = 1.0;
    } else {
      const c = p === 'load' ? 0xc7d6e2 : 0xd9d5c8;
      sc.background = new THREE.Color(c);
      sc.fog = new THREE.Fog(c, 600, 2600);
      this.kit.renderer.toneMappingExposure = 1.0;
    }
    this.hud?.setStep(p === 'load' ? 0 : p === 'sail' ? 1 : 2);
    this.hud?.showGauges(p === 'load');
    this.hud?.showDist(p === 'sail');
    this.hud?.showRing(false);
    this.hud?.showSummary(false);
    this.yawOff = 0;
    this.pitchOff = 0;
    this.zoom = 1;
    this.camInit = false;
  }

  private panelHead(title: string, kicker: string, intro: string[]): void {
    const p = this.x!.panel;
    p.clear();
    p.title(title, kicker);
    p.text(intro);
    const b = p.button(this.demo ? T.demoStop : T.demo, () => this.setDemo(!this.demo));
    b.classList.add('jb-demo-btn');
  }

  private setDemo(on: boolean): void {
    this.demo = on;
    this.demoT = 0;
    this.hud?.demo(on);
    this.x?.panel.body.querySelectorAll<HTMLButtonElement>('.jb-demo-btn').forEach((b) => (b.textContent = on ? T.demoStop : T.demo));
  }

  // ── 1 싣기

  private startLoad(): void {
    this.scenes('load');
    this.fore = 16;
    this.side = 4;
    this.jPos.set(16, 0, 4);
    this.hangK = 1;
    this.loadOn = 0;
    this.roll = this.pitch = this.rollV = this.pitchV = 0;
    this.lashes.visible = false;
    this.loadSub = 'hang';
    this.loadPanel();
  }

  private loadPanel(): void {
    const L = T.load;
    this.panelHead(L.title, L.kicker, L.intro);
    const p = this.x!.panel;
    p.text(L.why);
    if (this.loadSub === 'lashed') {
      p.button(L.go, () => this.startSail(), true);
      return;
    }
    this.sliders.fore = p.slider({ label: L.fore, min: -24, max: 24, step: 1, value: this.fore, format: (v) => `${v > 0 ? '+' : ''}${v} m`, ends: L.foreEnds, onInput: (v) => this.setFore(v) });
    this.sliders.side = p.slider({ label: L.side, min: -6, max: 6, step: 0.5, value: this.side, format: (v) => `${v > 0 ? '+' : ''}${v} m`, ends: L.sideEnds, onInput: (v) => this.setSide(v) });
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    p.body.appendChild(row);
    const mk = (label: string, fn: () => void, primary: boolean, cls: string): void => {
      const b = p.button(label, fn, primary);
      b.classList.add(cls);
      row.appendChild(b);
    };
    mk(L.drop, () => this.drop(), true, 'jb-drop');
    mk(L.lift, () => this.lift(), false, 'jb-lift');
    mk(L.lash, () => this.lash(), true, 'jb-lash');
    this.refreshLoadButtons();
  }

  private refreshLoadButtons(): void {
    const b = this.x?.panel.body;
    if (!b) return;
    const q = (c: string): HTMLButtonElement | null => b.querySelector(`.${c}`);
    const ok = this.loadSub === 'placed' && this.tiltOk();
    const d = q('jb-drop');
    const l = q('jb-lift');
    const s = q('jb-lash');
    if (d) d.style.display = this.loadSub === 'hang' || this.loadSub === 'lowering' || this.loadSub === 'lifting' ? '' : 'none';
    if (d) d.disabled = this.loadSub !== 'hang';
    if (l) l.style.display = this.loadSub === 'placed' ? '' : 'none';
    if (s) s.style.display = this.loadSub === 'placed' ? '' : 'none';
    if (s) s.disabled = !ok;
  }

  private rollT(): number {
    return K_ROLL * this.side * this.loadOn;
  }
  private pitchT(): number {
    return K_PITCH * this.fore * this.loadOn;
  }
  private tiltOk(): boolean {
    return Math.abs(K_ROLL * this.side) <= TILT_OK && Math.abs(K_PITCH * this.fore) <= TILT_OK;
  }

  private setFore(v: number): void {
    this.fore = v;
    this.sliders.fore?.set(v);
    if (this.loadSub === 'placed') this.lift();
  }
  private setSide(v: number): void {
    this.side = v;
    this.sliders.side?.set(v);
    if (this.loadSub === 'placed') this.lift();
  }
  private drop(): void {
    if (this.loadSub !== 'hang') return;
    this.loadSub = 'lowering';
    sfx('whoosh', 0.5);
    this.refreshLoadButtons();
  }
  private lift(): void {
    if (this.loadSub !== 'placed') return;
    this.loadSub = 'lifting';
    this.refreshLoadButtons();
  }
  private lash(): void {
    if (this.loadSub !== 'placed' || !this.tiltOk()) return;
    this.loadSub = 'lashed';
    this.lashes.visible = true;
    sfx('ok');
    this.loadPanel();
  }

  private updateLoad(dt: number, t: number): void {
    const hud = this.hud!;
    // 재킷 자리(부드럽게 따라감)
    const kf = 1 - Math.exp(-dt * 3);
    if (this.loadSub === 'hang' || this.loadSub === 'lifting') {
      this.jPos.x += (this.fore - this.jPos.x) * kf;
      this.jPos.z += (this.side - this.jPos.z) * kf;
    }
    if (this.loadSub === 'lowering') {
      this.hangK = Math.max(0, this.hangK - dt / 2.2);
      this.loadOn = 0;
      if (this.hangK <= 0) {
        this.loadSub = 'placed';
        this.loadOn = 1;
        sfx(this.tiltOk() ? 'ok' : 'wrong', 0.7);
        this.refreshLoadButtons();
      }
    } else if (this.loadSub === 'lifting') {
      this.loadOn = 0;
      this.hangK = Math.min(1, this.hangK + dt / 1.4);
      if (this.hangK >= 1) {
        this.loadSub = 'hang';
        this.refreshLoadButtons();
      }
    }
    const hangH = 14 * ease(this.hangK);
    // 바지선 기울기(감쇠 용수철)
    const step = (cur: number, vel: number, target: number): [number, number] => {
      const a = (target - cur) * 9 - vel * 3.6;
      vel += a * dt;
      cur += vel * dt;
      return [cur, vel];
    };
    [this.roll, this.rollV] = step(this.roll, this.rollV, this.rollT());
    [this.pitch, this.pitchV] = step(this.pitch, this.pitchV, this.pitchT());
    const wv = waveH(0, 0, t) * 0.35;
    const wr = Math.sin(t * 0.7) * 0.12;
    this.bargeRoot.position.y = wv - this.loadOn * 0.35;
    // 좌우 기울기: +z(바다 쪽)로 치우치면 그쪽이 내려감 → x 축으로 +회전, 앞뒤: +x(앞)가 내려감 → z 축으로 −회전
    this.bargeTilt.rotation.x = THREE.MathUtils.degToRad(this.roll * VIS + wr);
    this.bargeTilt.rotation.z = -THREE.MathUtils.degToRad(this.pitch * VIS);
    poseJacket(this.jLoad, new THREE.Vector3(this.jPos.x + 18, this.deckY + 9.3 + hangH, this.jPos.z), 0);
    // 크레인과 걸이 줄
    this.bargeTilt.updateMatrixWorld(true);
    // 누운 재킷의 윗면 네 점(재킷 지역 좌표의 −x 쪽이 위를 본다)
    const local = [legPoint(0, 4), legPoint(3, 4), legPoint(0, 32), legPoint(3, 32)];
    const wpts = local.map((p) => this.jLoad.localToWorld(p.clone()));
    const c = new THREE.Vector3();
    wpts.forEach((p) => c.add(p));
    c.multiplyScalar(0.25);
    const hook = c.clone().add(new THREE.Vector3(0, 13, 0));
    this.crane.aim(hook);
    const hookBottom = hook.clone().add(new THREE.Vector3(0, -0.6, 0));
    wpts.forEach((p, i) => stretch(this.slings[i]!, hookBottom, p));
    for (const m of this.moor) {
      const a = this.bargeTilt.localToWorld(m.a.clone());
      stretch(m.m, a, m.b);
    }
    // 예인선 흔들림, 줄
    this.tugLoad.position.y = -3.2 + waveH(this.tugLoad.position.x, 0, t) * 0.8;
    this.tugLoad.rotation.x = Math.sin(t * 0.9) * 0.02;
    const bow = this.bargeTilt.localToWorld(new THREE.Vector3(BARGE.bigLen + BARGE.gap + BARGE.smallLen - 49, this.deckY, 0));
    const tp = this.tugLoad.localToWorld(new THREE.Vector3(-11.6, 5.8, 0));
    stretch(this.towLoad, bow, tp);
    // 화살표(무게 = 재킷 자리, 부력 = 바지선 가운데)
    const ax = this.jPos.x;
    const az = this.jPos.z;
    this.arrowW.position.set(ax, this.deckY + 9.3 * 2 + hangH + 16, az);
    this.arrowB.position.set(0, this.deckY + 1, 0);
    this.arrowW.visible = this.loadSub !== 'lashed';
    this.arrowB.visible = this.loadSub !== 'lashed';
    this.target.visible = this.loadSub !== 'lashed';
    (this.target.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(t * 3);
    this.seaLoad.update(t);

    // 눈금·안내
    hud.setGauges(this.roll, this.pitch, TILT_OK, TILT_RANGE);
    const L = T.load;
    if (this.loadSub === 'hang' || this.loadSub === 'lowering' || this.loadSub === 'lifting') hud.cue(L.hang);
    else if (this.loadSub === 'lashed') hud.cue(L.lashed, 'ok');
    else {
      const m = Math.max(Math.abs(K_ROLL * this.side), Math.abs(K_PITCH * this.fore));
      if (m <= TILT_OK) hud.cue(L.ok, 'ok');
      else if (m <= TILT_BAD) hud.cue(L.warn, 'warn');
      else hud.cue(L.bad, 'bad');
    }
    // 카메라: 바다 쪽에서 부두를 비스듬히
    this.cam.focus.set(this.jPos.x * 0.3 - 4, 12, -10);
    this.cam.yaw = 0.42;
    this.cam.pitch = 0.3;
    this.cam.dist = 195;
  }

  // ── 2 항해

  private startSail(): void {
    this.scenes('sail');
    this.sailSub = 'ready';
    this.sailK = 0;
    this.sailSpeed = 1;
    this.trip = 0;
    this.globe.setProgress(0);
    for (const s of this.globe.seaAt) (s.sprite.material as THREE.SpriteMaterial).opacity = 0;
    this.sailPanel();
    sfx('whoosh');
  }

  private sailPanel(): void {
    const S = T.sail;
    this.panelHead(S.title, S.kicker, S.intro);
    const p = this.x!.panel;
    p.text(S.tripNote);
    if (this.sailSub === 'ready') p.button(S.start, () => this.sailGo(), true).classList.add('jb-sail');
    else if (this.sailSub === 'sailing') p.button(S.fast, () => (this.sailSpeed = 3.5), false).classList.add('jb-fast');
    else if (this.sailSub === 'arrived') p.button(S.all, () => this.allTrips(), true).classList.add('jb-all');
    else if (this.sailSub === 'done') {
      p.text(S.done);
      p.button(S.next, () => this.startRaise(), true).classList.add('jb-next');
    }
  }

  private sailGo(): void {
    if (this.sailSub !== 'ready') return;
    this.sailSub = 'sailing';
    this.trip = 1;
    this.sailPanel();
  }
  private allTrips(): void {
    if (this.sailSub !== 'arrived') return;
    this.sailSub = 'trips';
    this.tripT = 0;
    this.sailPanel();
  }

  private updateSail(dt: number, t: number): void {
    const hud = this.hud!;
    const g = this.globe;
    const S = T.sail;
    if (this.sailSub === 'sailing') {
      this.sailK = Math.min(1, this.sailK + (dt / 26) * this.sailSpeed);
      if (this.sailK >= 1) {
        this.sailSub = 'arrived';
        sfx('ok');
        this.sailPanel();
      }
    } else if (this.sailSub === 'trips') {
      // 나머지 18항차: 짧게 다시 그리며 항차 수를 채운다
      this.tripT += dt;
      const per = 0.42;
      const n = Math.min(19, 1 + Math.floor(this.tripT / per) + 1);
      const f = (this.tripT % per) / per;
      if (n !== this.trip) {
        this.trip = n;
        sfx('blip', 0.35);
      }
      this.sailK = this.trip >= 19 && this.tripT > per * 18.5 ? 1 : f;
      if (this.tripT > per * 18.5 + 0.6) {
        this.trip = 19;
        this.sailK = 1;
        this.sailSub = 'done';
        sfx('badge', 0.6);
        this.sailPanel();
      }
    }
    g.setProgress(this.sailK);
    const pos = new THREE.Vector3();
    const up = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    g.at(this.sailK, pos, up, fwd);
    const side = new THREE.Vector3().crossVectors(fwd, up).normalize();
    // 배 모형: +x 앞, +y 위
    g.marker.position.copy(pos);
    const m = new THREE.Matrix4().makeBasis(fwd, up, new THREE.Vector3().crossVectors(fwd, up));
    g.marker.quaternion.setFromRotationMatrix(m);
    g.marker.position.addScaledVector(up, 0.02 + Math.sin(t * 2.2) * 0.008);
    g.pulse.position.copy(pos).addScaledVector(up, 0.05);
    (g.pulse.material as THREE.SpriteMaterial).opacity = 0.35 + 0.3 * Math.sin(t * 4);
    for (const s of g.seaAt) {
      const mat = s.sprite.material as THREE.SpriteMaterial;
      const want = this.sailK >= s.k - 0.04 || this.sailSub === 'done' || this.sailSub === 'trips' ? 1 : 0;
      mat.opacity += (want - mat.opacity) * (1 - Math.exp(-dt * 4));
    }
    g.update(dt, t);
    const km = this.sailK * 12000;
    const text = this.sailSub === 'ready' ? '0 km' : this.sailK >= 1 ? S.distEnd : `${(Math.round(km / 100) * 100).toLocaleString('ko-KR')} km`;
    hud.setDist(this.sailK, text, this.trip);
    // 지금 지나는 바다
    let sea = '';
    for (const s of g.seaAt) if (this.sailK >= s.k - 0.04) sea = S.places[s.key as keyof typeof S.places];
    if (this.sailSub === 'ready') hud.cue(`${S.places.ulsan} → ${S.places.jubail}`);
    else if (this.sailSub === 'sailing') hud.cue(sea ? `${S.tug} · ${sea}` : S.tug);
    else if (this.sailSub === 'arrived') hud.cue(`${S.places.jubail} — ${S.distEnd}`, 'ok');
    else if (this.sailSub === 'trips') hud.cue(`${S.trip} ${this.trip} / 19`);
    else hud.cue(S.done, 'ok');
    // 카메라: 배 위 비스듬히(준비·끝에서는 멀리서 전체 항로)
    const wide = this.sailSub === 'ready' || this.sailSub === 'trips' || this.sailSub === 'done';
    if (wide) {
      const mid = new THREE.Vector3();
      g.at(0.55, mid, new THREE.Vector3(), new THREE.Vector3());
      const n = mid.clone().normalize();
      // 왼쪽 위 계기판·오른쪽 조작 칸을 비켜 지구를 오른쪽 아래로: 보는 점을 서쪽·위로 옮긴다
      const east = new THREE.Vector3().crossVectors(Y, n).normalize();
      this.cam.focus.copy(n).multiplyScalar(2.5).addScaledVector(east, -3.2).addScaledVector(Y, 2.2);
      this.sailCam(n.clone().multiplyScalar(29 * this.zoom).add(new THREE.Vector3(0, 3, 0)), this.cam.focus, dt);
    } else {
      const eye = pos
        .clone()
        .addScaledVector(up, 5.2 * this.zoom)
        .addScaledVector(fwd, -3.6 * this.zoom)
        .addScaledVector(side, 1.6 * this.zoom);
      const look = pos.clone().addScaledVector(fwd, 1.2).addScaledVector(up, -0.4);
      this.sailCam(eye, look, dt);
    }
  }

  private sailCam(eye: THREE.Vector3, look: THREE.Vector3, dt: number): void {
    // 끌어 돌리기: 지구 가운데 둘레로 눈 위치를 돌린다
    const e = eye.clone().applyAxisAngle(Y, this.yawOff * 0.6);
    e.applyAxisAngle(new THREE.Vector3().crossVectors(Y, e).normalize(), -this.pitchOff * 0.5);
    if (!this.camInit) {
      this.camPos.copy(e);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(e, 1 - Math.exp(-dt * 2.2));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 3));
    }
    const cam = this.kit.camera;
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ── 3 세우기

  private startRaise(): void {
    this.scenes('raise');
    this.raiseSub = 'arrive';
    this.rT = 0;
    this.bargeX = 300;
    this.th = 0;
    this.pileK = [0, 0, 0, 0];
    this.pileStab = [0, 0, 0, 0];
    this.pileShow = [0, 0, 0, 0];
    this.pileIdx = 0;
    this.piles.forEach((p) => (p.visible = false));
    this.hammer.visible = false;
    this.mainSlab.visible = false;
    this.extra.forEach((e) => {
      e.j.visible = false;
      e.slab.visible = false;
    });
    this.raisePanel();
  }

  private raisePanel(): void {
    const R = T.raise;
    this.panelHead(R.title, R.kicker, R.intro);
    const p = this.x!.panel;
    const btn = (label: string, fn: () => void, cls: string, enabled = true): void => {
      const b = p.button(label, fn, true);
      b.classList.add(cls);
      b.disabled = !enabled;
    };
    switch (this.raiseSub) {
      case 'arrive':
      case 'ready':
        btn(R.lift, () => this.raiseAct('lifting'), 'jb-r-lift', this.raiseSub === 'ready');
        break;
      case 'lifting':
      case 'lifted':
        btn(R.upend, () => this.raiseAct('upending'), 'jb-r-upend', this.raiseSub === 'lifted');
        break;
      case 'upending':
      case 'upended':
        btn(R.lower, () => this.raiseAct('lowering'), 'jb-r-lower', this.raiseSub === 'upended');
        break;
      case 'lowering':
      case 'stab':
      case 'piles':
        p.text(R.pileWhy);
        p.text(R.pileHint);
        btn(R.pile, () => this.strike(), 'jb-r-pile', this.raiseSub === 'piles');
        break;
      case 'pilesDone':
      case 'decking':
        p.text(R.deckWhy);
        btn(R.deck, () => this.raiseAct('decking'), 'jb-r-deck', this.raiseSub === 'pilesDone');
        break;
      case 'done':
        p.text(R.done);
        btn(R.again, () => this.startLoad(), 'jb-r-again');
        break;
    }
  }

  private raiseAct(next: RaiseSub): void {
    const ok: Record<string, RaiseSub> = { lifting: 'ready', upending: 'lifted', lowering: 'upended', decking: 'pilesDone' };
    if (ok[next] !== this.raiseSub) return;
    this.raiseSub = next;
    this.rT = 0;
    sfx('whoosh', 0.5);
    this.raisePanel();
  }

  /** 말뚝 한 번 치기(리듬 판정) */
  private strike(): void {
    if (this.phase !== 'raise' || this.raiseSub !== 'piles' || this.ram > 0.05) return;
    if (this.pileStab[this.pileIdx]! < 1) return;
    const m = this.ringR();
    const d = Math.abs(m - 34);
    const good = d < 8;
    const soso = d < 16;
    const add = good ? 0.25 : soso ? 0.13 : 0.06;
    this.pileK[this.pileIdx] = Math.min(1, this.pileK[this.pileIdx]! + add);
    this.ram = 1;
    this.hud?.popMsg(good ? T.raise.good : T.raise.soso, good);
    sfx(good ? 'ok' : 'blip', good ? 0.6 : 0.5);
    sfx('door', 0.35);
    if (this.pileK[this.pileIdx]! >= 1) {
      this.pileIdx++;
      if (this.pileIdx >= 4) {
        this.raiseSub = 'pilesDone';
        this.hammer.visible = false;
        this.hud?.showRing(false);
        sfx('badge', 0.6);
        this.raisePanel();
      }
    }
  }

  private ringR(): number {
    const per = 1.25;
    const f = (this.ringT % per) / per;
    return 66 - f * 56;
  }

  private updateRaise(dt: number, t: number): void {
    const hud = this.hud!;
    const R = T.raise;
    this.rT += dt;
    this.seaRaise.update(t);
    // 도착: 바지선을 끌고 온다
    if (this.raiseSub === 'arrive') {
      const k = ease(Math.min(1, this.rT / 6));
      this.bargeX = 300 - 260 * k;
      if (this.rT >= 6) {
        this.raiseSub = 'ready';
        this.raisePanel();
      }
    }
    const bz = -42;
    const by = waveH(this.bargeX, bz, t) * 0.35;
    this.rBarge.position.set(this.bargeX, by, bz);
    this.rBarge.rotation.x = Math.sin(t * 0.8) * 0.006;
    this.rTug.position.set(this.bargeX - 48 - 70, -3.2 + waveH(this.bargeX - 118, bz, t) * 0.8, bz);
    const bow = new THREE.Vector3(this.bargeX - 48, 2.2 + by, bz);
    const tp = this.rTug.localToWorld(new THREE.Vector3(-11.6, 5.8, 0));
    stretch(this.rTow, bow, tp);

    // 재킷 자세
    const deck = BARGE.depth - BARGE.draft + 0.9;
    const lyTop = new THREE.Vector3(this.bargeX + 18, by + deck + 9.3, bz);
    const liftTop = new THREE.Vector3(58, 36, bz);
    const endTop = new THREE.Vector3(0, 46, -16);
    const seatTop = new THREE.Vector3(0, -30 + JK.h, -16);
    const sub = this.raiseSub;
    if (sub === 'arrive' || sub === 'ready') {
      this.top.copy(lyTop);
      this.th = 0;
    } else if (sub === 'lifting' || sub === 'lifted') {
      const k = ease(Math.min(1, this.rT / 3));
      this.top.copy(lyTop).lerp(liftTop, sub === 'lifted' ? 1 : k);
      this.th = 0;
      if (sub === 'lifting' && this.rT >= 3) {
        this.raiseSub = 'lifted';
        this.raisePanel();
      }
    } else if (sub === 'upending' || sub === 'upended') {
      const k = sub === 'upended' ? 1 : ease(Math.min(1, this.rT / 5));
      this.top.copy(liftTop).lerp(endTop, k);
      this.top.y += Math.sin(k * Math.PI) * 6;
      this.th = (Math.PI / 2) * k;
      if (sub === 'upending' && this.rT >= 5) {
        this.raiseSub = 'upended';
        this.raisePanel();
      }
    } else if (sub === 'lowering') {
      const k = ease(Math.min(1, this.rT / 6));
      const prevY = this.top.y;
      this.top.copy(endTop).lerp(seatTop, k);
      this.th = Math.PI / 2;
      // 물에 닿을 때 물보라
      const baseY = this.top.y - JK.h;
      if (prevY - JK.h > 0.5 && baseY <= 0.5) {
        this.splash.position.set(0, 0.5, -16);
        this.splash.burst(140);
      }
      if (this.rT >= 6) {
        this.raiseSub = 'stab';
        this.rT = 0;
        this.raisePanel();
      }
    } else {
      this.top.copy(seatTop);
      this.th = Math.PI / 2;
    }
    poseJacket(this.jRaise, this.top, this.th);
    // 크레인: 붐 끝이 위 끝 위로
    this.aimFloating(this.top.clone().add(new THREE.Vector3(0, 0.5, 0)), sub !== 'stab' && sub !== 'piles' && sub !== 'pilesDone' && sub !== 'decking' && sub !== 'done');

    // 말뚝
    if (sub === 'stab' || sub === 'piles') {
      if (sub === 'stab') {
        this.pileStab[0] = 0;
        this.raiseSub = 'piles';
        this.raisePanel();
        hud.showRing(true);
      }
      const i = this.pileIdx;
      if (i < 4) {
        this.pileStab[i] = Math.min(1, this.pileStab[i]! + dt / 1.2);
        this.pileShow[i] = this.pileShow[i]! + (this.pileK[i]! - this.pileShow[i]!) * (1 - Math.exp(-dt * 10));
      }
      this.ringT += dt;
      const m = this.ringR();
      hud.setRing(m, `${R.pileCount} ${Math.min(4, i + 1)}/4`, Math.abs(m - 34) < 8);
    }
    for (let i = 0; i < 4; i++) {
      const p = this.piles[i]!;
      const show = sub === 'piles' || sub === 'pilesDone' || sub === 'decking' || sub === 'done';
      p.visible = show && (i < this.pileIdx || (i === this.pileIdx && sub === 'piles'));
      if (i < this.pileIdx) this.pileShow[i] = 1;
      const { base, dir } = legAxis(i);
      // 아래 끝 높이: 꽂기 전 40 → 꽂음 0 → 박힘 −20
      const stab = this.pileStab[i]!;
      const yb = 40 * (1 - ease(stab)) - 20 * this.pileShow[i]!;
      p.position.copy(base).addScaledVector(dir, yb / dir.y);
    }
    // 해머: 박는 말뚝 머리 위
    if (sub === 'piles' && this.pileIdx < 4) {
      const i = this.pileIdx;
      const p = this.piles[i]!;
      const { dir } = legAxis(i);
      this.hammer.visible = this.pileStab[i]! >= 1;
      this.ram = Math.max(0, this.ram - dt * 3.2);
      const bounce = Math.sin(this.ram * Math.PI) * 2.2;
      this.hammer.position.copy(p.position).addScaledVector(dir, 57.8 / dir.y + bounce);
      this.hammer.quaternion.setFromUnitVectors(Y, dir);
    }
    // 부두 만들기
    if (sub === 'decking' || sub === 'done') {
      const k = sub === 'done' ? 99 : this.rT;
      this.extra.forEach((e, n) => {
        const kj = ease(clamp((k - n * 0.7) / 1.6, 0, 1));
        e.j.visible = kj > 0;
        e.j.position.set(e.x, -30 + (1 - kj) * 50, -16);
        const ks = ease(clamp((k - 3.4 - n * 0.4) / 1.2, 0, 1));
        e.slab.visible = ks > 0;
        e.slab.position.set(e.x, 7.8 + (1 - ks) * 18, -16);
      });
      const km = ease(clamp((k - 3.2) / 1.2, 0, 1));
      this.mainSlab.visible = km > 0;
      this.mainSlab.position.set(0, 7.8 + (1 - km) * 18, -16);
      if (sub === 'decking' && this.rT > 6.4) {
        this.raiseSub = 'done';
        sfx('badge');
        hud.showSummary(true);
        this.raisePanel();
      }
    }
    this.splash.update(dt);

    // 안내
    const cue: Record<RaiseSub, string> = {
      arrive: `${T.sail.places.jubail} · ${R.sea}`,
      ready: R.lift,
      lifting: R.lift,
      lifted: R.upend,
      upending: R.upend,
      upended: R.lower,
      lowering: R.lower,
      stab: R.pile,
      piles: `${R.pile} — ${R.pileCount} ${Math.min(4, this.pileIdx + 1)} / 4`,
      pilesDone: R.deck,
      decking: R.deck,
      done: R.done
    };
    hud.cue(cue[this.raiseSub], this.raiseSub === 'done' ? 'ok' : '');

    // 카메라
    const c = this.cam;
    if (sub === 'arrive' || sub === 'ready' || sub === 'lifting' || sub === 'lifted') {
      c.focus.set(22, 10, -40);
      c.yaw = 0.3;
      c.pitch = 0.2;
      c.dist = 150;
    } else if (sub === 'upending' || sub === 'upended') {
      c.focus.set(14, 10, -26);
      c.yaw = 0.22;
      c.pitch = 0.14;
      c.dist = 170;
    } else if (sub === 'decking' || sub === 'done') {
      c.focus.set(0, -4, -20);
      c.yaw = 0.2;
      c.pitch = 0.14;
      c.dist = 185;
    } else {
      c.focus.set(0, -12, -16);
      c.yaw = 0.12;
      c.pitch = 0.12;
      c.dist = 105;
    }
  }

  private aimFloating(hook: THREE.Vector3, hooked: boolean): void {
    const fc = this.fc;
    this.fcRoot.updateMatrixWorld(true);
    const target = hooked ? hook : new THREE.Vector3(0, 42, -52);
    const local = fc.group.worldToLocal(target.clone());
    const d = local.clone().sub(fc.pivot);
    const yaw = Math.atan2(-d.z, d.x);
    const horiz = Math.hypot(d.x, d.z);
    const ang = Math.acos(clamp(horiz / fc.boomLen, 0.05, 0.98));
    fc.boom.rotation.set(0, yaw, ang);
    fc.boom.updateMatrixWorld(true);
    const tip = fc.boom.localToWorld(new THREE.Vector3(fc.boomLen, -1, 0));
    const tipL = fc.group.worldToLocal(tip.clone());
    stretch(fc.line, tipL, local);
  }

  // ───────── 매 프레임 ─────────

  update(dt: number, t: number): void {
    if (!this.x || !this.hud) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    if (this.demo) this.runDemo(dt);
    if (this.phase === 'load') this.updateLoad(dt, this.time);
    else if (this.phase === 'sail') this.updateSail(dt, this.time);
    else this.updateRaise(dt, this.time);
    this.hud.tick(dt);
    if (this.phase !== 'sail') this.orbitCam(dt);
    void t;
  }

  private orbitCam(dt: number): void {
    const c = this.cam;
    const yaw = c.yaw + this.yawOff;
    const pitch = clamp(c.pitch + this.pitchOff, -0.05, 1.2);
    const dist = c.dist * this.zoom;
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(c.focus.x + Math.sin(yaw) * cp * dist, c.focus.y + Math.sin(pitch) * dist, c.focus.z + Math.cos(yaw) * cp * dist);
    want.y = Math.max(want.y, 3);
    if (this.phase === 'raise') want.z = Math.max(want.z, 6);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(c.focus);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 2));
      this.camLook.lerp(c.focus, 1 - Math.exp(-dt * 3));
    }
    const cam = this.kit.camera;
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ───────── 시범 ─────────

  private runDemo(dt: number): void {
    this.demoT += dt;
    if (this.demoT < 1.1) return;
    if (this.phase === 'load') {
      if (this.loadSub === 'hang') {
        // 가운데로 조금씩
        const nf = Math.abs(this.fore) <= 1 ? 0 : this.fore - Math.sign(this.fore) * 2;
        const ns = Math.abs(this.side) <= 0.5 ? 0 : this.side - Math.sign(this.side) * 0.5;
        if (nf !== this.fore || ns !== this.side) {
          this.fore = nf;
          this.side = ns;
          this.sliders.fore?.set(nf);
          this.sliders.side?.set(ns);
          this.demoT = 0.9;
        } else {
          this.drop();
          this.demoT = 0;
        }
      } else if (this.loadSub === 'placed') {
        if (this.tiltOk()) this.lash();
        else {
          this.lift();
        }
        this.demoT = 0;
      } else if (this.loadSub === 'lashed') {
        this.startSail();
        this.demoT = 0;
      }
    } else if (this.phase === 'sail') {
      if (this.sailSub === 'ready') this.sailGo();
      else if (this.sailSub === 'sailing') this.sailSpeed = 3.5;
      else if (this.sailSub === 'arrived') this.allTrips();
      else if (this.sailSub === 'done') this.startRaise();
      this.demoT = 0;
    } else {
      const s = this.raiseSub;
      if (s === 'ready') this.raiseAct('lifting');
      else if (s === 'lifted') this.raiseAct('upending');
      else if (s === 'upended') this.raiseAct('lowering');
      else if (s === 'pilesDone') this.raiseAct('decking');
      else if (s === 'done') this.setDemo(false);
      if (s !== 'piles') this.demoT = 0;
      else {
        // 고리가 초록 원에 겹칠 때 친다
        if (Math.abs(this.ringR() - 34) < 3) this.strike();
        this.demoT = 1.1;
      }
    }
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    (window as unknown as { __jubail: unknown }).__jubail = {
      state: () => ({
        phase: this.phase,
        load: this.loadSub,
        sail: this.sailSub,
        raise: this.raiseSub,
        fore: this.fore,
        side: this.side,
        roll: +this.roll.toFixed(2),
        pitch: +this.pitch.toFixed(2),
        ok: this.tiltOk(),
        sailK: +this.sailK.toFixed(3),
        trip: this.trip,
        piles: this.pileK.slice(),
        pileIdx: this.pileIdx,
        demo: this.demo
      }),
      demo: (on: boolean) => this.setDemo(on),
      fore: (v: number) => this.setFore(v),
      side: (v: number) => this.setSide(v),
      drop: () => this.drop(),
      lift: () => this.lift(),
      lash: () => this.lash(),
      sail: () => this.startSail(),
      go: () => this.sailGo(),
      fast: () => (this.sailSpeed = 6),
      all: () => this.allTrips(),
      raise: () => this.startRaise(),
      act: (s: RaiseSub) => this.raiseAct(s),
      strike: () => this.strike(),
      perfect: () => {
        // 다음 판정이 「딱 맞음」이 되게 고리를 맞춘 뒤 친다
        const per = 1.25;
        this.ringT = Math.floor(this.ringT / per) * per + ((66 - 34) / 56) * per;
        this.strike();
      },
      load: () => this.startLoad()
    };
  }
}

/** 굵은 화살표(위쪽 +y 를 가리킴, 원점 = 화살표 끝 반대편 꼬리) */
function arrow(color: number, len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.92 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, len * 0.7, 14), mat);
  shaft.position.y = len * 0.35;
  const head = new THREE.Mesh(new THREE.ConeGeometry(1.8, len * 0.3, 18), mat);
  head.position.y = len * 0.85;
  shaft.renderOrder = head.renderOrder = 10;
  g.add(shaft, head);
  const glow = glowSprite(color, len * 0.5, 0.25);
  glow.position.y = len * 0.5;
  glow.renderOrder = 9;
  g.add(glow);
  return g;
}

