// parts-camera-actuator 「카메라를 움직이는 작은 부품」(지금): 크게 키운 카메라 모듈 옆모습(코일·자석·렌즈·센서).
// 체험: 「전류」 슬라이더(렌즈 앞뒤), 「흔들림 크기」 슬라이더 + 「보정 켜기/끄기」 — 상 점이 센서 위에서 번지거나 제자리에 머문다(렌즈 이동 한계 있음), 「접이식 줌」 — 프리즘이 빛을 꺾는 길.
// 눈금은 모두 모형 값(단위 없음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, clamp01, light, rod, tag } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { head, tail } from './ui';

const CX = 19.4;
const CZ = 3.2;
const PLAT_H = 0.4;
const OY = PLAT_H + 1.05; // 렌즈 축 높이
export const CAMERA_STATION: [number, number] = [CX, 5.6];
const LIMIT = 0.2; // 렌즈 위아래 이동 한계(모형)

export function buildCamera(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.camera;
  boxPlinth(c, CX, CZ, 3.2, 2.0, PLAT_H, true);

  const G = new THREE.Group(); // 모듈 전체(흔들림에 따라 살짝 기울어짐)
  G.position.set(CX - 0.4, OY, CZ);
  c.kit.root.add(G);

  // 정적 몸통: 바닥판, 센서판, 틀 기둥
  const fixed = new THREE.Group();
  const baseP = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.9), c.M.caseGrey);
  baseP.position.set(0.2, -0.62, 0);
  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.9), c.M.pcb);
  sensor.position.set(1.35, 0, 0);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0x202833, roughness: 0.3, metalness: 0.5 }));
  chip.position.set(1.31, 0, 0);
  fixed.add(baseP, sensor, chip);
  for (const sz of [-0.42, 0.42]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.05), c.M.caseGrey);
    post.position.set(-0.85, -0.02, sz);
    fixed.add(post);
  }
  // 자석 2개(렌즈 위·아래). 코일을 마주 보는 쪽이 둘 다 북극(빨강), 바깥쪽이 남극(파랑) — 자기장이 코일을 가로질러 바깥으로 퍼진다.
  // 이렇게 놓아야 코일의 위아래 도선이 같은 방향(렌즈 축 방향)으로 힘을 받는다(실제 구동기의 자석 배치를 줄여 그림).
  const magN = new THREE.MeshStandardMaterial({ color: 0xd8403a, roughness: 0.5, metalness: 0.4 });
  const magS = new THREE.MeshStandardMaterial({ color: 0x3a6fd8, roughness: 0.5, metalness: 0.4 });
  for (const sy of [1, -1]) {
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.5), magN);
    inner.position.set(0.0, sy * 0.505, 0);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.5), magS);
    outer.position.set(0.0, sy * 0.575, 0);
    fixed.add(inner, outer);
  }
  G.add(fixed);
  void rod;

  // 움직이는 부분: 렌즈통 + 코일
  const mover = new THREE.Group();
  G.add(mover);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 28, 1, true), c.M.caseGrey);
  barrel.rotation.z = Math.PI / 2;
  (barrel.material as THREE.Material).side = THREE.DoubleSide;
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x9ccfff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.65, transmission: 0.0 });
  const lens1 = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 16, 0, Math.PI), lensMat);
  lens1.rotation.y = -Math.PI / 2;
  lens1.scale.set(0.5, 1, 1);
  lens1.position.x = -0.1;
  const lens2 = lens1.clone();
  lens2.position.x = 0.12;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 10, 28), c.M.copper);
  coil.rotation.y = Math.PI / 2;
  coil.position.x = 0.0;
  const coil2 = coil.clone();
  coil2.position.x = 0.17;
  const coil3 = coil.clone();
  coil3.position.x = -0.17;
  mover.add(barrel, lens1, lens2, coil, coil2, coil3);
  // 코일의 전류 표시(빛나는 고리)
  const curMat = emissive(0xffb040, 0);
  const curRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.012, 6, 28), curMat);
  curRing.rotation.y = Math.PI / 2;
  mover.add(curRing);

  // 렌즈 이동 화살표(위/아래): 한 개를 뒤집어 쓴다
  const arrowGeo = new THREE.ConeGeometry(0.06, 0.16, 12);
  const lensArrow = new THREE.Mesh(arrowGeo, emissive(0xffd24a, 1.4));
  lensArrow.position.set(0, 0.0, 0.6);
  G.add(lensArrow);
  const lensArrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), emissive(0xffd24a, 1.4));
  G.add(lensArrowShaft);
  lensArrow.visible = lensArrowShaft.visible = false;

  // 센서 위 상 점(빛 점) + 가운데 표시
  const spotMat = emissive(0xffe070, 2.0);
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), spotMat);
  spot.position.set(1.28, 0, 0);
  G.add(spot);
  const mark = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 24), c.M.white);
  mark.rotation.y = Math.PI / 2;
  mark.position.set(1.285, 0, 0);
  G.add(mark);
  // 들어오는 빛 선(왼쪽에서 렌즈까지) — 바깥의 빛은 모듈이 흔들려도 곧게 들어오므로 방(세계)에 고정한다
  const inLight = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), emissive(0xffe070, 1.4));
  inLight.rotation.z = Math.PI / 2;
  inLight.position.set(CX - 0.4 - 1.45, OY, CZ);
  c.kit.root.add(inLight);
  // 코일이 받는 힘(렌즈 축 방향) 화살표와 이름표
  const forceArrow = new THREE.Group();
  {
    const fm = emissive(0x5ee07a, 1.6);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4, 8), fm);
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.x = 0.2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), fm);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.46;
    forceArrow.add(shaft, tip);
  }
  forceArrow.visible = false;
  G.add(forceArrow);
  const forceTag = tag(T.tagForce, 0.08, 0x5ee07a);
  forceTag.visible = false;
  c.kit.root.add(forceTag);
  // 렌즈 → 센서 사이 빛(렌즈 이동에 따라 기울어짐)
  const outLight = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), emissive(0xffe070, 1.2));
  G.add(outLight);

  // 접이식 줌: 위에서 내려온 빛이 프리즘에서 옆으로 꺾임(보이기/숨기기 한 묶음)
  const zoom = new THREE.Group();
  zoom.position.set(CX + 0.15, OY, CZ - 0.95);
  const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.45, 3), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.05, transparent: true, opacity: 0.7 }));
  prism.rotation.set(Math.PI / 2, 0, Math.PI / 6);
  const beamDown = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 8), emissive(0xffe070, 1.6));
  beamDown.position.set(0, 0.7, 0);
  const beamSide = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8), emissive(0xffe070, 1.6));
  beamSide.rotation.z = Math.PI / 2;
  beamSide.position.set(0.8, 0, 0);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 20, 1, true), c.M.caseGrey);
  (tube.material as THREE.Material).side = THREE.DoubleSide;
  tube.rotation.z = Math.PI / 2;
  tube.position.set(1.0, 0, 0);
  // 꺾인 빛이 끝까지 가서 닿는 이미지 센서(흐름을 끝까지 잇는다)
  const zSensor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.42), c.M.pcb);
  zSensor.position.set(1.66, 0, 0);
  const zChip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.26), chip.material as THREE.Material);
  zChip.position.set(1.63, 0, 0);
  zoom.add(prism, beamDown, beamSide, tube, zSensor, zChip);
  zoom.visible = false;
  c.kit.root.add(zoom);

  tags.push(
    { text: T.tagLens, pos: [CX - 1.25, OY + 0.72, CZ + 0.55], color: 0x9ccfff, to: [CX - 0.55, OY + 0.12, CZ + 0.12] },
    { text: T.tagCoil, pos: [CX - 1.2, OY - 0.55, CZ + 0.85], color: 0xe0a060, to: [CX - 0.57, OY - 0.3, CZ + 0.2] },
    { text: T.tagMagnet, pos: [CX + 0.55, OY + 0.98, CZ + 0.3], color: 0xd8403a, to: [CX - 0.2, OY + 0.62, CZ + 0.2] },
    { text: T.tagSensor, pos: [CX + 1.35, OY - 0.95, CZ + 0.6], color: 0x9aa3ac, to: [CX + 0.92, OY - 0.3, CZ + 0.3] },
    { text: T.tagLight, pos: [CX - 1.9, OY + 0.3, CZ], color: 0xffe070 },
    { text: T.tagScale, pos: [CX, PLAT_H + 0.02, CZ + 1.55], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [CX + 1.5, 5.9, CZ + 3.5], [CX, 1.3, CZ], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xffe9cf });

  // 상태
  let current = 0.3;
  let shake = 0.5;
  let ois = false;
  let showZoom = false;
  let active = false;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let mShift: { set(k: number, text?: string): void } | null = null;
  let mLens: { set(k: number, text?: string): void } | null = null;
  let lastState = '';
  let zoomBtn: HTMLButtonElement | null = null;
  let oisBtn: HTMLButtonElement | null = null;

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      active = true;
      head(x, T, CAP.common.kickerNow);
      x.panel.slider({ label: T.current, min: 0, max: 1, step: 0.05, value: current, ends: T.currentEnds, format: () => '', onInput: (v) => (current = v) });
      x.panel.slider({ label: T.shake, min: 0, max: 1, step: 0.05, value: shake, ends: T.shakeEnds, format: () => '', onInput: (v) => (shake = v) });
      oisBtn = x.panel.button(ois ? T.oisOff : T.oisOn, () => {
        ois = !ois;
        oisBtn!.textContent = ois ? T.oisOff : T.oisOn;
      }, true);
      zoomBtn = x.panel.button(showZoom ? T.zoomOff : T.zoomOn, () => {
        showZoom = !showZoom;
        zoomBtn!.textContent = showZoom ? T.zoomOff : T.zoomOn;
        zoom.visible = showZoom;
        lastState = '';
      });
      mShift = x.panel.meter(T.meterShift);
      mLens = x.panel.meter(T.meterLens);
      card = x.panel.card();
      tail(x, T);
      lastState = '';
      focusFit(x, { pos: [CX + 0.1, 2.3, CZ + 5.4], target: [CX - 0.1, OY, CZ - 0.2] });
      x.setOrbitLimits(3, 9);
    },
    update() {},
    exit() {
      active = false;
      card = null;
      mShift = mLens = null;
      zoomBtn = oisBtn = null;
      ois = false;
      showZoom = false;
      zoom.visible = false;
    }
  };
  c.kit.station({ id: 'parts-camera-actuator', title: T.title, pos: CAMERA_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.6, bubbleY: 2.5, desc: T.desc, experience: exp });

  const v = new THREE.Vector3();
  return {
    update(_dt, t) {
      // 흔들림: 모듈이 기울며 상이 센서 위에서 위아래로 밀린다
      const wob = Math.sin(t * 7.3) * 0.7 + Math.sin(t * 3.1 + 1) * 0.3;
      const raw = active ? shake * 0.45 * wob : 0;
      // 모듈이 기울면(앞쪽 들림) 바깥에서 곧게 들어오는 빛이 센서에서 아래로 밀린다: 상이 밀린 양 = −raw
      G.rotation.z = raw * 0.12;
      let lensY = 0;
      // 렌즈를 옮기면 상도 같은 쪽으로 옮겨 간다 → 상이 밀린 「반대쪽」으로 렌즈를 옮겨야 상이 제자리로 돌아온다
      if (ois) lensY = Math.max(-LIMIT, Math.min(LIMIT, raw * 0.5));
      const resid = -raw + lensY * 2;
      const lensX = (current - 0.5) * 0.3;
      // 코일이 자석 사이를 벗어나지 않게 렌즈 위아래 움직임은 줄여서 보인다(방향은 노란 화살표)
      mover.position.set(lensX, lensY * 0.3, 0);
      curMat.emissiveIntensity = current * 2;
      // 힘 화살표: 전류가 클수록 길다(전류가 흐르는 코일이 자석의 자기장에서 렌즈 축 방향으로 힘을 받는다)
      forceArrow.visible = current > 0.04;
      forceArrow.scale.set(0.25 + current * 0.9, 1, 1);
      forceArrow.position.set(lensX + 0.08, 0.43 + 0.0, 0.32);
      forceTag.visible = forceArrow.visible && active;
      forceTag.position.set(G.position.x + lensX + 0.35, G.position.y + 0.95, G.position.z + 0.45);
      spot.position.set(1.28, resid * 0.9, 0);
      // 렌즈 → 센서 빛 선
      const sy = resid * 0.9;
      const ly = mover.position.y;
      const dx = 1.28 - lensX;
      const len = Math.hypot(dx, sy - ly);
      outLight.scale.set(1, len, 1);
      outLight.position.set(lensX + dx / 2, ly + (sy - ly) / 2, 0);
      outLight.rotation.z = Math.PI / 2 + Math.atan2(sy - ly, dx);
      // 렌즈 이동 화살표
      lensArrow.visible = lensArrowShaft.visible = ois && Math.abs(lensY) > 0.01;
      if (lensArrow.visible) {
        const dir = Math.sign(lensY);
        lensArrow.position.set(lensX, ly + dir * 0.55, 0.6);
        lensArrow.rotation.z = dir > 0 ? 0 : Math.PI;
        lensArrowShaft.position.set(lensX, ly + dir * 0.4, 0.6);
        lensArrowShaft.scale.set(1, 0.3, 1);
      }
      v.set(0, 0, 0);
      if (active) {
        const shiftK = clamp01(Math.abs(sy) / 0.45);
        mShift?.set(shiftK);
        mLens?.set(clamp01(Math.abs(lensY) / LIMIT));
        const saturated = ois && Math.abs(raw * 0.5) > LIMIT;
        const st = showZoom ? 'z' : shake < 0.05 ? 'i' : saturated ? 'l' : ois ? 'f' : 'b';
        if (st !== lastState) {
          lastState = st;
          const m = st === 'z' ? T.cardZoom : st === 'i' ? T.cardIdle : st === 'l' ? T.cardLimit : st === 'f' ? T.cardFix : T.cardBlur;
          card?.set(st === 'f' || st === 'i' ? '✓' : st === 'z' ? '→' : '!', m[0]!, m[1]);
        }
      }
    }
  };
}
