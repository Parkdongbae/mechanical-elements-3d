// 159 쥐어서 켜는 손전등 — 손잡이(레버)를 쥐면 부채꼴 이가 핀기어를 물어 발전기 날개를 4배 빨리 돌리고 빛이 밝아진다.
// 설계표 docs/modern100-sheets/159.md · 식은 kit/k159.ts. 자동 T = 4초, 조작 쥐기는 모든 단계에서 자세만 바꾼다.
// 옆모습: 레버·부채꼴 이는 앞판(z 0.03~0.08), 핀기어는 뒤판(z −0.08~−0.03), 발전기 날개는 최전판(z 0.085~0.135)으로
// 층을 나눠 물림을 보인다. 레버는 반시계로 쥐어 물리고 발전기는 반대로(시계) 돈다. 발전기는 날개 원판으로 줄였고
// 복귀 용수철(비틀림)은 받침점 안에 있다(보이지 않음). 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k159';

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

/** 핀기어 이빨 실루엣 — 8니, 뿌리 r 0.042 · 끝 r 0.056 · 피치 원 0.05(시트: 원판 r 0.05 + 톱니 8개) */
function pinionOutline(): THREE.Shape {
  const pts: [number, number][] = [];
  const P = (r: number, aDeg: number): [number, number] => [Math.cos(aDeg * DEG) * r, Math.sin(aDeg * DEG) * r];
  for (let k = 0; k < 8; k++) {
    const b = k * 45;
    pts.push(P(0.042, b + 3), P(0.056, b + 10), P(0.056, b + 20), P(0.042, b + 27), P(0.042, b + 42));
  }
  return shapeFrom(pts);
}

export default function buildD159(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBody = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matLever = paint(0x4d5a64, { roughness: 0.5, metalness: 0.2 });
  const matGear = paint(0x8a95a0, { roughness: 0.45, metalness: 0.2 });
  const matWheel = paint(0x6a7480, { roughness: 0.5, metalness: 0.15 });
  const matAxle = paint(0x6f7a84, { roughness: 0.45, metalness: 0.3 });
  const matKnob = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matLed = glow(0xfff2c4, 1.4);
  const matCone = glow(0xfff2c4, 1.1);
  matCone.transparent = true;
  matCone.opacity = 0.15;

  // ───────────── 몸통 · 받침점 기둥 · 핀(고정) ─────────────
  const body = named(mesh(boxGeo(-0.35, 0.55, 0.18, 0.42, -0.13, 0.13), matBody), 'body');
  const post = named(mesh(boxGeo(-0.22, -0.08, 0.42, 0.6, -0.03, 0.03), matBody), 'post');
  const pivotPin = named(mesh(cylGeo('z', 0.02, -0.06, 0.03, K.P[0], K.P[1]), matAxle), 'pivotPin');
  g.add(body, post, pivotPin);

  // ───────────── 손잡이 묶음(leverG — 받침점 두레 rotation.z, 앞판 z 0.03~0.08) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.P[0], K.P[1], 0);
  const leverSh = shapeFrom([[0, -0.03], [-0.57, 0.07], [-0.57, 0.13], [0, 0.03]]);
  const leverGeo = extrude(leverSh, 0.05);
  leverGeo.translate(0, 0, 0.055); // z 0.03~0.08 — 받침점 기둥 앞면에 맞닿는 앞판
  const lever = named(mesh(leverGeo, matLever), 'lever');
  const sectorGeo = extrude(annularSector(0.18, 0.2, -45 * DEG, 45 * DEG), 0.05);
  sectorGeo.translate(0, 0, 0.055);
  const sector = named(mesh(sectorGeo, matGear), 'sector');
  const gripKnob = named(mesh(cylGeo('y', 0.035, 0.05, 0.15, -0.57, 0.055), matKnob), 'gripKnob'); // 지레 판 끝(−0.57, 0.10) 두레 — 판(z 0.03~0.08)에 박혀 한 몸
  leverG.add(lever, sector, gripKnob);
  setMM(leverG, { kind: 'lever', length: 0.57, pivot: [0, 0, 0], tip: [-0.57, 0.1, 0] });
  g.add(leverG);

  // ───────────── 축 받이 기둥 · 발전기 묶음(genG — 같은 축 한 몸) ─────────────
  const shaftPost = named(mesh(boxGeo(0.04, 0.16, 0.42, 0.583, -0.03, 0.03), matBody), 'shaftPost');
  const genG = named(new THREE.Group(), 'genG');
  genG.position.set(0.1, 0.62, 0);
  const genShaft = named(mesh(cylGeo('z', 0.02, -0.095, 0.13, 0, 0), matAxle), 'genShaft');
  const pinionGeo = extrude(pinionOutline(), 0.05);
  pinionGeo.translate(0, 0, -0.055); // z −0.08~−0.03 — 뒤판(부채꼴 이 앞판과 층 분리)
  const pinion = named(mesh(pinionGeo, matGear), 'pinion');
  pinion.rotation.z = 7.5 * DEG; // 이 홈이 받침점 쪽(180°)을 향하게 — 물림이 보이는 위상
  const ringShape = shapeFrom(circlePts(0.14, 48));
  ringShape.holes.push(circlePath(0, 0, 0.115)); // 테(r 0.115~0.14)뿐인 바퀴 — 뒤판 핀기어가 살 사이로 보인다
  const flywheelGeo = extrude(ringShape, 0.05);
  flywheelGeo.translate(0, 0, 0.11); // z 0.085~0.135
  const flywheel = named(mesh(flywheelGeo, matWheel), 'flywheel');
  const hub = named(mesh(cylGeo('z', 0.024, 0.085, 0.135, 0, 0), matAxle), 'hub');
  for (let k = 0; k < 4; k++) {
    const blade = named(mesh(boxGeo(-0.13, 0.13, -0.012, 0.012, 0.085, 0.135), matLever), `flyBlade${k}`);
    blade.rotation.z = k * 90 * DEG;
    genG.add(blade);
  }
  genG.add(genShaft, pinion, flywheel, hub);
  setMM(genG, { kind: 'shaft', axis: 'z' });
  g.add(shaftPost, genG);

  // ───────────── 발광부 · 빛 원뿔(고정, 밝기 변함) ─────────────
  const led = named(mesh(cylGeo('x', 0.045, 0.55, 0.585, 0.3, 0), matLed), 'led');
  const coneSh = shapeFrom([[0.585, 0.28], [0.585, 0.32], [0.955, 0.46], [0.955, 0.14]]);
  const lightCone = named(mesh(extrude(coneSh, 0.012), matCone), 'lightCone');
  g.add(led, lightCone);

  // ───────────── 회전 방향 화살표(레버·발전기 — x–y 평면 호, 부품 앞 z 0.16) ─────────────
  const rotA = rotArrow(0.1, true); // 레버 회전(쥐어짐)
  rotA.position.set(K.P[0], K.P[1], 0.16);
  rotA.rotation.z = 60 * DEG; // 촉이 물림 존을 피해 아래쪽에 오게
  g.add(rotA);
  const genArrow = rotArrow(0.15, false); // 발전기 회전(시계 — 부채꼴 이와 맞물려 반대 방향)
  genArrow.position.set(0.1, 0.62, 0.16);
  genArrow.rotation.z = 100 * DEG; // 촉이 물림 존을 피해 오른쪽 아래에 오게
  genArrow.visible = false;
  g.add(genArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBody = addTip('t_body', g, -0.31, 0.3, 0.11); // 몸통 안( x −0.35~0.55 ) — 지시선이 몸통에 닿게
  const tLever = addTip('t_lever', leverG, -0.4, 0.07, 0.055);
  const tFly = addTip('t_fly', genG, 0.1, 0.08, 0.11);
  const tCone = addTip('t_cone', g, 0.8, 0.3, 0);
  const tLed = addTip('t_led', led, 0.57, 0.3, 0);
  const tSector = addTip('t_sector', sector, 0.14, 0.14, 0.055);
  const tPinion = addTip('t_pinion', pinion, 0.04, 0.04, -0.055);
  const tPivot = addTip('t_pivot', g, -0.15, 0.63, 0.05);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 'leverG' 면 묶음에 붙어 함께 도는 이름표(설계표 「따라감」) */
    follow?: 'leverG';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '몸통', target: tBody, k: 0.6, x: -0.38, y: 0.46, z: 0.4 },
    { st: 0, text: '손잡이', target: tLever, k: 0.6, x: -0.5, y: 0.28, z: 0.45, follow: 'leverG' },
    { st: 0, text: '발전기', target: tFly, k: 0.6, x: 0.55, y: 1.0, z: -0.4 },
    { st: 0, text: '빛', target: tCone, k: 0.6, x: 0.72, y: 0.74, z: 0.5 },
    { st: 1, text: '부채꼴 이', target: tSector, k: 0.5, x: -0.02, y: 0.329, z: 0.4, follow: 'leverG' },
    { st: 1, text: '핀기어', target: tPinion, k: 0.5, x: 0.14, y: 1.08, z: -0.3 },
    { st: 1, text: '발전기 날개', target: tFly, k: 0.5, x: 0.55, y: 1.18, z: 0.4 },
    { st: 1, text: '받침점', target: tPivot, k: 0.5, x: -0.09, y: 0.055, z: 0.4, follow: 'leverG' },
    { st: 2, text: '빛', target: tCone, k: 0.44, x: 1.0, y: 0.75, z: 0.45 },
    { st: 2, text: '발광부', target: tLed, k: 0.44, x: 0.5, y: 0.14, z: 0.5 },
    { st: 2, text: '손잡이', target: tLever, k: 0.44, x: 0.1, y: 0.85, z: 0.5 },
    { st: 2, text: '몸통', target: tBody, k: 0.44, x: 0.1, y: 0.24, z: 0.6 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader159');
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
    (d.follow === 'leverG' ? leverG : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let squeeze = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let curDu = 0;
  let lastMove = -1e9;
  let genAcc = 0;
  let offGen = 0;

  /** 지금 화면에 나타나는 발전기 속도의 크기(도/초, 양수).
   *  자동→조작 복귀의 0.6초 블렌딩 동안은 수동 속도 720·u 에서 자동 조각식 속도로
   *  부드럽게 섞는다(섞지 않으면 감쇠 구간 c 2.4~3.6 에서 불빛이 0 으로 사라졌다 되살아난다). */
  const shownSpeed = (): number => {
    if (manual) return K.genSpeedFromU(squeeze / 100);
    if (blend !== null) {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) return K.genSpeed(tm);
      return K.genSpeedFromU(blend.u) * (1 - k) + K.genSpeed(tm) * k;
    }
    return K.genSpeed(tm);
  };

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = squeeze / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        offGen = genAcc - K.genAngle(tm);
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curDu = u - curU;
    curU = u;
    if (Math.abs(curDu) > 1e-4) lastMove = performance.now(); // 정지 규칙과 같은 250ms 기준용
    let genShow: number;
    if (manual || blend !== null) {
      genShow = genAcc;
    } else {
      genShow = K.genAngle(tm) + offGen;
    }
    const alpha = K.leverAngleAt(u);
    leverG.rotation.z = alpha * K.DEG;
    genG.rotation.z = -genShow * K.DEG; // 시계 방향(−누적각) — 부채꼴 이(반시계)와 맞물려 반대로

    const lit = shownSpeed() / K.W_MAX;
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + 1.5 * lit;
    (lightCone.material as THREE.MeshStandardMaterial).opacity = 0.1 + 0.5 * lit;

    rotA.visible = Math.abs(curDu) > 1e-4;
    genArrow.visible = lit > 0.05;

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
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    const spd = shownSpeed();
    out.push({ label: '빛 세기', value: `${Math.round((spd / K.W_MAX) * 100)}%` });
    out.push({ label: '발전기 속도', value: `${(spd / 360).toFixed(2)} 회전/초` });
    out.push({ label: '기어 비', value: '4:1' });
    const settled = performance.now() - lastMove > 250; // 마지막 조작 뒤 250ms — 정지 규칙과 같은 기준
    const phase = manual
      ? settled
        ? u > 0.98
          ? '가장 밝음'
          : u < 0.02
            ? '평상'
            : '멈춤'
        : curDu > 1e-4
          ? '쥐는 중'
          : '돌아오는 중'
      : c < 0.8
        ? '쥐는 중'
        : c < 1.6
          ? '가장 밝음'
          : c < 2.4
            ? '돌아오는 중'
            : c < 3.6
              ? '어두워지는 중'
              : '평상';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 쥐면 큰 이가 작은 이를 물어 발전기가 빨리 돌아요.',
      '빨리 돌면 빛이 밝아지고, 손을 떼면 관성으로 서서히 어두워져요.',
      '레버는 받침점 안의 용수철로 돌아와 다시 쥘 준비를 해요(용수철은 보이지 않아요).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '발전기는 날개 달린 원판 하나로 줄였어요(코일·자석 생략).' });
    out.push({ label: '메모', value: '부채꼴 이와 핀기어는 앞판·뒤판으로 층을 나눠 물림을 보였어요.' });
    out.push({ label: '메모', value: '복귀 용수철(비틀림)은 받침점 안에 있어 보이지 않아요. 손은 그리지 않았어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 쥐면 지레가 돌아 발전기 날개가 빨리 돌고 빛이 밝아져요.', view: { pos: [0.1, 1.2, 2.2], target: [0.0, 0.5, 0] } },
      { id: 'gear', label: '기어와 발전기', hint: '손잡이의 큰 이가 작은 핀기어를 물어 4배 빨리 돌려요.', view: { pos: [0.35, 1.15, 1.3], target: [0.0, 0.58, 0] } },
      { id: 'light', label: '빛', hint: '손을 떼면 날개가 관성으로 느리게 돌다 빛도 어두워져요.', view: { pos: [0.7, 0.95, 1.15], target: [0.45, 0.36, 0] } }
    ],
    setStage,
    controls: [{ id: 'squeeze', label: '쥐기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '평상', values: { squeeze: 0 } },
      { label: '반', values: { squeeze: 50 } },
      { label: '끝까지', values: { squeeze: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'squeeze') return;
      if (!manual) {
        genAcc = K.genAngle(tm) + offGen;
        blend = null;
      }
      manual = true;
      squeeze = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        offGen = genAcc - K.genAngle(tm);
        manual = false;
        blend = null;
      } else {
        blend = { u: squeeze / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const dts = dt * speed;
      tm += dts;
      genAcc += shownSpeed() * dts;
      apply();
    },
    view: { pos: [0.1, 1.2, 2.2], target: [0.0, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
