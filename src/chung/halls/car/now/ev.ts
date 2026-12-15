// 전시대 pony-to-ev: 포니(주인 모델)와 지금의 전기 SUV 를 실물 크기로 나란히. 「겉을 벗겨 보기」로 안쪽을 비교한다 —
// 포니: 엔진 → 변속기 → 추진축 → 뒷바퀴, 전기차: 바닥 배터리 → 인버터 → 앞뒤 모터 → 바퀴.
// 포니와의 연결은 회사 표현 「포니를 떠올리게 하는 디자인」까지만 쓴다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { buildPony, type PonyModel } from '../pony/model';
import { buildSuv, type SuvModel } from './suv';
import { fillEvInner, type InnerRig } from './inner';
import { tag, disposeTree, PH, smooth01 } from './common';
import { NOW, KICKER } from './data';

export const EV_W = 6.0;
export const EV_D = 5.6;
const FRONT_X = -2.45;
const YAW = -Math.PI / 2;

export interface EvDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildEv(_kit: HallKit): EvDisplay {
  const g = new THREE.Group();

  const pony = buildPony({ compact: true });
  pony.group.rotation.y = YAW;
  pony.group.position.set(FRONT_X + 3.97 / 2, PH, -1.45);
  g.add(pony.group);

  const ev = buildSuv('ev', 0x4a78b5);
  ev.group.rotation.y = YAW;
  ev.group.position.set(FRONT_X + ev.dims.L / 2, PH, 1.3);
  g.add(ev.group);
  const rig = fillEvInner(ev, false);
  rig.setCharge(0.65);

  // 포니 동력 흐름 점(차 좌표 → 포니 그룹 안)
  const path = pony.powerPath();
  const ponyFlow = new FlowDots(path.main, { count: 26, color: 0xff9a3d, size: 0.06, speed: 1.1 });
  ponyFlow.visible = false;
  pony.group.add(ponyFlow);

  const st = { peel: 0 };
  const apply = (k: number): void => {
    st.peel = k;
    pony.setPeel(k);
    ev.setPeel(k);
    const on = k > 0.3;
    ponyFlow.visible = on;
    rig.setFlow(on);
  };
  apply(0);

  const exp = new EvExperience(g, pony, ev, rig, apply, st);
  return {
    object: g,
    experience: exp,
    update(dt) {
      if (ponyFlow.visible) ponyFlow.update(dt);
      rig.update(dt);
    },
    dispose() {
      rig.dispose();
      ev.dispose();
      ponyFlow.geometry.dispose();
      (ponyFlow.material as THREE.Material).dispose();
    }
  };
}

class EvExperience implements Experience {
  private tags = new THREE.Group();
  private tw = { on: false, t: 0 };
  private slider: { set(v: number): void } | null = null;

  constructor(
    private obj: THREE.Group,
    private pony: PonyModel,
    private ev: SuvModel,
    private rig: InnerRig,
    private apply: (k: number) => void,
    private st: { peel: number }
  ) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.ev;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    this.slider = x.panel.slider({
      label: T.peel,
      min: 0,
      max: 100,
      step: 1,
      value: 0,
      ends: [T.peelEnds[0]!, T.peelEnds[1]!],
      format: (v) => `${v}%`,
      onInput: (v) => {
        this.tw.on = false;
        this.apply(v / 100);
      }
    });
    x.panel.text(T.flowTitle, 'mk-exp-note');
    x.panel.text([`${T.pony}: ${T.ponyFlow}`, `${T.ev}: ${T.evFlow}`]);
    x.panel.text(T.flowNote, 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(T.specTitle, 'mk-exp-note');
    x.panel.text([...T.specs]);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(T.scale, 'mk-exp-note');
    x.panel.text(NOW.tesla.text, 'mk-exp-note');
    x.panel.button(NOW.tesla.go, () => {
      sfx('ok', 0.7);
      x.kit.navigate('musk/tesla');
    });
    // 이름표
    this.obj.add(this.tags);
    const add = (text: string, x0: number, y: number, z: number): void => {
      const s = tag(text, 0.26);
      s.position.set(x0, y, z);
      this.tags.add(s);
    };
    add(T.pony, -0.2, 1.75, -1.45);
    add(T.ev, 0.2, 2.0, 1.3);
    this.tw = { on: true, t: 0 };
    sfx('whoosh', 0.4);
    const wp = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    x.focus({ pos: [wp.x - 1.2, 3.1, wp.z + 7.6], target: [wp.x - 0.1, 0.8, wp.z - 0.1] }, 1.1);
    x.setOrbitLimits(3.5, 11);
  }

  update(dt: number): void {
    if (this.tw.on) {
      this.tw.t += dt;
      const k = smooth01((this.tw.t - 0.6) / 2.2) * 0.92;
      this.apply(k);
      this.slider?.set(Math.round(k * 100));
      if (this.tw.t > 3) this.tw.on = false;
    }
  }

  exit(): void {
    this.tw.on = false;
    this.apply(0);
    this.slider = null;
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    void this.st;
    void this.pony;
    void this.ev;
    void this.rig;
  }
}
