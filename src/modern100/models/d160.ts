// 160 벌어지는 스패너 — 엄지 나사를 돌리면 나사의 이가 아래턱의 이를 물어 홈 안을 밀어 턱 사이가 조여진다.
// 설계표 docs/modern100-sheets/160.md · 식은 kit/k160.ts. 자동 T = 6초, 조작 조이기는 모든 단계에서 자세만 바꾼다.
// 너트는 입에 미리 물려 두었고, 홈 옆벽은 위에서 보이지 않아 뺐다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k160';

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

export default function buildD160(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.0));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matJaw = paint(0x6a7480, { roughness: 0.5, metalness: 0.15 });
  const matWorm = paint(0x8a95a0, { roughness: 0.45, metalness: 0.2 });
  const matNut = paint(0xc7a24a, { roughness: 0.4, metalness: 0.3 });

  // ───────────── 머리(홈·위턱 포함 다각형 압출 — 옆벽 생략) ─────────────
  // 모양 y = −세계 z. 턱 안면 10.7°(x 0.50 의 z 0.075 → 끝 0.1559), 입이 열리도록 몸통 웹은 x 0.928 까지
  const headSh = shapeFrom([
    [0.28, 0.31], [0.30, 0.31], [0.30, 0.075], [0.928, 0.075], [0.928, -0.075],
    [0.50, -0.075], [0.9285, -0.1559], [0.9285, -0.31], [0.28, -0.31]
  ]);
  const bodyHead = named(mesh(extrude(headSh, 0.12), matBody), 'bodyHead');
  bodyHead.rotation.x = -Math.PI / 2;
  bodyHead.position.y = 0.24;
  const handle = named(mesh(rboxGeo(-1.55, 0.28, 0.18, 0.3, -0.11, 0.11, 0.03), matBody), 'handle');
  g.add(bodyHead, handle);

  // ───────────── 아래턱(움직임 — s 만큼 x 슬라이드) ─────────────
  const jawSh = shapeFrom([
    [0.4955, 0.3], [0.4955, 0.145], [1.1715, 0.145], [1.1715, 0.3]
  ]);
  const moveJaw = named(mesh(extrude(jawSh, 0.12), matJaw), 'moveJaw');
  moveJaw.rotation.x = -Math.PI / 2;
  moveJaw.position.y = 0.24;
  g.add(moveJaw);
  for (let k = 0; k < 6; k++) {
    const tooth = named(mesh(extrude(shapeFrom([[0.5555 + 0.06 * k, 0.24], [0.6055 + 0.06 * k, 0.24], [0.6055 + 0.06 * k, 0.19], [0.5555 + 0.06 * k, 0.19]]), 0.012), matWorm), `rackT${k}`);
    tooth.position.z = 0.066; // 부모 회전 후 세계 y = 0.30~0.312 — 아래턱 윗면 위 이
    moveJaw.add(tooth);
  }


  // ───────────── 엄지 나사(위층 톱니 원판 — z 축 회전) ─────────────
  const worm = named(new THREE.Group(), 'worm');
  worm.position.set(0.62, 0, -0.215);
  const disc = named(mesh(cylGeo('y', K.WORM_R, 0.312, 0.372, 0, 0), matWorm), 'wormDisc');
  worm.add(disc);
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * DEG;
    const knurl = named(mesh(new THREE.BoxGeometry(0.02, 0.06, 0.012), matBody), `wormKnurl${k}`);
    knurl.position.set(Math.cos(a) * 0.082, 0.342, Math.sin(a) * 0.082);
    knurl.rotation.y = -a;
    worm.add(knurl);
  }
  g.add(worm);

  // ───────────── 너트(고정 — 낀폭면이 x 방향, 회전 0°) ─────────────
  const nut = named(mesh(cylGeo('y', 0.1403, 0.18, 0.28, 0, 0, 6), matNut), 'nut');
  nut.position.set(1.05, 0, 0);
  g.add(nut);

  // ───────────── 힘 화살표 ─────────────
  const rotA = rotArrow(0.1, false); // 엄지 나사 회전 방향(축 = 수직 — 눕혀 수평 링으로, d156 과 같은 방법)
  rotA.position.set(0.62, 0.42, -0.215);
  rotA.rotation.x = -Math.PI / 2;
  g.add(rotA);
  const jawArrow = makeArrowLocal('jawArrow', 0x2f7fd8); // 아래턱 이동 방향(조일 때 −x)
  setArrow(jawArrow, 0.14);
  g.add(jawArrow);

  function makeArrowLocal(name: string, color: number): THREE.Group {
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

  // ───────────── 지시선 끝 표식 ─────────────
  const tHandle = addTip('t_handle', handle, -1.0, 0.30, 0.02);
  const tUpper = addTip('t_upper', g, 0.72, 0.32, 0.16);
  const tMove = addTip('t_move', moveJaw, 0.8, 0.22, 0.06);
  const tWorm = addTip('t_worm', worm, 0, 0.342, 0.09);
  const tRack = addTip('t_rack', moveJaw, 0.58, 0.215, 0.068);
  const tSlot = addTip('t_slot', g, 0.45, 0.31, 0.09);
  const tNut = addTip('t_nut', nut, 0, 0.23, 0.09);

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
    { st: 0, text: '손잡이', target: tHandle, k: 0.6, x: -1.0, y: 0.62, z: 0.5 },
    { st: 0, text: '위턱', target: tUpper, k: 0.6, x: 1.3, y: 0.6, z: -0.45 },
    { st: 0, text: '아래턱', target: tMove, k: 0.6, x: 0.2, y: 0.6, z: -0.5 },
    { st: 0, text: '엄지 나사', target: tWorm, k: 0.6, x: 1.15, y: 0.75, z: 0.45 },
    { st: 1, text: '엄지 나사', target: tWorm, k: 0.5, x: 1.25, y: 0.6, z: 0.35 },
    { st: 1, text: 'rack', target: tRack, k: 0.5, x: 0.35, y: 0.6, z: -0.35 },
    { st: 1, text: '홈', target: tSlot, k: 0.5, x: 0.45, y: 0.6, z: 0.3 },
    { st: 1, text: '아래턱', target: tMove, k: 0.5, x: 0.6, y: 0.6, z: -0.5 },
    { st: 2, text: '위턱', target: tUpper, k: 0.44, x: 1.5, y: 0.6, z: -0.4 },
    { st: 2, text: '아래턱', target: tMove, k: 0.44, x: 0.6, y: 0.6, z: -0.5 },
    { st: 2, text: '너트', target: tNut, k: 0.44, x: 1.6, y: 0.55, z: 0.4 },
    { st: 2, text: '턱 사이', target: null, k: 0.44, x: 1.35, y: 0.75, z: 0.45 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader160');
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
  let turn = 0;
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
      u = turn / 100;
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
    const s = K.slide(u);
    moveJaw.position.x = s;
    worm.rotation.y = K.wormAngle(u) * K.DEG;

    rotA.visible = Math.abs(curDu) > 1e-4;
    jawArrow.visible = Math.abs(curDu) > 1e-4;
    if (jawArrow.visible) {
      jawArrow.rotation.z = curDu > 0 ? Math.PI / 2 : -Math.PI / 2; // 조일 때 −x, 벌릴 때 +x
      jawArrow.position.set(0.86 + s, 0.34, -0.19);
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
    const u = curU;
    const c = K.mod(tm, K.T);
    const s = K.slide(u);
    const out: MovementNote[] = [];
    out.push({ label: '턱 사이', value: (0.243 + s).toFixed(3) });
    out.push({ label: '나사 각', value: `${K.wormAngle(u).toFixed(0)}°` });
    out.push({ label: '아래턱 밀린 거리', value: s.toFixed(3) });
    const phase = manual
      ? curDu > 1e-4
        ? '조여지는 중'
        : curDu < -1e-4
          ? '풀리는 중'
          : u > 0.98
            ? '조인 상태'
            : u < 0.02
              ? '열림'
              : '멈춤'
      : c < 1.5
        ? '조여지는 중'
        : c < 3.5
          ? '조인 상태'
          : c < 5
            ? '풀리는 중'
            : '열림';
    out.push({ label: '단계', value: phase });
    const principle = [
      '엄지 나사의 이가 아래턱의 이를 물어 홈 안을 밀어요.',
      '회전이 직선 미끄럼으로 바뀌어 턱 사이가 벌어지고 좁아져요.',
      '턱 안면이 비스듬히 벌어져 너트 면에 평행하게 닿아 꽉 조여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '너트는 입에 미리 물려 두었어요 — 넣고 빼는 장면은 뺐어요.' });
    out.push({ label: '메모', value: 'rack 이 6개, 엄지 나사는 톱니 무늬 원판이에요(나사선 생략). 나사는 몸통 위 층에서 돌아요.' });
    out.push({ label: '메모', value: '턱 안면의 비스듬함(10.7°)은 실물보다 크게 그렸고, 홈 옆벽은 뺐어요. 슬라이드와 나사각은 모형 값이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '엄지 나사를 돌리면 아래턱이 홈 안을 미끄러져 턱 사이가 벌어지고 좁아져요.', view: { pos: [0.5, 2.2, 2.9], target: [0.0, 0.24, 0] } },
      { id: 'worm', label: '나사', hint: '나사의 이가 아래턱의 이를 물어요. 회전이 직선 미끄럼으로 바뀌는 거예요.', view: { pos: [0.95, 1.15, 1.35], target: [0.78, 0.24, -0.08] } },
      { id: 'jaw', label: '턱과 너트', hint: '턱 안면이 10.7° 비스듬히 벌어져 있어 너트의 엇갈린 면에 평행하게 닿아요.', view: { pos: [1.45, 1.1, 1.2], target: [0.98, 0.26, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '벌리기', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '조이기', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      manual = true;
      blend = null;
      turn = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: turn / 100, t0: tm };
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
    view: { pos: [0.5, 2.2, 2.9], target: [0.0, 0.24, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
