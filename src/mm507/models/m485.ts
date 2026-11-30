// 485 보통의 풍차 — 파란 바람이 비스듬한(20°) 날개에 부딪혀 주황으로 꺾여 나가고, 그 반대쪽으로 날개바퀴가 돈다.
// 날개바퀴 각 θ = 45°·t 하나만 시간표, 바람 점은 모두 t 의 닫힌 식(키트 k485). 설계표 docs/mm507-sheets/485.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM } from '../kit/mm';
import { D485, PSI485, SAIL_ANGLE485, archShape485, arrow485, freeDot485, lattice485, state485, windDot485, worldZ485 } from '../kit/k485';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TX = 0.0811;
const TZ = 0.055;
/** 머리 자리(탑 축에서 바람 쪽으로 D485) */
const HX = TX - D485 * Math.sin(PSI485);
const HZ = TZ + D485 * Math.cos(PSI485);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z′ 축 원기둥(끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 아치 한 개: 탑 축(TX, TZ) 에서 앞(+z)으로 d0~d1, 바닥 y, 탑 축 둘레로 yaw 만큼 돌림 */
function archGeo(w: number, a: number, y: number, d0: number, d1: number, yaw: number): THREE.BufferGeometry {
  const g = extrude(archShape485(w, a), d1 - d0);
  g.translate(0, y, (d0 + d1) / 2);
  g.rotateY(yaw);
  g.translate(TX, 0, TZ);
  return g;
}

export default function buildM485(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  const stand = displayStand();
  g.add(stand);

  // ── 언덕 · 탑 · 문과 창 · 지붕 ──
  const hillGeo = new THREE.CylinderGeometry(1, 1, 0.025, 64);
  hillGeo.scale(1.0, 1, 0.45);
  hillGeo.translate(-0.08, 0.1925, 0.23);
  const ground = mesh(hillGeo, paint(0x6f8f4e));
  ground.name = 'ground';
  g.add(ground);

  const tower = mesh(new THREE.CylinderGeometry(0.19, 0.27, 0.92, 64), paint(0xd9c7a0));
  tower.name = 'tower';
  tower.position.set(TX, 0.66, TZ);
  g.add(tower);

  const doorWindows = mesh(
    merge([
      archGeo(0.13, 0.15, 0.205, 0.195, 0.275, 0),
      archGeo(0.07, 0.08, 0.66, 0.18, 0.24, 24 * DEG),
      archGeo(0.07, 0.08, 0.66, 0.18, 0.24, -24 * DEG)
    ]),
    paint(0x3a2a20)
  );
  doorWindows.name = 'doorWindows';
  g.add(doorWindows);

  const capRing = mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.04, 64), paint(0x5b3a29));
  capRing.name = 'capRing';
  capRing.position.set(TX, 1.12, TZ);
  g.add(capRing);

  const capGeo = new THREE.SphereGeometry(0.21, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  capGeo.scale(1, 1.3333, 1);
  const cap = mesh(capGeo, paint(0x8a5a3c));
  cap.name = 'cap';
  cap.position.set(TX, 1.13, TZ);
  g.add(cap);
  const knob = mesh(new THREE.SphereGeometry(0.03, 20, 14), brass());
  knob.name = 'capKnob';
  knob.position.set(TX, 1.425, TZ);
  g.add(knob);

  // ── 꼬리 날개(고정) ──
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(TX, 0, TZ);
  tail.rotation.y = Math.PI / 2 - PSI485; // 바람 아래쪽
  const outline: [number, number][] = [
    [0.15, 1.278], [0.225, 1.308], [0.313, 1.4], [0.432, 1.426], [0.52, 1.4], [0.56, 1.332],
    [0.56, 1.297], [0.52, 1.22], [0.387, 1.185], [0.268, 1.19], [0.15, 1.205]
  ];
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => v3(x, 1.24 + (y - 1.24) * 1.15, 0)), false, 'catmullrom', 0.5);
  const smooth: V2[] = curve.getPoints(80).map((p) => [p.x, p.y]);
  const tailVane = mesh(extrude(shapeFrom(smooth), 0.012), paint(0xf1e6c8));
  tailVane.name = 'tailVane';
  const tailRim = mesh(new THREE.TubeGeometry(curve, 96, 0.01, 10, false), paint(0x2f3b46));
  tailRim.name = 'tailRim';
  tail.add(tailVane, tailRim);
  g.add(tail);

  // ── 머리 좌표(고정): 위치 H, rotation.y = −60° ──
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(HX, 1.2, HZ);
  head.rotation.y = -PSI485;
  g.add(head);

  const bearGeo = lathe(tubeProfile(0.034, 0.07, -0.3, -0.16), 48);
  bearGeo.rotateX(Math.PI / 2);
  const bearing = mesh(bearGeo, paint(0x7fa3bd));
  bearing.name = 'bearing';
  head.add(bearing);

  // ── 날개바퀴 ──
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  head.add(rotor);

  // 축은 둘로 나눔 — 지시선이 지붕 속에 숨은 뒤쪽이 아니라 축받이 앞에 보이는 쪽에 닿게
  const shaft = mesh(cylZ(0.03, -0.155, 0.06, 32), steel());
  shaft.name = 'windShaft';
  const shaftRear = mesh(cylZ(0.03, -0.34, -0.155, 32), steel());
  shaftRear.name = 'windShaftRear';
  rotor.add(shaft, shaftRear);
  const hub = mesh(cylZ(0.065, -0.045, 0.035, 40), paint(0x2f8f83));
  hub.name = 'hub';
  rotor.add(hub);
  const hubRing = mesh(new THREE.TorusGeometry(0.062, 0.013, 12, 40), brass());
  hubRing.name = 'hubRing';
  hubRing.position.z = 0.038;
  rotor.add(hubRing);

  const armGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = boxGeo(-0.012, 0.012, 0.03, 0.55, -0.03, -0.004);
    a.rotateZ((k * Math.PI) / 2);
    armGeos.push(a);
  }
  const arms = mesh(merge(armGeos), wood(0x5a4028));
  arms.name = 'arms';
  rotor.add(arms);

  const plate: V2[] = [[-0.08, 0.16], [0.08, 0.16], [0.14, 0.55], [-0.14, 0.55]];
  const sailNames = ['sailMarked', 'sail1', 'sail2', 'sail3'];
  const sailColors = [0x2f6db5, 0xc8473a, 0xc8473a, 0xc8473a];
  const latGeo = lattice485();
  for (let k = 0; k < 4; k++) {
    const kGrp = new THREE.Group();
    kGrp.rotation.z = (k * Math.PI) / 2;
    const tilt = new THREE.Group();
    tilt.rotation.y = SAIL_ANGLE485;
    const sail = mesh(extrude(shapeFrom(plate), 0.012), paint(sailColors[k]!));
    sail.name = sailNames[k]!;
    const lat = mesh(latGeo, paint(0xf4ead2));
    lat.name = `lattice${k}`;
    tilt.add(sail, lat);
    kGrp.add(tilt);
    rotor.add(kGrp);
  }

  // ── 바람 점(머리의 자식, kind 'flow') ──
  const dotGeo = new THREE.SphereGeometry(0.016, 14, 10);
  const blueMat = glow(0x2f9be8, 0.8);
  const orangeMat = glow(0xf2a21f, 0.8);
  const makeDots = (name: string, n: number, mat: THREE.Material): THREE.Mesh[] => {
    const grp = new THREE.Group();
    grp.name = name;
    const arr: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, mat);
      m.castShadow = false;
      m.visible = false;
      grp.add(m);
      arr.push(m);
    }
    setMM(grp, { kind: 'flow' });
    head.add(grp);
    return arr;
  };
  const windDots = makeDots('windDots', 48, blueMat);
  const windTurned = makeDots('windTurned', 48, orangeMat);
  const windFree = makeDots('windFree', 30, blueMat);

  // ── 화살표 ──
  for (const [i, y] of [[0, 0.35], [1, -0.35]] as const) {
    const a = arrow485(0.33, 0x1f7fd0);
    a.name = `windArrow${i}`;
    a.position.set(-0.4, y, 1.0);
    head.add(a);
  }
  const rot = rotArrow(0.13, true);
  rot.name = 'rotArrow';
  rot.position.set(0, 0, 0.12);
  head.add(rot);

  // '바람' 지시선 끝: 위 화살표 앞, 바람이 지나가는 자리. 그려지지 않는 작은 표식(화살표를 꺼도 남게 전시대의 자식)
  const windMark = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  windMark.name = 'windMark';
  head.updateMatrixWorld(true);
  windMark.position.copy(head.localToWorld(v3(-0.4, -0.35, 0.8)));
  stand.add(windMark);

  // ── 이름표 일곱 ──
  g.add(
    leaderTo(tag('비스듬한 날개', v3(-0.55, 2.04, 0.0)), 'sailMarked'),
    leaderTo(tag('날개 축', v3(0.72, 1.95, 0.1)), 'windShaft'),
    leaderTo(tag('바퀴통', v3(-1.27, 1.14, 0.0)), 'hub'),
    leaderTo(tag('둥근 지붕', v3(0.8, 1.65, 0.1)), 'cap'),
    leaderTo(tag('탑', v3(0.62, 0.6, 0.1)), 'tower'),
    leaderTo(tag('꼬리 날개', v3(0.86, 1.02, 0.1)), 'tailVane'),
    leaderTo(tag('바람', v3(-1.2, 0.5, 0.0)), 'windMark')
  );

  // ── 자세: t 에서 매번 다시 계산 ──
  let theta = 0;
  const apply = (): void => {
    theta = state485(t).theta;
    rotor.rotation.z = theta;
    let bi = 0;
    let oi = 0;
    for (let k = 0; k < 4; k++) {
      for (let m = 0; m < 3; m++) {
        for (let j = 0; j < 4; j++) {
          const d = windDot485(k, m, j, t);
          const shown = worldZ485(d.p, HZ) <= 0.78;
          const mm = d.turned ? windTurned[oi++]! : windDots[bi++]!;
          mm.position.set(d.p[0], d.p[1], d.p[2]);
          mm.visible = shown;
        }
      }
    }
    // 쓰지 않은 칸은 숨김(점은 단계에 따라 둘 중 한 묶음에만 있다)
    for (let i = bi; i < windDots.length; i++) windDots[i]!.visible = false;
    for (let i = oi; i < windTurned.length; i++) windTurned[i]!.visible = false;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 10; j++) {
        const p = freeDot485(i, j, t);
        const m = windFree[i * 10 + j]!;
        m.position.set(p[0], p[1], p[2]);
        m.visible = worldZ485(p, HZ) <= 0.78;
      }
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.95, 1.65, 3.15], target: [-0.24, 1.06, 0.1] },
    notes: () => [
      { label: '날개 각', value: ((theta / DEG) % 360).toFixed(0) + '°' },
      { label: '돈 횟수', value: (t / 8).toFixed(1) },
      { label: '날개가 비스듬한 각', value: '20°' },
      { label: '메모', value: '파란 바람이 비스듬한 날개에 부딪히면 주황색처럼 날개를 따라 옆으로 꺾인다. 바람이 한쪽으로 꺾이는 만큼 날개는 반대쪽으로 밀려 돈다' },
      { label: '메모', value: '뒤쪽 꼬리 날개는 바람을 받아 지붕을 바람 쪽으로 돌려 주는 것으로 읽었다. 모형에서는 바람 방향이 일정해 움직이지 않는다' },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
