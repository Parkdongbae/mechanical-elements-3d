// 전시대 driver-assist: 운전을 돕는 기술 — 센서가 읽고(카메라·레이더), 소프트웨어가 판단하고, 바퀴·브레이크를 돕는다.
// 전시 모형: 실물 크기 전기 SUV 에 센서 자리와 시야 부채꼴. 체험: 전용 도로 장면에서 앞 차와의 거리를 바꾸면 소프트웨어가 속도를 정한다.
// 양산차의 운전 보조는 운전을 대신하지 않고, 운전자가 책임을 진다. 값 표에 채택된 숫자가 없어 원리만 보인다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { glowSprite } from '../../../../musk/kit/fx';
import { Bag } from './bag';
import { buildSuv, type SuvModel } from './suv';
import { tag, disposeTree, PH, clamp01 } from './common';
import { NOW, KICKER } from './data';

export const AS_W = 6.0;
export const AS_D = 3.4;
const CAR_X = 0.65;
const SILVER = 0xd9dee5;

function fan(r: number, half: number, color: number, op: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(r, 28, Math.PI / 2 - half, half * 2);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
}

/** 센서 표시(카메라: 앞유리 위쪽, 레이더: 범퍼 가운데·모서리)를 차 좌표에 단다 */
function addSensors(m: SuvModel): void {
  const b = new Bag();
  const L = m.dims.L / 2;
  b.box(0.16, 0.06, 0.05, 0, 1.22, 0.95, 0x20d0ff);
  b.box(0.3, 0.1, 0.04, 0, 0.56, L - 0.002, 0x2ad39a);
  for (const sx of [-1, 1]) {
    b.box(0.12, 0.08, 0.05, sx * 0.72, 0.64, L - 0.08, 0x2ad39a, sx * 0.5);
    b.box(0.12, 0.08, 0.05, sx * 0.72, 0.7, -L + 0.08, 0x2ad39a, -sx * 0.5);
  }
  const mesh = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  if (mesh) m.group.add(mesh);
}

export interface AssistDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildAssist(kit: HallKit): AssistDisplay {
  const g = new THREE.Group();
  const car = buildSuv('ev', SILVER, { seats: 'merge' });
  car.group.rotation.y = -Math.PI / 2;
  car.group.position.set(CAR_X, PH, 0);
  addSensors(car);
  g.add(car.group);
  // 전시대 위 시야 부채꼴(잠깐 지나다 볼 수 있게, 받침 가장자리에서 끝난다)
  const front = CAR_X - car.dims.L / 2;
  const cam = fan(1.55, 0.3, 0x20d0ff, kit.bright ? 0.3 : 0.2);
  cam.position.set(front - 0.05, PH + 0.62, 0);
  cam.rotation.y = Math.PI / 2;
  const radar = fan(1.25, 0.62, 0x2ad39a, kit.bright ? 0.26 : 0.16);
  radar.position.set(front - 0.05, PH + 0.5, 0);
  radar.rotation.y = Math.PI / 2;
  g.add(cam, radar);
  return {
    object: g,
    experience: new AssistExperience(kit),
    update(_dt, t) {
      const k = 0.7 + 0.3 * Math.sin(t * 2.2);
      (cam.material as THREE.MeshBasicMaterial).opacity = (kit.bright ? 0.3 : 0.2) * k;
      (radar.material as THREE.MeshBasicMaterial).opacity = (kit.bright ? 0.26 : 0.16) * (1.7 - k);
    },
    dispose() {
      car.dispose();
      for (const f of [cam, radar]) {
        f.geometry.dispose();
        (f.material as THREE.Material).dispose();
      }
    }
  };
}

/** 도로 장면 — 내 차(위에서 뒤쪽) 앞으로 앞 차가 있고, 내 차의 속도에 맞춰 길이 흘러온다 */
class RoadScene {
  readonly group = new THREE.Group();
  readonly ego: SuvModel;
  readonly lead: SuvModel;
  private lines: THREE.InstancedMesh;
  private posts: THREE.InstancedMesh;
  private bracket: THREE.LineSegments;
  private camFan: THREE.Mesh;
  private radFan: THREE.Mesh;
  private brake: THREE.Sprite;
  readonly tags: { s: THREE.Sprite; base: THREE.Vector3; at: () => THREE.Vector3 }[] = [];
  private off = 0;
  private mats: THREE.Material[] = [];
  /** 앞 차와의 거리(m), 내 차 속도(0~1) */
  gap = 9;
  speed = 0.6;
  showFans = true;
  showBracket = true;

  constructor() {
    const g = this.group;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), this.mat(new THREE.MeshBasicMaterial({ color: 0xbfd9ee, side: THREE.BackSide, fog: false })));
    g.add(sky);
    g.add(new THREE.HemisphereLight(0xeaf4ff, 0x6c7a88, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-8, 14, 10);
    g.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), this.mat(new THREE.MeshStandardMaterial({ color: 0x6f8f6a, roughness: 0.95, fog: false })));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    g.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 140), this.mat(new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.85, fog: false })));
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0;
    g.add(road);
    // 흘러오는 차선·길가 기둥(인스턴스)
    this.lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.01, 2.2), this.mat(new THREE.MeshBasicMaterial({ color: 0xf4f6f8, fog: false })), 40);
    this.posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), this.mat(new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.6, fog: false })), 28);
    this.lines.frustumCulled = this.posts.frustumCulled = false;
    g.add(this.lines, this.posts);

    this.ego = buildSuv('ev', SILVER);
    this.ego.group.rotation.y = Math.PI; // 앞이 -z
    g.add(this.ego.group);
    addSensors(this.ego);
    this.lead = buildSuv('fcev', 0x2aa6a0);
    this.lead.group.rotation.y = Math.PI;
    g.add(this.lead.group);

    // 시야 부채꼴(내 차 앞, 길 위 0.6 m)
    this.camFan = fan(15, 0.3, 0x20d0ff, 0.22);
    this.camFan.position.set(0, 0.62, -2.35);
    this.radFan = fan(11, 0.62, 0x2ad39a, 0.16);
    this.radFan.position.set(0, 0.5, -2.35);
    g.add(this.camFan, this.radFan);
    // 앞 차를 감싼 표시(읽었다는 뜻)
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 1.75, 4.9));
    this.bracket = new THREE.LineSegments(edges, this.mat(new THREE.LineBasicMaterial({ color: 0xffe36a })));
    g.add(this.bracket);
    // 브레이크 빛(내 차 뒤)
    this.brake = glowSprite(0xff2020, 2.4, 0.9);
    this.brake.position.set(0, 0.9, 2.5);
    g.add(this.brake);

    const T = NOW.assist.tags;
    const add = (text: string, at: () => THREE.Vector3, h = 0.5): void => {
      const s = tag(text, h);
      this.tags.push({ s, base: s.scale.clone(), at });
      g.add(s);
    };
    add(T.mine, () => new THREE.Vector3(0, 2.7, 1.6));
    add(T.lead, () => new THREE.Vector3(0, 2.9, this.leadZ()));
    add(T.cam, () => new THREE.Vector3(-2.6, 1.0, -9));
    add(T.radar, () => new THREE.Vector3(3.4, 0.9, -7));
    this.layout();
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private leadZ(): number {
    return -2.32 - this.gap - this.lead.dims.L / 2;
  }

  private layout(): void {
    this.lead.group.position.set(0, 0, this.leadZ());
    this.bracket.position.set(0, 0.88, this.leadZ());
    this.bracket.visible = this.showBracket;
    this.camFan.visible = this.radFan.visible = this.showFans;
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.lines.count; i++) {
      const lane = i % 2 ? 1 : -1;
      const z = ((i >> 1) * 7 - this.off + 70 * 100) % 140 - 100;
      m.makeTranslation(lane * 1.5, 0.012, z);
      this.lines.setMatrixAt(i, m);
    }
    this.lines.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.posts.count; i++) {
      const side = i % 2 ? 1 : -1;
      const z = ((i >> 1) * 10 - this.off + 70 * 100) % 140 - 100;
      m.makeTranslation(side * 5.1, 0.75, z);
      this.posts.setMatrixAt(i, m);
    }
    this.posts.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, cam: THREE.Camera): void {
    this.off += dt * (2 + this.speed * 26);
    this.layout();
    const spin = (2 + this.speed * 26) / this.ego.dims.R;
    this.ang -= spin * dt;
    this.ego.spin(this.ang);
    this.lead.spin(this.ang);
    // 속도가 줄어드는 중이면 브레이크 빛
    this.brake.visible = this.braking;
    for (const t of this.tags) {
      t.s.position.copy(t.at());
      const d = cam.position.distanceTo(t.s.position);
      const k = Math.max(1, d * 0.09);
      t.s.scale.set(t.base.x * k, t.base.y * k, 1);
    }
  }

  braking = false;
  private ang = 0;

  dispose(): void {
    this.ego.dispose();
    this.lead.dispose();
    this.mats.forEach((m) => m.dispose());
    disposeTree(this.group);
  }
}

class AssistExperience implements Experience {
  private road: RoadScene | null = null;
  private x: ExperienceCtx | null = null;
  private meter: { set(k: number, text?: string): void } | null = null;
  private decide: HTMLElement | null = null;
  private target = 0.6;
  private lastD = -1;
  private card: { set(big: string, title: string, note?: string): void } | null = null;

  constructor(private kit: HallKit) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.assist;
    this.x = x;
    const road = new RoadScene();
    this.road = road;
    x.isolate(road.group);
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    x.panel.choices([...T.steps], (i) => this.setStep(i), 0);
    this.card = x.panel.card();
    x.panel.slider({
      label: T.slider,
      min: 4,
      max: 16,
      step: 1,
      value: 9,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => T.gap(v),
      onInput: (v) => {
        road.gap = v;
        this.lastD = -1;
      }
    });
    this.meter = x.panel.meter('내 차 속도(대략)');
    this.decide = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(T.simple, 'mk-exp-note');
    x.panel.button(
      T.go,
      () => {
        sfx('ok', 0.7);
        x.kit.navigate('lab/auto');
      },
      true
    );
    this.setStep(0);
    x.focus({ pos: [3.4, 3.3, 7.4], target: [0, 0.9, -5.5] }, 1.0);
    x.setOrbitLimits(5, 16);
  }

  private setStep(i: number): void {
    const T = NOW.assist;
    this.card?.set(`${i + 1}`, T.steps[i]!, T.stepText[i]!);
    if (this.road) {
      this.road.showFans = i === 0;
      this.road.showBracket = i <= 1;
    }
    sfx('blip', 0.5);
  }

  update(dt: number): void {
    const r = this.road;
    if (!r || !this.x) return;
    const T = NOW.assist;
    const d = r.gap < 7 ? 0 : r.gap <= 11 ? 1 : 2;
    this.target = d === 0 ? 0.25 : d === 1 ? 0.6 : 0.9;
    const prev = r.speed;
    r.speed += (this.target - r.speed) * Math.min(1, dt * 1.4);
    r.braking = r.speed < prev - 1e-4 && d === 0;
    if (d !== this.lastD) {
      this.lastD = d;
      if (this.decide) this.decide.textContent = T.decide[d]!;
    }
    this.meter?.set(clamp01(r.speed), '');
    r.update(dt, this.kit.camera);
  }

  exit(): void {
    this.road?.group.removeFromParent();
    this.road?.dispose();
    this.road = null;
    this.meter = null;
    this.decide = null;
    this.card = null;
    this.x = null;
  }
}

