// 420 종 치는 망치 — 지레를 당기면 당김 막대가 망치 꼬리를 끌어 내려치고, 밑의 판 용수철이 곧바로 되올려 종에서 떼어 둔다(종 울림 방해 방지).
// 설계표 docs/mm507-sheets/420.md · 상수·시간표·종은 kit/k420
import * as THREE from 'three';
import type { MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K420, bell420, leafPoints420, state420 } from '../kit/k420';
import { castIron, chrome, glow, paint, steel, wood } from '../../models/materials';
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

/** Z축 눈(링): 구멍 rIn, 바깥 rOut, 두께 z0~z1 */
function eyeZ(mat: THREE.Material, rIn: number, rOut: number, half: number): THREE.Mesh {
  const geo = lathe(tubeProfile(rIn, rOut, -half, half, 0.002));
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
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
  // 꼬리 팔: 망치 좌표 각 233.53°, 길이 0.20(반폭 0.018), z −0.02~0
  const tail = mesh(new THREE.BoxGeometry(K420.TAIL.len, 0.036, 0.02), steel());
  tail.name = 'hammerTail';
  tail.position.set(
    (K420.TAIL.len / 2) * Math.cos(K420.TAIL.rel),
    (K420.TAIL.len / 2) * Math.sin(K420.TAIL.rel),
    -0.01
  );
  tail.rotation.z = K420.TAIL.rel;
  hammer.add(tail);
  // 꼬리 끝 눈: 반지름 0.025(구멍 0.011), 중심 0.20∠233.53° — 꼬리 핀 Pt 와 같은 변수
  const tailEye = eyeZ(steel(), 0.011, 0.025, 0.01);
  tailEye.name = 'hammerTailEye';
  tailEye.position.set(K420.TAIL.len * Math.cos(K420.TAIL.rel), K420.TAIL.len * Math.sin(K420.TAIL.rel), -0.01);
  hammer.add(tailEye);
  g.add(hammer);

  // ── 당김 막대(그룹, 위치 = 꼬리 핀 Pt, rotation.z = atan2(Pk − Pt)) ──
  const pullRod = new THREE.Group();
  pullRod.name = 'pullRod';
  const strap = boxAt(chrome(), 0, K420.ROD, -0.015, 0.015, 0.005, 0.025); // 세계 z 0.285~0.305
  strap.name = 'pullRodStrap';
  pullRod.add(strap);
  const rodEyeT = eyeZ(chrome(), 0.011, 0.025, 0.01);
  rodEyeT.name = 'rodEyeT';
  rodEyeT.position.set(0, 0, 0.015);
  const rodEyeK = eyeZ(chrome(), 0.011, 0.025, 0.01);
  rodEyeK.name = 'rodEyeK';
  rodEyeK.position.set(K420.ROD, 0, 0.015);
  // 핀 둘(steel r 0.01, 축 z): Pt 세계 z 0.26~0.31, Pk 세계 z 0.255~0.31
  const pinPt = pinZ(steel(), 0, 0, -0.02, 0.03, 0.01);
  pinPt.name = 'pinPt';
  const pinPk = pinZ(steel(), K420.ROD, 0, -0.025, 0.03, 0.01);
  pinPk.name = 'pinPk';
  pullRod.add(rodEyeT, rodEyeK, pinPt, pinPk);
  g.add(pullRod);

  // ── 지레 받침(고정): 판 둘(들보 왼쪽 끝면에 붙음) + 핀 ──
  const leverBracket = new THREE.Group();
  leverBracket.name = 'leverBracket';
  leverBracket.add(boxAt(iron, -1.14, -1.008, 0.24, 0.36, 0.21, 0.25));
  leverBracket.add(boxAt(iron, -1.14, -1.008, 0.24, 0.36, 0.28, 0.32));
  const leverPin = pinZ(steel(), K420.PL[0], K420.PL[1], 0.2, 0.33, 0.012);
  leverPin.name = 'leverPin';
  leverBracket.add(leverPin);
  g.add(leverBracket);

  // ── 손잡이 지레(그룹, 위치 PL, rotation.z = λ): 세계 z 0.255~0.275 ──
  const pullLever = new THREE.Group();
  pullLever.name = 'pullLever';
  pullLever.position.set(K420.PL[0], K420.PL[1], K420.ZP);
  const blue = paint(0x2f6db5);
  const leverBar = boxAt(blue, -0.03, 0.4, -0.018, 0.018, -0.025, -0.005);
  leverBar.name = 'pullLeverBar';
  pullLever.add(leverBar);
  // 아래 보스: 구멍 0.013 ↔ 지레 핀 0.012, 로컬 z −0.03~0
  const bossGeo = lathe(tubeProfile(0.013, 0.03, -0.03, 0, 0.002));
  bossGeo.rotateX(Math.PI / 2);
  const boss = mesh(bossGeo, blue);
  boss.name = 'pullLeverBoss';
  pullLever.add(boss);
  // 끝 손잡이 구(나무), 지레 좌표 (0.42, 0)
  const knob = mesh(new THREE.SphereGeometry(0.035, 24, 16), wood(0xc8a060));
  knob.name = 'pullLeverKnob';
  knob.position.set(0.42, 0, -0.015);
  pullLever.add(knob);
  g.add(pullLever);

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

  // ── 이름표 8(이름표 표 그대로, leaderTo 로 지시선 대상 지정) ──
  g.add(
    leaderTo(tag('망치', new THREE.Vector3(-0.35, 1.65, 0.6)), 'hammerHead'),
    leaderTo(tag('종', new THREE.Vector3(1.1, 2.05, 0.6)), 'bell'),
    leaderTo(tag('용수철', new THREE.Vector3(0.4, 0.8, 0.6)), 'leafSpring'),
    leaderTo(tag('받침', new THREE.Vector3(-1.05, 1.15, 0.6)), 'bracket'),
    leaderTo(tag('당김 막대', new THREE.Vector3(-0.4, 0.28, 0.8)), 'pullRod'),
    leaderTo(tag('지레', new THREE.Vector3(-1.4, 0.75, 0.6)), 'pullLever'),
    leaderTo(tag('걸이', new THREE.Vector3(0.2, 2.35, 0.6)), 'hangerFrame'),
    leaderTo(tag('울림', new THREE.Vector3(1.55, 1.5, 0.6)), 'ringWaves')
  );

  // ── 매 프레임: 상태 식에서 전체 자세 재계산(결정적) ──
  let t = 0;
  let lastS: V2 = [1e9, 1e9];
  const pose = (): void => {
    const st = state420(t);
    hammer.rotation.z = st.phi;
    pullRod.position.set(st.Pt[0], st.Pt[1], K420.ZP);
    pullRod.rotation.z = Math.atan2(st.Pk[1] - st.Pt[1], st.Pk[0] - st.Pt[0]);
    pullLever.rotation.z = st.lambda;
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

  return {
    group: g,
    notes: () => {
      const phiDeg = (state420(t).phi * 180) / Math.PI;
      const gap = (0.0908 * (phiDeg - 28.1667)) / 8.3033; // 어림 — tc 1.5 에 0, 쉼 0.0908
      const tc = t - K420.T * Math.floor(t / K420.T);
      return [
        { label: '망치 각', value: phiDeg.toFixed(1) + '°' },
        { label: '망치 ↔ 종 틈', value: gap.toFixed(3) },
        {
          label: '단계',
          value:
            tc < 1.2 || tc >= 2.0
              ? '쉼 — 용수철이 망치를 종에서 떼어 둠'
              : tc < 1.5
                ? '지레를 당겨 내려침'
                : '친 뒤 — 용수철이 들어 올림, 종이 울림'
        },
        {
          label: '메모',
          value:
            '망치가 종을 친 순간 틈은 0 이고, 곧바로 밑의 판 용수철이 망치를 들어 올려 0.09 떨어뜨린다. 망치가 종에 붙어 있으면 종의 떨림(울림)을 막기 때문이다'
        },
        { label: '메모', value: '종 걸이 틀과 손잡이 지레는 판화에 없거나 분명하지 않아 보충했다' }
      ];
    },
    view: { pos: [0.15, 1.35, 5.0], target: [0.1, 1.2, 0.28] },
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
