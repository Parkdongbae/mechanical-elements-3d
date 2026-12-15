// 전시대 atlas: 둥근 무대 위 실물 크기(키 1.9 m) 두 발 사람형 로봇 + 그 앞 탁자의 액추에이터 단면 모형(유압식·전동식).
// 체험: ① 관절 돌려 보기(허리·머리·어깨·팔꿈치·손목 막대, 허리 한 바퀴) ② 액추에이터 단면(유압식/전동식 보기·움직이기).
// 평소에는 숨 쉬듯 조금 움직이고, 가끔 허리·손목을 돌려 보인다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { roundPlinth, boxPlinth, light, tagSheet, person, ROBOT_INK } from '../common';
import { emissive } from '../../../../musk/kit/mats';
import { TEXT } from '../data';
import { Humanoid, type JointName } from './humanoid';
import { quadMats } from './quad';
import { buildActuators, type Actuators } from './actuator';

const A = TEXT.atlas;
export const ATLAS: [number, number] = [-14.5, 5.6];
const STAGE_H = 0.3;
/** 로봇이 보는 방향(라디안, y 축 돌림) */
const FACE = Math.PI / 2 + 0.45;
const STAGE_R = 1.3;
export const TABLE: [number, number] = [-14.5, 10.4];
const TABLE_H = 0.82;

const JOINTS: { n: JointName; min: number; max: number }[] = [
  { n: 'waist', min: -180, max: 180 },
  { n: 'head', min: -180, max: 180 },
  { n: 'lShoulder', min: -180, max: 180 },
  { n: 'rElbow', min: -150, max: 0 },
  { n: 'lWrist', min: -180, max: 180 }
];

/** 기본 자세(라디안) */
const REST: Partial<Record<JointName, number>> = {
  lShoulder: 0.08,
  rShoulder: 0.08,
  lElbow: -0.35,
  rElbow: -0.35,
  lHip: -0.08,
  rHip: -0.08,
  lKnee: 0.16,
  rKnee: 0.16,
  lAnkle: -0.08,
  rAnkle: -0.08
};

class AtlasExp implements Experience {
  private x: ExperienceCtx | null = null;
  private box: HTMLElement | null = null;
  spinT = -1;
  sliders: { n: JointName; set(v: number): void }[] = [];
  constructor(
    private h: Humanoid,
    private act: Actuators,
    private owner: { manual: boolean }
  ) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    this.owner.manual = true;
    const p = x.panel;
    p.text(A.intro);
    p.card().set(A.fact.big, A.fact.title, A.fact.note);
    p.choices([A.joints, A.act.head], (i) => this.tab(i), 0);
    this.box = document.createElement('div');
    p.body.appendChild(this.box);
    p.text([A.specTitle, ...A.specs], 'mk-exp-small');
    p.text([`${A.planTag} · ${A.plan}`], 'mk-exp-small');
    p.text([TEXT.simple], 'mk-exp-small');
    this.tab(0);
  }
  private tab(i: number): void {
    const x = this.x!;
    const box = this.box!;
    box.innerHTML = '';
    this.sliders = [];
    const panelLike = x.panel;
    // 임시로 조작 칸 몸통을 이 상자로 바꿔 끼워 슬라이더·단추를 이 안에 만든다
    const realBody = panelLike.body;
    (panelLike as unknown as { body: HTMLElement }).body = box;
    if (i === 0) {
      this.act.run.elec = 0.3;
      this.act.run.hydro = 0.3;
      JOINTS.forEach((j, k) => {
        const s = panelLike.slider({
          label: A.jointNames[k]!,
          min: j.min,
          max: j.max,
          step: 1,
          value: Math.round((this.h.get(j.n) * 180) / Math.PI),
          format: (v) => `${v}°`,
          onInput: (v) => {
            this.spinT = -1;
            this.h.joint(j.n, (v * Math.PI) / 180);
          }
        });
        this.sliders.push({ n: j.n, set: (v) => s.set(v) });
      });
      panelLike.button(A.spin, () => {
        this.spinT = 0;
        sfx('blip');
      }, true);
      panelLike.button(A.reset, () => this.reset());
      x.focus({ pos: [ATLAS[0] + 1.6, 1.75, ATLAS[1] - 3.1], target: [ATLAS[0], 1.15, ATLAS[1]] }, 1.0);
      x.setOrbitLimits(2, 7);
    } else {
      this.act.run.elec = 1;
      this.act.run.hydro = 1;
      const t = document.createElement('div');
      t.className = 'mk-exp-text';
      t.innerHTML = `<p>${A.act.text}</p><p><b>${A.act.elec}</b> — ${A.act.elecText}</p><p><b>${A.act.hydro}</b> — ${A.act.hydroText}</p><p>${A.act.same}</p>`;
      box.appendChild(t);
      panelLike.choices([`${A.act.elec} ${A.act.view}`, `${A.act.hydro} ${A.act.view}`], (k) => {
        const at = k === 0 ? this.act.elecAt : this.act.hydroAt;
        const wx = TABLE[0] - at.x;
        x.focus({ pos: [wx + 0.25, TABLE_H + 0.9, TABLE[1] - 1.55], target: [wx, TABLE_H + 0.3, TABLE[1]] }, 0.9);
      }, 0);
      const small = document.createElement('div');
      small.className = 'mk-exp-text mk-exp-small';
      small.innerHTML = `<p>${A.act.why}</p>`;
      box.appendChild(small);
      const at = this.act.elecAt;
      x.focus({ pos: [TABLE[0] - at.x + 0.25, TABLE_H + 0.9, TABLE[1] - 1.55], target: [TABLE[0] - at.x, TABLE_H + 0.3, TABLE[1]] }, 1.0);
      x.setOrbitLimits(0.8, 4);
    }
    (panelLike as unknown as { body: HTMLElement }).body = realBody;
  }
  private reset(): void {
    this.spinT = -1;
    for (const j of JOINTS) this.h.joint(j.n, REST[j.n] ?? 0);
    for (const s of this.sliders) s.set(Math.round(((REST[s.n] ?? 0) * 180) / Math.PI));
  }
  update(dt: number): void {
    if (this.spinT >= 0) {
      this.spinT += dt / 3.2;
      const k = Math.min(1, this.spinT);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.h.joint('waist', e * Math.PI * 2);
      if (k >= 1) {
        this.spinT = -1;
        this.h.joint('waist', 0);
        this.sliders.find((s) => s.n === 'waist')?.set(0);
      }
    }
  }
  exit(): void {
    this.reset();
    this.owner.manual = false;
    this.act.run.elec = 1;
    this.act.run.hydro = 1;
    this.x = null;
    this.box = null;
  }
}

export interface AtlasZone {
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildAtlas(c: Ctx): AtlasZone {
  const kit = c.kit;
  const [ax, az] = ATLAS;
  roundPlinth(c, ax, az, STAGE_R, STAGE_H, true);
  const h = new Humanoid(quadMats(), kit.quality === 'low');
  // 로봇은 방 가운데(동북동, 관람객이 걸어오는 길)를 본다. 모델 앞 = +z → 돌린 뒤 앞 = (sin FACE, cos FACE)
  h.group.position.set(ax, STAGE_H, az);
  h.group.rotation.y = FACE;
  kit.root.add(h.group);
  for (const [n, v] of Object.entries(REST)) h.joint(n as JointName, v);
  // 액추에이터 탁자(앞 = 북쪽, 모형 좌표 +z 가 북쪽을 보게 돌린다)
  const [tx, tz] = TABLE;
  boxPlinth(c, tx, tz, 1.75, 0.55, TABLE_H, true);
  const act = buildActuators(c);
  act.group.position.set(tx, TABLE_H, tz);
  act.group.rotation.y = Math.PI;
  kit.root.add(act.group);
  // 이름표(탁자 앞 가장자리에 비스듬히)
  const L = A.labels;
  const lab = tagSheet(
    [
      { text: L.motor, pos: [tx + 1.07, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: ROBOT_INK },
      { text: L.gear, pos: [tx + 0.63, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: ROBOT_INK },
      { text: L.out, pos: [tx + 0.24, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: ROBOT_INK },
      { text: L.tank, pos: [tx - 0.27, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: 0xd99a20 },
      { text: L.pump, pos: [tx - 0.6, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: 0xd99a20 },
      { text: L.cyl, pos: [tx - 0.98, TABLE_H + 0.03, tz - 0.42], yaw: Math.PI, pitch: 1.1, color: 0xd99a20 },
      // 밸브는 실린더 뒤에 있어 앞 가장자리 대신 그 위에 단다
      { text: L.valve, pos: [tx - 0.97, TABLE_H + 0.58, tz + 0.25], yaw: Math.PI, color: 0xd99a20 }
    ],
    0.05
  );
  kit.root.add(lab);
  const head = tagSheet(
    [
      { text: A.act.elec, pos: [tx + 0.85, TABLE_H + 0.78, tz + 0.12], yaw: Math.PI, color: ROBOT_INK },
      { text: A.act.hydro, pos: [tx - 0.95, TABLE_H + 0.84, tz + 0.12], yaw: Math.PI, color: 0xd99a20 }
    ],
    0.08
  );
  kit.root.add(head);
  light(c, [tx, kit.ceiling - 0.25, tz - 2.2], [tx, TABLE_H + 0.3, tz], { intensity: 420, angle: 0.5 });
  // 무대 조명(그림자) + 뒤 테두리 빛
  light(c, [ax + 1.8, kit.ceiling - 0.25, az - 2.6], [ax, 1.1, az], { intensity: 700, angle: 0.36, shadow: true, far: 12 });

  // 크기 비교용 사람 모형(무대 위, 로봇 옆)
  const pm = c.P.get('at:person', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fb0c4 : 0x6f8096, roughness: 0.7 }));
  const man = person(pm, 1.7);
  // 로봇 왼쪽 옆에 나란히(앞에서 보면 둘이 겹치지 않게)
  man.position.set(ax + 0.85 * Math.cos(FACE), STAGE_H, az - 0.85 * Math.sin(FACE));
  man.rotation.y = FACE;
  c.statics.add(man);
  // 배터리를 바꿔 끼우는 충전소(모형) — 서쪽 벽 앞
  const dx = -19.45;
  const dz = 6.3;
  const cab = c.P.get('at:cab', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd5dbe2 : 0x39414c, metalness: 0.5, roughness: 0.4 }));
  const slotM = c.P.get('at:slot', () => new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.6 }));
  const packM = c.P.get('at:pack', () => new THREE.MeshStandardMaterial({ color: 0x5b6573, metalness: 0.6, roughness: 0.35 }));
  const ledM = c.P.get('at:led', () => emissive(0x3cff8a, 2.4));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.7, 1.2), cab);
  body.position.set(dx, 0.85, dz);
  c.statics.add(body);
  for (let i = 0; i < 3; i++) {
    const y = 0.45 + i * 0.42;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.9), slotM);
    slot.position.set(dx + 0.305, y, dz);
    c.statics.add(slot);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.78), packM);
    pack.position.set(dx + 0.33, y, dz);
    c.statics.add(pack);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.5), ledM);
    led.position.set(dx + 0.366, y + 0.08, dz);
    c.statics.add(led);
  }
  kit.collider.addBox(dx, dz, 0.35, 0.65);
  const props = tagSheet(
    [
      { text: A.dock, pos: [dx + 0.36, 1.86, dz], yaw: Math.PI / 2, color: ROBOT_INK },
      { text: A.person, pos: [ax + 0.85 * Math.cos(FACE) + 0.55 * Math.sin(FACE), STAGE_H + 0.02, az - 0.85 * Math.sin(FACE) + 0.55 * Math.cos(FACE)], pitch: 1.2, yaw: FACE, color: ROBOT_INK }
    ],
    0.07
  );
  kit.root.add(props);
  const owner = { manual: false };
  const exp = new AtlasExp(h, act, owner);
  kit.station({
    id: 'atlas',
    title: A.title,
    pos: [ax, az],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: STAGE_R + 1.6,
    bubbleY: 2.45,
    verb: A.verb,
    experience: exp
  });
  let showT = 0;
  return {
    update(dt: number, t: number) {
      act.update(dt);
      exp.update(dt);
      if (owner.manual) return;
      // 평소: 숨쉬기 + 18초마다 손목·허리 돌려 보이기
      showT = t % 18;
      const breathe = Math.sin(t * 1.3) * 0.015;
      h.joint('lShoulder', (REST.lShoulder ?? 0) + breathe);
      h.joint('rShoulder', (REST.rShoulder ?? 0) - breathe);
      h.joint('head', Math.sin(t * 0.35) * 0.4);
      if (showT > 10 && showT < 14) {
        const k = (showT - 10) / 4;
        h.joint('lWrist', k * Math.PI * 4);
        h.joint('waist', Math.sin(k * Math.PI) * 0.9);
      } else {
        h.joint('lWrist', 0);
        h.joint('waist', 0);
      }
    },
    dispose() {
      h.dispose();
    }
  };
}
