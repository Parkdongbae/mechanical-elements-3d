// 468 굽는 수도관 — 위: 공 이음을 크게 자른 단면(공이 컵 속에서 돌아 관이 굽고 나무 틀은 같은 점의 경첩으로 함께 굽음),
// 아래: 강바닥의 골과 둔덕을 따라 끌려가는 마디 사슬(노란 이음이 위 큰 이음과 같은 각으로 굽음). 끌어당긴 뒤 마개를 열면 굽은 채로 물이 흐른다.
// 설계표 docs/mm507-sheets/468.md · 키트 kit/k468.ts. 모든 움직임은 시간 t 만의 함수(state468).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import {
  K468,
  bed468,
  state468,
  halfLathe468,
  arcXR468
} from '../kit/k468';
import { brass, castIron, darkSteel, ghost, glass, glow, paint, steel, wood } from '../../models/materials';
import {
  annularSector,
  circlePath,
  extrude,
  lathe,
  merge,
  mesh,
  shapeFrom,
  stadiumShape,
  tubeProfile,
  type V2
} from '../../models/parts/geom';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [JX, JY] = K468.J;
const ZJ = K468.ZJ;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 상자: 각 축의 최소·최대 */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** Shape 를 z0 ~ z1 로 압출(extrude 는 가운데 정렬이라 옮김) */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥(중심 (cx, cy), z0 ~ z1) — 끝면이 둥근 원판이 되는 CylinderGeometry */
function cylZ(r: number, cx: number, cy: number, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** x 축 둘레 관(안 rIn, 밖 rOut, x0 ~ x1), 가운데 z = zc */
function tubeX(rIn: number, rOut: number, x0: number, x1: number, zc: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1), 24);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, 0, zc);
  return g;
}

/** 반쪽 회전체 하나를 z = ZJ 에 앉힌다 */
function halfMesh(profiles: [number, number][][], mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(merge(profiles.map((p) => halfLathe468(p))), mat);
  m.position.z = ZJ;
  m.name = name;
  return m;
}

/** 사각 윤곽(x0 ~ x1, r0 ~ r1) */
const rectP = (x0: number, x1: number, r0: number, r1: number): [number, number][] => [
  [x0, r0],
  [x1, r0],
  [x1, r1],
  [x0, r1]
];

/** 원점 둘레 구면대 윤곽(안 ri, 밖 ro, 각 a0 ~ a1 도) */
function zoneP(ri: number, ro: number, a0: number, a1: number): [number, number][] {
  return [...arcXR468(ro, a0, a1), ...arcXR468(ri, a1, a0)];
}

/** 가로 통나무 끝면의 X 자(darkSteel 막대 폭 0.008) — 막대마다 z 를 0.002 어긋나게 */
function crossX(x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const bar = (a: number, z0: number, z1: number): THREE.BufferGeometry => {
    const g = boxGeo(-len / 2, len / 2, -0.004, 0.004, z0, z1);
    g.rotateZ(a);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    return g;
  };
  return merge([bar(ang, 0.351, 0.356), bar(-ang, 0.353, 0.358)]);
}

export default function buildM468(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ───────── 땅과 강물 ─────────
  const bedPts: V2[] = [
    [-1.98, 0.178],
    [1.98, 0.178],
    [1.98, 0.9]
  ];
  for (let k = 0; k <= 102; k++) {
    const x = 1.15 - 0.025 * k;
    bedPts.push([x, bed468(x)]);
  }
  bedPts.push([-1.56, 0.96], [-1.56, 0.78], [-1.98, 0.78]);
  g.add(named(mesh(zExt(shapeFrom(bedPts), -0.22, 0.52), paint(0x7a6448)), 'riverBed'));

  const wPts: V2[] = [
    [-1.03, 0.86],
    [0.955, 0.86]
  ];
  for (let x = 0.955; x > -1.03; x -= 0.025) wPts.push([x, bed468(x) + 0.002]);
  wPts.push([-1.03, bed468(-1.03) + 0.002]);
  // 강물: 사슬이 물속을 지나므로 부피 대신 두께 없는 앞 면(z 0.518)과 윗면(y 0.86)으로 — 반투명이라 보이는 모습은 같다
  const frontPane = new THREE.ShapeGeometry(shapeFrom(wPts));
  frontPane.translate(0, 0, 0.518);
  g.add(named(mesh(frontPane, clearGlass(0x2f8fe0, 0.3)), 'riverWater'));
  // 강물 뒤를 막는 불투명 물빛 면 — 나무 뒤판이 비쳐 보랏빛이 되지 않게
  const backPane = new THREE.ShapeGeometry(shapeFrom(wPts));
  backPane.translate(0, 0, -0.219);
  const riverBack = named(mesh(backPane, paint(0x7cc0f2)), 'riverBack');
  riverBack.castShadow = false;
  g.add(riverBack);
  const surfX0 = -1.03;
  const surfX1 = 0.955;
  const surf = new THREE.PlaneGeometry(surfX1 - surfX0, 0.736);
  surf.rotateX(-Math.PI / 2);
  surf.translate((surfX0 + surfX1) / 2, 0.86, 0.15);
  g.add(named(mesh(surf, clearGlass(0x2f8fe0, 0.3)), 'riverSurface'));

  // ───────── 마디 사슬 7 ─────────
  const woodKnee = wood(0x5f4630);
  const woodLog = wood(0x9a7448);
  const steelM = steel();
  const pinM = darkSteel();
  const pipeM = ghost(0x7fa6c8, 0.5);
  const cupM = castIron();
  const cupYellow = paint(0xf2b619);

  const kneeGeo = (): THREE.BufferGeometry => {
    const a = cylZ(0.1, 0, 0, -0.01, 0.016);
    const b = cylZ(0.1, 0, 0, 0.284, 0.31);
    return merge([a, b]);
  };
  const logGeo = (): THREE.BufferGeometry => merge([boxGeo(0, 0.34, -0.06, -0.02, -0.008, 0.014), boxGeo(0, 0.34, -0.06, -0.02, 0.286, 0.308)]);
  const crossGeo = (): THREE.BufferGeometry => boxGeo(0.22, 0.26, -0.058, -0.038, -0.006, 0.306);
  const strapGeo = (): THREE.BufferGeometry => {
    const mk = (z0: number, z1: number): THREE.BufferGeometry => {
      const s = stadiumShape(0.2, -0.03, 0.46, 0, 0.022);
      s.holes.push(circlePath(0.46, 0, 0.013));
      return zExt(s, z0, z1);
    };
    return merge([mk(0.018, 0.045), mk(0.255, 0.282)]);
  };
  const pinGeo = (): THREE.BufferGeometry => merge([cylZ(0.012, 0, 0, -0.016, 0.06, 16), cylZ(0.012, 0, 0, 0.24, 0.316, 16)]);

  const links: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const lk = named(new THREE.Group(), `link_${i}`);
    lk.add(
      named(mesh(kneeGeo(), woodKnee), `knee_${i}`),
      named(mesh(logGeo(), woodLog), `log_${i}`),
      named(mesh(crossGeo(), woodLog), `cross_${i}`),
      named(mesh(strapGeo(), steelM), `strap_${i}`),
      named(mesh(pinGeo(), pinM), `pin_${i}`),
      named(mesh(tubeX(0.03, 0.04, 0.045, 0.46, 0.15), pipeM), `pipe_${i}`)
    );
    const cup = mesh(new THREE.SphereGeometry(0.065, 28, 18), i === 2 ? cupYellow : cupM);
    cup.position.set(0, 0, 0.15);
    lk.add(named(cup, `cup_${i}`));
    links.push(lk);
    g.add(lk);
  }
  // 첫 마디 앞: 앞 관, 끄는 고리, 마개
  const link0 = links[0]!;
  link0.add(named(mesh(tubeX(0.03, 0.04, -0.12, -0.045, 0.15), pipeM), 'nosePipe'));
  const rod = new THREE.CylinderGeometry(0.008, 0.008, 0.025, 12);
  rod.translate(-0.06, 0.0475, 0.15);
  const eye = new THREE.TorusGeometry(0.015, 0.005, 8, 24);
  eye.translate(-0.06, 0.075, 0.15);
  link0.add(named(mesh(merge([rod, eye]), steelM), 'towEye'));
  const plugHinge = named(new THREE.Group(), 'plugHinge');
  plugHinge.position.set(-0.123, 0.05, 0.15);
  const plugGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.018, 32);
  plugGeo.rotateZ(Math.PI / 2);
  plugGeo.translate(-0.007, -0.05, 0);
  plugHinge.add(named(mesh(plugGeo, paint(0xd8432f)), 'plug'));
  link0.add(plugHinge);

  // ───────── 조립장 ─────────
  const shedGeo = merge([
    boxGeo(1.3, 1.98, 0.898, 1.262, 0.4, 0.43),
    boxGeo(1.3, 1.98, 0.898, 1.262, -0.16, -0.13),
    boxGeo(1.95, 1.98, 0.898, 1.262, -0.13, 0.4)
  ]);
  g.add(named(mesh(shedGeo, wood(0x8a5a30)), 'shed'));
  g.add(named(mesh(boxGeo(1.27, 2.0, 1.26, 1.3, -0.18, 0.45), paint(0x6b3b2a)), 'shedRoof'));

  // ───────── 감개와 줄 ─────────
  const postShape = (): THREE.Shape => {
    const s = shapeFrom([
      [-1.75, 0.778],
      [-1.65, 0.778],
      [-1.65, 1.68],
      [-1.75, 1.68]
    ]);
    s.holes.push(circlePath(-1.7, 1.62, 0.021));
    return s;
  };
  g.add(named(mesh(merge([zExt(postShape(), -0.12, -0.06), zExt(postShape(), 0.38, 0.44)]), wood(0x7a5a3a)), 'winchPosts'));

  const winch = named(new THREE.Group(), 'winch');
  winch.position.set(K468.DRUM[0], K468.DRUM[1], 0);
  winch.add(named(mesh(cylZ(0.085, 0, 0, 0.018, 0.282, 48), wood(0xc79a5b)), 'drum'));
  winch.add(named(mesh(merge([cylZ(0.15, 0, 0, 0, 0.02, 64), cylZ(0.15, 0, 0, 0.28, 0.3, 64)]), castIron()), 'drumFlanges'));
  winch.add(named(mesh(boxGeo(0.07, 0.13, -0.01, 0.01, 0.299, 0.305), paint(0xf2b619)), 'drumMark'));
  winch.add(named(mesh(cylZ(0.02, 0, 0, -0.14, 0.5, 24), steel()), 'winchAxle'));
  winch.add(named(mesh(zExt(stadiumShape(0, 0, 0.2, 0, 0.025), 0.46, 0.49), steel()), 'crankArm'));
  winch.add(named(mesh(cylZ(0.022, 0.2, 0, 0.48, 0.62, 24), wood(0x7a4a2a)), 'crankHandle'));
  const rope = paint(0xf0c060);
  const coils: THREE.BufferGeometry[] = [];
  for (const z of [0.09, 0.12, 0.15, 0.18, 0.21]) {
    const c = new THREE.TorusGeometry(0.1, 0.014, 10, 48);
    c.translate(0, 0, z);
    coils.push(c);
  }
  winch.add(named(mesh(merge(coils), rope), 'ropeCoil'));
  g.add(winch);

  const towGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  const towRope = named(mesh(towGeo, rope), 'towRope');
  g.add(towRope);

  // ───────── 물통 ─────────
  const tankWood = wood(0x8a6a48);
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.96, -1.59, 0.778, 0.8, 0, 0.3),
          boxGeo(-1.96, -1.94, 0.8, 1.0, 0, 0.3),
          boxGeo(-1.61, -1.59, 0.8, 1.0, 0, 0.3),
          boxGeo(-1.94, -1.61, 0.8, 1.0, 0, 0.02)
        ]),
        tankWood
      ),
      'tank'
    )
  );
  g.add(named(mesh(boxGeo(-1.94, -1.61, 0.8, 1.0, 0.28, 0.3), clearGlass(0xcfe8ff, 0.12)), 'tankFront'));
  const tankWaterGeo = boxGeo(-1.938, -1.612, 0, 1, 0.022, 0.278); // 높이는 scale.y, 바닥 y = 0.802
  const tankWater = named(mesh(tankWaterGeo, clearGlass(0x2f8fe0, 0.6)), 'tankWater');
  tankWater.position.y = 0.802;
  tankWater.castShadow = false;
  g.add(tankWater);

  // ───────── 크게 자른 이음매 ─────────
  const bigFixed = named(new THREE.Group(), 'bigFixed');
  bigFixed.position.set(JX, JY, 0);
  g.add(bigFixed);

  // 오른쪽 관·컵(고정)
  bigFixed.add(
    halfMesh([rectP(0.205, 0.95, 0.11, 0.145), zoneP(0.22, 0.265, 31, 105)], castIron(), 'bigSocket')
  );
  const brick = paint(0xb5533c);
  bigFixed.add(
    named(
      mesh(
        merge([
          zExt(annularSector(0.22, 0.265, 31 * DEG, 105 * DEG), 0.358, 0.364),
          zExt(annularSector(0.22, 0.265, -105 * DEG, -31 * DEG), 0.358, 0.364),
          zExt(shapeFrom([[0.205, 0.11], [0.95, 0.11], [0.95, 0.145], [0.205, 0.145]]), 0.358, 0.366),
          zExt(shapeFrom([[0.205, -0.145], [0.95, -0.145], [0.95, -0.11], [0.205, -0.11]]), 0.358, 0.366)
        ]),
        brick
      ),
      'socketSection'
    )
  );
  // 고리 테
  bigFixed.add(halfMesh([rectP(-0.05, 0, 0.257, 0.33)], darkSteel(), 'bigRing'));
  bigFixed.add(
    named(
      mesh(
        merge([
          zExt(shapeFrom([[-0.05, 0.257], [0, 0.257], [0, 0.33], [-0.05, 0.33]]), 0.358, 0.368),
          zExt(shapeFrom([[-0.05, -0.33], [0, -0.33], [0, -0.257], [-0.05, -0.257]]), 0.358, 0.368)
        ]),
        paint(0x6a4fa0)
      ),
      'ringSection'
    )
  );

  // 왼쪽 관·공(굽는 그룹)
  const bigLeft = named(new THREE.Group(), 'bigLeft');
  bigLeft.position.set(JX, JY, 0);
  g.add(bigLeft);
  bigLeft.add(halfMesh([zoneP(0.17, 0.218, 62, 141), rectP(-0.85, -0.165, 0.11, 0.145)], steelM, 'bigBall'));
  bigLeft.add(
    named(
      mesh(
        merge([
          zExt(annularSector(0.17, 0.218, 62 * DEG, 141 * DEG), 0.359, 0.366),
          zExt(annularSector(0.17, 0.218, -141 * DEG, -62 * DEG), 0.359, 0.366),
          zExt(shapeFrom([[-0.85, 0.11], [-0.165, 0.11], [-0.165, 0.145], [-0.85, 0.145]]), 0.359, 0.366),
          zExt(shapeFrom([[-0.85, -0.145], [-0.165, -0.145], [-0.165, -0.11], [-0.85, -0.11]]), 0.359, 0.366)
        ]),
        paint(0x3b8f5a)
      ),
      'ballSection'
    )
  );

  // 가운데 표시
  const mark = glow(0xd8362f, 0.9);
  const torus = new THREE.TorusGeometry(0.022, 0.005, 8, 24);
  const dot = new THREE.SphereGeometry(0.008, 12, 8);
  const pivotMark = named(mesh(merge([torus, dot]), mark), 'pivotMark');
  pivotMark.position.set(JX, JY, 0.372);
  pivotMark.layers.set(1);
  pivotMark.castShadow = false;
  g.add(pivotMark);

  // 오른쪽 틀(고정)
  bigFixed.add(named(mesh(boxGeo(0.1, 0.95, -0.36, -0.19, -0.11, -0.07), wood(0x9a7448)), 'bigLogR'));
  bigFixed.add(named(mesh(zExt(annularSector(0.26, 0.36, 215 * DEG, 300 * DEG), -0.108, -0.068), woodKnee), 'bigKnee'));
  const strapR = stadiumShape(0, 0, 0.3, -0.24, 0.07);
  strapR.holes.push(circlePath(0, 0, 0.031));
  bigFixed.add(named(mesh(zExt(strapR, -0.106, -0.066), steel()), 'bigStrapR'));
  bigFixed.add(
    named(
      mesh(merge([boxGeo(0.4, 0.52, -0.3, -0.143, -0.075, 0.352), boxGeo(0.76, 0.88, -0.3, -0.143, -0.075, 0.352)]), wood(0x9a7448)),
      'bigCrossR'
    )
  );
  bigFixed.add(named(mesh(merge([crossX(0.4, 0.52, -0.3, -0.143), crossX(0.76, 0.88, -0.3, -0.143)]), darkSteel()), 'bigCrossRX'));
  bigFixed.add(halfMesh([rectP(0.42, 0.5, 0.143, 0.16), rectP(0.78, 0.86, 0.143, 0.16)], darkSteel(), 'bigBands'));
  // 죔 띠 단면(자른 면 덮개 — 관 단면 판 위·아래 가장자리 바깥)
  const bandPlate = (x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry => boxGeo(x0, x1, y0, y1, 0.359, 0.365);
  bigFixed.add(
    named(
      mesh(
        merge([
          bandPlate(0.42, 0.5, 0.145, 0.16),
          bandPlate(0.42, 0.5, -0.16, -0.145),
          bandPlate(0.78, 0.86, 0.145, 0.16),
          bandPlate(0.78, 0.86, -0.16, -0.145)
        ]),
        darkSteel()
      ),
      'bandSection'
    )
  );

  // 왼쪽 틀(굽는 그룹 자식)
  const woodL = wood(0xc09058);
  bigLeft.add(named(mesh(boxGeo(-0.85, -0.06, -0.36, -0.19, -0.063, -0.025), woodL), 'bigLogL'));
  const strapL = stadiumShape(0, 0, -0.3, -0.24, 0.07);
  strapL.holes.push(circlePath(0, 0, 0.031));
  bigLeft.add(named(mesh(zExt(strapL, -0.061, -0.021), steel()), 'bigStrapL'));
  bigLeft.add(named(mesh(boxGeo(-0.7, -0.58, -0.3, -0.143, -0.03, 0.352), woodL), 'bigCrossL'));
  bigLeft.add(named(mesh(crossX(-0.7, -0.58, -0.3, -0.143), darkSteel()), 'bigCrossLX'));
  bigLeft.add(halfMesh([rectP(-0.68, -0.6, 0.143, 0.16)], darkSteel(), 'bigBandsL'));
  bigLeft.add(
    named(mesh(merge([bandPlate(-0.68, -0.6, 0.145, 0.16), bandPlate(-0.68, -0.6, -0.16, -0.145)]), darkSteel()), 'bandSectionL')
  );
  bigLeft.add(named(mesh(cylZ(0.02, -0.7, -0.275, -0.245, -0.055, 24), steel()), 'guidePin'));

  // 경첩 핀·받침 팔·안내 호
  bigFixed.add(named(mesh(cylZ(0.03, 0, 0, -0.125, -0.01, 32), darkSteel()), 'bigPin'));
  bigFixed.add(
    named(mesh(merge([boxGeo(0.3, 0.4, -0.33, -0.23, -0.302, -0.108), boxGeo(0.8, 0.9, -0.33, -0.23, -0.302, -0.108)]), castIron()), 'bigArms')
  );
  const railGeo = merge([
    zExt(annularSector(0.692, 0.731, 168 * DEG, 230 * DEG), -0.25, -0.2),
    zExt(annularSector(0.773, 0.812, 168 * DEG, 230 * DEG), -0.25, -0.2),
    zExt(annularSector(0.692, 0.812, 168 * DEG, 170 * DEG), -0.302, -0.2),
    zExt(annularSector(0.692, 0.812, 228 * DEG, 230 * DEG), -0.302, -0.2)
  ]);
  bigFixed.add(named(mesh(railGeo, brass()), 'guideRails'));

  // 큰 이음 물 단면(밝은 파랑 얇은 층)
  const wMat = paint(0x5fb4f0);
  const waterR = named(mesh(boxGeo(-0.85, 0, -0.108, 0.108, 0.35, 0.354), wMat), 'bigWaterR');
  waterR.position.set(JX + 0.95, JY, 0);
  const ballDisc = new THREE.CylinderGeometry(0.2185, 0.2185, 0.004, 48);
  ballDisc.rotateX(Math.PI / 2);
  ballDisc.translate(0, 0, 0.347);
  const waterB = named(mesh(ballDisc, wMat), 'bigWaterBall');
  waterB.position.set(JX, JY, 0);
  const waterL = named(mesh(boxGeo(-0.73, 0, -0.108, 0.108, 0.3535, 0.3575), wMat), 'bigWaterL');
  waterL.position.set(-0.12, 0, 0);
  for (const w of [waterR, waterB, waterL]) w.castShadow = false;
  g.add(waterR, waterB);
  bigLeft.add(waterL);

  // ───────── 물 입자 ─────────
  const dotMat = glow(0xffffff, 0.8);
  const mkDots = (n: number, name: string): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 10, 8), dotMat, n);
    im.name = name;
    im.frustumCulled = false;
    im.castShadow = false;
    im.count = 0;
    g.add(im);
    return im;
  };
  const bigDots = mkDots(18, 'bigDots');
  const pipeDots = mkDots(24, 'pipeDots');
  const fallDots = mkDots(6, 'fallDots');
  const mtx = new THREE.Matrix4();
  const setDots = (im: THREE.InstancedMesh, pts: V2[], z: number): void => {
    im.count = pts.length;
    im.visible = pts.length > 0;
    pts.forEach((p, k) => {
      mtx.makeTranslation(p[0], p[1], z);
      im.setMatrixAt(k, mtx);
    });
    im.instanceMatrix.needsUpdate = true;
  };

  // ───────── 이름표 열둘 ─────────
  g.add(
    leaderTo(tag('공 이음', v(0.0, 1.8, 0.6)), 'ballSection'),
    leaderTo(tag('컵 이음', v(1.03, 3.08, 0.5)), 'socketSection'),
    leaderTo(tag('고리 테', v(0.0, 3.14, 0.5)), 'ringSection'),
    leaderTo(tag('왼쪽 관', v(-1.3, 3.0, 0.5)), 'bigBall'),
    leaderTo(tag('나무 틀', v(1.75, 1.95, 0.5)), 'bigLogR'),
    leaderTo(tag('오른쪽 관', v(1.82, 2.7, 0.5)), 'bigSocket'),
    leaderTo(tag('끄는 줄', v(-0.9, 1.9, 0.5)), 'towRope'),
    leaderTo(tag('감개', v(-1.8, 2.14, 0.5)), 'drumFlanges'),
    leaderTo(tag('마개', v(-0.4, 0.4, 0.8)), 'plug'),
    leaderTo(tag('경첩', v(0.95, 1.78, 0.6)), 'bigStrapR'),
    leaderTo(tag('강바닥', v(0.85, 0.35, 0.8)), 'riverBed'),
    leaderTo(tag('조립장', v(1.75, 1.52, 0.8)), 'shedRoof')
  );

  g.traverse((o) => {
    if (/^(riverWater|riverSurface|riverBack|tankWater|bigWater|bigDots|pipeDots|fallDots)/.test(o.name)) setMM(o, { kind: 'flow' });
  });
  const inWater = ['plug', 'towEye', 'towRope', 'nosePipe', 'pipeDots'];
  for (let i = 0; i < 7; i++) for (const n of ['knee', 'log', 'cross', 'strap', 'pin', 'cup']) inWater.push(`${n}_${i}`);
  crispInWater(g, inWater);

  // ───────── 자세: t 하나에서 매번 다시 계산(결정적) ─────────
  let cur = state468(0);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const apply = (): void => {
    const s = state468(t);
    cur = s;
    for (let i = 0; i < 7; i++) {
      const lk = links[i]!;
      lk.position.set(s.nodes[i]![0], s.nodes[i]![1], 0);
      lk.rotation.z = s.angles[i]!;
      lk.visible = s.nodes[i]![0] <= 1.46;
    }
    plugHinge.rotation.z = -s.omega;
    winch.rotation.z = s.psi;

    // 곧은 줄: 접점 T → 고리 hk, z 0.15
    dir.set(s.hook[0] - s.T[0], s.hook[1] - s.T[1], 0);
    const len = dir.length();
    towRope.position.set((s.T[0] + s.hook[0]) / 2, (s.T[1] + s.hook[1]) / 2, 0.15);
    towRope.scale.set(1, len, 1);
    towRope.quaternion.setFromUnitVectors(up, dir.normalize());

    bigLeft.rotation.z = -s.delta;

    // 물 단면
    const lenR = 0.85 * s.big.wr;
    waterR.visible = lenR >= 0.02;
    waterR.scale.x = Math.max(lenR / 0.85, 1e-4);
    const rB = 0.2185 * s.big.wb;
    waterB.visible = rB >= 0.02;
    waterB.scale.set(Math.max(s.big.wb, 1e-4), Math.max(s.big.wb, 1e-4), 1);
    const lenL = 0.73 * s.big.wl;
    waterL.visible = lenL >= 0.02;
    waterL.scale.x = Math.max(lenL / 0.73, 1e-4);

    tankWater.scale.y = 0.028 + 0.12 * s.w;

    setDots(bigDots, s.big.dots, 0.375);
    setDots(pipeDots, s.pipe, 0.15);
    setDots(fallDots, s.falls, 0.15);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.15, 6.0], target: [0, 1.68, 0.15] },
    notes: () => {
      const tc = cur.tc;
      return [
        {
          label: '지금',
          value:
            tc < 11
              ? '마개로 막고 북쪽(왼쪽)으로 끌어당김'
              : tc < 11.5
                ? '마개를 엶'
                : tc < 17.5
                  ? '굽은 관으로 물을 보냄'
                  : tc < 18
                    ? '마개를 닫음'
                    : '되감기(모형을 처음으로)'
        },
        { label: '노란 이음의 굽은 각', value: (cur.delta / DEG).toFixed(1) + '°' },
        { label: '끌려간 거리', value: (K468.X0S - cur.x0).toFixed(2) },
        { label: '관 안지름(원문)', value: '15 인치와 18 인치' },
        {
          label: '메모',
          value: '경첩의 수평 축이 공의 가운데와 한 점에 있다. 그래서 나무 틀과 관이 함께 굽어도 공이 컵 속에서 돌기만 하고 벌어지거나 새지 않는다'
        },
        { label: '메모', value: '위의 큰 그림은 아래 사슬의 노란 이음을 크게 잘라 본 것으로, 늘 같은 각으로 굽는다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
