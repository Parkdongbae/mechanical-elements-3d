// 153 딩동 초인종 — 전자석이 쇠막대를 당겨 짧은 판을 치고, 용수철이 되돌려 긴 판을 친다.
// 설계표 docs/modern100-sheets/153.md · 식은 kit/k153.ts. 자동 T = 6초, 조작 단추는 모든 단계에서 위치만으로 그린다.
// 덮개는 설계표대로 뺐다. 소리: 짧은 판 mdPluck(1310) · 긴 판 mdPluck(870), 세기 0.15.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { copper, darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { annularSector, extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k153';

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

/** 힘 화살표 */
function makeArrow(name: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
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
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

export default function buildD153(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matPlate = paint(0xd9d4c8, { roughness: 0.6, metalness: 0 });
  const matBar = steel({ color: 0xc9d1d7 });
  const matGrommet = rubber();
  const matCoilWire = copper();
  const matCoilPlate = darkSteel({ color: 0x6f7a84 });
  const matRod = darkSteel({ color: 0x58626d });
  const matButton = paint(0x6f7a84);
  const matCap = paint(0xd8503f, { roughness: 0.5, metalness: 0 });
  const matWire = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });

  // ───────────── 배판 · 쇠판 · 고무 받침 · 전자석(고정) ─────────────
  const board = named(mesh(boxGeo(-0.66, 0.56, 1.24, 1.66, -0.3, -0.16), matPlate), 'board');
  const barL = named(mesh(boxGeo(K.LBAR_L, K.LBAR_R, K.BAR_Y0, K.BAR_Y1, -0.045, 0.045), matBar), 'barL');
  const barR = named(mesh(boxGeo(K.RBAR_L, K.RBAR_R, K.BAR_Y0, K.BAR_Y1, -0.045, 0.045), matBar), 'barR');
  const grommets = named(
    mesh(
      merge([
        cylGeo('z', 0.02, -0.16, -0.045, -0.62, 1.454),
        cylGeo('z', 0.02, -0.16, -0.045, -0.1, 1.454),
        cylGeo('z', 0.02, -0.16, -0.045, 0.1, 1.454),
        cylGeo('z', 0.02, -0.16, -0.045, 0.52, 1.454)
      ]),
      matGrommet
    ),
    'grommets'
  ); // 받침은 쇠판 뒷면(-0.045)까지 — 망치 길(z ±0.035)에 z 틈 0.01 을 두고 판 끝면만 치게 한다
  const ringShape = (rIn: number, rOut: number) => extrude(annularSector(rIn, rOut, 0, Math.PI * 2), 0.012, 0, 24);
  const plateL = ringShape(0.035, 0.095);
  plateL.rotateY(Math.PI / 2);
  plateL.translate(0.04, K.CY, 0);
  const plateR = ringShape(0.05, 0.095);
  plateR.rotateY(Math.PI / 2);
  plateR.translate(0.128, K.CY, 0);
  const coilPlates = named(mesh(merge([plateL, plateR]), matCoilPlate), 'coilPlates');
  const windingShape = extrude(annularSector(0.05, 0.088, 0, Math.PI * 2), 0.076, 0, 24);
  windingShape.rotateY(Math.PI / 2);
  windingShape.translate(0.052, K.CY, 0);
  const coilWire = named(mesh(windingShape, matCoilWire), 'coilWire');
  g.add(board, barL, barR, grommets, coilPlates, coilWire);

  // ───────────── 쇠막대(움직임: 닫힘 자세로 만들고 position.x 로 옮긴다) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  const rod = named(
    mesh(
      merge([
        cylGeo('x', 0.035, -0.1, -0.085, 1.454, 0),
        cylGeo('x', 0.02, -0.085, 0.025, 1.454, 0),
        cylGeo('x', 0.03, 0.025, 0.04, 1.454, 0),
        cylGeo('x', 0.038, -0.066, -0.054, 1.454, 0)
      ]),
      matRod
    ),
    'rod'
  );
  rodG.add(rod);
  g.add(rodG);

  // ───────────── 용수철(오른 끝은 전자석 왼 판에 고정, 왼 끝은 카라를 따라간다) ─────────────
  const spring = coilSpring('spring', 10, 0.032, 0.006, 0x2fae5a);
  spring.group.position.set(K.COIL_L, 1.454, 0);
  spring.group.rotation.y = Math.PI; // 로컬 +x → 세계 −x: 몸통이 판에서 카라 쪽으로 뻗는다
  spring.set(K.SPRING_FREE);
  g.add(spring.group);

  // ───────────── 단추 · 전선(고정) ─────────────
  const button = named(mesh(cylGeo('z', 0.05, -0.3, -0.27, -1.05, 1.5), matButton), 'button');
  const buttonCapG = named(new THREE.Group(), 'buttonCapG');
  const cap = named(mesh(cylGeo('z', 0.042, -0.27, -0.25, -1.05, 1.5), matCap), 'buttonCap');
  const ringMat = glow(0xff5040, 1.4);
  const capRing = named(mesh(new THREE.TorusGeometry(0.046, 0.006, 8, 32), ringMat), 'capRing');
  capRing.position.set(-1.05, 1.5, -0.245);
  capRing.visible = false;
  buttonCapG.add(cap, capRing);
  const wire = named(
    mesh(
      merge([
        cylGeo('y', 0.008, 1.5, 2.05, -1.05, -0.265),
        cylGeo('x', 0.008, -1.05, -0.25, 2.05, -0.265),
        cylGeo('y', 0.008, 1.454, 2.05, -0.25, -0.265),
        cylGeo('z', 0.008, -0.265, -0.16, -0.25, 1.454)
      ]),
      matWire
    ),
    'wire'
  );
  g.add(button, buttonCapG, wire);

  // ───────────── 힘 화살표 ─────────────
  const magnetArrow = makeArrow('magnetArrow', 0xe03a2e); // 전자석이 당기는 힘(+x)
  magnetArrow.rotation.z = -Math.PI / 2;
  const springArrow = makeArrow('springArrow', 0x2fae5a); // 용수철이 되돌리는 힘(−x)
  springArrow.rotation.z = Math.PI / 2;
  g.add(magnetArrow, springArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tRod1 = addTip('t_rod1', rodG, -0.03, 1.48, 0.02);
  const tSpring1 = addTip('t_spring1', spring.group, 0.012, 0.05, 0.012);
  const t_barR1 = addTip('t_barR1', g, 0.1, 1.454, 0.045);
  const t_barL1 = addTip('t_barL1', g, -0.1, 1.454, 0.045);
  const tRod2 = addTip('t_rod2', rodG, 0, 1.48, 0.02);
  const t_barR2 = addTip('t_barR2', g, 0.1, 1.454, 0.045);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 화살표와 함께 보이는 이름표 */
    arrow?: 'mag' | 'spr';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '짧은 쇠판(높은 음)', target: null, k: 0.62, x: 0.5, y: 1.85, z: 0.3 },
    { st: 0, text: '긴 쇠판(낮은 음)', target: null, k: 0.62, x: -0.85, y: 1.85, z: 0.3 },
    { st: 0, text: '전자석', target: null, k: 0.62, x: 0.1, y: 1.2, z: 0.35 },
    { st: 0, text: '초인종 단추', target: null, k: 0.62, x: -1.05, y: 1.72, z: 0.3 },
    { st: 1, text: '쇠막대', target: tRod1, k: 0.5, x: -0.32, y: 1.78, z: 0.3 },
    { st: 1, text: '전자석', target: null, k: 0.5, x: 0.18, y: 1.14, z: 0.3 },
    { st: 1, text: '용수철', target: tSpring1, k: 0.5, x: -0.28, y: 1.32, z: 0.3 },
    { st: 1, text: '짧은 쇠판', target: t_barR1, k: 0.44, x: 0.28, y: 1.78, z: 0.3 },
    { st: 1, text: '긴 쇠판', target: t_barL1, k: 0.44, x: -0.36, y: 1.12, z: 0.3 },
    { st: 2, text: '전자석이 당기는 힘', target: null, k: 0.34, x: 0.28, y: 1.7, z: 0.4, arrow: 'mag' },
    { st: 2, text: '용수철이 되돌리는 힘', target: null, k: 0.28, x: -0.1, y: 1.22, z: 0.4, arrow: 'spr' },
    { st: 2, text: '쇠막대', target: tRod2, k: 0.44, x: -0.18, y: 1.62, z: 0.4 },
    { st: 2, text: '짧은 쇠판(딩)', target: t_barR2, k: 0.34, x: 0.38, y: 1.33, z: 0.4 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader153');
  g.add(noLeader);
  // 고정 부품 이름표의 점
  const tBarRStill = addTip('t_barRStill', g, 0.3, 1.468, 0.045);
  const tBarLStill = addTip('t_barLStill', g, -0.4, 1.468, 0.045);
  const tCoilStill = addTip('t_coilStill', g, 0.09, 1.42, 0.06);
  const tButtonStill = addTip('t_buttonStill', g, -1.05, 1.5, -0.25);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    let target: THREE.Object3D = noLeader;
    if (d.target !== null) target = d.target;
    else if (d.text === '짧은 쇠판(높은 음)') target = tBarRStill;
    else if (d.text === '긴 쇠판(낮은 음)') target = tBarLStill;
    else if (d.text === '전자석') target = tCoilStill;
    else if (d.text === '초인종 단추') target = tButtonStill;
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
  let push = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let pendingDing = false;
  let pendingDong = false;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = push / 100;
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
    const prev = curU;
    curU = u;
    const pose = K.poseOf(u);

    rodG.position.x = pose.dx;
    spring.set(pose.slen);
    buttonCapG.position.z = -0.015 * u;
    capRing.visible = u > 0.05;

    const rotK = K.clamp(u, 0, 1);
    magnetArrow.visible = u >= 0.05;
    if (magnetArrow.visible) {
      const len = 0.1 + 0.15 * rotK;
      setArrow(magnetArrow, len);
      magnetArrow.position.set(pose.right - 0.02, K.CY, 0.3); // 꼬리를 오른 망치 오른면에 묻고 +x 로 뻗는다
    }
    springArrow.visible = u <= 0.95;
    if (springArrow.visible) {
      const len = 0.1 + 0.15 * (1 - rotK);
      setArrow(springArrow, len);
      springArrow.position.set(pose.left + 0.02, K.CY, 0.3); // 꼬리를 왼 망치 왼면에 묻고 −x 로 뻗는다
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'mag') vis = magnetArrow.visible;
      if (vis && d.arrow === 'spr') vis = springArrow.visible;
      wraps[i]!.visible = vis;
    }

    // 소리 예약: 자동 재생에서 판에 막대가 닿는 순간(정지 중 조작으로는 울리지 않는다)
    if (!stopped() && !manual) {
      if (prev < 0.999 && curU >= 0.999) pendingDing = true;
      if (prev > 0.001 && curU <= 0.001) pendingDong = true;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const pose = K.poseOf(curU);
    const out: MovementNote[] = [];
    out.push({ label: '단추', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '막대 위치(왼쪽=0)', value: pose.dx.toFixed(3) });
    out.push({ label: '용수철 길이', value: pose.slen.toFixed(3) });
    out.push({ label: '지금 울리는 판', value: pose.ding ? '짧은 판(딩)' : pose.dong ? '긴 판(동)' : '—' });
    const principle = [
      '단추를 누르면 전자석이 쇠막대를 당겨 짧은 판을 쳐 높은 음이 나요.',
      '전류가 끊기면 전자석이 힘을 잃고, 용수철이 쇠막대를 밀어 긴 판을 쳐요.',
      '쇠판은 짧을수록 빨리 진동해 높은 음이 나요. 긴 판은 낮은 음이에요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실제 챠임의 덮개를 뺐어요. 실제는 덮개 속에 쇠판이 들어 있어요.' });
    out.push({ label: '메모', value: '전류 점 대신 단추 불빛으로 켜짐을 보였어요.' });
    out.push({ label: '메모', value: '당김 0.06 과 소리 세기는 보기 좋게 크게 그렸고, 쇠판 울림 진동은 생략했어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '단추를 누르고 있으면 쇠막대가 당겨져 짧은 판이 울려요. 떼면 용수철이 되돌려 긴 판을 쳐요.', view: { pos: [-0.25, 1.5, 2.5], target: [-0.15, 1.5, 0] } },
      { id: 'plunger', label: '쇠막대와 자석', hint: '전자석에 전류가 흐르면 쇠막대가 끌려 오른쪽 망치가 짧은 판을 쳐요.', view: { pos: [0.05, 1.5, 1.62], target: [0, 1.46, 0] } },
      { id: 'force', label: '힘과 전류', hint: '전류가 끊기면 용수철이 쇠막대를 밀어 왼 망치가 긴 판을 쳐요. 붉은 화살은 자기력, 초록은 용수철이에요.', view: { pos: [0.3, 1.53, 1.5], target: [0.1, 1.47, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'push', label: '단추', min: 0, max: 100, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '누르기', values: { push: 100 } },
      { label: '놓기', values: { push: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'push') return;
      manual = true;
      blend = null;
      push = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: push / 100, t0: tm };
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
      if (pendingDing) {
        pendingDing = false;
        mdPluck(K.DING_F, 0.15);
      } else if (pendingDong) {
        pendingDong = false;
        mdPluck(K.DONG_F, 0.15);
      }
    },
    view: { pos: [-0.25, 1.5, 2.5], target: [-0.15, 1.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
