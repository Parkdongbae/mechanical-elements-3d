// 500 마그데부르크 압력계 — 왼쪽은 앞에서 본 모습, 오른쪽은 잘라서 옆에서 본 모습. 같은 압력 p(t) 로 함께 움직인다.
// 유체 → 주름 원판 A 가 앞으로 불룩 → 밀대 → 비스듬한 링크 → 팔 → 부채꼴 e → 작은 기어(5 배) → 바늘.
// 설계표 docs/mm507-sheets/500.md · 키트 kit/k500.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { K500, diskX500, digit500, mech500, pinEnds500, state500 } from '../kit/k500';
import { zExt } from '../kit/k336';
import { annularSector, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { aluminum, brass, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const FX = K500.F[0];
const FY = K500.F[1];

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
/** z 축 둘레 관 — 앞 그림 가운데로 옮김 */
function ringF(rIn: number, rOut: number, z0: number, z1: number, c: number, segs: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, c), segs);
  g.rotateX(Math.PI / 2);
  g.translate(FX, FY, 0);
  return g;
}
/** 흐림 없는 아주 옅은 유리 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

const PIPE_PATH: V2[] = [[1.61, 0.2], [1.61, 1.8], [1.43, 1.95]];
const PIPE_LEN = 1.6 + Math.hypot(0.18, 0.15);

export default function buildM500(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ───────── 같은 기구 둘 ─────────
  const mF = mech500('F');
  mF.group.position.set(...K500.POS_F);
  const mS = mech500('S');
  mS.group.position.set(...K500.POS_S);
  mS.group.rotation.y = -Math.PI / 2;
  g.add(mF.group, mS.group);

  // ───────── (나) 앞 그림의 통 ─────────
  g.add(named(mesh(ringF(1.07, 1.19, -0.25, 0.2, 0.02, 96), brass({ roughness: 0.4 })), 'caseRingF'));
  const bowlGeo = new THREE.CylinderGeometry(0.69, 0.69, 0.025, 72);
  bowlGeo.rotateX(Math.PI / 2);
  bowlGeo.translate(FX, FY, -0.2375);
  g.add(named(mesh(bowlGeo, paint(0x20262e)), 'bowlF'));
  g.add(named(mesh(ringF(0.66, 0.7, -0.25, -0.075, 0, 72), paint(0x39424e)), 'bowlWallF'));
  g.add(named(mesh(box(FX - 0.06, FX + 0.06, FY - 0.665, FY + 0.665, -0.228, -0.208), aluminum()), 'bridgeF'));
  g.add(named(mesh(ringF(0.67, 1.08, -0.09, -0.06, 0, 96), paint(0xffffff)), 'dialF'));

  // 눈금: 두 줄 + 눈금 16 개
  const marks: THREE.BufferGeometry[] = [];
  for (const [r0, r1] of [[0.94, 0.95], [0.846, 0.854]] as [number, number][]) {
    const m = zExt(annularSector(r0, r1, -1.501, 4.643), -0.062, -0.055);
    marks.push(m);
  }
  for (let k = 0; k < 16; k++) {
    const b = box(0.85, 0.945, -0.007, 0.007, -0.0615, -0.0555);
    b.rotateZ(k * 22.5 * DEG);
    marks.push(b);
  }
  const marksGeo = merge(marks);
  marksGeo.translate(FX, FY, 0);
  g.add(named(mesh(marksGeo, paint(0x15181c)), 'dialMarksF'));

  // 숫자
  const digits: THREE.Mesh[] = [];
  for (const [txt, ang] of [['0', 270], ['2', 225], ['4', 180], ['6', 135], ['8', 90], ['10', 45]] as [string, number][]) {
    const d = digit500(txt, 0.1);
    d.position.set(FX + 0.765 * Math.cos(ang * DEG), FY + 0.765 * Math.sin(ang * DEG), -0.053);
    digits.push(d);
    g.add(d);
  }

  // 목과 발
  const neckGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.52, 40);
  neckGeo.translate(FX, 0.57, -0.03);
  g.add(named(mesh(neckGeo, brass()), 'neckF'));
  const footGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.135, 48);
  footGeo.translate(FX, 0.2475, -0.03);
  g.add(named(mesh(footGeo, darkSteel()), 'footF'));
  // 뒤판 볼트 둘
  const bolts: THREE.BufferGeometry[] = [];
  for (const bx of [-1.52, 0.08]) {
    const b = new THREE.CylinderGeometry(0.045, 0.045, 0.065, 24);
    b.rotateX(Math.PI / 2);
    b.translate(bx, 2.78, -0.2725);
    bolts.push(b);
  }
  g.add(named(mesh(merge(bolts), darkSteel()), 'boltsF'));

  // ───────── (다) 자른 그림의 통 ─────────
  const Z0 = -0.245;
  const Z1 = 0.125;
  const wallGeos: THREE.BufferGeometry[] = [
    box(0.66, 1.46, 3.06, 3.17, Z0, Z1),
    box(0.66, 1.46, 0.79, 0.9, Z0, Z1),
    box(1.46, 1.54, 2.09, 3.17, Z0, Z1),
    box(1.46, 1.54, 0.36, 1.755, Z0, Z1),
    zExt(
      shapeFrom([[1.46, 2.02], [1.54, 2.01], [1.6, 1.98], [1.65, 1.92], [1.68, 1.82], [1.68, 0.36], [1.75, 0.36], [1.75, 1.84], [1.71, 1.96], [1.64, 2.05], [1.56, 2.09], [1.46, 2.09]]),
      Z0,
      Z1
    )
  ];
  const caseS = named(new THREE.Group(), 'caseS');
  caseS.add(named(mesh(merge(wallGeos), paint(0x75808e)), 'caseWallsS'));
  caseS.add(named(mesh(merge([box(0.58, 0.69, 3.02, 3.19, -0.25, 0.135), box(0.58, 0.69, 0.77, 0.94, -0.25, 0.135)]), brass()), 'caseRimsS'));
  g.add(caseS);
  g.add(named(mesh(merge([box(1.36, 1.54, 0.18, 0.365, Z0, Z1), box(1.68, 1.86, 0.18, 0.365, Z0, Z1)]), darkSteel()), 'flangeS'));
  g.add(named(mesh(box(0.72, 0.9, 0.18, 0.795, -0.22, 0.1), wood(0x6e4a2a)), 'postS'));
  const cream = paint(0xf1e6c8);
  g.add(named(mesh(box(0.66, 1.52, 0.88, 3.08, -0.25, -0.236), cream), 'cavityBack'));
  g.add(
    named(
      mesh(zExt(shapeFrom([[1.5, 0.2], [1.72, 0.2], [1.72, 1.88], [1.66, 1.99], [1.5, 2.06]]), -0.249, -0.235), cream),
      'pipeBack'
    )
  );
  g.add(named(mesh(box(0.645, 0.665, 0.93, 3.03, -0.23, 0.12), clearGlass(0xdff1ff, 0.08)), 'glassS'));
  g.add(named(mesh(merge([box(0.84, 0.87, 2.63, 3.065, Z0, Z1), box(0.84, 0.87, 0.895, 1.33, Z0, Z1)]), paint(0xffffff)), 'dialS'));
  g.add(
    named(
      mesh(
        zExt(
          shapeFrom([[0.85, 2.64], [0.85, 2.68], [0.97, 2.67], [1.03, 2.6], [1.03, 1.36], [0.97, 1.29], [0.85, 1.28], [0.85, 1.32], [0.955, 1.33], [1.0, 1.375], [1.0, 2.585], [0.955, 2.63]]),
          -0.234,
          0.123
        ),
        paint(0x39424e)
      ),
      'bowlS'
    )
  );
  g.add(named(mesh(merge([box(1.27, 1.4, 2.715, 3.065, Z0, 0.13), box(1.27, 1.4, 0.895, 1.245, Z0, 0.13)]), paint(0x2e3a48)), 'clamps'));

  // 원판 A — 매 프레임 다시 만듦
  const disk = named(mesh(new THREE.BufferGeometry(), paint(0xe8741c)), 'diskA');
  disk.position.z = -0.0325;
  g.add(disk);
  const NI = 120;
  const diskPts = (delta: number, off: number): V2[] => {
    const out: V2[] = [];
    for (let i = 0; i <= NI; i++) {
      const r = -K500.RD + (2 * K500.RD * i) / NI;
      out.push([diskX500(r, delta) + off, K500.AXIS_Y + r]);
    }
    return out;
  };

  // 밀대 + 핀 Q
  const push = named(new THREE.Group(), 'pushPiece');
  const pushMat = paint(0x6a3fa0);
  const pcyl = new THREE.CylinderGeometry(0.045, 0.045, 0.064, 32);
  pcyl.rotateZ(Math.PI / 2);
  pcyl.translate(1.294, 1.98, 0.15);
  push.add(named(mesh(pcyl, pushMat), 'pushStem'));
  push.add(named(mesh(box(1.26, 1.28, 1.935, 2.315, 0.175, 0.245), pushMat), 'pushPlate'));
  const pinQ = named(mesh(new THREE.SphereGeometry(0.024, 24, 16), steel()), 'pinQ');
  pinQ.position.set(1.27, 2.284, 0.215);
  setMM(pinQ, { kind: 'pin', point: [0, 0, 0] });
  const pinQEnds = pinEnds500();
  pinQEnds.name = 'pinQEnds';
  pinQ.add(pinQEnds);
  push.add(pinQ);
  g.add(push);

  // 링크 — 위치 = Q, 로컬 +x 가 P 를 향함
  const link = named(new THREE.Group(), 'linkRod');
  const L = K500.LINK;
  const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, L, 16);
  rodGeo.rotateZ(-Math.PI / 2);
  rodGeo.translate(L / 2, 0, 0);
  const eye0 = new THREE.SphereGeometry(0.03, 24, 16);
  const eye1 = new THREE.SphereGeometry(0.03, 24, 16);
  eye1.translate(L, 0, 0);
  link.add(mesh(merge([rodGeo, eye0, eye1]), paint(0x1f8a4c)));
  link.add(named(new THREE.Object3D(), 'linkQ'));
  const linkP = named(new THREE.Object3D(), 'linkP');
  linkP.position.set(L, 0, 0);
  link.add(linkP);
  g.add(link);

  // 유체(매 프레임 다시 만든 ShapeGeometry) — 물 몸체이므로 kind 'flow'
  // 자른 면이라 불투명하게 — 반투명이면 뒤쪽 바탕의 그늘 얼룩이 비쳐 물이 지저분해 보인다
  const fluidMat = paint(0x9fd4f5);
  fluidMat.side = THREE.DoubleSide;
  const fluid = named(mesh(new THREE.BufferGeometry(), fluidMat), 'fluid');
  fluid.position.z = 0.118;
  fluid.castShadow = false;
  fluid.receiveShadow = false;
  setMM(fluid, { kind: 'flow' });
  g.add(fluid);
  const cLo = new THREE.Color(0x5fb0e6); // 압력 0 에서도 흰 점이 보일 만큼
  const cHi = new THREE.Color(0x0b3f9e);

  // 유체 점: 관 14 + 방 16
  const dotGeo = new THREE.SphereGeometry(0.016, 12, 8);
  const dotMat = glow(0xeaf8ff, 0.7);
  const dots = named(new THREE.Group(), 'fluidDots');
  setMM(dots, { kind: 'flow' });
  const pipeDots: THREE.Mesh[] = [];
  const roomDots: THREE.Mesh[] = [];
  for (let j = 0; j < 14; j++) {
    const m = new THREE.Mesh(dotGeo, dotMat);
    m.name = `pipeDot${j}`;
    pipeDots.push(m);
    dots.add(m);
  }
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(dotGeo, dotMat);
    m.name = `roomDot${i}`;
    roomDots.push(m);
    dots.add(m);
  }
  g.add(dots);

  // 미는 화살표 셋 — 진짜 화살표(kind 'arrow')
  const arrows = named(new THREE.Group(), 'pushArrows');
  setMM(arrows, { kind: 'arrow' });
  const arrowMat = glow(0xff5a3c, 0.8);
  const arrowY = [1.6, 1.8, 2.45];
  const shafts: THREE.Mesh[] = [];
  const arrowGrps: THREE.Group[] = [];
  const shaftGeo = new THREE.CylinderGeometry(0.01, 0.01, 1, 12);
  shaftGeo.rotateZ(Math.PI / 2);
  const coneGeo = new THREE.ConeGeometry(0.022, 0.03, 16);
  coneGeo.rotateZ(Math.PI / 2);
  coneGeo.translate(0.015, 0, 0);
  for (let k = 0; k < 3; k++) {
    const ag = new THREE.Group();
    ag.name = `pushArrow${k}`;
    const sh = new THREE.Mesh(shaftGeo, arrowMat);
    const cn = new THREE.Mesh(coneGeo, arrowMat);
    ag.add(sh, cn);
    shafts.push(sh);
    arrowGrps.push(ag);
    arrows.add(ag);
  }
  g.add(arrows);

  // 이름표 아홉(이름표 표 그대로)
  g.add(
    leaderTo(tag('A 원판', v3(2.46, 1.4, 0.3)), 'diskA'),
    leaderTo(tag('e 부채꼴', v3(0.55, 3.5, 0.3)), 'sectorBodyS'),
    leaderTo(tag('e 부채꼴(정면)', v3(-1.75, 3.36, 0.3)), 'sectorBodyF'),
    leaderTo(tag('작은 기어', v3(-1.8, 0.76, 0.3)), 'pinionF'),
    leaderTo(tag('바늘', v3(-2.4, 2.0, 0.3)), 'pointerF'),
    leaderTo(tag('눈금판', v3(-1.7, 0.34, 0.3)), 'dialF'),
    leaderTo(tag('밀대', v3(2.2, 2.2, 0.3)), 'pushPiece'),
    leaderTo(tag('링크', v3(2.15, 2.75, 0.3)), 'linkRod'),
    leaderTo(tag('유체 입구', v3(0.1, 0.42, 0.3)), 'flangeS')
  );

  // ───────── 자세: t 하나에서 매번 다시 계산(결정적) ─────────
  let pNow = 0;
  let betaNow = 30 * DEG;
  const tmpDir = new THREE.Vector3();
  const tmpQ = new THREE.Vector3();
  const apply = (): void => {
    const s = state500(t);
    pNow = s.p;
    betaNow = s.beta;
    const delta = s.delta;
    mF.sector.rotation.z = s.sigma;
    mS.sector.rotation.z = s.sigma;
    mF.spindle.rotation.z = s.psi;
    mS.spindle.rotation.z = s.psi;
    push.position.x = -delta;

    // 링크
    tmpQ.set(s.Q[0], s.Q[1], s.Q[2]);
    link.position.copy(tmpQ);
    tmpDir.set(s.P[0], s.P[1], s.P[2]).sub(tmpQ).normalize();
    link.quaternion.setFromUnitVectors(v3(1, 0, 0), tmpDir);

    // 원판
    const dOld = disk.geometry;
    disk.geometry = new THREE.ExtrudeGeometry(shapeFrom([...diskPts(delta, 0.008), ...diskPts(delta, -0.008).reverse()]), {
      depth: 0.395,
      bevelEnabled: false,
      curveSegments: 1
    });
    disk.geometry.translate(0, 0, -0.1975);
    dOld.dispose();

    // 유체
    const right = diskPts(delta, 0.008).filter((p) => p[1] >= 1.245 - 1e-9 && p[1] <= 2.715 + 1e-9);
    const poly: V2[] = [
      ...right,
      [1.4, 2.715], [1.4, 3.06], [1.46, 3.06], [1.46, 2.02], [1.54, 2.01], [1.6, 1.98], [1.65, 1.92], [1.68, 1.82],
      [1.68, 0.18], [1.54, 0.18], [1.54, 1.755], [1.46, 1.755], [1.46, 0.9], [1.4, 0.9], [1.4, 1.245]
    ];
    const fOld = fluid.geometry;
    fluid.geometry = new THREE.ShapeGeometry(shapeFrom(poly));
    fOld.dispose();
    fluidMat.color.copy(cLo).lerp(cHi, Math.min(1, s.p / 10));

    // 관 점
    for (let j = 0; j < 14; j++) {
      const d = -0.6 + 0.17 * j + 5.829 * delta;
      const m = pipeDots[j]!;
      if (d < 0 || d > PIPE_LEN) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      if (d <= 1.6) m.position.set(PIPE_PATH[0]![0], PIPE_PATH[0]![1] + d, 0.135);
      else {
        const f = (d - 1.6) / (PIPE_LEN - 1.6);
        m.position.set(PIPE_PATH[1]![0] + (PIPE_PATH[2]![0] - PIPE_PATH[1]![0]) * f, PIPE_PATH[1]![1] + (PIPE_PATH[2]![1] - PIPE_PATH[1]![1]) * f, 0.135);
      }
    }
    // 방 점
    for (let i = 0; i < 16; i++) {
      const y = 1.28 + 0.0933 * i;
      const xa = diskX500(y - K500.AXIS_Y, delta) + 0.008;
      roomDots[i]!.position.set((xa + 1.46) / 2 + 0.01 * Math.sin(2 * t + i), y, 0.135);
    }
    // 미는 화살표
    const len = 0.03 + 0.012 * s.p;
    for (let k = 0; k < 3; k++) {
      const ag = arrowGrps[k]!;
      const y = arrowY[k]!;
      ag.visible = s.p >= 0.3;
      ag.position.set(diskX500(y - K500.AXIS_Y, delta) + 0.012, y, 0.19);
      const sh = shafts[k]!;
      const sl = Math.max(0.0001, len - 0.03);
      sh.scale.x = sl;
      sh.position.x = 0.03 + sl / 2;
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.9, 6.7], target: [0.0, 1.78, 0] },
    notes: () => {
      const bd = betaNow / DEG;
      return [
        { label: '넣은 압력', value: pNow.toFixed(1) + ' 기압' },
        { label: '바늘이 가리키는 압력', value: ((5 * (bd - 30)) / 22.5).toFixed(1) + ' 기압' },
        { label: '부채꼴이 돈 각', value: (bd - 30).toFixed(1) + '°' },
        { label: '바늘이 돈 각', value: (5 * (bd - 30)).toFixed(1) + '° (부채꼴의 5 배)' },
        { label: '메모', value: '왼쪽은 앞에서 본 모습, 오른쪽은 잘라서 옆에서 본 모습이다. 두 기구는 같은 압력으로 함께 움직인다' },
        { label: '메모', value: '유체가 주름 원판을 앞으로 밀면 밀대가 비스듬한 링크를 세우고, 링크가 팔을 들어 올려 부채꼴을 돌린다(휘는 양은 크게 과장)' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    dispose(): void {
      for (const d of digits) (d.material as THREE.MeshBasicMaterial).map?.dispose();
    }
  };
}
