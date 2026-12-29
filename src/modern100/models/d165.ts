// 165 전자석 스위치 — 옆모습. 나이프 스위치를 닫으면 코일의 전자석이 쇠판을 끌어내려 접점을
// 붙이고 전구가 켜진다. 파란 점은 작은 전류, 주황 점은 큰 전류. 손을 떼면 되돌림 용수철이
// 쇠판을 올린다. 설계표 165.md · 식 k165.ts. 소리 없음(PRD 6절 — 165 는 소리를 넣지 않는 번호).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k165';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** 꺾은선 경로 위의 점 — pts [x, y, z], u 0~1 */
function pathPoint(pts: number[][], u: number): [number, number, number] {
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    total += Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!);
    segs.push(total);
  }
  const d = K.mod(u, 1) * total;
  for (let i = 0; i < segs.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const prev = i === 0 ? 0 : segs[i - 1]!;
    if (d <= segs[i]! || i === segs.length - 1) {
      const k = segs[i]! - prev < 1e-9 ? 0 : (d - prev) / (segs[i]! - prev);
      return [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k];
    }
  }
  const f = pts[0]!;
  return [f[0]!, f[1]!, f[2]!];
}

export default function buildD165(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matCopper = paint(0xc4702c, { roughness: 0.5, metalness: 0.15 });
  const matIron = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matGold = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matDark = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matWire = paint(0x2c343c, { roughness: 0.5, metalness: 0.1 });

  // ───────────── 고정 부품(노트판·코일·접점·전지·전구·전선) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.5, 0.5, 0.21, 0.3, -0.02, 0.164), matBase), 'base');
  const post = named(mesh(boxGeo(-0.32, -0.3, 0.3, 0.44, 0.1, 0.138), matSteel), 'post');
  const coil = named(mesh(boxGeo(0.02, 0.17, 0.3, 0.344, 0, 0.09), matCopper), 'coil');
  const core = named(mesh(boxGeo(0.06, 0.14, 0.344, 0.368, 0.025, 0.095), matIron), 'core');
  const studA = named(mesh(boxGeo(0.06, 0.11, 0.3, 0.341, 0.1, 0.138), matGold), 'studA');
  const studB = named(mesh(boxGeo(0.13, 0.18, 0.3, 0.341, 0.1, 0.138), matGold), 'studB');
  const knifePost = named(mesh(boxGeo(0.22, 0.24, 0.3, 0.36, 0.1, 0.12), matSteel), 'knifePost');
  const contactPost = named(mesh(boxGeo(0.3, 0.32, 0.3, 0.36, 0.1, 0.12), matSteel), 'contactPost');
  const smallBattery = named(mesh(boxGeo(0.32, 0.4, 0.3, 0.38, 0.04, 0.138), matDark), 'smallBattery');
  const bigBattery = named(mesh(boxGeo(-0.46, -0.36, 0.3, 0.38, 0.04, 0.138), matDark), 'bigBattery');
  const lampPost = named(mesh(boxGeo(0.44, 0.48, 0.3, 0.36, 0.1, 0.164), matSteel), 'lampPost');
  const wireS1 = named(mesh(boxGeo(0.17, 0.22, 0.307, 0.319, 0.088, 0.1), matWire), 'wireS1');
  const wireS2 = named(mesh(boxGeo(0.006, 0.36, 0.3, 0.312, 0.138, 0.15), matWire), 'wireS2');
  const wireS3 = named(mesh(boxGeo(0.006, 0.02, 0.3, 0.312, 0.088, 0.15), matWire), 'wireS3'); // 코일 왼면에서 뒤로 꺾여 wireS2 에 닿는다
  const wireB1 = named(mesh(boxGeo(-0.36, 0.06, 0.314, 0.326, 0.138, 0.15), matWire), 'wireB1');
  const wireB2 = named(mesh(boxGeo(0.048, 0.06, 0.314, 0.341, 0.138, 0.15), matWire), 'wireB2');
  const wireB3 = named(mesh(boxGeo(0.18, 0.44, 0.314, 0.326, 0.138, 0.15), matWire), 'wireB3');
  const bulbOff = named(mesh(new THREE.SphereGeometry(0.04, 20, 14), paint(0x6a7076, { roughness: 0.4 })), 'bulbOff');
  const bulbOn = named(mesh(new THREE.SphereGeometry(0.04, 20, 14), glow(0xffd24a, 1)), 'bulbOn');
  bulbOn.visible = false;
  bulbOff.position.set(0.46, 0.4, 0.12);
  bulbOn.position.set(0.46, 0.4, 0.12);
  fixedG.add(
    base, post, coil, core, studA, studB, knifePost, contactPost, smallBattery, bigBattery,
    lampPost, wireS1, wireS2, wireS3, wireB1, wireB2, wireB3, bulbOff, bulbOn
  );
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 쇠판(축받이 두레 내려옴, 브리지 포함) ─────────────
  const armature = named(new THREE.Group(), 'armature');
  armature.position.set(K.PIVX, K.PIVY, 0.12);
  const plate = named(mesh(boxGeo(0, 0.44, -0.015, 0.015, -0.02, 0.02), matSteel), 'plate');
  const bridge = named(mesh(boxGeo(0.38, 0.46, -0.045, -0.012, -0.02, 0.02), matGold), 'bridge');
  armature.add(plate, bridge);
  setMM(armature, { kind: 'lever' });
  g.add(armature);

  // ───────────── 나이프 스위치 레버 ─────────────
  const lever = named(new THREE.Group(), 'lever');
  lever.position.set(0.23, 0.36, 0.11);
  const leverBar = named(mesh(boxGeo(0, 0.07, -0.006, 0.006, -0.006, 0.006), matGold), 'leverBar');
  lever.add(leverBar);
  setMM(lever, { kind: 'lever' });
  g.add(lever);

  // ───────────── 되돌림 용수철 ─────────────
  const spring = coilSpring('spring', 4, 0.018, 0.0035, 0x8a95a0);
  const springG = named(new THREE.Group(), 'springG');
  spring.group.rotation.z = Math.PI / 2; // 로컬 +x → 세계 +y(노트판 윗면에서 쇠판 아래면까지)
  springG.add(spring.group);
  springG.position.set(-0.06, 0.3, 0.12);
  spring.set(K.springH(0));
  setMM(springG, { kind: 'lever' });
  g.add(springG);

  // ───────────── 전류 점(작은 파랑 다섯 · 큰 주황 다섯) ─────────────
  const smallPath: number[][] = [
    [0.02, 0.313, 0.098],
    [0.22, 0.313, 0.098],
    [0.235, 0.357, 0.11],
    [0.3, 0.36, 0.11],
    [0.335, 0.306, 0.144],
    [0.026, 0.306, 0.144],
    [0.026, 0.306, 0.098],
    [0.04, 0.313, 0.098]
  ];
  const bigPath: number[][] = [
    [-0.36, 0.32, 0.144],
    [0.054, 0.32, 0.144],
    [0.054, 0.341, 0.144],
    [0.068, 0.346, 0.131],
    [0.085, 0.372, 0.131],
    [0.154, 0.364, 0.131],
    [0.158, 0.344, 0.131],
    [0.18, 0.32, 0.144],
    [0.44, 0.32, 0.144],
    [0.46, 0.375, 0.12]
  ];
  const smallDots: THREE.Mesh[] = [];
  const bigDots: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const s = named(mesh(new THREE.SphereGeometry(0.008, 10, 8), glow(0x4a8fd8, 1)), `dotS${i}`);
    s.visible = false;
    smallDots.push(s);
    fixedG.add(s);
    const b = named(mesh(new THREE.SphereGeometry(0.008, 10, 8), glow(0xe08a2f, 1)), `dotB${i}`);
    b.visible = false;
    bigDots.push(b);
    fixedG.add(b);
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tBulb = addTip('t_bulb', lampPost, 0.46, 0.4, 0.12);
  const tBigBat = addTip('t_bigBat', bigBattery, -0.41, 0.34, 0.1);
  const tLever = addTip('t_lever', leverBar, 0.07, 0, 0);
  const tCoil = addTip('t_coil', coil, 0.04, 0.318, 0.09);
  const tArm = addTip('t_arm', plate, 0.15, 0.02, 0);
  const tBridge = addTip('t_bridge', bridge, 0.42, -0.03, 0);
  const tSpring = addTip('t_spring', springG, 0.06, 0, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '전구', target: tBulb, k: 0.5, x: 0.42, y: 0.5, z: 0.3 },
    { st: 0, text: '큰 전지', target: tBigBat, k: 0.5, x: -0.4, y: 0.46, z: 0.3 },
    { st: 0, text: '나이프 스위치', target: tLever, k: 0.5, x: 0.13, y: 0.56, z: 0.3 },
    { st: 1, text: '전자석 코일', target: tCoil, k: 0.5, x: 0, y: 0.58, z: 0.05 },
    { st: 1, text: '쇠판', target: tArm, k: 0.5, x: -0.15, y: 0.5, z: 0.05 },
    { st: 2, text: '접점', target: tBridge, k: 0.5, x: 0.27, y: 0.28, z: 0.22 },
    { st: 2, text: '되돌림 용수철', target: tSpring, k: 0.5, x: 0, y: 0.25, z: 0.22 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader165');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let swV = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curP = 0;
  let curDp = 0;

  const apply = (): void => {
    let p: number;
    if (manual) {
      p = swV / 100;
    } else if (blend === null) {
      p = K.press(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        p = K.press(tm);
      } else {
        p = K.press(tm) + (blend.p - K.press(tm)) * (1 - k);
      }
    }
    curDp = p - curP;
    curP = p;

    armature.rotation.z = -K.tiltDeg(p) * DEG;
    lever.rotation.z = K.leverDeg(p) * DEG;
    spring.set(K.springH(p));
    const on = K.lampOn(p);
    bulbOn.visible = on;
    bulbOff.visible = !on;

    const cOn = K.coilOn(p);
    for (let i = 0; i < 5; i++) {
      const u = K.mod(tm * 0.35 + i / 5, 1);
      smallDots[i]!.visible = cOn;
      if (cOn) {
        const pt = pathPoint(smallPath, u);
        smallDots[i]!.position.set(pt[0], pt[1], pt[2]);
      }
      bigDots[i]!.visible = on;
      if (on) {
        const pt = pathPoint(bigPath, u);
        bigDots[i]!.position.set(pt[0], pt[1], pt[2]);
      }
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = curP;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '코일 전류', value: K.coilOn(p) ? '지나감' : '끊김' });
    out.push({ label: '팔 각', value: `${K.tiltDeg(p).toFixed(1)}°` });
    out.push({ label: '접점', value: K.lampOn(p) ? '붙음' : '떼짐' });
    out.push({ label: '전구', value: K.lampOn(p) ? '켜짐' : '꺼짐' });
    const phase = manual
      ? curDp > 1e-4
        ? '켜지는 중'
        : curDp < -1e-4
          ? '꺼지는 중'
          : p >= 0.97
            ? '켜진 채'
            : p < 0.02
              ? '쉼'
              : '멈춤'
      : c < 0.5
        ? '켜지는 중'
        : c < 2
          ? '켜진 채'
          : c < 2.5
            ? '꺼지는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '스위치를 닫으면 코일에 작은 전기가 흘러 전자석이 돼요.',
      '전자석이 쇠판을 끌어내려 접점을 붙여요.',
      '접점이 붙으면 큰 전기가 흘러 전구가 켜져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파란 점은 코일에 흐르는 작은 전기, 주황 점은 접점을 지나 전구로 가는 큰 전기예요.' });
    out.push({ label: '메모', value: '실물의 케이스·거짓 접점은 뺐고, 코일 감선과 큰 전기의 돌아가는 전선은 단순하게 생략했어요.' });
    out.push({ label: '메모', value: '팔이 내려오는 각과 접점·자석 틈은 보기 쉽게 크게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '스위치를 닫으면 코일에 작은 전기가 흘러 전자석이 돼요.', view: { pos: [0, 0.35, 1.15], target: [0, 0.34, 0] } },
      { id: 'coil', label: '코일', hint: '전자석이 쇠판을 끌어내려 접점을 붙여요.', view: { pos: [0.05, 0.44, 0.8], target: [0.1, 0.43, 0] } },
      { id: 'contact', label: '접점', hint: '접점이 붙으면 큰 전기가 흘러 전구가 켜져요.', view: { pos: [0.12, 0.4, 0.55], target: [0.12, 0.36, 0] } }
    ],
    setStage,
    controls: [{ id: 'sw', label: '스위치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '끄기', values: { sw: 0 } },
      { label: '켜기', values: { sw: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'sw') return;
      manual = true;
      blend = null;
      swV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: swV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.35, 1.15], target: [0, 0.34, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
