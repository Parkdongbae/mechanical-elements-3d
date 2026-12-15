// 건설관 — 지금의 현대건설 구역(x 22~34): 사장교·현수교·두 사례 다리 모형(전시대 3개). 기준 시점 2026년 12월.
// 구역 입구 패널과 바닥 띠는 방 장식(decor.ts)이 만든다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { boxPlinth, light, type Ctx, type Zone } from '../common';
import { TEXT } from '../data';
import { sfx } from '../../../../musk/kit/audio';
import { BridgeModel } from './bridge';

/** 전시대마다 모형 배율·받침 높이. 다리는 길이 방향이 남북(z)이 되게 돌려 놓고 앞면이 서쪽(걸어오는 쪽)을 본다 */
interface Place {
  pos: [number, number];
  S: number;
  PH: number;
}

type Meter = ReturnType<ExperienceCtx['panel']['meter']>;

interface BridgeCfg {
  title: string;
  intro: string[];
  principle: string;
  how: string;
  know: string;
}

class BridgeExp implements Experience {
  private meters: { t: Meter; c: Meter; a: Meter | null; tilt: Meter | null } | null = null;
  private model: BridgeModel;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private note: HTMLElement | null = null;
  private cutBtn: HTMLButtonElement | null = null;
  private relBtn: HTMLButtonElement | null = null;
  constructor(
    private models: BridgeModel[],
    private cfg: BridgeCfg,
    private place: Place,
    private opts: { pick?: boolean; release?: boolean }
  ) {
    this.model = models[0]!;
  }
  private show(i: number): void {
    this.models.forEach((m, k) => (m.visible = k === i));
    const prev = this.model;
    this.model = this.models[i]!;
    this.model.setCarX(prev.carX);
    this.model.setCars(prev.cars);
    if (this.cutBtn) this.cutBtn.style.display = this.model.kind === 'asym' ? '' : 'none';
    const T = TEXT.now.cases;
    if (this.note && this.opts.pick) this.note.textContent = T.kindNote[i]!;
    this.card?.set(i === 0 ? '1' : '2', T.pick[i]!, T.pickKind[i]!);
  }
  enter(x: ExperienceCtx): void {
    const N = TEXT.now;
    x.panel.title(this.cfg.title, N.kicker);
    x.panel.text(this.cfg.intro);
    if (this.opts.pick) {
      x.panel.choices(N.cases.pick, (i) => this.show(i), this.models.indexOf(this.model));
      this.card = x.panel.card();
      this.note = x.panel.text('', 'mk-exp-note');
    }
    const model0 = this.model;
    x.panel.slider({ label: N.carPos, min: -100, max: 100, value: Math.round((model0.carX / 1.3) * 100), ends: [N.posWords[0]!, N.posWords[2]!], format: (v) => (v === 0 ? N.posWords[1]! : v < 0 ? `${N.posWords[0]} ${-v}` : `${N.posWords[2]} ${v}`), onInput: (v) => this.model.setCarX((v / 100) * 1.3) });
    x.panel.slider({ label: N.carCount, min: 1, max: 6, value: model0.cars, format: (v) => N.cars(v), onInput: (v) => this.model.setCars(v) });
    if (this.opts.release) {
      this.relBtn = x.panel.button(TEXT.now.suspension.release, () => {
        const m = this.model;
        m.setReleased(!m.released);
        if (this.relBtn) this.relBtn.textContent = m.released ? TEXT.now.suspension.fix : TEXT.now.suspension.release;
        if (this.note) this.note.textContent = m.released ? TEXT.now.suspension.warn : '';
        sfx(m.released ? 'wrong' : 'blip', 0.6);
      });
      this.note = x.panel.text('', 'mk-exp-note');
    }
    if (this.opts.pick) {
      this.cutBtn = x.panel.button(N.cases.cut, () => {
        const m = this.model;
        m.setCut(!m.cutOn);
        if (this.cutBtn) this.cutBtn.textContent = m.cutOn ? N.cases.mend : N.cases.cut;
        sfx(m.cutOn ? 'wrong' : 'blip', 0.6);
      });
    }
    this.meters = {
      t: x.panel.meter(N.tension),
      c: x.panel.meter(N.compress),
      a: this.opts.release ? x.panel.meter(N.suspension.anchorMeter) : this.opts.pick ? x.panel.meter(N.cases.backMeter) : null,
      tilt: this.opts.pick ? x.panel.meter(N.cases.balance) : null
    };
    x.panel.text([N.legendCable, N.legendTower], 'mk-exp-note');
    x.panel.text(this.cfg.how);
    x.panel.text(this.cfg.principle);
    x.panel.text(this.cfg.know, 'mk-exp-note');
    x.panel.text(N.modelNote, 'mk-exp-note');
    if (this.opts.pick) this.show(this.models.indexOf(this.model));
    const { pos, S, PH } = this.place;
    const [sx, sz] = pos;
    // 모형 앞면(+z)이 서쪽(−x)을 본다 → 서쪽 위에서 내려다본다(뒤쪽의 다른 다리 케이블이 겹쳐 보이지 않게)
    if (S > 3) x.focus({ pos: [sx - 7.5, 4.8, sz + 5.5], target: [sx, 2.6, sz - 1.2] });
    else x.focus({ pos: [sx - 2.1 * S, PH + 1.7 * S, sz + 0.6 * S], target: [sx, PH + 0.25 * S, sz] });
    x.setOrbitLimits(S > 3 ? 5 : 1.2 * S, S > 3 ? 24 : 4.4 * S);
  }
  update(): void {
    const s = this.model.state;
    const W = TEXT.now.tensionWords;
    this.meters?.t.set(s.tension, W[s.tension < 0.4 ? 0 : s.tension < 0.75 ? 1 : 2]!);
    this.meters?.c.set(s.compress, '');
    this.meters?.a?.set(s.anchor, '');
    this.meters?.tilt?.set(s.tilt, TEXT.now.cases.tilt[s.tilt < 0.2 ? 0 : s.tilt < 0.6 ? 1 : 2]!);
  }
  exit(): void {
    for (const m of this.models) {
      m.setCut(false);
      m.setReleased(false);
    }
  }
}

export function buildNow(c: Ctx): Zone {
  const N = TEXT.now;
  const stations: { id: string; place: Place; title: string; verb: string; models: BridgeModel[]; cfg: BridgeCfg; opts: { pick?: boolean; release?: boolean } }[] = [
    {
      // 큰 사장교: 길이 약 23 m, 주탑 높이 약 6.5 m(천장 9 m)
      id: 'now-stayed',
      place: { pos: [30.6, -1.2], S: 6.2, PH: 0.12 },
      title: TEXT.names.stayed,
      verb: TEXT.verbs.bridge,
      models: [new BridgeModel('stayed', c.kit.bright, { towerArrowK: 0.55, texRep: 4 })],
      cfg: { title: TEXT.names.stayed, intro: N.stayed.intro, principle: N.stayed.principle, how: N.stayed.how, know: N.stayed.know },
      opts: {}
    },
    {
      id: 'now-suspension',
      place: { pos: [25.6, -7.4], S: 2.0, PH: 0.55 },
      title: TEXT.names.suspension,
      verb: TEXT.verbs.bridge,
      models: [new BridgeModel('suspension', c.kit.bright)],
      cfg: { title: TEXT.names.suspension, intro: N.suspension.intro, principle: N.suspension.principle, how: N.suspension.how, know: N.suspension.know },
      opts: { release: true }
    },
    {
      id: 'now-cases',
      place: { pos: [25.6, 3.6], S: 2.0, PH: 0.55 },
      title: TEXT.names.cases,
      verb: TEXT.verbs.bridge,
      models: [new BridgeModel('hybrid', c.kit.bright), new BridgeModel('asym', c.kit.bright)],
      cfg: { title: TEXT.names.cases, intro: N.cases.intro, principle: N.cases.principle, how: `${N.cases.howA} ${N.cases.howB}`, know: N.cases.know },
      opts: { pick: true }
    }
  ];
  const all: BridgeModel[] = [];
  for (const s of stations) {
    const { pos, S, PH } = s.place;
    // 모형 크기: 길이 방향 ±1.9, 폭 ±0.31(모형 m)
    boxPlinth(c, pos[0], pos[1], 0.31 * S + 0.12, 1.9 * S + 0.1, PH, true, true);
    const obj = new THREE.Group();
    const inner = new THREE.Group();
    inner.scale.setScalar(S);
    inner.rotation.y = -Math.PI / 2;
    obj.add(inner);
    s.models.forEach((m, i) => {
      m.visible = i === 0;
      inner.add(m.group);
      all.push(m);
    });
    c.kit.station({ id: s.id, title: s.title, pos, object: obj, pedestal: 'none', collide: 0, reach: S > 3 ? 3.4 : 3.2, spot: false, experience: new BridgeExp(s.models, s.cfg, s.place, s.opts), verb: s.verb });
    obj.position.y = PH;
    if (S > 3) {
      light(c, [pos[0] - 4.5, 8.4, pos[1] - 5], [pos[0], 3.5, pos[1] - 4], { lens: 'cool', angle: 0.42, intensity: 200 });
      light(c, [pos[0] - 4.5, 8.4, pos[1] + 5], [pos[0], 2.0, pos[1] + 5], { lens: 'cool', angle: 0.42, intensity: 180 });
      // 높은 주탑을 비추는 조명(어두운 전시장에서 탑이 어둠에 묻히지 않게)
      light(c, [pos[0] - 5.2, 8.6, pos[1] + 0.6], [pos[0], 4.6, pos[1]], { lens: 'cool', angle: 0.3, intensity: 220 });
    } else light(c, [pos[0] - 2.6, 7.8, pos[1]], [pos[0], PH + 0.6, pos[1]], { lens: 'cool', angle: 0.5, intensity: 180 });
  }
  return {
    stations: stations.length,
    update(dt) {
      for (const m of all) if (m.group.visible) m.update(dt);
    },
    dispose() {}
  };
}
