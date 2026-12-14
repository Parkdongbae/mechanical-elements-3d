// 「옵티머스 로봇 모형」 체험: 관절을 골라 각도를 돌려 본다. 고른 관절에 빛 점이 켜지고 자유도(움직이는 방향의 수)가 카드에 뜬다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { glowSprite } from '../../kit/fx';
import { sfx } from '../../kit/audio';
import { JOINTS, RobotRig, type JointId } from './robot';
import { TEXT } from './data';

const T = TEXT.body;
/** 관절마다 카메라가 다가갈 거리·높이 보정 */
const FOCUS: Record<JointId, { dist: number; dy: number }> = {
  neck: { dist: 2.2, dy: 0.05 },
  shoulder: { dist: 2.7, dy: 0.05 },
  elbow: { dist: 2.8, dy: 0.0 },
  wrist: { dist: 2.4, dy: 0.0 },
  waist: { dist: 3.2, dy: 0.0 },
  hip: { dist: 3.0, dy: 0.0 },
  knee: { dist: 3.0, dy: 0.0 },
  ankle: { dist: 2.5, dy: 0.0 }
};

export class BodyExp implements Experience {
  private x: ExperienceCtx | null = null;
  private sel: JointId = 'elbow';
  private box: HTMLElement | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private seg: { set(i: number): void } | null = null;
  private glows: THREE.Sprite[] = [];
  private t = 0;
  private total: HTMLElement | null = null;

  constructor(private rig: RobotRig, private busy: (on: boolean) => void = () => {}) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.busy(true);
    const p = x.panel;
    p.text(T.intro);
    p.text(T.pick, 'mk-exp-small');
    this.seg = p.choices(
      JOINTS.map((j) => T.joints[j.id].name),
      (i) => this.select(JOINTS[i]!.id),
      JOINTS.findIndex((j) => j.id === this.sel)
    );
    this.card = p.card();
    this.box = document.createElement('div');
    p.body.appendChild(this.box);
    p.button(T.reset, () => {
      this.rig.resetAngles();
      this.rig.settleOnFloor();
      this.select(this.sel);
    });
    this.total = p.text('', 'mk-exp-small');
    p.text(T.model, 'mk-exp-small');
    x.setOrbitLimits(1.4, 7);
    this.select(this.sel, true);
  }

  private dofTotal(): number {
    return JOINTS.reduce((n, j) => n + j.axes.length * (j.pair ? 2 : 1), 0);
  }

  private select(id: JointId, first = false): void {
    const x = this.x;
    if (!x || !this.box) return;
    this.sel = id;
    const j = JOINTS.find((q) => q.id === id)!;
    const txt = T.joints[id];
    this.seg?.set(JOINTS.indexOf(j));
    this.card?.set(`${j.axes.length}`, T.cardTitle(txt.name), `${T.cardNote(txt.name, j.axes.length)} ${j.pair ? T.mirror : T.single}.`);
    this.box.innerHTML = '';
    j.axes.forEach((a, k) => {
      const s = x.panel.slider({
        label: txt.axes[k]!,
        min: a.min,
        max: a.max,
        step: 1,
        value: this.rig.angles[id][k]!,
        format: T.unit,
        onInput: (v) => {
          this.rig.setAngle(id, k, v);
          this.rig.settleOnFloor();
        }
      });
      this.box!.appendChild(s.el);
    });
    if (this.total) this.total.textContent = `${T.total(this.dofTotal())} ${T.totalNote}`;
    // 관절 빛 점
    for (const g of this.glows) g.removeFromParent();
    this.glows = [];
    for (const n of this.rig.jointNodes(id)) {
      const g = glowSprite(0x7fe8ff, 0.36, 0.95);
      n.add(g);
      this.glows.push(g);
    }
    // 카메라: 관절 쪽으로 다가가 본다
    const c = new THREE.Vector3();
    const nodes = this.rig.jointNodes(id);
    for (const n of nodes) c.add(n.getWorldPosition(new THREE.Vector3()));
    c.multiplyScalar(1 / nodes.length);
    const f = FOCUS[id];
    const sx = f.dist * 0.2;
    x.focus({ pos: [c.x + sx, c.y + f.dy + 0.3 + f.dist * 0.04, c.z + f.dist], target: [c.x + sx, c.y + f.dy, c.z] }, first ? 1.0 : 0.8);
    if (!first) sfx('blip', 0.6);
  }

  update(dt: number): void {
    this.t += dt;
    const k = 0.75 + 0.25 * Math.sin(this.t * 5);
    for (const g of this.glows) {
      (g.material as THREE.SpriteMaterial).opacity = 0.6 + 0.4 * k;
      g.scale.setScalar(0.3 + 0.1 * k);
    }
  }

  exit(): void {
    for (const g of this.glows) {
      g.removeFromParent();
      (g.material as THREE.Material).dispose();
    }
    this.glows = [];
    this.rig.resetAngles();
    this.rig.root.position.y = 0;
    this.busy(false);
    this.x = null;
    this.box = null;
  }
}
