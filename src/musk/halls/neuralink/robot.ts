// 실을 심는 수술 로봇 확대 모형(깨끗한 모형): 뒤쪽 흰 기둥에서 뻗은 팔이 돌고 늘어나며,
// 머리(카메라 눈 + 바늘)가 주름진 뇌 겉면 접시 위에서 실을 한 가닥씩 놓는다.
// 심은 실은 접시 가장자리의 작은 이식 장치(동전)에서 심은 자리까지 이어진다. 원점 = 받침 윗면.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { darkMetal, emissive, gloss, stainless } from '../../kit/mats';
import { glowSprite } from '../../kit/fx';
import { sulcus } from './brain';

export const STEP_COUNT = 64;
/** 지금 하는 일(0 자리 맞추기, 1 바늘 내리기, 2 실 놓기, 3 바늘 올리기) */
export type RobotPhase = 0 | 1 | 2 | 3;

export interface RobotModel {
  group: THREE.Group;
  /** 심은 실 수 */
  readonly planted: number;
  readonly phase: RobotPhase;
  readonly finished: boolean;
  speed: number;
  paused: boolean;
  restart(): void;
  update(dt: number, t: number): void;
}

const DISH_R = 0.62; // 뇌 겉면 접시 반지름
const DISH_Y = 0.34; // 접시 겉면 높이
const COL = new THREE.Vector3(0, 0, -1.05); // 기둥 자리
const BOOM_Y = 1.62; // 팔 높이
const HEAD_UP = 0.86; // 바늘 끝 높이(올림)
const DUR = [0.5, 0.3, 0.18, 0.3];
const IMPLANT = new THREE.Vector3(0.0, DISH_Y + 0.02, 0.5); // 접시 앞 가장자리의 이식 장치

function ease(k: number): number {
  return k * k * (3 - 2 * k);
}

/** 접시 겉면 높이(주름) */
function surfH(x: number, z: number): number {
  const s = sulcus(x * 1.6, 0.35, z * 1.6, 3.2);
  const r = Math.hypot(x, z) / DISH_R;
  return DISH_Y - 0.03 * s + 0.03 * (1 - r * r);
}

export function buildRobot(): RobotModel {
  const group = new THREE.Group();
  const steel = stainless({ color: 0xdfe3e8, rough: 0.22 });
  const white = gloss(0xf3f4f7, 0.18);
  const grey = gloss(0xc9ccd4, 0.3);
  const dark = darkMetal({ color: 0x1a1d25 });

  // ── 뇌 겉면 접시: 주름진 윗면 + 옆면 + 흰 고리(머리뼈 창 테) ──
  const top = new THREE.RingGeometry(0.0001, DISH_R, 128, 56);
  top.rotateX(-Math.PI / 2);
  {
    const pos = top.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const hi = new THREE.Color(0xf0cfe8);
    const lo = new THREE.Color(0x7a3f86);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, surfH(x, z));
      const s = sulcus(x * 1.6, 0.35, z * 1.6, 3.2);
      c.copy(hi).lerp(lo, Math.pow(s, 1.2) * 0.85);
      col.set([c.r, c.g, c.b], i * 3);
    }
    top.setAttribute('color', new THREE.BufferAttribute(col, 3));
    top.computeVertexNormals();
  }
  const tissueMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color(0xffd6f0), envMapIntensity: 0.9 });
  const tissue = new THREE.Mesh(top, tissueMat);
  tissue.receiveShadow = true;
  group.add(tissue);
  const side = new THREE.Mesh(new THREE.CylinderGeometry(DISH_R, DISH_R, DISH_Y - 0.06, 96, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xc58fc8, roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color(0xffd6f0) }));
  side.position.y = 0.06 + (DISH_Y - 0.06) / 2 - 0.02;
  group.add(side);
  // 받침 접시(흰 도자기 테)
  const trayProf = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(DISH_R + 0.16, 0),
    new THREE.Vector2(DISH_R + 0.2, 0.03),
    new THREE.Vector2(DISH_R + 0.2, DISH_Y - 0.02),
    new THREE.Vector2(DISH_R + 0.14, DISH_Y + 0.03),
    new THREE.Vector2(DISH_R + 0.02, DISH_Y + 0.03),
    new THREE.Vector2(DISH_R + 0.005, DISH_Y - 0.03)
  ];
  const tray = new THREE.Mesh(new THREE.LatheGeometry(trayProf, 96), white);
  tray.castShadow = true;
  tray.receiveShadow = true;
  group.add(tray);
  const trayGlow = new THREE.Mesh(new THREE.TorusGeometry(DISH_R + 0.08, 0.008, 6, 96), emissive(0xb87dff, 3));
  trayGlow.rotation.x = Math.PI / 2;
  trayGlow.position.y = DISH_Y + 0.034;
  group.add(trayGlow);

  // 이식 장치(작은 동전) — 실이 여기서 나간다
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 40), gloss(0xf6f7fa, 0.12));
  coin.position.copy(IMPLANT).setY(IMPLANT.y + 0.005);
  coin.castShadow = true;
  group.add(coin);
  const coinRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 6, 32), emissive(0xb87dff, 4));
  coinRing.rotation.x = Math.PI / 2;
  coinRing.position.copy(coin.position).setY(coin.position.y + 0.017);
  group.add(coinRing);

  // ── 로봇 몸통: 받침 상자 + 기둥 + 어깨 ──
  const baseBox = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.3, 0.62, 4, 0.08), white);
  baseBox.position.set(COL.x, 0.15, COL.z);
  baseBox.castShadow = true;
  group.add(baseBox);
  const baseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.02, 0.005), emissive(0xb87dff, 3));
  baseStripe.position.set(COL.x, 0.2, COL.z + 0.312);
  group.add(baseStripe);
  // 기둥: 아래가 넓고 위로 좁아지는 둥근 기둥
  const colProf: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    colProf.push(new THREE.Vector2(0.17 - 0.05 * u + 0.02 * Math.sin(u * Math.PI), 0.3 + u * (BOOM_Y - 0.42)));
  }
  colProf.push(new THREE.Vector2(0, BOOM_Y - 0.12));
  const column = new THREE.Mesh(new THREE.LatheGeometry(colProf, 48), white);
  column.position.set(COL.x, 0, COL.z);
  column.castShadow = true;
  group.add(column);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.006, 6, 48), dark);
  seam.rotation.x = Math.PI / 2;
  seam.position.set(COL.x, 0.95, COL.z);
  group.add(seam);

  // 돌아가는 어깨 + 팔(바깥 통 + 늘어나는 안쪽 통)
  const yaw = new THREE.Group();
  yaw.position.set(COL.x, BOOM_Y, COL.z);
  group.add(yaw);
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 24), white);
  shoulder.scale.set(1, 0.8, 1);
  shoulder.castShadow = true;
  yaw.add(shoulder);
  const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 8, 48), emissive(0xb87dff, 3));
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = -0.1;
  yaw.add(shoulderRing);
  const OUT_LEN = 0.75;
  const outerGeo = new RoundedBoxGeometry(0.2, 0.18, OUT_LEN, 4, 0.07);
  outerGeo.translate(0, 0, OUT_LEN / 2 + 0.08);
  const outer = new THREE.Mesh(outerGeo, white);
  outer.castShadow = true;
  yaw.add(outer);
  const outerLine = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, OUT_LEN - 0.1), emissive(0xb87dff, 2.5));
  outerLine.position.set(0.101, 0.02, OUT_LEN / 2 + 0.08);
  const outerLine2 = outerLine.clone();
  outerLine2.position.x = -0.101;
  yaw.add(outerLine, outerLine2);
  const IN_LEN = 0.8;
  const innerGeo = new RoundedBoxGeometry(0.14, 0.12, IN_LEN, 3, 0.04);
  innerGeo.translate(0, 0, -IN_LEN / 2);
  const inner = new THREE.Mesh(innerGeo, grey);
  inner.castShadow = true;
  yaw.add(inner);
  // 팔 끝 손목(아래로 축이 내려간다)
  const wrist = new THREE.Group();
  yaw.add(wrist);
  const wristBody = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.22, 0.2, 4, 0.07), white);
  wristBody.castShadow = true;
  wrist.add(wristBody);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 20), steel);
  wrist.add(shaft);

  // 머리: 둥근 흰 몸 + 앞의 카메라 눈 두 개 + 아래 바늘
  const head = new THREE.Group();
  wrist.add(head);
  const headProf: THREE.Vector2[] = [];
  const hp: [number, number][] = [
    [0.0, 0.06],
    [0.06, 0.065],
    [0.11, 0.1],
    [0.13, 0.17],
    [0.13, 0.27],
    [0.11, 0.31],
    [0.0, 0.32]
  ];
  for (const [r, y] of hp) headProf.push(new THREE.Vector2(r, y));
  const headBody = new THREE.Mesh(new THREE.LatheGeometry(headProf, 48), white);
  headBody.castShadow = true;
  head.add(headBody);
  // 앞쪽 검은 유리 띠(카메라·빛 센서 창) + 작은 청록 표시등
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x07080d, roughness: 0.04, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 });
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.133, 0.122, 0.075, 40, 1, true, -1.1, 2.2), glassMat);
  visor.position.y = 0.2;
  head.add(visor);
  for (const a of [-0.55, 0, 0.55]) {
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.009, 12), emissive(0x7fe8ff, 4));
    led.position.set(Math.sin(a) * 0.1345, 0.2, Math.cos(a) * 0.1345);
    led.rotation.y = a;
    head.add(led);
  }
  const visorLine = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.003, 6, 48, 2.2), emissive(0xb87dff, 3));
  visorLine.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.1);
  visorLine.position.y = 0.155;
  head.add(visorLine);
  // 바늘 집게(가는 관) + 바늘
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.06, 12), steel);
  guide.position.y = 0.03;
  head.add(guide);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0015, 0.06, 8), steel);
  needle.position.y = -0.0;
  head.add(needle);
  const tip = glowSprite(0xe6c8ff, 0.12, 0.95);
  head.add(tip);
  // 머리 아래를 비추는 작은 빛
  const lamp = glowSprite(0xb8f1ff, 0.5, 0.25);
  lamp.position.y = -0.02;
  head.add(lamp);

  // ── 목표 자리 8×8(지그재그 순서) + 심은 실 ──
  const targets: [number, number][] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cc = r % 2 === 0 ? c : 7 - c;
      targets.push([-0.36 + (cc / 7) * 0.72, -0.42 + (r / 7) * 0.62]);
    }
  }
  const dotGeo = new THREE.CircleGeometry(0.012, 10);
  dotGeo.rotateX(-Math.PI / 2);
  const ghost = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0x7e8cff, transparent: true, opacity: 0.5, depthWrite: false }), STEP_COUNT);
  const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), STEP_COUNT);
  const m4 = new THREE.Matrix4();
  targets.forEach(([x, z], i) => {
    m4.makeTranslation(x, surfH(x, z) + 0.004, z);
    ghost.setMatrixAt(i, m4);
    m4.makeScale(1.4, 1, 1.4).setPosition(x, surfH(x, z) + 0.006, z);
    dots.setMatrixAt(i, m4);
  });
  dots.count = 0;
  group.add(ghost, dots);

  // 실: 이식 장치에서 겉면을 따라 심은 자리까지(가닥마다 정점 수가 같아 drawRange 로 하나씩 늘린다)
  const SEG = 24;
  const RAD = 4;
  const tubes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < STEP_COUNT; i++) {
    const [x, z] = targets[i]!;
    const a = new THREE.Vector3(IMPLANT.x + (x / 0.36) * 0.04, IMPLANT.y + 0.005, IMPLANT.z - 0.03);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      const px = a.x + (x - a.x) * u;
      const pz = a.z + (z - a.z) * u;
      const lift = Math.sin(u * Math.PI) * 0.03;
      pts.push(new THREE.Vector3(px, Math.max(surfH(px, pz), a.y * (1 - u)) + 0.006 + lift, pz));
    }
    pts.push(new THREE.Vector3(x, surfH(x, z) - 0.02, z)); // 겉면 속으로 살짝
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), SEG, 0.0045, RAD, false);
    tubes.push(tg.index ? tg.toNonIndexed() : tg);
  }
  const perThread = (tubes[0]!.attributes.position as THREE.BufferAttribute).count;
  const threadGeo = mergeGeometries(tubes, false)!;
  tubes.forEach((g) => g.dispose());
  threadGeo.setDrawRange(0, 0);
  const threads = new THREE.Mesh(threadGeo, new THREE.MeshStandardMaterial({ color: 0xf6e8ff, emissive: 0xa86cf5, emissiveIntensity: 1.6, roughness: 0.4 }));
  threads.frustumCulled = false;
  group.add(threads);
  // 바늘이 지금 끌고 가는 실(이식 장치 → 바늘 끝)
  const liveGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const live = new THREE.Line(liveGeo, new THREE.LineBasicMaterial({ color: 0xe6c8ff, transparent: true, opacity: 0.8 }));
  live.frustumCulled = false;
  group.add(live);

  let planted = 0;
  const state = { idx: 0, phase: 0 as RobotPhase, k: 0, x: 0, z: 0, fromX: 0, fromZ: 0, y: HEAD_UP, hold: 0 };
  const setPlanted = (n: number): void => {
    planted = n;
    threadGeo.setDrawRange(0, n * perThread);
    dots.count = n;
  };
  const tipW = new THREE.Vector3();
  const model: RobotModel = {
    group,
    get planted(): number {
      return planted;
    },
    get phase(): RobotPhase {
      return state.phase;
    },
    get finished(): boolean {
      return state.idx >= STEP_COUNT;
    },
    speed: 1,
    paused: false,
    restart(): void {
      state.idx = 0;
      state.phase = 0;
      state.k = 0;
      state.hold = 0;
      setPlanted(0);
      state.fromX = state.x;
      state.fromZ = state.z;
    },
    update(dt: number): void {
      if (!model.paused) {
        if (state.idx >= STEP_COUNT) {
          state.hold += dt;
          state.y = HEAD_UP;
          if (state.hold > 4) model.restart();
        } else {
          const tg = targets[state.idx]!;
          state.k += (dt * model.speed) / DUR[state.phase]!;
          if (state.k >= 1) {
            state.k = 0;
            if (state.phase === 0) {
              state.x = tg[0];
              state.z = tg[1];
              state.phase = 1;
            } else if (state.phase === 1) state.phase = 2;
            else if (state.phase === 2) {
              setPlanted(state.idx + 1);
              state.phase = 3;
            } else {
              state.idx++;
              state.phase = 0;
              state.fromX = state.x;
              state.fromZ = state.z;
            }
          }
          const e = ease(Math.min(1, state.k));
          if (state.idx < STEP_COUNT) {
            const down = surfH(tg[0], tg[1]) + 0.004;
            if (state.phase === 0) {
              state.x = state.fromX + (tg[0] - state.fromX) * e;
              state.z = state.fromZ + (tg[1] - state.fromZ) * e;
              state.y = HEAD_UP;
            } else if (state.phase === 1) state.y = HEAD_UP + (down - HEAD_UP) * e;
            else if (state.phase === 2) state.y = down;
            else state.y = down + (HEAD_UP - down) * e;
          }
        }
      }
      // 팔 자세: 기둥에서 머리 자리까지 돌리고(yaw) 늘린다
      const dx = state.x - COL.x;
      const dz = state.z - COL.z;
      yaw.rotation.y = Math.atan2(dx, dz);
      const reach = Math.hypot(dx, dz);
      inner.position.z = reach + 0.02;
      wrist.position.set(0, 0, reach);
      // 머리: 바늘 끝(머리 원점 아래 0.03)이 state.y 에 오게. 축은 손목 아래에서 머리 꼭대기까지
      head.position.y = state.y - BOOM_Y + 0.03;
      tip.position.y = -0.03;
      const len = Math.max(0.04, -0.11 - (head.position.y + 0.32));
      shaft.scale.y = len;
      shaft.position.y = -0.11 - len / 2;
      (tip.material as THREE.SpriteMaterial).opacity = state.phase === 2 ? 1 : 0.5;
      // 끌고 가는 실(내리는 동안·놓는 동안만)
      const pull = state.idx < STEP_COUNT && (state.phase === 1 || state.phase === 2);
      live.visible = pull;
      if (pull) {
        tip.getWorldPosition(tipW);
        group.worldToLocal(tipW);
        const arr = liveGeo.attributes.position as THREE.BufferAttribute;
        arr.setXYZ(0, IMPLANT.x, IMPLANT.y + 0.01, IMPLANT.z - 0.03);
        arr.setXYZ(1, tipW.x, tipW.y, tipW.z);
        arr.needsUpdate = true;
      }
    }
  };
  model.update(0, 0);
  return model;
}
