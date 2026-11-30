// 498 사이펀 압력계 — U 자 유리관의 수은이 증기 압력 P 를 하나 받아 왼쪽이 내려간 만큼 오른쪽이 오른다(높이 차 2h).
// 흰 증기 점이 보일러 → 꼭지 → 가로 관 → 왼쪽 수은 면까지 밀려 들어와 촘촘해지고, 빨간 띠가 눈금을 가리킨다.
// 설계표 docs/mm507-sheets/498.md · 키트 kit/k498.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { brass, chrome, copper, darkSteel, glass, glow, paint, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, roundedRect, tubeProfile } from '../../models/parts/geom';
import { setMM } from '../kit/mm';
import { digit498, dots498 } from '../kit/k498';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
/** 왼쪽·오른쪽 관의 축 x */
const XL = -0.1;
const XR = 0.5;
const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** 모서리 정렬 상자 — (x0~x1, y0~y1, z0~z1) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 압력 P(t) — 주기 16 초(설계표 구동 절). h = 0.18·P, y_L = 1.90−h, y_R = 1.90+h */
export function state498(t: number): { P: number; h: number; yL: number; yR: number } {
  const s = (u: number): number => {
    const c = Math.min(1, Math.max(0, u));
    return c - Math.sin(2 * Math.PI * c) / (2 * Math.PI);
  };
  const tc = t - 16 * Math.floor(t / 16); // 음수도 0~16 으로
  const P = 4 * s((tc - 1) / 3) + 2 * s((tc - 6) / 2) - 4 * s((tc - 9.5) / 2.5) - 2 * s((tc - 13) / 2);
  const h = 0.18 * P;
  return { P, h, yL: 1.9 - h, yR: 1.9 + h };
}

export default function buildM498(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // 바탕 판(중간 파랑 — 검회색 수은과 흰 증기 점이 둘 다 잘 보인다) — 받침 위에 섬
  const backBoard = named(mesh(boxGeo(-0.46, 1.16, 0.18, 3.15, -0.25, -0.2), paint(0x5d8cae)), 'backBoard');
  g.add(backBoard);

  // 유리관(투명) — 왼쪽·오른쪽 곧은 관 + 아래 굽은 관
  const hg = (): THREE.MeshPhysicalMaterial => {
    const m = glass(0xdff1ff, 0.1); // 맑게: 번쩍임 없이 앞면만(바깥 앞벽·안쪽 뒷벽) — 수은은 한 겹만 덮인다
    m.clearcoat = 0;
    m.roughness = 0.9;
    m.side = THREE.FrontSide;
    return m;
  };
  const glassTube = new THREE.Group();
  glassTube.name = 'glassTube';
  const tubeL = named(mesh(lathe(tubeProfile(0.062, 0.085, 0.72, 2.74), 40), hg()), 'tubeL');
  tubeL.position.x = -0.1;
  const tubeR = named(mesh(lathe(tubeProfile(0.062, 0.085, 0.72, 3.14), 40), hg()), 'tubeR'); // 위 끝 3.14 열림
  tubeR.position.x = 0.5;
  const bendGeo = new THREE.TorusGeometry(0.3, 0.085, 20, 48, Math.PI);
  bendGeo.rotateZ(Math.PI); // 아래쪽 반
  bendGeo.translate(0.2, 0.72, 0);
  const tubeBend = named(mesh(bendGeo, hg()), 'tubeBend');
  glassTube.add(tubeL, tubeR, tubeBend);
  // 유리는 그늘을 만들지 않는다(미리보기가 castShadow 를 다시 켜도 그림자 지도에 깊이를 쓰지 않는다)
  const noShadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false, depthWrite: false });
  glassTube.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    (o as THREE.Mesh).castShadow = false;
    (o as THREE.Mesh).customDepthMaterial = noShadow;
  });
  g.add(glassTube);

  // 열린 관 끝의 둥근 유리 입술(불투명) — '유리관' 이름표의 대상(투명한 관은 지시선 대상이 되지 않는다)
  const footGeo = new THREE.TorusGeometry(0.0735, 0.0135, 12, 40);
  footGeo.rotateX(Math.PI / 2);
  const glassFoot = named(mesh(footGeo, paint(0xd6eef8)), 'glassFoot');
  glassFoot.position.set(XR, 3.125, 0);
  g.add(glassFoot);

  // 수은(검회색 금속 — 판화처럼 검게, 유리·바탕과 또렷이 구별) — 굽은 곳 + 두 기둥(단위 길이를 scale.y 로 늘임) + 볼록 면 둘
  const mercMat = (): THREE.MeshStandardMaterial => chrome({ color: 0x343a43, roughness: 0.3 });
  const mercury = new THREE.Group();
  mercury.name = 'mercury';
  const mbGeo = new THREE.TorusGeometry(0.3, 0.056, 18, 48, Math.PI);
  mbGeo.rotateZ(Math.PI);
  mbGeo.translate(0.2, 0.72, 0);
  const mercuryBend = named(mesh(mbGeo, mercMat()), 'mercuryBend');
  const colGeo = new THREE.CylinderGeometry(0.056, 0.056, 1, 32);
  const mercuryL = named(mesh(colGeo, mercMat()), 'mercuryL');
  const mercuryR = named(mesh(colGeo, mercMat()), 'mercuryR');
  const capGeo = new THREE.SphereGeometry(0.0555, 24, 16);
  const capL = named(mesh(capGeo, mercMat()), 'capL');
  const capR = named(mesh(capGeo, mercMat()), 'capR');
  for (const m of [mercuryL, capL]) m.position.x = XL;
  for (const m of [mercuryR, capR]) m.position.x = XR;
  capL.scale.y = 0.35;
  capR.scale.y = 0.35;
  mercury.add(mercuryBend, mercuryL, mercuryR, capL, capR);
  g.add(mercury);

  // 수은 면 표시 빨간 띄 둘 — 관을 감싼 미끄럼 고리(수은 면과 함께 움직임)
  const ringGeo = new THREE.TorusGeometry(0.092, 0.009, 10, 40);
  ringGeo.rotateX(Math.PI / 2);
  const ringL = named(mesh(ringGeo, paint(0xd8261c)), 'ringL');
  const ringR = named(mesh(ringGeo, paint(0xd8261c)), 'ringR');
  ringL.position.x = XL;
  ringR.position.x = XR;
  g.add(ringL, ringR);

  // 관 고리 셋(한 메시) — 고리 + 뒤로 바탕 판에 박히는 상자
  const clipAt = (x: number, y: number): THREE.BufferGeometry => {
    const ring = lathe(tubeProfile(0.0855, 0.112, -0.03, 0.03), 36);
    ring.translate(x, y, 0);
    return merge([ring, boxGeo(x - 0.03, x + 0.03, y - 0.025, y + 0.025, -0.205, -0.1)]);
  };
  const clips = named(mesh(merge([clipAt(-0.1, 2.5), clipAt(0.5, 1.2), clipAt(0.5, 3.07)]), darkSteel()), 'clips');
  g.add(clips);

  // 아래 받침 토막 — 굽은 관 맨 아래 0.335 를 0.003 물고 받침
  const tubeFoot = named(mesh(boxGeo(0.12, 0.28, 0.18, 0.338, -0.07, 0.07), wood(0x6e4a2a)), 'tubeFoot');
  g.add(tubeFoot);

  // 눈금판·왼쪽 영점판(크림색) — 앞면이 관 축과 같은 깊이 z 0
  const plateMat = (): THREE.MeshPhysicalMaterial => paint(0xf6efd8);
  const scalePlate = named(mesh(boxGeo(0.62, 1.06, 1.8, 3.08, -0.205, 0.0), plateMat()), 'scalePlate');
  const zeroPlate = named(mesh(boxGeo(-0.44, -0.22, 1.8, 2.0, -0.205, 0.0), plateMat()), 'zeroPlate');
  g.add(scalePlate, zeroPlate);

  // 눈금 선(한 메시) — 큰 눈금 7·작은 눈금 6·왼쪽 영점
  const marks: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 6; k++) marks.push(boxGeo(0.62, 0.8, 1.9 + 0.18 * k - 0.008, 1.9 + 0.18 * k + 0.008, -0.002, 0.004));
  for (let k = 0; k <= 5; k++) marks.push(boxGeo(0.62, 0.71, 1.99 + 0.18 * k - 0.005, 1.99 + 0.18 * k + 0.005, -0.002, 0.004));
  marks.push(boxGeo(-0.31, -0.22, 1.892, 1.908, -0.002, 0.004));
  const scaleMarks = named(mesh(merge(marks), paint(0x15181c)), 'scaleMarks');
  g.add(scaleMarks);

  // 숫자판 — 오른쪽 0~6, 왼쪽 0(텍스처는 dispose 에서 해제)
  const digitMats: THREE.MeshBasicMaterial[] = [];
  const addDigit = (text: string, x: number, y: number): THREE.Mesh => {
    const d = digit498(text, 0.12);
    d.position.set(x, y, 0.004);
    digitMats.push(d.material as THREE.MeshBasicMaterial);
    g.add(d);
    return d;
  };
  for (let k = 0; k <= 6; k++) addDigit(String(k), 0.93, 1.9 + 0.18 * k);
  named(addDigit('0', -0.375, 1.9), 'digitL0');

  // 보일러(보충 — 속이 보임)
  const boilerLegs = named(
    mesh(
      merge([boxGeo(-1.8, -1.68, 0.18, 1.97, -0.18, 0.06), boxGeo(-1.27, -1.15, 0.18, 1.97, -0.18, 0.06)]),
      darkSteel()
    ),
    'boilerLegs'
  );
  const boilerShape = roundedRect(-1.9, 1.95, -1.05, 3.05, 0.12);
  boilerShape.holes.push(roundedRect(-1.85, 2.0, -1.1, 3.0, 0.08)); // 앞이 열린 테
  const boiler = named(mesh(extrude(boilerShape, 0.3), paint(0x8c2f24)), 'boiler');
  boiler.position.z = -0.05; // z −0.20 ~ 0.10(공용 extrude 는 가운데 정렬)
  const boilerBack = named(mesh(extrude(roundedRect(-1.88, 1.97, -1.07, 3.03, 0.1), 0.02), paint(0x3b2320)), 'boilerBack');
  boilerBack.position.z = -0.205; // z −0.215 ~ −0.195
  const boilerWater = named(mesh(boxGeo(-1.852, -1.098, 1.998, 2.42, -0.193, 0.06), paint(0x2f7fd8)), 'boilerWater');
  g.add(boilerLegs, boiler, boilerBack, boilerWater);

  // 증기관(반투명 구리색, 한 메시) — 가로 관 + 팔꿈치 구 + 내려가는 관
  const hPipe = new THREE.CylinderGeometry(0.06, 0.06, 1.02, 24, 1, true);
  hPipe.rotateZ(Math.PI / 2); // 축 x
  hPipe.translate(-0.61, 2.88, 0); // x −1.12 ~ −0.10, 왼쪽 끝이 보일러 벽 속으로 0.02
  const elbowGeo = new THREE.SphereGeometry(0.066, 24, 16);
  elbowGeo.translate(-0.1, 2.88, 0);
  const vPipe = new THREE.CylinderGeometry(0.06, 0.06, 0.18, 24, 1, true);
  vPipe.translate(-0.1, 2.79, 0); // y 2.70 ~ 2.88
  const pipeMat = copper();
  pipeMat.transparent = true;
  pipeMat.opacity = 0.62;
  pipeMat.depthWrite = false;
  const steamPipe = named(mesh(merge([hPipe, elbowGeo, vPipe]), pipeMat), 'steamPipe');
  steamPipe.castShadow = false;
  g.add(steamPipe);

  // 이음 테 둘(한 메시) — 증기관·유리관 위 끝 묶음 + 가로관 보일러 쪽 묶음(축 x 로 눕힘)
  const nutA = lathe(tubeProfile(0.061, 0.112, 2.69, 2.79), 36);
  nutA.translate(-0.1, 0, 0);
  const nutB = lathe(tubeProfile(0.061, 0.112, 0, 0.06), 36);
  nutB.rotateZ(-Math.PI / 2);
  nutB.translate(-1.05, 2.88, 0);
  const pipeNuts = named(mesh(merge([nutA, nutB]), darkSteel()), 'pipeNuts');
  g.add(pipeNuts);

  // 꼭지(황동) — 손잡이가 관과 나란함 = 늘 열림
  const brassMat = (): THREE.MeshStandardMaterial => brass();
  const cock = new THREE.Group();
  cock.name = 'cock';
  const cockBody = new THREE.SphereGeometry(0.1, 28, 20);
  cockBody.translate(-0.62, 2.88, 0);
  const cockCap = new THREE.CylinderGeometry(0.035, 0.035, 0.09, 20);
  cockCap.translate(-0.62, 3.005, 0); // y 2.96 ~ 3.05
  const cockStem = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 20);
  cockStem.translate(-0.62, 2.74, 0); // y 2.68 ~ 2.80
  cock.add(
    mesh(cockBody, brassMat()),
    mesh(cockCap, brassMat()),
    mesh(cockStem, brassMat()),
    mesh(boxGeo(-0.75, -0.49, 2.64, 2.69, -0.025, 0.025), brassMat()) // 손잡이
  );
  g.add(cock);

  // 증기 점·보일러 속 증기 점·공기 점(kind 'flow' — 검사·이름표 대상에서 뺌)
  const steamDots = named(dots498(48, 0.018, 0xffffff, 0.7), 'steamDots');
  const boilerDots = named(dots498(30, 0.018, 0xffffff, 0.7), 'boilerDots');
  const airDots = named(dots498(12, 0.02, 0x1746b8, 0.5), 'airDots');
  g.add(steamDots, boilerDots, airDots);

  // 높이 차 표시(노랑) — 세로 막대는 단위 높이를 scale.y 로 늘임
  const dbMat = (): THREE.MeshStandardMaterial => glow(0xf2b619, 0.8);
  const diffBar = named(new THREE.Group(), 'diffBar');
  setMM(diffBar, { kind: 'arrow' });
  const diffV = named(mesh(new THREE.BoxGeometry(0.024, 1, 0.02), dbMat()), 'diffV');
  diffV.position.set(0.2, 1.9, 0);
  const diffL = named(mesh(boxGeo(0.0, 0.4, -0.006, 0.006, -0.01, 0.01), dbMat()), 'diffL');
  const diffR = named(mesh(boxGeo(0.0, 0.4, -0.006, 0.006, -0.01, 0.01), dbMat()), 'diffR');
  diffBar.add(diffV, diffL, diffR);
  g.add(diffBar);

  // 증기가 누르는 화살표(주황빨강) — 끝이 y_L, 줄기 길이는 압력에 비례
  const paMat = (): THREE.MeshStandardMaterial => glow(0xff5a3c, 0.8);
  const pushArrow = named(new THREE.Group(), 'pushArrow');
  setMM(pushArrow, { kind: 'arrow' });
  const pushCone = named(mesh(new THREE.ConeGeometry(0.035, 0.08, 16), paMat()), 'pushCone');
  const pushStem = named(mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 12), paMat()), 'pushStem');
  pushArrow.add(pushCone, pushStem);
  g.add(pushArrow);

  // 이름표 8(이름표 표의 자리·leaderTo 대상)
  g.add(
    leaderTo(tag('증기 보일러', v(-1.56, 3.36, 0.3)), 'boiler'),
    leaderTo(tag('꼭지', v(-0.66, 2.34, 0.3)), 'cock'),
    leaderTo(tag('증기관', v(-0.22, 3.36, 0.3)), 'steamPipe'),
    leaderTo(tag('왼쪽 수은', v(-1.0, 0.95, 0.3)), 'mercuryL'),
    leaderTo(tag('오른쪽 수은', v(1.32, 1.35, 0.3)), 'mercuryR'),
    leaderTo(tag('눈금판', v(1.62, 2.4, 0.3)), 'scalePlate'),
    leaderTo(tag('유리관', v(0.95, 3.4, 0.3)), 'glassFoot'),
    leaderTo(tag('영점', v(-0.82, 1.66, 0.3)), 'zeroPlate')
  );

  // 절대 시각 tm 의 자세를 전부 다시 계산(역회전·seek 에도 같은 값)
  const apply = (): void => {
    const { P, h, yL, yR } = state498(tm);
    // 1. 수은 면·빨간 띠
    mercuryL.position.y = (0.72 + yL) / 2;
    mercuryL.scale.y = yL - 0.72;
    mercuryR.position.y = (0.72 + yR) / 2;
    mercuryR.scale.y = yR - 0.72;
    capL.position.y = yL;
    capR.position.y = yR;
    ringL.position.y = yL;
    ringR.position.y = yR;
    // 높이 차 표시
    diffV.scale.y = 2 * h;
    diffL.position.y = yL;
    diffR.position.y = yR;
    diffBar.visible = 2 * h >= 0.01;
    // 누르는 화살표
    const ell = 0.06 * P;
    pushCone.position.set(-0.27, yL + 0.04, 0.05);
    pushStem.position.set(-0.27, yL + 0.08 + ell / 2, 0.05);
    pushStem.scale.y = ell;
    pushArrow.visible = P >= 0.3;
    // 2. 증기 점 48 — 수은 면에서 잰 거리로 놓는다
    const a = 0.16 / (1 + 0.25 * P);
    const H = 2.88 - yL;
    const Lp = 0.95 + H;
    for (let n = 0; n < 48; n++) {
      const dot = steamDots.children[n] as THREE.Mesh;
      const d = (n + 0.5) * a;
      if (d > Lp) {
        dot.visible = false;
        continue;
      }
      dot.visible = true;
      if (d <= H) dot.position.set(-0.1 + 0.022 * Math.sin(2.3 * n + 3 * tm), yL + d, 0.022 * Math.cos(1.7 * n));
      else dot.position.set(-0.1 - (d - H), 2.88 + 0.022 * Math.sin(2.3 * n + 3 * tm), 0.022 * Math.cos(1.7 * n));
    }
    // 3. 보일러 속 점 30 — 차례 r_i 에 따라 크기가 켜진다
    for (let i = 0; i < 30; i++) {
      const dot = boilerDots.children[i] as THREE.Mesh;
      const s = Math.min(1, Math.max(0, 10 + 3.3 * P - ((7 * i) % 30)));
      if (s <= 0) {
        dot.visible = false;
        continue;
      }
      dot.visible = true;
      dot.scale.setScalar(s);
      dot.position.set(
        -1.8 + 0.64 * frac(0.618034 * i) + 0.015 * Math.sin(1.9 * tm + i),
        2.47 + (0.48 * (i + 0.5)) / 30,
        0.02
      );
    }
    // 4. 공기 점 12 — 수은이 오르면 위로 빠져나간다
    for (let i = 0; i < 12; i++) {
      const dot = airDots.children[i] as THREE.Mesh;
      const y = 1.96 + 0.105 * i;
      if (y < yR + 0.04) {
        dot.visible = false;
        continue;
      }
      dot.visible = true;
      dot.position.set(0.5 + 0.02 * Math.sin(1.3 * tm + 2 * i), y, 0.02 * Math.cos(2 * i));
    }
  };
  apply();

  return {
    group: g,
    notes: () => {
      const { P } = state498(tm);
      return [
        { label: '눈금', value: P.toFixed(1) },
        { label: '수은 높이 차', value: (2 * P).toFixed(1) + ' 인치' },
        { label: '증기 압력(대기보다 높은 만큼)', value: (6.8 * P).toFixed(0) + ' 킬로파스칼' },
        {
          label: '원리',
          value: '증기가 왼쪽 수은을 누르면 왼쪽이 내려간 만큼 오른쪽이 올라간다. 두 수은 면의 높이 차이만큼의 수은 무게가 증기 압력과 맞선다'
        },
        {
          label: '눈금 단위에 대하여',
          value: '눈금의 단위는 원문에 없어서, 눈금 하나를 오른쪽 수은 1 인치(높이 차 2 인치)로 정했다'
        },
        { label: '흰 점', value: '흰 점은 증기이다. 압력이 높을수록 촘촘하다(촘촘함은 알아보기 쉽게 과장)' }
      ];
    },
    dispose: () => {
      for (const m of digitMats) {
        m.map?.dispose();
        m.dispose();
      }
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [-0.2, 1.8, 6.3], target: [-0.2, 1.74, 0] }
  };
}
