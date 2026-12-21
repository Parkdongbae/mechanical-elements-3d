// build-origin 「건설 사업의 시작」(창업 세대): 연표 막대(1977 → 1978 → 1984)를 밀면 작은 장면이 하나씩 켜진다.
// 1977 공사장(철근이 선 바닥 틀과 타워 크레인) → 1978 회사 인수 표지판 → 1984 반도체 공장 겉모습. 값: B01(연도만), B02(둘 다 「~에 따르면」).
// 세 장면은 긴 전시 탁자 위에 남북으로 나란히 놓고 동쪽 통로에서 읽는다. 모형이에요 — 사람 인형은 크기 견줌.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, boxPlinth, canvasTex, light, person } from '../common';
import { MINE } from '../data';
import { type Disp, Demo, demoButton, ease, focusFit, head, tail } from '../ui';

export const ORIGIN_POS: [number, number] = [-20.2, -4.4];
const TOP = 0.95;
const BAY_Z = [-1.8, 0, 1.8];

export function buildOrigin(c: Ctx, tags: TagItem[]): Disp {
  const T = MINE.origin;
  const [OX, OZ] = ORIGIN_POS;
  boxPlinth(c, OX, OZ, 1.35, 2.75, TOP, true);
  light(c, [OX + 1.4, 11.2, OZ + 2.4], [OX, TOP, OZ], { intensity: 850, angle: 0.2, lens: 'warm', color: 0xffe3bd });

  const root = new THREE.Group();
  root.name = 'build-origin';
  const earth = c.P.get('bd:earth', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa89b86 : 0x7e735f, roughness: 1 }));
  const padMats: THREE.MeshStandardMaterial[] = [];
  const bays: THREE.Group[] = [];
  const doll = (z: number, x: number): THREE.Group => {
    const p = person(c.M.mannequin, 0.1);
    p.position.set(x, 0, z);
    return p;
  };

  // 바닥 빛 판(현재 장면 표시) — 장면마다 하나(밝기가 바뀌어 따로 둔다)
  BAY_Z.forEach((bz) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x20262c, emissive: 0xf0892a, emissiveIntensity: 0.05, roughness: 0.6 });
    padMats.push(m);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.012, 1.62), m);
    pad.position.set(0, TOP + 0.006, bz);
    root.add(pad);
  });

  // ── 1977 공사장 ───────────────────────────────────────────
  {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.5), earth);
    ground.position.y = 0.02;
    g.add(ground);
    // 바닥 틀(콘크리트 판) + 철근이 선 기둥 + 첫 층 바닥판
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.95), c.M.concrete);
    slab.position.set(0.15, 0.07, 0.05);
    g.add(slab);
    for (const [cx, cz] of [
      [-0.3, -0.3],
      [0.15, -0.3],
      [0.6, -0.3],
      [-0.3, 0.4],
      [0.15, 0.4],
      [0.6, 0.4]
    ] as const) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), c.M.concrete);
      col.position.set(cx, 0.3, cz);
      g.add(col);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 5), c.M.steel);
      bar.position.set(cx, 0.59, cz);
      g.add(bar);
    }
    const slab2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.045, 0.95), c.M.concrete);
    slab2.position.set(0.15, 0.4, 0.05);
    g.add(slab2);
    // 타워 크레인(주황): 마디 기둥 + 수평 팔 + 반대쪽 추 + 갈고리 줄
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), c.M.orange);
    mast.position.set(-0.85, 0.79, -0.45);
    g.add(mast);
    for (let k = 0; k < 7; k++) {
      const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.012), c.M.orange);
      x1.position.set(-0.85, 0.18 + k * 0.2, -0.45);
      x1.rotation.z = k % 2 ? 0.5 : -0.5;
      g.add(x1);
    }
    const jib = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 0.05), c.M.orange);
    jib.position.set(-0.05, 1.55, -0.45);
    g.add(jib);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), c.M.concreteDark);
    cw.position.set(-1.0, 1.5, -0.45);
    g.add(cw);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), c.M.white);
    cab.position.set(-0.85, 1.5, -0.45);
    g.add(cab);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.9, 4), c.M.frame);
    rope.position.set(0.5, 1.1, -0.45);
    g.add(rope);
    const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), c.M.orange);
    hookBlock.position.set(0.5, 0.62, -0.45);
    g.add(hookBlock);
    // 자재 더미
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.12), c.M.wood);
      b.position.set(0.92, 0.065 + k * 0.05, 0.55);
      g.add(b);
    }
    g.add(doll(0.62, -0.55));
    g.position.set(0, TOP, BAY_Z[0]!);
    mergeStatic(g);
    bays.push(g);
  }

  // ── 1978 회사 인수 표지판 ─────────────────────────────────
  {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.5), earth);
    ground.position.y = 0.02;
    g.add(ground);
    // 사무용 가건물(뒤쪽, 서쪽)
    const hut = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.55), c.M.cream);
    hut.position.set(-0.7, 0.24, -0.1);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.04, 0.62), c.M.frame);
    roof.position.set(-0.7, 0.46, -0.1);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.26, 0.14), c.M.woodDark);
    door.position.set(-0.345, 0.17, -0.1);
    g.add(hut, roof, door);
    for (const dz of [-0.28, 0.08]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.14), c.M.glassBlue);
      win.position.set(-0.345, 0.27, dz);
      g.add(win);
    }
    // 표지판: 기둥 둘 + 판(앞면 동쪽)
    const tex = canvasTex(1024, 512, (cg) => {
      cg.fillStyle = '#f2f2ee';
      roundRect(cg, 0, 0, 1024, 512, 30);
      cg.fill();
      cg.fillStyle = '#16224a';
      cg.fillRect(0, 0, 1024, 26);
      cg.fillRect(0, 486, 1024, 26);
      cg.font = `900 120px ${FONT}`;
      cg.textAlign = 'center';
      cg.textBaseline = 'middle';
      cg.fillText(T.signText, 512, 210);
      cg.fillStyle = '#c8570f';
      cg.font = `800 88px ${FONT}`;
      cg.fillText(T.signSub, 512, 360);
    });
    const signMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.625), signMat);
    sign.rotation.y = Math.PI / 2;
    sign.position.set(0.512, 0.85, 0.2);
    g.add(sign);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.66, 1.29), c.M.frame);
    sb.position.set(0.48, 0.85, 0.2);
    g.add(sb);
    for (const dz of [-0.35, 0.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), c.M.woodDark);
      post.position.set(0.48, 0.47, dz);
      g.add(post);
    }
    g.add(doll(0.55, 0.9));
    g.position.set(0, TOP, BAY_Z[1]!);
    mergeStatic(g);
    bays.push(g);
  }

  // ── 1984 반도체 공장 겉모습 ───────────────────────────────
  {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.5), c.M.concreteDark);
    ground.position.y = 0.02;
    g.add(ground);
    const main = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.46, 1.0), c.M.cream);
    main.position.set(0, 0.27, -0.05);
    g.add(main);
    // 창 띠(가로 줄창) + 지붕 톱니 다섯
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.07, 1.02), c.M.glassBlue);
    win.position.set(0, 0.34, -0.05);
    g.add(win);
    for (let k = 0; k < 5; k++) {
      const saw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 1.0), c.M.concreteDark);
      saw.position.set(-0.74 + k * 0.37, 0.57, -0.05);
      g.add(saw);
      const slope = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 1.0), c.M.glassBlue);
      slope.position.set(-0.74 + k * 0.37 + 0.17, 0.57, -0.05);
      g.add(slope);
    }
    // 지붕 위 공기 장치 둘 + 배기통
    for (const [ax, az] of [
      [0.7, -0.25],
      [-0.1, 0.2]
    ] as const) {
      const ahu = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.24), c.M.steel);
      ahu.position.set(ax, 0.72, az);
      g.add(ahu);
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), c.M.steel);
      duct.position.set(ax, 0.84, az);
      g.add(duct);
    }
    // 배관 + 입구 차양 + 문
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), c.M.orange);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(-1.05, 0.52, -0.05);
    g.add(pipe);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.5), c.M.frame);
    canopy.position.set(0.98, 0.3, 0.0);
    g.add(canopy);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.26, 0.2), c.M.screenOff);
    door.position.set(0.955, 0.17, 0.0);
    g.add(door);
    g.add(doll(0.58, 0.9));
    g.position.set(0, TOP, BAY_Z[2]!);
    mergeStatic(g);
    bays.push(g);
  }
  bays.forEach((b) => root.add(b));

  // 이름표 둘(공사장 · 반도체 공장 겉모습)
  tags.push({ text: T.siteLabel, pos: [OX + 1.42, TOP + 0.1, OZ + BAY_Z[0]!], yaw: Math.PI / 2, color: 0xf0892a });
  tags.push({ text: T.factoryLabel, pos: [OX + 1.42, TOP + 0.1, OZ + BAY_Z[2]!], yaw: Math.PI / 2, color: 0xf0892a });

  const S = { stage: 0 };
  const grow = [1, 0, 0];
  const apply = (dt: number): void => {
    bays.forEach((b, i) => {
      const want = i <= S.stage ? 1 : 0;
      grow[i] = ease(grow[i]!, want, dt, 7);
      if (Math.abs(grow[i]! - want) < 0.002) grow[i] = want;
      b.scale.setScalar(Math.max(0.001, grow[i]!));
      b.visible = grow[i]! > 0.01;
      padMats[i]!.emissiveIntensity = i === S.stage ? 1.4 : 0.05;
    });
  };
  apply(1);
  const exp = new OriginExp(S);
  return {
    object: root,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      apply(dt);
    },
    dispose() {
      padMats.forEach((m) => m.dispose());
    }
  };
}

class OriginExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private slider: { set(v: number): void } | null = null;
  private demo = new Demo();
  constructor(private S: { stage: number }) {}
  private pick(i: number, silent = false): void {
    const T = MINE.origin;
    this.S.stage = i;
    this.slider?.set(i);
    const s = T.scenes[i]!;
    this.card?.set(s.big, s.title, s.note);
    if (!silent) sfx('blip', 0.4);
  }
  enter(x: ExperienceCtx): void {
    const T = MINE.origin;
    head(x, T, MINE.common.kickerEarly);
    this.slider = x.panel.slider({
      label: T.sliderLabel,
      min: 0,
      max: 2,
      step: 1,
      value: this.S.stage,
      format: (v) => T.years[v]!,
      onInput: (v) => {
        this.demo.stop();
        this.pick(v);
      }
    });
    this.card = x.panel.card();
    this.pick(this.S.stage, true);
    demoButton(x, () =>
      this.demo.start([
        [0, () => this.pick(0)],
        [2.6, () => this.pick(1)],
        [5.2, () => this.pick(2)]
      ])
    );
    x.panel.text([T.scaleNote], 'mk-exp-note');
    tail(x, T);
    const [OX, OZ] = ORIGIN_POS;
    focusFit(x, { pos: [OX + 6.2, 4.4, OZ + 3.6], target: [OX - 0.2, 1.0, OZ - 0.9] }, [OX, 1.3, OZ]);
    x.setOrbitLimits(2.5, 9);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.stage = 0;
    this.card = null;
    this.slider = null;
  }
}
