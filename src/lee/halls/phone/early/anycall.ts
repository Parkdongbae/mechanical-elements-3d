// phone-anycall 「산이 많은 땅에서 잘 터지게」: 받침 위 옆에서 본 땅 모형 — 왼쪽 기지국, 가운데 산(높이 조절), 오른쪽 마을의 전화기 자리 7곳.
// 전파 점 흐름 셋: 산 앞면에서 되튀는 전파 · 산에 막히는 전파 · 산 모서리에서 휘어 산 뒤로 들어가는 약한 전파. 산 뒤 그늘은 기지국 꼭대기와 산꼭대기를 잇는 선으로 정한다.
// 조작: 산 높이 슬라이더, 수신 감도 슬라이더 → 전화기 자리마다 이어짐(청록)/끊김(빨강), 신호 세기 막대·이어지는 구간 막대. 값은 모형 값(숫자 없음).
// 옆에 크게 키운 막대형 전화기(형태만)와 받침 위 실물 크기 느낌의 막대형 전화기.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { type Ctx, type TagItem, boxPlinth, roundPlinth, light, rod, clamp01, lerp } from '../common';
import { EARLY } from '../data';
import { barPhone } from './models';
import { Demo, demoButton, head, tail } from './ui';

const AX = -13.6;
const AZ = -8.2;
const PH = 0.8;
const TOP = PH + 0.06; // 땅 윗면
const XT = -1.0; // 기지국(땅 모형 기준 x)
const HT = 0.62; // 안테나 높이
const XP = -0.2; // 산꼭대기 x
const HR = 0.035; // 전화기 높이
const MARKS = [0.12, 0.28, 0.44, 0.6, 0.76, 0.92, 1.08];
const BIG: [number, number] = [-13.4, -2.4];

/** 산 뒤 전화기 자리의 신호(모형): 그늘 깊이만큼 줄고, 그늘 밖은 거리만큼 조금 줄어든다 */
function signalAt(x: number, hp: number): number {
  const base = 1 - (0.28 * (x - XT)) / 2.3;
  const yLine = HT + ((HR - HT) * (XP - XT)) / (x - XT);
  const depth = hp - yLine;
  return depth > 0 ? base * 0.55 * Math.exp(-depth * 4) : base;
}

export function buildAnycall(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.anycall;
  boxPlinth(c, AX, AZ, 1.35, 0.6, PH);
  // 땅
  const ground = c.P.get('ph:ground', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fa67c : 0x4c5e40, roughness: 0.95 }));
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.9), ground);
  slab.position.set(AX, PH + 0.03, AZ);
  c.statics.add(slab);
  // 기지국 탑(격자 기둥)
  const tx = AX + XT;
  const steel = c.M.caseSilver;
  const legs: [number, number][] = [
    [-0.05, -0.05],
    [0.05, -0.05],
    [0.05, 0.05],
    [-0.05, 0.05]
  ];
  for (const [dx, dz] of legs) c.statics.add(rod([tx + dx, TOP, AZ + dz], [tx + dx * 0.3, TOP + HT - 0.04, AZ + dz * 0.3], 0.006, steel, 5));
  for (let k = 1; k < 6; k++) {
    const y = TOP + (k / 6) * (HT - 0.04);
    const s = 1 - (k / 6) * 0.7;
    for (let i = 0; i < 4; i++) {
      const a = legs[i]!;
      const b = legs[(i + 1) % 4]!;
      c.statics.add(rod([tx + a[0] * s, y, AZ + a[1] * s], [tx + b[0] * s, y, AZ + b[1] * s], 0.003, steel, 4));
    }
  }
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.012), c.M.glow);
  antenna.position.set(tx + 0.02, TOP + HT - 0.02, AZ);
  c.statics.add(antenna);
  // 마을(작은 집)
  const house = c.P.get('ph:house', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9e1d2 : 0xb9ae9c, roughness: 0.8 }));
  const roof = c.P.get('ph:roof', () => new THREE.MeshStandardMaterial({ color: 0x8a4a38, roughness: 0.7 }));
  for (let i = 0; i < 6; i++) {
    const hx = AX + 0.2 + i * 0.17;
    const hz = AZ - 0.28 + (i % 2) * 0.08;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.07), house);
    b.position.set(hx, TOP + 0.03, hz);
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.04, 4), roof);
    r.rotation.y = Math.PI / 4;
    r.position.set(hx, TOP + 0.08, hz);
    c.statics.add(b, r);
  }
  // 산(높이 조절 — 앞뒤로 긴 능선)
  const prof = new THREE.Shape();
  prof.moveTo(-0.5, 0);
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = -0.5 + u;
    const y = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 1.6) * (1 + 0.06 * Math.sin(u * 19));
    prof.lineTo(x, y);
  }
  prof.lineTo(0.5, 0);
  const mGeo = new THREE.ExtrudeGeometry(prof, { depth: 0.82, bevelEnabled: false, curveSegments: 4 });
  mGeo.translate(0, 0, -0.41);
  const mountainMat = c.P.get('ph:mountain', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6f8a5e : 0x3e5634, roughness: 0.9, flatShading: true }));
  const mountain = new THREE.Mesh(mGeo, mountainMat);
  mountain.position.set(AX + XP, TOP, AZ);
  mountain.scale.set(0.75, 0.3, 1);
  c.kit.root.add(mountain);
  // 그늘(산 뒤 땅 위 어두운 띠)
  const shadeMat = new THREE.MeshBasicMaterial({ color: 0x0a1418, transparent: true, opacity: 0.5, depthWrite: false });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8), shadeMat);
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(AX, TOP + 0.002, AZ);
  shade.renderOrder = 2;
  c.kit.root.add(shade);
  // 전화기 자리(인스턴스)
  const markGeo = new THREE.CapsuleGeometry(0.014, 0.03, 4, 8);
  markGeo.translate(0, 0.03, 0);
  const marks = new THREE.InstancedMesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MARKS.length);
  const m4 = new THREE.Matrix4();
  MARKS.forEach((x, i) => {
    m4.makeTranslation(AX + x, TOP, AZ + 0.12);
    marks.setMatrixAt(i, m4);
    marks.setColorAt(i, new THREE.Color(PHONE_OK));
  });
  c.kit.root.add(marks);
  // 전파 흐름
  const p0 = new THREE.Vector3(tx + 0.02, TOP + HT - 0.02, AZ + 0.05);
  const bendC = new THREE.CatmullRomCurve3([p0.clone(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const bounceC = new THREE.CatmullRomCurve3([p0.clone(), new THREE.Vector3(), new THREE.Vector3()]);
  const blockC = new THREE.CatmullRomCurve3([p0.clone(), new THREE.Vector3()]);
  const bend = new FlowDots(bendC, { count: 26, color: 0x5ff0dc, size: 0.035, speed: 0.5 });
  const bounce = new FlowDots(bounceC, { count: 14, color: 0xffb070, size: 0.03, speed: 0.45 });
  const block = new FlowDots(blockC, { count: 10, color: 0x9fb4c0, size: 0.03, speed: 0.45 });
  c.kit.root.add(bend, bounce, block);
  // 실물 크기 느낌의 막대형 전화기(받침 앞 왼쪽)
  const small = barPhone(c);
  small.position.set(AX - 1.05, PH, AZ + 0.42);
  small.rotation.y = 0.3;
  c.statics.add(small);
  tags.push(
    { text: T.tagTower, pos: [tx, TOP + HT + 0.1, AZ + 0.1], color: 0x5ff0dc },
    { text: T.walk, pos: [AX + 0.6, TOP + 0.16, AZ + 0.32] },
    { text: T.scale, pos: [AX + 0.7, PH + 0.04, AZ + 0.63], pitch: 0.5, color: 0x8a9aa0 }
  );
  light(c, [AX + 1.2, 5.6, AZ + 2.6], [AX, PH + 0.3, AZ], { intensity: 170, angle: 0.36, lens: 'mid' });

  // 크게 키운 막대형 전화기
  roundPlinth(c, BIG[0], BIG[1], 0.6, 0.14);
  const big = barPhone(c);
  big.scale.setScalar(1.75 / 0.178);
  big.position.set(BIG[0], 0.14, BIG[1]);
  big.rotation.y = 0;
  c.statics.add(big);
  tags.push({ text: EARLY.first.bigTag, pos: [BIG[0] + 0.3, 0.45, BIG[1] + 0.62], yaw: 0 });
  light(c, [BIG[0] + 2, 6.2, BIG[1] + 3], [BIG[0], 1.0, BIG[1]], { intensity: 130, angle: 0.28, lens: 'mid' });

  let hill = 0.45; // 0~1
  let sens = 0.3; // 0~1
  let hillNow = hill;
  const demo = new Demo();
  let mSig: { set(k: number, text?: string): void } | null = null;
  let mReach: { set(k: number, text?: string): void } | null = null;
  let sHill: { set(v: number): void } | null = null;
  let sSens: { set(v: number): void } | null = null;
  const col = new THREE.Color();
  const apply = (): void => {
    const hp = lerp(0.12, 0.58, hillNow);
    mountain.scale.y = hp;
    // 그늘: 산꼭대기 ~ 기지국 꼭대기·산꼭대기를 이은 선이 땅에 닿는 곳
    const xEnd = hp >= HT - 0.01 ? 1.25 : Math.min(1.25, XT + ((HR - HT) * (XP - XT)) / (hp - HT));
    const x0 = XP + 0.08;
    shade.scale.x = Math.max(0.01, xEnd - x0);
    shade.position.x = AX + (x0 + xEnd) / 2;
    shadeMat.opacity = c.bright ? 0.32 : 0.55;
    // 흐름 곡선
    const peak = new THREE.Vector3(AX + XP, TOP + hp + 0.03, AZ + 0.05);
    bendC.points[1]!.copy(peak).add(new THREE.Vector3(-0.05, 0.02, 0));
    bendC.points[2]!.copy(peak).add(new THREE.Vector3(0.12, -0.02, 0));
    bendC.points[3]!.set(AX + 0.62, TOP + HR + 0.02, AZ + 0.05);
    bounceC.points[1]!.set(AX + XP - 0.24, TOP + hp * 0.45, AZ + 0.05);
    bounceC.points[2]!.set(AX + XT + 0.25, TOP + 0.26, AZ + 0.05);
    blockC.points[1]!.set(AX + XP - 0.2, TOP + hp * 0.3, AZ + 0.05);
    for (const cv of [bendC, bounceC, blockC]) cv.updateArcLengths();
    // 신호 문턱(감도가 높을수록 약한 신호도 알아듣는다)
    const th = lerp(0.62, 0.12, sens);
    let on = 0;
    MARKS.forEach((x, i) => {
      const s = signalAt(x, hp);
      const ok = s >= th;
      if (ok) on++;
      marks.setColorAt(i, col.set(ok ? PHONE_OK : PHONE_BAD));
    });
    marks.instanceColor!.needsUpdate = true;
    const s1 = signalAt(MARKS[1]!, hp);
    mSig?.set(clamp01(s1), s1 >= th ? T.ok : T.weak);
    mReach?.set(on / MARKS.length, `${on} / ${MARKS.length}`);
  };
  apply();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      sHill = x.panel.slider({ label: T.hill, min: 0, max: 100, value: Math.round(hill * 100), ends: T.hillEnds, format: () => '', onInput: (v) => ((hill = v / 100), demo.stop()) });
      sSens = x.panel.slider({ label: T.sens, min: 0, max: 100, value: Math.round(sens * 100), ends: T.sensEnds, format: () => '', onInput: (v) => ((sens = v / 100), demo.stop()) });
      mSig = x.panel.meter(T.signal);
      mReach = x.panel.meter(T.reach);
      demoButton(x, () =>
        demo.start([
          [0, () => ((hill = 0.1), (sens = 0.2), sHill?.set(10), sSens?.set(20))],
          [1.8, () => ((hill = 0.75), sHill?.set(75))],
          [4.0, () => ((sens = 0.85), sSens?.set(85))]
        ])
      );
      tail(x, T);
      x.panel.text([`· ${T.tagShadow} · ${T.tagBend} · ${T.tagBounce}`], 'mk-exp-note');
      apply();
      x.focus({ pos: [AX + 0.1, PH + 1.25, AZ + 2.5], target: [AX + 0.05, PH + 0.2, AZ] });
      x.setOrbitLimits(1.2, 5);
    },
    update() {},
    exit() {
      demo.stop();
      mSig = mReach = null;
      sHill = sSens = null;
    }
  };
  c.kit.station({ id: 'phone-anycall', title: T.title, pos: [AX, AZ], object: new THREE.Group(), pedestal: 'none', collide: 0, reach: 2.6, bubbleY: 1.9, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      const prev = hillNow;
      hillNow += (hill - hillNow) * Math.min(1, dt * 4);
      if (Math.abs(prev - hillNow) > 1e-4 || demo.running || mSig) apply();
      bend.update(dt);
      bounce.update(dt);
      block.update(dt);
    }
  };
}

const PHONE_OK = 0x29d3bf;
const PHONE_BAD = 0xff5a4a;
