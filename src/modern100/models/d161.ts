// 161 방아쇠 분무기 — 손가락이 방아쇠를 쥐면 지레 윗팔이 피스톤 로드 귀를 눌러 분사하고, 떼면 복귀 용수철이
// 피스톤을 올려 들어가는 구슬이 열려 병의 물이 실린더로 들어온다. 설계표 docs/modern100-sheets/161.md · 식 kit/k161.ts.
// 방아쇠는 앞판(z 0.10~0.14)으로 병(z ±0.09) 앞에 걸치고, 구슬 둘은 du 부호로 갈린다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k161';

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

/** 힘 화살표(d151·d107 과 같은 모양) — dir 1 이면 위로, −1 이면 아래로 긋는 세로 화살표 */
function makeArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  if (dir < 0) head.geometry.rotateX(Math.PI);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number, dir: 1 | -1): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = dir * (s / 2);
  head.scale.set(1, h, 1);
  head.position.y = dir * (s + h / 2);
}

export default function buildD161(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBottle = paint(0x8fb8cf, { roughness: 0.35, metalness: 0 });
  const matDark = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matAxle = paint(0x6f7a84, { roughness: 0.45, metalness: 0.3 });
  const matLever = paint(0x4d5a64, { roughness: 0.5, metalness: 0.2 });
  const matBall = paint(0xd8362f, { roughness: 0.3, metalness: 0.1 });
  const matWater = paint(0x9ec8dd, { roughness: 0.3, metalness: 0 });

  // ───────────── 병 · 목 · 머리(챔버) · 노즐(고정) ─────────────
  const bottle = named(mesh(boxGeo(-0.05, 0.4, 0.18, 0.66, -0.09, 0.09), matBottle), 'bottle');
  const neckL = named(mesh(boxGeo(0.0, 0.044, 0.66, 0.72, -0.06, 0.06), matDark), 'neckL');
  const neckR = named(mesh(boxGeo(0.08, 0.12, 0.66, 0.72, -0.06, 0.06), matDark), 'neckR');
  const neckB = named(mesh(boxGeo(0.044, 0.08, 0.66, 0.72, -0.06, -0.025), matDark), 'neckB');
  const headL = named(mesh(boxGeo(-0.05, 0.03, 0.72, 0.98, -0.09, 0.09), matDark), 'headL');
  const headRtop = named(mesh(boxGeo(0.13, 0.32, 0.922, 0.98, -0.09, 0.09), matDark), 'headRtop');
  const headRbot = named(mesh(boxGeo(0.13, 0.32, 0.88, 0.882, -0.09, 0.09), matDark), 'headRbot');
  const pillar = named(mesh(boxGeo(0.24, 0.3, 0.66, 0.88, -0.05, 0.05), matDark), 'pillar');
  const nozzleBody = named(mesh(boxGeo(0.32, 0.42, 0.875, 0.925, -0.045, 0.045), matDark), 'nozzleBody');
  g.add(bottle, neckL, neckR, neckB, headL, headRtop, headRbot, pillar, nozzleBody);

  // ───────────── 실린더 벽 · 빨대(고정, 앞이 열려 피스톤이 보임) ─────────────
  const cylWallL = named(mesh(boxGeo(0.018, 0.026, 0.72, 0.86, -0.032, 0.032), matAxle), 'cylWallL');
  const cylWallR = named(mesh(boxGeo(0.094, 0.102, 0.72, 0.86, -0.032, 0.032), matAxle), 'cylWallR');
  const cylFloorL = named(mesh(boxGeo(0.018, 0.046, 0.72, 0.735, -0.032, 0.032), matAxle), 'cylFloorL');
  const cylFloorR = named(mesh(boxGeo(0.074, 0.102, 0.72, 0.735, -0.032, 0.032), matAxle), 'cylFloorR');
  const dipTube = named(mesh(cylGeo('y', 0.01, 0.66, 0.682, 0.06, 0), matAxle), 'dipTube');
  g.add(cylWallL, cylWallR, cylFloorL, cylFloorR, dipTube);

  // ───────────── 방아쇠 묶음(leverG — 걸치축 C 두레 rotation.z, 앞판 z 0.10~0.14) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.C[0], K.C[1], 0);
  const plateSh = shapeFrom([
    [-0.1003, -0.2367],
    [-0.1397, -0.2433],
    [-0.1997, 0.1267],
    [-0.1603, 0.1333]
  ]);
  const plateGeo = extrude(plateSh, 0.04);
  plateGeo.translate(0, 0, 0.12); // z 0.10~0.14 — 병·머리 앞면(0.09) 앞 판
  const trigger = named(mesh(plateGeo, matLever), 'trigger');
  const armTip = named(mesh(boxGeo(-0.19, -0.145, 0.132, 0.156, -0.14, 0.14), matLever), 'armTip');
  leverG.add(trigger, armTip);
  setMM(leverG, { kind: 'lever', length: 0.37, pivot: [0, 0, 0], tip: [-0.18, 0.13, 0] });
  g.add(leverG);

  // ───────────── 피스톤 로드 묶음(rodG — position.y = −행정) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  rodG.position.set(0.06, 0.97, 0);
  const rod = named(mesh(cylGeo('y', 0.014, -0.11, 0, 0, 0), matAxle), 'rod');
  const piston = named(mesh(boxGeo(-0.034, 0.034, -0.175, -0.115, -0.026, 0.026), matAxle), 'piston');
  const ear = named(mesh(boxGeo(-0.02, 0.06, -0.025, -0.002, -0.14, -0.1), matAxle), 'ear');
  rodG.add(rod, piston, ear);
  setMM(rodG, { kind: 'block' });
  g.add(rodG);

  // ───────────── 복귀 용수철(로드 주위, 실린더 꼭대기 ~ 카라) ─────────────
  const spring = coilSpring('spring', 7, 0.02, 0.0045, 0x67c05a);
  spring.group.rotation.z = Math.PI / 2; // 로컬 +x → 세계 +y
  spring.group.position.set(0.06, 0.86, 0);
  g.add(spring.group);

  // ───────────── 구슬 둘(한쪽 밸브) ─────────────
  const inletBall = named(mesh(new THREE.SphereGeometry(0.018, 24, 16), matBall), 'inletBall');
  inletBall.position.set(0.062, 0.701, 0);
  const outletBall = named(mesh(new THREE.SphereGeometry(0.018, 24, 16), matBall), 'outletBall');
  outletBall.position.set(0.284, 0.9, 0);
  g.add(inletBall, outletBall);

  // ───────────── 물뿌리(누를 때만 보임) ─────────────
  const sprayGeo = extrude(shapeFrom([[0.42, 0.9], [0.75, 0.825], [0.75, 0.975]]), 0.01);
  const spray = named(mesh(sprayGeo, matWater), 'spray');
  spray.visible = false;
  g.add(spray);

  // ───────────── 흐름 화살표 ─────────────
  const sprayArrow = makeArrow('sprayArrow', 0x2f7fd8, 1); // 분사(오른쪽)
  sprayArrow.rotation.z = -Math.PI / 2;
  sprayArrow.position.set(0.5, 0.9, 0.3);
  sprayArrow.visible = false;
  g.add(sprayArrow);
  const suctionArrow = makeArrow('suctionArrow', 0x2f7fd8, 1); // 흡입(위로)
  suctionArrow.position.set(-0.12, 0.64, 0.3);
  suctionArrow.visible = false;
  g.add(suctionArrow);
  setArrow(sprayArrow, 0.12, 1);
  setArrow(suctionArrow, 0.12, 1);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBottle = addTip('t_bottle', g, -0.03, 0.45, 0.09);
  const tHead = addTip('t_head', g, 0.1, 0.93, 0.09);
  const tTrigger = addTip('t_trigger', leverG, -0.138, -0.129, 0.12);
  const tCyl = addTip('t_cyl', g, 0.022, 0.79, 0.032);
  const tPiston = addTip('t_piston', piston, -0.03, -0.145, 0.026);
  const tInlet = addTip('t_inlet', inletBall, 0, 0, 0);
  const tSpring = addTip('t_spring', spring.group, 0.04, 0, 0.024);
  const tOutlet = addTip('t_outlet', outletBall, 0, 0, 0);
  const tNozzle = addTip('t_nozzle', g, 0.37, 0.9, 0.045);
  const tSpray = addTip('t_spray', spray, 0.6, 0.9, 0.005);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    flowOnly?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '병', target: tBottle, k: 0.55, x: -0.35, y: 0.5, z: 0.5 },
    { st: 0, text: '머리', target: tHead, k: 0.55, x: 0.1, y: 1.08, z: 0.5 },
    { st: 0, text: '방아쇠', target: tTrigger, k: 0.55, x: 0.42, y: 0.62, z: 0.5 },
    { st: 1, text: '실린더', target: tCyl, k: 0.5, x: -0.32, y: 0.95, z: 0.45 },
    { st: 1, text: '피스톤', target: tPiston, k: 0.5, x: 0.42, y: 1.02, z: 0.4 },
    { st: 1, text: '들어가는 구슬', target: tInlet, k: 0.5, x: -0.38, y: 0.72, z: 0.45 },
    { st: 1, text: '복귀 용수철', target: tSpring, k: 0.5, x: -0.38, y: 1.02, z: 0.45 },
    { st: 2, text: '나가는 구슬', target: tOutlet, k: 0.46, x: 0.14, y: 1.1, z: 0.45 },
    { st: 2, text: '노즐', target: tNozzle, k: 0.46, x: 0.15, y: 0.72, z: 0.45 },
    { st: 2, text: '물뿌리', target: tSpray, k: 0.46, x: 0.88, y: 1.02, z: 0.5, flowOnly: true },
    { st: 2, text: '방아쇠', target: tTrigger, k: 0.46, x: 0.3, y: 0.52, z: 0.5 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader161');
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
  let triggerV = 0;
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

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = triggerV / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curDu = u - curU;
    curU = u;
    const st = K.stroke(u);
    leverG.rotation.z = K.leverAngle(u) * K.DEG;
    rodG.position.y = 0.97 - st;
    spring.set(K.springLen(u));

    const pressing = u > 0.02 && curDu >= -1e-4; // 누르는 중·누른 상태에 분사(실물: 쥐고 있으면 계속 나온다)
    const sucking = curDu < -1e-4;
    outletBall.position.x = 0.284 + (pressing ? K.VALVE_LIFT : 0);
    inletBall.position.y = 0.701 + (sucking ? K.VALVE_LIFT : 0);
    spray.visible = pressing;
    sprayArrow.visible = pressing;
    suctionArrow.visible = sucking;

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.flowOnly !== true || pressing);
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
    out.push({ label: '행정', value: `${K.stroke(u).toFixed(3)}칸` });
    out.push({ label: '지레비', value: '0.83(힘 증폭)' });
    out.push({ label: '구슬 열림', value: `${K.VALVE_LIFT.toFixed(3)}칸` });
    const phase = manual
      ? curDu > 1e-4
        ? '누르는 중'
        : curDu < -1e-4
          ? '복귀(흡입)'
          : u > 0.98
            ? '분사'
            : u < 0.02
              ? '평상'
              : '멈춤'
      : c < 1
        ? '누르는 중'
        : c < 1.6
          ? '분사'
          : c < 2.6
            ? '복귀(흡입)'
            : '평상';
    out.push({ label: '단계', value: phase });
    const principle = [
      '방아쇠를 쥐면 지레가 피스톤을 눌러 실린더 속 물이 밀려 나와요.',
      '피스톤이 내려갈 때 나가는 구슬이, 올라갈 때 들어가는 구슬이 열려요.',
      '구슬 둘이 한쪽으로만 열리는 문이라 물은 병 → 실린더 → 노즐 한 방향으로만 가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '분무는 노즐 앞 좁은 물뿌리로 줄였어요(안개 알갱이 생략).' });
    out.push({ label: '메모', value: '병 속 물과 빨대는 보이는 구간만 그렸어요.' });
    out.push({ label: '메모', value: '분사되는 물기둥 길이는 노즐을 가늘게 그린 모형 값이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '방아쇠를 쥐면 지레가 피스톤을 눌러 물이 나와요.', view: { pos: [0.15, 0.75, 2.0], target: [0.12, 0.55, 0] } },
      { id: 'pump', label: '속 보기', hint: '피스톤이 내려갈 때 나가는 구슬이, 올라갈 때 들어가는 구슬이 열려요.', view: { pos: [0.16, 0.85, 1.1], target: [0.08, 0.82, 0] } },
      { id: 'nozzle', label: '노즐', hint: '구슬 둘이 한쪽으로만 열리는 문이라 물은 한 방향으로만 가요.', view: { pos: [0.55, 0.95, 0.8], target: [0.32, 0.9, 0] } }
    ],
    setStage,
    controls: [{ id: 'trigger', label: '누름', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '안 누름', values: { trigger: 0 } },
      { label: '반', values: { trigger: 50 } },
      { label: '끝까지', values: { trigger: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'trigger') return;
      manual = true;
      blend = null;
      triggerV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: triggerV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.15, 0.75, 2.0], target: [0.12, 0.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
