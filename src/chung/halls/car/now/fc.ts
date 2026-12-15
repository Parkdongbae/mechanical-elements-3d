// 전시대 hydrogen-fuel-cell ★ 체험: 수소전기차(실물 크기 수소 SUV)와 연료전지 단면.
// 전시 모형은 천천히 겉이 벗겨지며 속(스택·수소 탱크 셋·모터)을 보여 준다. [E] 를 누르면 전용 장면에서
// 수소·공기 슬라이더 → 전자 흐름 → 모터 회전 → 배기구 물방울. 태우는 것이 아니라 전기화학 반응이다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { buildSuv } from './suv';
import { fillFcevInner } from './inner';
import { CellScene } from './fcScene';
import { PH, smooth01 } from './common';
import { NOW, KICKER } from './data';

export const FC_W = 6.0;
export const FC_D = 3.4;

export interface FcDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildFc(kit: HallKit): FcDisplay {
  const g = new THREE.Group();
  const car = buildSuv('fcev', 0x2aa6a0);
  car.group.rotation.y = -Math.PI / 2;
  car.group.position.set(0.2, PH, 0);
  g.add(car.group);
  const rig = fillFcevInner(car);
  car.setPeel(0);
  let lastPeel = -1;
  return {
    object: g,
    experience: new FcExperience(kit),
    update(_dt, t) {
      // 14초 주기: 닫혀 있다가(6초) 2초 동안 벗겨지고, 3초 속을 보여 준 뒤 3초 동안 다시 덮인다
      const c = t % 14;
      const k = c < 6 ? 0 : c < 8 ? smooth01((c - 6) / 2) : c < 11 ? 1 : 1 - smooth01((c - 11) / 3);
      const peel = Math.round(k * 0.88 * 50) / 50;
      if (peel !== lastPeel) {
        lastPeel = peel;
        car.setPeel(peel);
        rig.setFlow(peel > 0.3);
      }
      rig.update(_dt);
    },
    dispose() {
      rig.dispose();
      car.dispose();
    }
  };
}

class FcExperience implements Experience {
  private cell: CellScene | null = null;
  private meter: { set(k: number, text?: string): void } | null = null;
  private state: HTMLElement | null = null;
  private last = '';
  private stepCard: { set(big: string, title: string, note?: string): void } | null = null;

  constructor(private kit: HallKit) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.fc;
    const cell = new CellScene();
    this.cell = cell;
    x.isolate(cell.group);

    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    const burn = x.panel.card();
    burn.set('불꽃 없음', '태우는 것이 아니에요', T.notBurn);
    const h = x.panel.slider({
      label: T.sliders.h2,
      min: 0,
      max: 100,
      step: 1,
      value: 0,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => `${v}%`,
      onInput: (v) => (cell.h2 = v / 100)
    });
    const a = x.panel.slider({
      label: T.sliders.air,
      min: 0,
      max: 100,
      step: 1,
      value: 0,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => `${v}%`,
      onInput: (v) => (cell.air = v / 100)
    });
    this.meter = x.panel.meter(T.meter);
    this.state = x.panel.text(T.states.none, 'mk-exp-note');
    x.panel.button('시작해 보기: 수소와 공기 함께 넣기', () => {
      h.set(70);
      a.set(70);
      cell.h2 = 0.7;
      cell.air = 0.7;
      sfx('ok', 0.6);
    }, true);
    x.panel.choices([...T.stepLabels], (i) => this.setStep(i, true), 0);
    this.stepCard = x.panel.card();
    this.setStep(0, false);
    x.panel.text(T.compare[0]! + ': ' + T.compare[1]!);
    x.panel.text(T.compare[2]! + ': ' + T.compare[3]!);
    x.panel.text(T.nexo, 'mk-exp-note');
    x.panel.text(T.simple, 'mk-exp-note');
    x.panel.text(T.scale, 'mk-exp-note');
    x.focus({ pos: [-0.2, 1.7, 15.8], target: [-0.9, 1.1, 0] }, 1.0);
    x.setOrbitLimits(6, 22);
    this.last = '';
  }

  private setStep(i: number, snd: boolean): void {
    const s = NOW.fc.steps[i]!;
    this.stepCard?.set(s[0]!, s[1]!, s[2]!);
    this.cell?.setStep(i);
    if (snd) sfx('blip', 0.6);
  }

  update(dt: number): void {
    const c = this.cell;
    if (!c) return;
    c.update(dt);
    const T = NOW.fc;
    this.meter?.set(c.rate, `${Math.round(c.rate * 100)}%`);
    const s = c.h2 < 0.02 && c.air < 0.02 ? 'none' : c.air < 0.02 ? 'onlyH2' : c.h2 < 0.02 ? 'onlyAir' : 'run';
    if (s !== this.last && this.state) {
      this.last = s;
      this.state.textContent = T.states[s as keyof typeof T.states];
    }
  }

  exit(): void {
    this.cell?.group.removeFromParent();
    this.cell?.dispose();
    this.cell = null;
    this.meter = null;
    this.state = null;
    this.stepCard = null;
    void this.kit;
  }
}
