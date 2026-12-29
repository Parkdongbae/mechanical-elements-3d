// 152 창문의 초승달 잠금 — 초승달 판의 나선 모서리가 걸쇠를 감아 안쪽 창틀을 끌어당겨 조인다.
// 설계표 docs/modern100-sheets/152.md · 식은 kit/k152.ts. 자동 T = 8초, 조작 잠그기는 모든 단계에서 위치만으로 그린다.
// 절단 단계는 없다(모든 단계에서 온 모습). 뚜껑 경첩과 달리 판은 축대 구멍 안에서 rotation.z = θ 로 돈다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, rubber } from '../../models/materials';
import { circlePath, extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k152';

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

/** 힘 화살표(몸통·촉을 따로 두고 길이를 scale 로 정한다) */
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
/** 화살표를 len 만큼 세우고 원점에서 dir 방향으로 뻗게 한다 */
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

export default function buildD152(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x6f7a84);
  const matOuter = paint(0x7f9cae);
  const matInner = paint(0x9fb3bd);
  const matDark = darkSteel({ color: 0x6f7a84 });
  const matCrescent = paint(0xf08c1e);
  const matCatch = paint(0x2f7fd8);
  const matStrip = rubber();

  // ───────────── 창 틀(고정) ─────────────
  const winFrameL = named(mesh(boxGeo(-1.95, -1.8, 0.55, 2.85, -0.29, 0.44), matFrame), 'winFrameL');
  const winFrameR = named(mesh(boxGeo(1.8, 1.95, 0.55, 2.85, -0.29, 0.44), matFrame), 'winFrameR');
  const winSill = named(mesh(boxGeo(-1.8, 1.8, 0.55, 0.7, -0.29, 0.44), matFrame), 'winSill');
  const winHead = named(mesh(boxGeo(-1.8, 1.8, 2.7, 2.85, -0.29, 0.44), matFrame), 'winHead');
  g.add(winFrameL, winFrameR, winSill, winHead);

  // ───────────── 바깥 창틀(고정) · 문지름 · 걸쇠 ─────────────
  const sashOuter = named(
    mesh(
      merge([
        boxGeo(0.25, 0.4, 0.7, 2.7, -0.22, -0.18),
        boxGeo(1.6, 1.75, 0.7, 2.7, -0.22, -0.18),
        boxGeo(0.25, 1.75, 0.7, 0.84, -0.22, -0.18),
        boxGeo(0.25, 1.75, 2.56, 2.7, -0.22, -0.18)
      ]),
      matOuter
    ),
    'sashOuter'
  );
  const strip = named(mesh(boxGeo(0.4, 0.43, 0.84, 2.56, -0.2, -0.15), matStrip), 'strip');
  const catchM = named(
    mesh(merge([cylGeo('z', K.RP, -0.18, 0.375, K.CX, K.CY), cylGeo('z', 0.035, 0.36, 0.375, K.CX, K.CY)]), matCatch),
    'catch'
  );
  g.add(sashOuter, strip, catchM);

  // ───────────── 안쪽 창틀(움직임: 닫힘 자세로 만들고 position.x 로 옮긴다) ─────────────
  const sashInnerG = named(new THREE.Group(), 'sashInnerG');
  const px0 = K.PX_CLOSED;
  const inner = named(
    mesh(
      merge([
        boxGeo(px0 - 1.7, px0 - 1.55, 0.7, 2.7, 0.34, 0.38),
        boxGeo(px0 - 0.075, px0 + 0.075, 0.7, 2.7, 0.34, 0.38),
        boxGeo(px0 - 1.7, px0 + 0.075, 0.7, 0.84, 0.34, 0.38),
        boxGeo(px0 - 1.7, px0 + 0.075, 2.56, 2.7, 0.34, 0.38)
      ]),
      matInner
    ),
    'sashInner'
  );
  const boss = named(
    mesh(merge([cylGeo('z', 0.05, 0.38, 0.44, 0, 0), cylGeo('z', 0.062, 0.44, 0.455, 0, 0)]), matDark),
    'boss'
  );
  boss.position.set(px0, K.CY, 0);
  sashInnerG.add(inner, boss);

  // ───────────── 초승달 판(축대 둘레 rotation.z = θ, 판은 sashInnerG 의 자식) ─────────────
  const crescentG = named(new THREE.Group(), 'crescentG');
  crescentG.position.set(px0, K.CY, 0);
  const N = 30;
  const SWEEP = (K.BETA_MAX - K.BETA_MIN) / K.DEG; // 팔 각도 137.5°
  const sh = new THREE.Shape();
  for (let i = 0; i <= N; i++) {
    const b = K.BETA_MIN / K.DEG + (SWEEP * i) / N;
    const x = K.Ro(b) * Math.cos(b * K.DEG);
    const y = K.Ro(b) * Math.sin(b * K.DEG);
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.lineTo(K.Ri(K.BETA_MAX / K.DEG) * Math.cos(K.BETA_MAX), K.Ri(K.BETA_MAX / K.DEG) * Math.sin(K.BETA_MAX));
  for (let i = N; i >= 0; i--) {
    const b = K.BETA_MIN / K.DEG + (SWEEP * i) / N;
    sh.lineTo(K.Ri(b) * Math.cos(b * K.DEG), K.Ri(b) * Math.sin(b * K.DEG));
  }
  const rm = (K.Ri(K.BETA_MIN / K.DEG) + K.Ro(K.BETA_MIN / K.DEG)) / 2;
  const am = K.BETA_MIN; // 라디안(도로 바꾸면 끝단 캡이 어긋난다)
  sh.absarc(rm * Math.cos(am), rm * Math.sin(am), 0.03, am + 180 * K.DEG, am + 360 * K.DEG, false);
  sh.closePath();
  sh.holes.push(circlePath(0, 0, 0.058));
  const plate = named(mesh(extrude(sh, K.PLATE_T, 0, 12).translate(0, 0, K.PLATE_Z0 + K.PLATE_T / 2), matCrescent), 'crescent');
  crescentG.add(plate);
  sashInnerG.add(crescentG);
  g.add(sashInnerG);

  // ───────────── 힘 화살표 ─────────────
  const rotArrow = makeArrow('rotArrow', 0x7a4fd0); // 손잡이 돌리는 힘(판 자식, 접선)
  rotArrow.position.set((K.Ro(K.BETA_MIN / K.DEG) + 0.05) * Math.cos(K.BETA_MIN), (K.Ro(K.BETA_MIN / K.DEG) + 0.05) * Math.sin(K.BETA_MIN), 0.42);
  rotArrow.rotation.z = K.BETA_MIN; // 끝단 접선(닫는 쪽): 위 화살(+90° 보정)이 β+90° 방향을 가리키게
  crescentG.add(rotArrow);
  const pressArrow = makeArrow('pressArrow', 0x2f7fd8); // 창틀 조이는 힘(−x)
  pressArrow.rotation.z = Math.PI / 2;
  g.add(pressArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  addTip('t_outer0', g, 1.0, 2.63, -0.18);
  const tInner0 = addTip('t_inner0', sashInnerG, -0.9, 2.63, 0.36);
  const backR = K.Ro(K.BETA_MAX / K.DEG);
  const tCre0 = addTip('t_cre0', crescentG, backR * Math.cos(K.BETA_MAX), backR * Math.sin(K.BETA_MAX), 0.4);
  addTip('t_catch0', g, K.CX, K.CY, 0.375);
  const tCre1 = addTip('t_cre1', crescentG, K.Ro(K.BETA_MIN / K.DEG) * Math.cos(K.BETA_MIN), K.Ro(K.BETA_MIN / K.DEG) * Math.sin(K.BETA_MIN), 0.41);
  addTip('t_catch1', g, K.CX, K.CY, 0.375);
  const tSpiral1 = addTip('t_spiral1', crescentG, K.Ri(60) * Math.cos(60 * K.DEG), K.Ri(60) * Math.sin(60 * K.DEG), 0.415);
  addTip('t_strip1', g, 0.4075, 1.4, -0.17);
  addTip('t_boss1', sashInnerG, px0, K.CY, 0.455);
  const tSpiral2 = addTip('t_spiral2', crescentG, K.Ri(10) * Math.cos(10 * K.DEG), K.Ri(10) * Math.sin(10 * K.DEG), 0.415);
  addTip('t_catch2', g, K.CX, K.CY, 0.375);
  const tBoss = addTip('t_boss', sashInnerG, px0, K.CY, 0.455);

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
    arrow?: 'rot' | 'press';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '바깥 창틀', target: null, k: 0.62, x: 0.95, y: 2.45, z: 0.35 },
    { st: 0, text: '안쪽 창틀', target: tInner0, k: 0.62, x: -1.05, y: 2.45, z: 0.45 },
    { st: 0, text: '초승달 손잡이', target: tCre0, k: 0.62, x: 0.45, y: 2.35, z: 0.5 },
    { st: 0, text: '걸쇠', target: null, k: 0.62, x: -0.35, y: 1.95, z: 0.45 },
    { st: 1, text: '초승달 손잡이', target: tCre1, k: 0.5, x: 0.75, y: 2.15, z: 0.45 },
    { st: 1, text: '걸쇠', target: null, k: 0.5, x: -0.25, y: 1.85, z: 0.4 },
    { st: 1, text: '나선 모서리', target: tSpiral1, k: 0.5, x: 0.85, y: 1.35, z: 0.4 },
    { st: 1, text: '문지름', target: null, k: 0.5, x: 0.62, y: 1.15, z: 0.35 },
    { st: 1, text: '축대', target: tBoss, k: 0.5, x: 0.25, y: 2.1, z: 0.4 },
    { st: 2, text: '손잡이 돌리는 힘', target: null, k: 0.44, x: 0.3, y: 1.95, z: 0.5, arrow: 'rot' },
    { st: 2, text: '창틀 조이는 힘', target: null, k: 0.44, x: 0.98, y: 1.25, z: 0.5, arrow: 'press' },
    { st: 2, text: '나선 모서리(접촉)', target: tSpiral2, k: 0.44, x: 0.78, y: 1.42, z: 0.42 },
    { st: 2, text: '걸쇠', target: null, k: 0.44, x: 0.1, y: 1.85, z: 0.42 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader152');
  g.add(noLeader);
  // 걸쇠·바깥 창틀 이름표의 점(고정)
  const tCatchStill = addTip('t_catchStill', g, K.CX, K.CY, 0.375);
  const tOuterStill = addTip('t_outerStill', g, 1.0, 2.63, -0.18);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    let target: THREE.Object3D = noLeader;
    if (d.target !== null) target = d.target;
    else if (d.text === '걸쇠') target = tCatchStill;
    else if (d.text === '바깥 창틀') target = tOuterStill;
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
  let lock = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = lock / 100;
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
    curU = u;
    const pose = K.poseOf(u);

    sashInnerG.position.x = pose.px - K.PX_CLOSED;
    crescentG.rotation.z = pose.th;

    const rotK = K.clamp((u - 0.5) / 0.5, 0, 1);
    rotArrow.visible = u > 0.5 && rotK < 0.999;
    if (rotArrow.visible) setArrow(rotArrow, 0.12 + 0.12 * rotK);
    pressArrow.visible = pose.inContact;
    if (pressArrow.visible) {
      const len = 0.1 + (0.28 * pose.press) / 0.0883;
      setArrow(pressArrow, len);
      pressArrow.position.set(pose.px + 0.175, K.CY, 0.46);
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'rot') vis = rotArrow.visible;
      if (vis && d.arrow === 'press') vis = pressArrow.visible;
      wraps[i]!.visible = vis;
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
    out.push({ label: '잠그기', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '손잡이 각', value: `${((pose.th - K.TH_OPEN) / K.DEG).toFixed(0)}°/160°` });
    out.push({ label: '창틀 위치(닫힘=0)', value: `${(pose.px - K.PX_CLOSED).toFixed(3)}` });
    out.push({ label: '캠 당김(모형)', value: pose.press.toFixed(3) });
    out.push({ label: '두 기둥 사이', value: `${(pose.px + 0.075 - 0.4).toFixed(2)}` });
    const principle = [
      '두 창틀이 겹쳐지고 초승달 손잡이가 돌아가면 잠겨요. 손잡이 모서리가 걸쇠를 감는 게 열쇠예요.',
      '초승달 판의 곡선 모서리는 나선이라, 돌아간 만큼 걸쇠를 밀어 안쪽 창틀을 끌어당겨요.',
      '잠긴 자세에서는 걸쇠가 판 끝단 모서리에 막혀 창틀을 밀어도 열리지 않아요. 손잡이를 돌려야 모서리가 걸쇠를 놓아 줘요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '유리는 투명 재질을 쓰지 않기 위해 뺐어요.' });
    out.push({ label: '메모', value: '나선 모서리와 걸쇠의 접촉을 반지름 방향으로 단순하게 계산했어요. 당김 0.088 도 실제(약 0.003~0.004)보다 20배 이상 크게 그렸어요.' });
    out.push({ label: '메모', value: '손잡이 모양·걸쇠 높이·돌아가는 각도는 제품마다 달라요. 이 모형은 초승달 모양에 160° 돌아가는 것을 골랐어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '안쪽 창틀을 밀어 닫고 초승달 손잡이를 돌리면 두 창틀이 조여요.', view: { pos: [0.15, 1.75, 5.4], target: [0, 1.7, 0] } },
      { id: 'latch', label: '잠금 장치', hint: '초승달 판의 곡선 모서리가 걸쇠를 감아 안쪽 창틀을 바깥 창틀 쪽으로 끌어당겨요.', view: { pos: [0.95, 1.95, 1.8], target: [0.42, 1.62, 0] } },
      { id: 'cam', label: '나선 캠', hint: '모서리가 나선이라 돌아갈수록 걸쇠를 점점 축 쪽으로 밀어 창틀을 조여요.', view: { pos: [0.85, 1.78, 1.2], target: [0.46, 1.63, 0] } }
    ],
    setStage,
    controls: [{ id: 'lock', label: '잠그기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { lock: 0 } },
      { label: '반', values: { lock: 50 } },
      { label: '잠금', values: { lock: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lock') return;
      manual = true;
      blend = null;
      lock = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: lock / 100, t0: tm };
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
    view: { pos: [0.15, 1.75, 5.4], target: [0, 1.7, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
