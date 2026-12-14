// 테슬라 관 — 자율주행 연구실 구역(x 11…25, z −14…14, 동쪽 벽 x = 26).
// 전시대 5개: 카메라 8개 · 보고·판단·조작 · 신경망 가르치기(주인공) · 함대 학습 순환 · 자율주행 0~5단계(벽 패널).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { textPlane } from '../../../kit/text';
import { lightPool } from '../../../kit/fx';
import { AUTO } from './data';
import { CameraLab, CamerasExperience } from './cameras';
import { PerceptionExperience, PerceptionModel } from './perception';
import { FleetExperience, FleetModel } from './fleet';
import { TrainExperience, TrainTable } from './train';
import { SaeExperience, saePanel } from './sae';
import { pedestalSet, spotsMerged } from '../lights';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const RED = 0xe8333a;
const WALL_X = 25.86; // 동쪽 벽(x = 26) 안쪽 면에 붙이는 자리

/** 체험이 열려 있는지 알려 주는 껍데기 */
class Watched implements Experience {
  active = false;
  constructor(private inner: Experience) {}
  enter(x: ExperienceCtx): void {
    this.active = true;
    this.inner.enter(x);
  }
  update(dt: number, t: number): void {
    this.inner.update(dt, t);
  }
  exit(): void {
    this.active = false;
    this.inner.exit();
  }
}

export function buildAutoLab(kit: HallKit): Zone {
  const near = (x: number, z: number, r: number): boolean => {
    const p = kit.playerPos();
    return (p.x - x) ** 2 + (p.z - z) ** 2 < r * r;
  };

  // ── 구역 이름(동쪽 벽 높이) ──
  // 밝은 전시장: 흰 글자·빛 번짐 대신 진한 빨강 글자(흰 벽에서 읽히게)
  const title = textPlane(AUTO.zone, 0.72, kit.bright ? { size: 120, weight: 900, color: '#b3101f' } : { size: 120, weight: 900, glow: '#ff5a5a' });
  title.position.set(WALL_X, 5.05, 0);
  title.rotation.y = -Math.PI / 2;
  title.name = 'auto:title';
  kit.root.add(title);
  const sub = textPlane(`${AUTO.zoneKicker} · ${AUTO.zoneSub}`, 0.26, { size: 64, weight: 700, color: kit.bright ? '#6b2026' : '#ffb0b0' });
  sub.position.set(WALL_X, 4.42, 0);
  sub.rotation.y = -Math.PI / 2;
  sub.name = 'auto:sub';
  kit.root.add(sub);
  // 벽에 붙은 글자는 앞면만(투명 양면은 두 번 그린다)
  for (const t of [title, sub]) t.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m) m.side = THREE.FrontSide;
  });

  // ── 1. 카메라 8개 ──
  const CAM: [number, number] = [17.6, 8.0];
  const lab = new CameraLab(kit);
  lab.object.rotation.y = -Math.PI / 2; // 차가 서쪽(전시장 가운데)을 본다
  const camExp = new Watched(new CamerasExperience(lab, () => new THREE.Vector3(CAM[0], 0, CAM[1])));
  kit.station({
    id: AUTO.cams.id,
    title: AUTO.cams.title,
    pos: CAM,
    object: lab.object,
    pedestal: 'none',
    size: 2.6,
    collide: 0,
    reach: 4.4,
    bubbleY: 2.1,
    spot: false,
    verb: AUTO.cams.verb,
    experience: camExp
  });
  kit.collider.addBox(CAM[0], CAM[1], lab.halfL + 0.12, lab.halfW + 0.12);
  lab.wall.position.set(WALL_X, 2.35, CAM[1]);
  lab.wall.rotation.y = -Math.PI / 2;
  lab.wall.name = 'auto:camwall';
  kit.root.add(lab.wall);

  // ── 2. 보고 · 판단 · 조작 ──
  const PER: [number, number] = [15.0, -1.0];
  const per = new PerceptionModel(kit);
  per.object.rotation.y = Math.PI; // 내 차가 북쪽(−z)으로 달린다 → 판은 북쪽 끝
  const perExp = new Watched(new PerceptionExperience(per, () => new THREE.Vector3(PER[0], 0, PER[1]), Math.PI));
  kit.station({
    id: AUTO.percept.id,
    title: AUTO.percept.title,
    pos: PER,
    object: per.object,
    pedestal: 'none',
    size: 1.5,
    collide: 0,
    spot: false,
    reach: 3.3,
    bubbleY: 2.45,
    verb: AUTO.percept.verb,
    experience: perExp,
    view: { pos: [PER[0] + 0.9, 2.85, PER[1] + 2.7], target: [PER[0] + 0.1, 1.45, PER[1] - 0.25] }
  });

  // 받침은 구역 것을 한 묶음으로(키트 받침은 전시대마다 그리기 호출 여럿)
  const peds = pedestalSet(kit);
  per.object.position.y += 0.7;
  peds.add('square', PER[0], PER[1], 1.5, 0.7);

  // ── 3. 신경망 가르치기(주인공) ──
  const TR: [number, number] = [18.0, -9.6];
  const table = new TrainTable();
  const trainExp = new Watched(new TrainExperience(kit));
  kit.station({
    id: AUTO.train.id,
    title: AUTO.train.title,
    pos: TR,
    object: table.group,
    pedestal: 'none',
    size: 2.4,
    collide: 0,
    reach: 3.6,
    bubbleY: 2.2,
    spot: false,
    verb: AUTO.train.verb,
    experience: trainExp
  });
  kit.collider.addBox(TR[0], TR[1], table.halfW + 0.12, table.halfD + 0.12);
  kit.collider.addBox(TR[0], TR[1] - table.halfD - 0.35, 1.6, 0.12);

  // ── 4. 함대 학습 순환 ──
  const FL: [number, number] = [21.6, -1.0];
  const fleet = new FleetModel();
  const fleetExp = new Watched(new FleetExperience(fleet, () => new THREE.Vector3(FL[0], 0, FL[1])));
  kit.station({
    id: AUTO.fleet.id,
    title: AUTO.fleet.title,
    pos: FL,
    object: fleet.object,
    pedestal: 'none',
    size: 1.9,
    collide: 0,
    spot: false,
    reach: 3.4,
    bubbleY: 2.5,
    verb: AUTO.fleet.verb,
    experience: fleetExp
  });
  kit.collider.addBox(FL[0], FL[1] - 2.12, 0.9, 0.1);
  fleet.object.position.y += 0.6;
  peds.add('round', FL[0], FL[1], 1.9, 0.6);
  peds.finish();

  // ── 5. 자율주행 0~5단계(동쪽 벽 패널) ──
  const SAE: [number, number] = [25.0, -9.6];
  const saeObj = new THREE.Group();
  const panel = saePanel();
  panel.position.set(WALL_X - SAE[0], 2.05, 0);
  panel.rotation.y = -Math.PI / 2;
  saeObj.add(panel);
  const glow = lightPool(2.2, RED, 0.25);
  glow.position.set(-0.4, 0.012, 0);
  saeObj.add(glow);
  kit.station({
    id: AUTO.sae.id,
    title: AUTO.sae.title,
    pos: SAE,
    object: saeObj,
    pedestal: 'none',
    size: 1.2,
    collide: 0,
    reach: 3.2,
    bubbleY: 3.7,
    spot: false,
    verb: AUTO.sae.verb,
    experience: new SaeExperience({ pos: [WALL_X - 4.6, 2.1, SAE[1]], target: [WALL_X, 2.05, SAE[1]] })
  });
  // 구역 조명 5개를 한 묶음 등기구로(키트 기본 조명은 전시대마다 등기구·빛 원뿔을 따로 그린다)
  const top = kit.ceiling - 0.3;
  spotsMerged(kit, [
    { target: [CAM[0], 0.2, CAM[1]], from: [CAM[0] + 0.6, top, CAM[1] + 0.9], angle: 0.62, intensity: 140, shadow: kit.shadowBudget > 0, cone: true, coneOpacity: 0.07 },
    { target: [PER[0], 0.9, PER[1]], from: [PER[0] + 0.6, top, PER[1] + 0.9], angle: 0.5, intensity: 140 },
    { target: [TR[0], 0.2, TR[1]], from: [TR[0] + 0.6, top, TR[1] + 0.9], angle: 0.6, intensity: 140 },
    { target: [FL[0], 0.8, FL[1]], from: [FL[0] + 0.6, top, FL[1] + 0.9], angle: 0.55, intensity: 140 },
    { target: [WALL_X - 0.1, 2.0, SAE[1]], from: [WALL_X - 3.4, top, SAE[1]], intensity: 60, angle: 0.55 }
  ]);

  return {
    stations: 5,
    update(dt, t) {
      lab.update(dt, t, camExp.active || near(CAM[0], CAM[1], 13), camExp.active);
      per.update(dt, t, perExp.active || near(PER[0], PER[1], 7), perExp.active);
      fleet.update(dt, t);
      if (!trainExp.active) table.update(dt, near(TR[0], TR[1], 14));
    },
    dispose() {
      lab.dispose();
      per.dispose();
    }
  };
}
