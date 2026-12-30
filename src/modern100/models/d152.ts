// 152 창문의 초승달 잠금 — 안쪽 창틀의 초승달 판이 돌면서 앞면의 비스듬한 면(나선면)으로 바깥 창틀의 걸쇠 밑을 지나 두 창틀을 앞뒤로 당긴다.
// 설계표 docs/modern100-sheets/152.md · 식은 kit/k152.ts. 자동 T = 8초, 조작 잠그기는 모든 단계에서 위치만으로 그린다.
// 유리는 반투명 대신 옅은 하늘색 불투명 판.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, darkSteel, glow, paint, plastic, rubber } from '../../models/materials';
import { creased, extrude, lathe, merge, mesh, rodProfile, roundedRect, stadiumShape, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k152';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 모서리 둥근 막대(x0~x1, y0~y1, z0~z1) */
function bar(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.022, c = 0.012): THREE.BufferGeometry {
  return extrude(roundedRect(x0, y0, x1, y1, r), z1 - z0, c, 6).translate(0, 0, (z0 + z1) / 2);
}

/** 축이 z 인 회전체: 반지름 r, z0~z1, 위 모서리 모따기 */
function disc(r: number, z0: number, z1: number, x = 0, y = 0, c = 0.008): THREE.BufferGeometry {
  return lathe(rodProfile(r, z0, z1, 0, c), 40).rotateX(Math.PI / 2).translate(x, y, 0);
}

/** 십자 홈 나사 머리: 머리와 홈(따로) */
function screw(x: number, y: number, z: number, r: number): { head: THREE.BufferGeometry; slot: THREE.BufferGeometry } {
  return {
    head: disc(r, z, z + 0.016, x, y, 0.007),
    slot: merge([
      bar(x - r * 0.65, x + r * 0.65, y - r * 0.13, y + r * 0.13, z + 0.014, z + 0.018, 0.002, 0),
      bar(x - r * 0.13, x + r * 0.13, y - r * 0.65, y + r * 0.65, z + 0.014, z + 0.018, 0.002, 0)
    ])
  };
}

/**
 * 판 로컬 각을 따라 단면 (r, z) 다각형을 이어 만든 부채꼴 입체. 단면은 각마다 다를 수 있다.
 * 단면은 (r, z) 평면에서 반시계.
 */
function sectorSolid(a0: number, a1: number, n: number, prof: (deg: number) => V2[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= n; i++) {
    const d = a0 + ((a1 - a0) * i) / n;
    const c = Math.cos(d * DEG);
    const s = Math.sin(d * DEG);
    rings.push(prof(d).map(([r, z]) => v3(r * c, r * s, z)));
  }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const m = rings[0]!.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const j1 = (j + 1) % m;
      const a = rings[i]![j]!;
      const b = rings[i]![j1]!;
      const c = rings[i + 1]![j1]!;
      const d = rings[i + 1]![j]!;
      // 단면이 (r, z) 반시계이고 각이 늘어나는 쪽으로 이으면 바깥이 앞면
      tri(a, c, b);
      tri(a, d, c);
    }
  }
  for (const [i, flip] of [[0, false], [n, true]] as const) {
    const pr = prof(i === 0 ? a0 : a1).map(([r, z]) => new THREE.Vector2(r, z));
    for (const f of THREE.ShapeUtils.triangulateShape(pr, [])) {
      const [p, q, w] = f.map((k) => rings[i]![k]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const [pa, pb, pc] = f.map((k) => pr[k]!) as [THREE.Vector2, THREE.Vector2, THREE.Vector2];
      const ccw = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x) > 0;
      // (r, z) 반시계 삼각형의 법선은 −접선 방향 → 앞 끝은 그대로, 뒤 끝은 뒤집는다
      if (ccw !== flip) tri(p, q, w);
      else tri(p, w, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 34);
}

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
  const shaft = named(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 14), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.06, 1, 18), m), `${name}Head`);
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
/** 화살표를 len 만큼 세우고 원점에서 +Y 로 뻗게 한다 */
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.12, Math.max(0.02, 0.5 * len));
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
  g.add(floorStand(4.3, 1.1));

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x5b6773);
  const matTrack = aluminum();
  const matOuter = paint(0x93a3b1);
  const matInner = paint(0xe6e9ec, { roughness: 0.35 });
  const matGlass = paint(0xb7d8ea, { roughness: 0.08, metalness: 0.15 });
  const matGasket = rubber();
  const matBase = aluminum({ color: 0xc9d0d8 });
  const matHub = chrome({ roughness: 0.18 });
  const matScrew = darkSteel();
  const matSlot = plastic(0x15171a);
  const matCrescent = paint(0xf08c1e);
  const matRamp = paint(0xffd27a, { roughness: 0.3 });
  const matGrip = plastic(0x2a2e34);
  const matCatch = paint(0x2f7fd8, { metalness: 0.35, roughness: 0.3 });
  const matStrip = rubber();

  // ───────────── 창 틀(고정): 옆 기둥·위·아래 + 두 줄 레일 ─────────────
  const winFrameL = named(mesh(bar(-1.96, -1.8, 0.38, 2.86, -0.29, 0.3), matFrame), 'winFrameL');
  const winFrameR = named(mesh(bar(1.8, 1.96, 0.38, 2.86, -0.29, 0.3), matFrame), 'winFrameR');
  const winSill = named(mesh(bar(-1.8, 1.8, 0.38, 0.56, -0.29, 0.34), matFrame), 'winSill');
  const winHead = named(mesh(bar(-1.8, 1.8, 2.68, 2.86, -0.29, 0.3), matFrame), 'winHead');
  const rails = named(
    mesh(merge([bar(-1.8, 1.8, 0.56, 0.59, -0.115, -0.085, 0.006, 0.004), bar(-1.8, 1.8, 0.56, 0.59, 0.1, 0.13, 0.006, 0.004)]), matTrack),
    'rails'
  );
  g.add(winFrameL, winFrameR, winSill, winHead, rails);
  // 창이 붙는 벽의 작은 토막(창틀 아래): 창틀이 바닥판 위에 서게 한다
  g.add(named(mesh(bar(-2.02, 2.02, 0.18, 0.38, -0.25, 0.26, 0.015, 0.008), paint(0xd9d3c7, { roughness: 0.8 })), 'wallStub'));

  // ───────────── 바깥 창틀(고정): 오른쪽 창짝과 왼쪽 창짝 ─────────────
  const OZ0 = -0.2;
  const sashOuter = named(
    mesh(
      merge([
        bar(0.0, 0.46, 0.59, 2.67, OZ0, 0),
        bar(1.62, 1.79, 0.59, 2.67, OZ0, 0),
        bar(0.44, 1.64, 0.59, 0.81, OZ0, -0.004),
        bar(0.44, 1.64, 2.5, 2.67, OZ0, -0.004),
        bar(-1.79, -1.63, 0.59, 2.67, OZ0, -0.01),
        bar(-0.84, -0.7, 0.59, 2.67, OZ0, -0.01),
        bar(-1.65, -0.82, 0.59, 0.81, OZ0, -0.014),
        bar(-1.65, -0.82, 2.5, 2.67, OZ0, -0.014)
      ]),
      matOuter
    ),
    'sashOuter'
  );
  const glassO = named(mesh(merge([bar(0.46, 1.62, 0.81, 2.5, -0.12, -0.09, 0.005, 0),bar(-1.63, -0.84, 0.81, 2.5, -0.12, -0.09, 0.005, 0)]), matGlass), 'glassOuter');
  const gasket = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const s = roundedRect(x0, y0, x1, y1, 0.02);
    const hole = roundedRect(x0 + 0.028, y0 + 0.028, x1 - 0.028, y1 - 0.028, 0.012);
    s.holes.push(hole);
    return extrude(s, z1 - z0, 0.004, 6).translate(0, 0, (z0 + z1) / 2);
  };
  const gasketO = named(mesh(merge([gasket(0.46, 1.62,0.81, 2.5, -0.089, -0.055), gasket(-1.63, -0.84, 0.81, 2.5, -0.089, -0.055)]), matGasket), 'gasketOuter');
  // 문지름: 바깥 창틀 중간 기둥 앞면. 두 창틀 사이 틈만큼 눌린다
  const GAP0 = K.FACE0 - K.SASH_T;
  const strip = named(mesh(merge([bar(0.07, 0.14, 0.82, 2.48, 0, GAP0, 0.015, 0.006)]), matStrip), 'strip');
  g.add(sashOuter, glassO, gasketO, strip);

  // ───────────── 걸쇠(바깥 창틀에 나사로 고정): ㄱ자로 꺾은 쇠띠 한 장 + 끝 돌기 ─────────────
  // 좌표는 잠금 장치 로컬(원점 = 잠금 축, 바깥 창틀 앞면 z = 0)이고 묶음을 K.S 배로 줄인다
  const catchG = named(new THREE.Group(), 'catchG');
  catchG.position.set(K.PX, K.CY, 0);
  catchG.scale.setScalar(K.S);
  g.add(catchG);
  const nibX = 0.285;
  const NIB = K.NIB_Z / K.S;
  const LIP0 = NIB + 0.047;
  {
    // (x, z) 옆모습을 그려 y 로 밀어낸다: 창틀에 붙는 밑판 → 앞으로 선 벽 → 초승달 앞을 덮는 혀
    const L = new THREE.Shape();
    L.moveTo(0.33, 0.001);
    L.lineTo(0.49, 0.001);
    L.lineTo(0.49, LIP0 + 0.005);
    L.quadraticCurveTo(0.49, LIP0 + 0.05, 0.445, LIP0 + 0.05);
    L.lineTo(nibX - 0.045, LIP0 + 0.05);
    L.quadraticCurveTo(nibX - 0.062, LIP0 + 0.025, nibX - 0.045, LIP0);
    L.lineTo(0.432, LIP0);
    L.lineTo(0.432, 0.036);
    L.lineTo(0.33, 0.036);
    L.closePath();
    const strap = extrude(L, 0.15, 0.008, 10).rotateX(Math.PI / 2);
    const nib = lathe(
      [
        [0, NIB + 0.002],
        [0.014, NIB + 0.006],
        [0.026, NIB + 0.014],
        [0.033, NIB + 0.024],
        [0.035, NIB + 0.036],
        [0.035, LIP0 + 0.01],
        [0, LIP0 + 0.01]
      ],
      32
    )
      .rotateX(Math.PI / 2)
      .translate(nibX, 0, 0);
    const flange = extrude(roundedRect(0.33, -0.2, 0.49, 0.2, 0.05), 0.035, 0.008, 10).translate(0, 0, 0.0175);
    const catchM = named(mesh(merge([flange, strap, nib]), matCatch), 'catch');
    const s1 = screw(0.385, 0.14, 0.035, 0.035);
    const s2 = screw(0.385, -0.14, 0.035, 0.035);
    catchG.add(catchM, named(mesh(merge([s1.head, s2.head]), matScrew), 'catchScrews'), named(mesh(merge([s1.slot, s2.slot]), matSlot), 'catchSlots'));
  }

  // ───────────── 안쪽 창틀(움직임): 닫힌 자리, 앞면 z = 0 으로 만들고 x·z 로 옮긴다 ─────────────
  const sashInnerG = named(new THREE.Group(), 'sashInnerG');
  const inner = named(
    mesh(
      merge([
        bar(-0.24, 0.12, 0.59, 2.67, -K.SASH_T, 0),
        bar(-1.25, -1.08, 0.59, 2.67, -K.SASH_T, 0),
        bar(-1.09, -0.23, 0.59, 0.81, -K.SASH_T, -0.004),
        bar(-1.09, -0.23, 2.5, 2.67, -K.SASH_T, -0.004),
        // 손가락을 거는 홈 둘레의 도드라진 테(왼쪽 기둥)
        bar(-1.215, -1.12, 1.42, 1.78, -0.002, 0.014, 0.04, 0.006)
      ]),
      matInner
    ),
    'sashInner'
  );
  const grooveInner = named(mesh(bar(-1.19, -1.145, 1.46, 1.74, 0.012, 0.018, 0.02, 0.002), matGrip), 'fingerGrip');
  const glassI = named(mesh(bar(-1.08, -0.24, 0.81, 2.5, -0.1, -0.07, 0.005, 0), matGlass), 'glassInner');
  const gasketI = named(mesh(gasket(-1.08, -0.24, 0.81, 2.5, -0.069, -0.032), matGasket), 'gasketInner');
  sashInnerG.add(inner, grooveInner, glassI, gasketI);

  // ───────────── 잠금 몸통(받침판·나사·축대) — 안쪽 창틀 앞면 ─────────────
  // 원점 = 잠금 축, z = 0 은 안쪽 창틀 앞면. 창틀에 견주어 실물 비율이 되게 K.S 배
  const lockG = named(new THREE.Group(), 'lockG');
  lockG.position.set(K.PX, K.CY, 0);
  lockG.scale.setScalar(K.S);
  sashInnerG.add(lockG);
  const lockBase = named(mesh(extrude(stadiumShape(0, -0.45, 0, 0.45, 0.115), 0.045, 0.014, 24).translate(0, 0, 0.0225), matBase), 'lockBase');
  const sa = screw(0, 0.47, 0.045, 0.045);
  const sb = screw(0, -0.47, 0.045, 0.045);
  const boss = named(
    mesh(
      merge([
        disc(0.105, 0.045, 0.068),
        disc(0.058, 0.068, 0.205),
        disc(0.074, 0.19, 0.22, 0, 0, 0.015)
      ]),
      matHub
    ),
    'boss'
  );
  const bossSlot = named(mesh(bar(-0.045, 0.045, -0.009, 0.009, 0.217, 0.223, 0.004, 0), matSlot), 'bossSlot');
  lockG.add(lockBase,named(mesh(merge([sa.head, sb.head]), matScrew), 'baseScrews'), named(mesh(merge([sa.slot, sb.slot]), matSlot), 'baseSlots'), boss, bossSlot);

  // ───────────── 초승달 손잡이(축대 둘레, rotation.z = −θ) ─────────────
  const crescentG = named(new THREE.Group(), 'crescentG');
  const R_HUB = 0.062; // 축대(r .058)와 틈
  const R_IN = 0.2;
  const R_RIDGE = 0.335;
  const R_OUT = 0.4;
  const B0 = K.TH_TOUCH;
  const B1 = K.BETA_END;
  /** 양 끝이 뾰족해지는 바깥 반지름 */
  const rOut = (d: number): number => R_RIDGE + 0.012 + (R_OUT - R_RIDGE - 0.012) * K.smooth(Math.min((d - B0) / 30, (B1 - d) / 30));
  const N = 100;
  // 몸(낮은 면)
  const web = sectorSolid(B0, B1, N, () => [
    [R_HUB, K.Z_BACK],
    [R_IN, K.Z_BACK],
    [R_IN, 0.096],
    [R_HUB, 0.096]
  ]);
  // 바깥 테두리 턱: 걸쇠 끝을 감싸 창틀이 옆으로 밀리지 않게 한다
  const rim = sectorSolid(B0, B1, N, (d) => [
    [R_RIDGE, K.Z_BACK],
    [rOut(d), K.Z_BACK],
    [rOut(d), K.hOf(d) + K.RIDGE - 0.008],
    [rOut(d) - 0.008, K.hOf(d) + K.RIDGE],
    [R_RIDGE, K.hOf(d) + K.RIDGE]
  ]);
  const plate = named(mesh(merge([web, rim]), matCrescent), 'crescent');
  // 나선면(비스듬한 면): 각이 커질수록 높아진다
  const ramp = named(
    mesh(
      sectorSolid(B0, B1, N, (d) => [
        [R_IN, K.Z_BACK],
        [R_RIDGE, K.Z_BACK],
        [R_RIDGE, K.hOf(d)],
        [R_IN, K.hOf(d)]
      ]),
      matRamp
    ),
    'ramp'
  );
  // 손잡이 팔(로컬 −110°)과 검은 손잡이 끝
  const LEV = -110 * DEG;
  const armShape = new THREE.Shape();
  {
    const c = Math.cos(LEV);
    const s = Math.sin(LEV);
    const P = (r: number, w: number): [number, number] => [r * c - w * s, r * s + w * c];
    armShape.moveTo(...P(0.07, -0.07));
    armShape.lineTo(...P(0.5, -0.042));
    armShape.lineTo(...P(0.5, 0.042));
    armShape.lineTo(...P(0.07, 0.07));
    armShape.closePath();
  }
  const hubRing = new THREE.Shape();
  hubRing.absarc(0, 0, 0.13, 0, Math.PI * 2, false);
  const hubHole = new THREE.Path();
  hubHole.absarc(0, 0, R_HUB, 0, Math.PI * 2, true);
  hubRing.holes.push(hubHole);
  const lever = named(
    mesh(
      merge([
        extrude(armShape, 0.05, 0.014, 8).translate(0, 0, 0.121),
        extrude(hubRing, 0.09, 0.012, 40).translate(0, 0, 0.115)
      ]),
      matCrescent
    ),
    'lever'
  );
  const grip = named(
    mesh(
      extrude(stadiumShape(0.42 * Math.cos(LEV), 0.42 * Math.sin(LEV), 0.62 * Math.cos(LEV), 0.62 * Math.sin(LEV), 0.063), 0.095, 0.035, 20, 4).translate(0, 0, 0.13),
      matGrip
    ),
    'grip'
  );
  crescentG.add(plate, ramp, lever, grip);
  lockG.add(crescentG);
  g.add(sashInnerG);

  // ───────────── 힘 화살표 ─────────────
  // 손잡이 돌리는 힘: 팔이 가는 쪽에 굽은 화살, 판과 함께 돈다. 잠글 때(dir 1)는 시계 방향, 풀 때(dir −1)는 반대
  const makeRot = (name: string, dir: 1 | -1): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const m = glow(0x7a4fd0, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const R = 0.5;
    const start = dir > 0 ? LEV - 44 * DEG : LEV + 12 * DEG;
    const tip = dir > 0 ? start : start + 32 * DEG;
    const arc = new THREE.TorusGeometry(R, 0.022, 10, 32, 32 * DEG);
    arc.rotateZ(start);
    const head = new THREE.ConeGeometry(0.058, 0.12, 18);
    const tx = dir * Math.sin(tip);
    const ty = -dir * Math.cos(tip);
    head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(tx, ty, 0)));
    head.translate(R * Math.cos(tip) + tx * 0.05, R * Math.sin(tip) + ty * 0.05, 0);
    for (const geo of [arc, head]) {
      geo.translate(0, 0, 0.19);
      const me = mesh(geo, m);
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
  };
  const rotArrow = makeRot('rotArrow', 1);
  const backArrow = makeRot('backArrow', -1);
  crescentG.add(rotArrow, backArrow);
  // 창을 미는 힘(손): 손가락 홈 앞에서 창이 가는 쪽으로
  const slideArrow = makeArrow('slideArrow', 0x7a4fd0);
  g.add(slideArrow);
  const pressArrow = makeArrow('pressArrow', 0x2f7fd8); // 창틀 조이는 힘(−z)
  pressArrow.rotation.x = -Math.PI / 2;
  pressArrow.scale.setScalar(K.S);
  g.add(pressArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tOuter0 = addTip('t_outer0', g, 1.1, 2.6, 0);
  const tInner0 = addTip('t_inner0', sashInnerG, -0.7, 2.6, 0);
  const tCre0 = addTip('t_cre0', lockG, -0.02, -0.105, 0.161);
  const tCre1 = addTip('t_cre1', lockG, -0.02, -0.105, 0.161);
  const tCatch = addTip('t_catch', catchG, 0.4, 0, LIP0 + 0.05);
  // 나선면의 보이는 곳(걸쇠 바로 아래쪽). 걸쇠에 닿는 점은 걸쇠 뒤에 숨으므로 그 옆을 가리킨다(apply 에서 따라간다)
  const tRamp = addTip('t_ramp', lockG, 0, 0, K.H0);
  const tStrip = addTip('t_strip1', g, 0.134, 1.33, 0.012);
  const tBoss = addTip('t_boss', lockG, 0, 0, 0.22);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 화살표와 함께(또는 닿았을 때만) 보이는 이름표 */
    arrow?: 'rot' | 'press' | 'slide';
    /** 안쪽 창틀을 따라 옆으로 가는 이름표 */
    follow?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '바깥 창틀', target: tOuter0, k: 0.66, x: 1.15, y: 2.28, z: 0.3 },
    { st: 0, text: '안쪽 창틀', target: tInner0, k: 0.66, x: -0.7, y: 2.28, z: 0.45, follow: true },
    { st: 0, text: '초승달 손잡이', target: tCre0, k: 0.66, x: -0.75, y: 1.2, z: 0.45, follow: true },
    { st: 0, text: '걸쇠', target: tCatch, k: 0.66, x: 0.68, y: 1.42, z: 0.45 },
    { st: 0, text: '창을 미는 힘', target: null, k: 0.66, x: -1.28, y: 1.94, z: 0.55, arrow: 'slide' },
    { st: 1, text: '초승달 손잡이', target: tCre1, k: 0.27, x: -0.25, y: 1.4, z: 0.36, follow: true },
    { st: 1, text: '걸쇠', target: tCatch, k: 0.27, x: 0.4, y: 1.66, z: 0.36 },
    { st: 1, text: '나선 모서리', target: tRamp, k: 0.27, x: 0.32, y: 1.86, z: 0.32 },
    { st: 1, text: '문지름', target: tStrip, k: 0.27, x: 0.34, y: 1.27, z: 0.28 },
    { st: 1, text: '축대', target: tBoss, k: 0.27, x: -0.18, y: 1.95, z: 0.36, follow: true },
    { st: 2, text: '손잡이 돌리는 힘', target: null, k: 0.22, x: 0.3, y: 1.95, z: 0.33, arrow: 'rot' },
    { st: 2, text: '창틀 조이는 힘', target: null, k: 0.22, x: -0.13, y: 1.26, z: 0.36, arrow: 'press' },
    { st: 2, text: '나선 모서리(접촉)', target: tRamp, k: 0.22, x: 0.32, y: 1.33, z: 0.32, arrow: 'press' },
    { st: 2, text: '걸쇠', target: tCatch, k: 0.22, x: 0.46, y: 1.92, z: 0.32 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader152');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target ?? noLeader));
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
  let prevU = 0;
  let dir: 1 | -1 = 1;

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

    sashInnerG.position.set(pose.xoff, 0, pose.face);
    crescentG.rotation.z = -pose.th * DEG;
    // 문지름: 안쪽 창틀이 바로 앞에 있을 때(겹친 자리) 틈만큼 눌린다
    strip.scale.z = pose.xoff > -0.04 ? pose.gap / GAP0 : 1;

    // 지금 가는 방향: 자동은 시간표로, 조작·되돌아가기는 값이 바뀐 쪽으로
    if (!manual && blend === null) dir = K.mod(tm, K.T) < 4.5 ? 1 : -1;
    else if (u > prevU + 1e-6) dir = 1;
    else if (u < prevU - 1e-6) dir = -1;
    prevU = u;
    const turning = u > 0.5005 && u < 0.999;
    rotArrow.visible = turning && dir > 0;
    backArrow.visible = turning && dir < 0;
    slideArrow.visible = u > 0.002 && u < 0.498;
    if (slideArrow.visible) {
      const len = 0.42;
      setArrow(slideArrow, len);
      slideArrow.rotation.z = (-dir * Math.PI) / 2;
      slideArrow.position.set(pose.xoff - 1.17 - (dir * len) / 2, 1.76, pose.face + 0.09);
    }
    // 걸쇠 아래(세계 각 −50°)의 나선면 점. 판이 거기 없으면 판 위의 가장 가까운 각
    const aDeg = K.clamp(-50, K.TH_TOUCH - pose.th + 12, K.BETA_END - pose.th - 12);
    const aTip = aDeg * DEG;
    tRamp.position.set(0.25 * Math.cos(aTip), 0.25 * Math.sin(aTip), K.hOf(aDeg + pose.th));
    pressArrow.visible = pose.inContact && stage > 0;
    if (pressArrow.visible) {
      const len = 0.14 + (0.24 * pose.press) / K.PULL;
      setArrow(pressArrow, len);
      pressArrow.position.set(K.PX, 1.24, pose.face + len * K.S);
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'rot') vis = turning;
      if (vis && d.arrow === 'press') vis = pose.inContact;
      if (vis && d.arrow === 'slide') vis = slideArrow.visible;
      wraps[i]!.visible = vis;
      if (d.follow === true || d.arrow === 'slide') wraps[i]!.position.x = d.x + pose.xoff;
      if (d.arrow === 'rot') {
        const a = LEV - pose.th * DEG + (dir > 0 ? -28 : 28) * DEG;
        wraps[i]!.position.set(K.PX + 0.47 * Math.cos(a), K.CY + 0.47 * Math.sin(a), d.z);
      }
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
    out.push({ label: '손잡이 각', value: `${(pose.th - K.TH_OPEN).toFixed(0)}°/160°` });
    out.push({ label: '창틀 위치(닫힘=0)', value: `${pose.xoff.toFixed(3)}` });
    out.push({ label: '캠 당김(모형)', value: pose.press.toFixed(3) });
    out.push({ label: '두 기둥 사이', value: `${pose.gap.toFixed(2)}` });
    const principle = [
      '두 창틀이 겹쳐지고 초승달 손잡이가 돌아가면 잠겨요. 손잡이 모서리가 걸쇠를 감는 게 열쇠예요.',
      '초승달 판의 곡선 모서리는 나선이라, 돌아간 만큼 걸쇠를 밀어 안쪽 창틀을 끌어당겨요.',
      '잠긴 자세에서는 걸쇠가 판 끝단 모서리에 막혀 창틀을 밀어도 열리지 않아요. 손잡이를 돌려야 모서리가 걸쇠를 놓아 줘요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '유리는 투명 재질을 쓰지 않고 옅은 하늘색 판으로 그렸어요.' });
    out.push({ label: '메모', value: '나선 모서리와 걸쇠의 접촉을 비스듬한 면 하나로 단순하게 계산했어요. 창틀이 끌려오는 거리는 눈에 보이도록 실제보다 크게 그렸어요.' });
    out.push({ label: '메모', value: '손잡이 모양·걸쇠 높이·돌아가는 각도는 제품마다 달라요. 이 모형은 초승달 모양에 160° 돌아가는 것을 골랐어요.' });
    out.push({ label: '메모', value: '창은 한눈에 보이도록 실제보다 작게 줄여 그렸어요. 보라 화살표는 손의 힘이에요.' });
    return out;
  };

  const VIEW0 = { pos: [2.12, 2.24, 4.45] as [number, number, number], target: [0, 1.54, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '안쪽 창틀을 밀어 닫고 초승달 손잡이를 돌리면 두 창틀이 조여요.', view: VIEW0 },
      { id: 'latch', label: '잠금 장치', hint: '초승달 판의 곡선 모서리가 걸쇠를 감아 안쪽 창틀을 바깥 창틀 쪽으로 끌어당겨요.', view: { pos: [0.66, 1.94, 1.27], target: [0, 1.6, 0.14] } },
      { id: 'cam', label: '나선 캠', hint: '모서리가 나선처럼 비스듬해 돌아갈수록 걸쇠를 점점 더 밀어 창틀을 조여요.', view: { pos: [0.92, 2.16, 1.03], target: [0.03, 1.58, 0.15] } }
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
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
