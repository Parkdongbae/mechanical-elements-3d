// 420 종 치는 망치 — 종 줄(손잡이)을 아래로 당기면 줄이 도르래를 지나 망치의 줄 팔을 끌어올려 망치가 종을 치고, 밑의 판 용수철이 곧바로 되올려 종에서 떼어 둔다(종 울림 방해 방지).
// 설계표 docs/mm507-sheets/420.md · 상수·시간표·종은 kit/k420
import * as THREE from 'three';
import type { MovementModel } from '../types';
import { Rope, displayStand, leaderTo, pulley, ropeAround, tag } from '../kit';
import { K420, bell420, leafPoints420, state420 } from '../kit/k420';
import { castIron, glow, paint, rubber, steel, wood } from '../../models/materials';
import { lathe, mesh, rodProfile, sweepPlanar, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

/** 범위 지정 상자(x0~x1, y0~y1, z0~z1) */
function boxAt(mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

/** Z축 핀: (x, y) 축선, z0~z1, 양끝 모따기 */
function pinZ(mat: THREE.Material, x: number, y: number, z0: number, z1: number, r: number): THREE.Mesh {
  const geo = lathe(rodProfile(r, z0, z1, r * 0.15, r * 0.15));
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.set(x, y, 0);
  return m;
}

export default function buildM420(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const iron = castIron();

  // ── 나무 들보(고정) ──
  const beam = boxAt(wood(0x8a6a44), -1.008, 1.62, 0.18, 0.42, 0.03, 0.53);
  beam.name = 'beam';
  g.add(beam);

  // ── 받침 덩이(고정): 바닥 덩이 + 뺨 둘(사이 0.24~0.32 에 망치 자루) ──
  const bracket = new THREE.Group();
  bracket.name = 'bracket';
  bracket.add(boxAt(iron, -0.66, -0.39, 0.42, 0.5, 0.18, 0.38));
  bracket.add(boxAt(iron, -0.66, -0.39, 0.5, 0.9, 0.19, 0.24));
  bracket.add(boxAt(iron, -0.66, -0.39, 0.5, 0.9, 0.32, 0.37));
  g.add(bracket);

  // ── 망치 축 핀: r 0.02, z 0.18~0.38, 양 끝 머리 r 0.03(두께 0.01) ──
  const hammerPin = new THREE.Group();
  hammerPin.name = 'hammerPin';
  hammerPin.position.set(K420.PV[0], K420.PV[1], 0);
  hammerPin.add(pinZ(steel(), 0, 0, 0.18, 0.38, 0.02));
  const pinHeadLo = mesh(lathe(rodProfile(0.03, 0.17, 0.18, 0.003, 0)), steel());
  pinHeadLo.name = 'hammerPinHead';
  const pinHeadHi = mesh(lathe(rodProfile(0.03, 0.38, 0.39, 0, 0.003)), steel());
  pinHeadHi.name = 'hammerPinHead';
  hammerPin.add(pinHeadLo, pinHeadHi);
  g.add(hammerPin);

  // ── 망치(그룹, 위치 PV·z ZP, rotation.z = φ) ──
  const hammer = new THREE.Group();
  hammer.name = 'hammer';
  hammer.position.set(K420.PV[0], K420.PV[1], K420.ZP);
  // 허브: 구멍 0.021 ↔ 핀 0.02
  const hubGeo = lathe(tubeProfile(0.021, 0.05, -0.02, 0.02, 0.004));
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, steel());
  hub.name = 'hammerHub';
  hammer.add(hub);
  // 자루
  const arm = boxAt(steel(), 0.04, 0.84, -0.02, 0.02, -0.02, 0.02);
  arm.name = 'hammerArm';
  hammer.add(arm);
  // 머리: 원기둥 r 0.085, 축 x(자루와 같은 축) — 끝면 모서리 둥글게 하지 않음(닿는 모서리 계산과 같게)
  const headGeo = new THREE.CylinderGeometry(K420.HEAD.r, K420.HEAD.r, K420.HEAD.a1 - K420.HEAD.a0, 32);
  headGeo.rotateZ(-Math.PI / 2);
  headGeo.translate((K420.HEAD.a0 + K420.HEAD.a1) / 2, 0, 0);
  const head = mesh(headGeo, paint(0x40464d)); // Opus 판정: 놋쇠는 청동 종과 색이 비슷해 짙은 쇠색
  head.name = 'hammerHead';
  hammer.add(head);
  // 줄 팔(파랑, 망치와 한 몸): 머리 반대쪽으로 뻗음, 망치 좌표 각 140.13°, 허브 속 0.04 ~ 끝 눈 0.525
  const ropeArm = mesh(new THREE.BoxGeometry(K420.ARM.len + 0.025 - 0.04, 0.036, 0.024), paint(0x2f6db5));
  ropeArm.name = 'ropeArm';
  const armMid = (0.04 + K420.ARM.len + 0.025) / 2;
  ropeArm.position.set(armMid * Math.cos(K420.ARM.rel), armMid * Math.sin(K420.ARM.rel), 0);
  ropeArm.rotation.z = K420.ARM.rel;
  hammer.add(ropeArm);
  // 줄 묶는 핀: 팔 끝 눈을 꿰고 세계 z 0.26 ~ 0.33, 머리 r 0.018(세계 z 0.322 ~ 0.33). 줄은 팔 앞 z 0.306 에서 핀 가운데에 묶임
  const tailPin = new THREE.Group();
  tailPin.name = 'tailPin';
  tailPin.position.set(K420.ARM.len * Math.cos(K420.ARM.rel), K420.ARM.len * Math.sin(K420.ARM.rel), 0);
  tailPin.add(pinZ(steel(), 0, 0, -0.02, 0.044, 0.01));
  const tailPinHeadGeo = lathe(rodProfile(0.018, 0.042, 0.05, 0.002, 0.002));
  tailPinHeadGeo.rotateX(Math.PI / 2);
  tailPin.add(mesh(tailPinHeadGeo, steel()));
  hammer.add(tailPin);
  g.add(hammer);

  // ── 도르래 받침(고정): 뒤판 앞면(z −0.30)에서 앞으로 뻗은 쇠 막대 + 축(막대 끝에서 앞으로) ──
  const [CX, CY] = K420.PU;
  const ZR = K420.ZR;
  const pulleyFrame = new THREE.Group();
  pulleyFrame.name = 'pulleyFrame';
  pulleyFrame.add(boxAt(iron, CX - 0.06, CX + 0.06, CY - 0.07, CY + 0.07, -0.3, ZR - 0.051)); // 앞 끝 z 0.255
  const pulleyAxle = pinZ(steel(), CX, CY, ZR - 0.066, ZR + 0.07, 0.025); // z 0.24 ~ 0.376
  pulleyAxle.name = 'pulleyAxle';
  pulleyFrame.add(pulleyAxle);
  g.add(pulleyFrame);

  // ── 도르래(회전, 축 = 틀에 고정) ──
  const wheel = pulley(K420.PUR, { width: 0.05, spokes: 0 });
  wheel.name = 'pulley';
  wheel.position.set(CX, CY, ZR);
  g.add(wheel);

  // ── 줄(크림색, 도르래 홈 안) + 줄 손잡이(나무) ──
  const rope = new Rope(K420.ROPE_RAD);
  rope.group.name = 'pullRope';
  g.add(rope.group);
  const handle = new THREE.Group();
  handle.name = 'ropeHandle';
  const gripGeo = lathe(rodProfile(0.03, -0.16, 0.02, 0.005, 0.005));
  const grip = mesh(gripGeo, wood(0xc8a060));
  grip.name = 'ropeHandleGrip';
  handle.add(grip);
  handle.position.set(CX - K420.RR, 0, ZR);
  g.add(handle);

  // ── 판 용수철: 납작 띠 두께 0.012, 폭 z 0.06 — 베지어 K0→K1→S 를 사각 단면 스윕 ──
  const SPRING_PROF: V2[] = [
    [-0.006, -0.03],
    [0.006, -0.03],
    [0.006, 0.03],
    [-0.006, 0.03]
  ];
  const springMat = paint(0xf2b619);
  const spring = mesh(sweepPlanar(leafPoints420(state420(0).S), SPRING_PROF, false), springMat);
  spring.name = 'leafSpring';
  spring.position.z = K420.ZP;
  g.add(spring);

  // ── 용수철 물림쇠(고정): K0 = 물림쇠 윗면 ──
  const clamp = boxAt(iron, -0.37, -0.31, 0.42, 0.48, 0.24, 0.32);
  clamp.name = 'springClamp';
  g.add(clamp);

  // ── 종(고정, kit/k420 bell420) ──
  g.add(bell420());

  // ── 걸이 틀(고정, 판화에 없어 보충): 기둥 + 가로 팔 + 걸이 막대 + 걸이 핀 ──
  const hangerFrame = new THREE.Group();
  hangerFrame.name = 'hangerFrame';
  const hangerWood = wood(0x7a5a3a);
  hangerFrame.add(boxAt(hangerWood, 1.5, 1.58, 0.42, 2.11, 0.22, 0.34)); // 기둥
  hangerFrame.add(boxAt(hangerWood, 0.6, 1.58, 2.05, 2.11, 0.24, 0.32)); // 가로 팔
  const hangerRod = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 16), steel());
  hangerRod.name = 'hangerRod';
  hangerRod.position.set(K420.BELL_X, 1.925, K420.ZP); // y 1.80~2.05
  hangerFrame.add(hangerRod);
  const hangerPin = pinZ(steel(), K420.BELL_X, 1.8, 0.24, 0.32, 0.012); // 위 1.812 = 고리 안쪽 위
  hangerPin.name = 'hangerPin';
  hangerFrame.add(hangerPin);
  g.add(hangerFrame);

  // ── 울림 물결(선택): 부분 토러스 셋, 친 뒤 종 오른쪽으로 퍼짐 ──
  const waves = new THREE.Group();
  waves.name = 'ringWaves';
  waves.position.set(K420.BELL_X, 1.25, K420.ZP);
  const WAVE_ARC = 70 * DEG;
  const WAVE_A0 = -35 * DEG;
  const waveMats = [0, 1, 2].map(() => {
    const m = glow(0xfff1a8, 0.8);
    m.transparent = true;
    m.depthWrite = false;
    return m;
  });
  const waveMeshes = waveMats.map((m) => {
    const w = mesh(new THREE.TorusGeometry(0.55, 0.008, 8, 48, WAVE_ARC), m);
    w.rotation.z = WAVE_A0;
    w.visible = false;
    waves.add(w);
    return w;
  });
  const waveR = [-1, -1, -1];
  // 늘 보이는 투명 점 — 물결이 안 보일 때도 울림 이름표 지시선이 물결 자리(쉼 위치)를 가리키게
  const restMat = glow(0xfff1a8, 0.8);
  restMat.transparent = true;
  restMat.opacity = 0;
  restMat.depthWrite = false;
  const restDot = mesh(new THREE.SphereGeometry(0.006, 8, 6), restMat);
  restDot.name = 'waveRest';
  restDot.position.set(0.55, 0, 0);
  waves.add(restDot);
  g.add(waves);

  // ── 이름표 9(이름표 표 그대로, leaderTo 로 지시선 대상 지정) ──
  g.add(
    leaderTo(tag('망치', new THREE.Vector3(-0.1, 1.65, 0.6)), 'hammerHead'),
    leaderTo(tag('종', new THREE.Vector3(1.1, 2.05, 0.6)), 'bell'),
    leaderTo(tag('용수철', new THREE.Vector3(0.4, 0.8, 0.6)), 'leafSpring'),
    leaderTo(tag('받침', new THREE.Vector3(0.35, 0.3, 0.8)), 'bracket'),
    leaderTo(tag('당기는 줄', new THREE.Vector3(-0.62, 1.4, 0.6)), 'pullRope'),
    leaderTo(tag('줄 손잡이', new THREE.Vector3(-1.5, 0.62, 0.6)), 'ropeHandleGrip'),
    leaderTo(tag('도르래', new THREE.Vector3(-0.95, 2.2, 0.6)), 'pulley'),
    leaderTo(tag('걸이', new THREE.Vector3(0.2, 2.35, 0.6)), 'hangerFrame'),
    leaderTo(tag('울림', new THREE.Vector3(1.55, 1.5, 0.6)), 'ringWaves')
  );

  // ── 매 프레임: 상태 식에서 전체 자세 재계산(결정적) ──
  let t = 0;
  let lastS: V2 = [1e9, 1e9];
  const pose = (): void => {
    const st = state420(t);
    hammer.rotation.z = st.phi;
    wheel.rotation.z = st.wheelRot;
    handle.position.y = st.handleY;
    rope.setPath(
      ropeAround(
        { p: st.Pt, w: ZR },
        [{ c: [CX, CY], r: K420.RR, ccw: true, w: ZR }],
        { p: [CX - K420.RR, st.handleY], w: ZR }
      )
    );
    // 용수철: 끝 S 가 바뀌면 베지어를 다시 굽혀 지오메트리만 갈아끼운다
    if (Math.abs(st.S[0] - lastS[0]) > 1e-7 || Math.abs(st.S[1] - lastS[1]) > 1e-7) {
      lastS = [st.S[0], st.S[1]];
      spring.geometry.dispose();
      spring.geometry = sweepPlanar(leafPoints420(st.S), SPRING_PROF, false);
    }
    // 물결 셋: 나이 a_k = a − 0.25k 가 0~0.9 일 때만, 반지름·불투명도가 나이로 줄어듦
    for (let k = 0; k < 3; k++) {
      const ak = st.waveAge - 0.25 * k;
      const w = waveMeshes[k]!;
      const m = waveMats[k]!;
      if (ak < 0 || ak > 0.9) {
        w.visible = false;
        waveR[k] = -1;
        continue;
      }
      const r = 0.55 + (0.28 * ak) / 0.9;
      m.opacity = 0.8 * (1 - ak / 0.9);
      if (!w.visible || Math.abs(waveR[k]! - r) > 1e-4) {
        w.geometry.dispose();
        w.geometry = new THREE.TorusGeometry(r, 0.008, 8, 48, WAVE_ARC);
        w.rotation.z = WAVE_A0;
        waveR[k] = r;
      }
      w.visible = true;
    }
  };
  pose();
  // 줄 재질(첫 setPath 뒤에 줄 메시가 생긴다) — 크림색
  (rope.group.children[0] as THREE.Mesh).material = rubber({ color: 0xf4e3b0, roughness: 0.6 });

  return {
    group: g,
    notes: () => {
      const phiDeg = (state420(t).phi * 180) / Math.PI;
      const gap = (0.2656 * (phiDeg - 28.1667)) / 23.3995; // 어림 — tc 1.5 에 0, 쉼 0.2656
      const tc = t - K420.T * Math.floor(t / K420.T);
      return [
        { label: '망치 각', value: phiDeg.toFixed(1) + '°' },
        { label: '망치 ↔ 종 틈', value: gap.toFixed(3) },
        { label: '줄 손잡이 당김', value: state420(t).pull.toFixed(3) },
        {
          label: '단계',
          value:
            tc < 0.8 || tc >= 2.0
              ? '쉼 — 용수철이 망치를 종에서 떼어 둠'
              : tc < 1.5
                ? '줄 손잡이를 당겨 내려침'
                : '친 뒤 — 용수철이 들어 올림, 종이 울림'
        },
        {
          label: '메모',
          value:
            '망치가 종을 친 순간 틈은 0 이고, 곧바로 밑의 판 용수철이 망치를 들어 올려 0.27 떨어뜨린다. 망치가 종에 붙어 있으면 종의 떨림(울림)을 막기 때문이다'
        },
        { label: '메모', value: '종 걸이 틀과 도르래·줄 손잡이는 판화에 없거나 분명하지 않아 보충했다' }
      ];
    },
    view: { pos: [0.15, 1.35, 5.0], target: [0.1, 1.2, 0.28] },
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
