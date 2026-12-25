// idea-find 「발견일까 발명일까」(주인) — 받침 위 두 상자(왼쪽 발견 상자·오른쪽 발명 상자, 뚜껑이 열리고 앞에 불), 앞쪽 카드 받침의 낱말 카드 여섯 장,
// 두 상자 사이 접시와 푸른곰팡이(그림, 눌러 돌려 봄). 단순하게 그린 모형이고 크기는 실제와 달라요.
// 체험: 카드를 고르고 상자를 누르면(창 단추나 3D 모형) 맞으면 뚜껑이 열려 카드가 들어가고 초록 불, 틀리면 뚜껑이 닫힌 채 빨간 불 + 붉은 고리 + 「무슨 일이 생겼고 왜」.
// 실패 셋: 발견 카드를 발명 상자에(자연에 이미 있던 것) · 우연히 알게 된 ① 을 발명 상자에(우연은 기준이 아님) · 발명 카드를 발견 상자에(없던 것을 만든 일).
// 쉬움: 상자 위 뜻 판이 늘 보임. 보통: 「뜻 보기」를 눌러야 보임. 시범 보기: ① → 발견 상자, ② → 발명 상자. 글은 data.ts 의 FIND(N1-001~008·054·055·113·116).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type ResLine, TagBag, Exp, Marker, Board, el, btn, row, resultLine, levelRow, infoInto, setHook, rigid, frame, frontView, box, cyl, canvasTex, drawCard, pickOn, wrapFill, Timeline, ease, A_COLOR, ZONE_COLOR } from '../common';
import { FIND, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';

const T = FIND.exp;
type BoxKey = 'find' | 'make';
const BOX_X: Record<BoxKey, number> = { find: -0.66, make: 0.66 };
const BW = 0.6;
const BH = 0.38;
const BD = 0.44;
/** 카드 받침 위 카드 자리(모형 좌표) */
const cardHome = (i: number): THREE.Vector3 => new THREE.Vector3(-0.65 + i * 0.26, 0.15, 0.54);

export interface FindHook {
  state(): Record<string, unknown>;
  pick(i: number): void;
  place(i: number, box: BoxKey): void;
  level(i: number): void;
  demo(): void;
  reset(): void;
  fast: number;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FIND.title, FIND.part, 1.5, { photoY: 2.75 });
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];
  const small = new TagBag(0.06);

  // ── 두 상자(몸통은 한 메시로, 뚜껑·불은 따로) ──
  const iconTex = canvasTex(512, 256, (q) => {
    for (const [i, col] of [[0, '#e2a52c'], [1, '#e07b39']] as [number, string][]) {
      const x0 = i * 256;
      q.fillStyle = col;
      q.fillRect(x0, 0, 256, 256);
      q.strokeStyle = '#fffaf0';
      q.fillStyle = '#fffaf0';
      q.lineWidth = 16;
      q.lineCap = 'round';
      if (i === 0) {
        // 돋보기(알아봄)
        q.beginPath();
        q.arc(x0 + 110, 110, 56, 0, Math.PI * 2);
        q.stroke();
        q.beginPath();
        q.moveTo(x0 + 152, 152);
        q.lineTo(x0 + 210, 210);
        q.stroke();
      } else {
        // 톱니바퀴(만듦)
        q.beginPath();
        for (let k = 0; k <= 20; k++) {
          const a = (k / 20) * Math.PI * 2;
          const rr = k % 2 ? 92 : 70;
          if (k === 0) q.moveTo(x0 + 128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr);
          else q.lineTo(x0 + 128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr);
        }
        q.closePath();
        q.fill();
        q.fillStyle = '#e07b39';
        q.beginPath();
        q.arc(x0 + 128, 128, 30, 0, Math.PI * 2);
        q.fill();
      }
    }
  });
  const iconM = new THREE.MeshStandardMaterial({ map: iconTex, roughness: 0.6 });
  const boxes = {} as Record<BoxKey, { body: THREE.Group; lid: THREE.Group; lamp: THREE.Mesh; open: number; openTo: number; lampT: number; hit: THREE.Mesh }>;
  for (const key of ['find', 'make'] as BoxKey[]) {
    const x = BOX_X[key];
    const body = new THREE.Group();
    body.position.set(x, 0, 0);
    const wall = M.wood;
    body.add(box(M.woodDark, [BW, 0.03, BD], [0, 0.015, 0]));
    body.add(box(wall, [BW, BH, 0.03], [0, BH / 2, -BD / 2 + 0.015]), box(wall, [BW, BH, 0.03], [0, BH / 2, BD / 2 - 0.015]));
    body.add(box(wall, [0.03, BH, BD], [-BW / 2 + 0.015, BH / 2, 0]), box(wall, [0.03, BH, BD], [BW / 2 - 0.015, BH / 2, 0]));
    // 앞 그림 판(돋보기 / 톱니바퀴)
    const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), iconM);
    const uv = icon.geometry.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + (key === 'find' ? 0 : 1)) / 2);
    icon.position.set(-0.1, BH / 2, BD / 2 + 0.002);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.offLamp);
    lamp.position.set(0.16, BH / 2, BD / 2 + 0.01);
    body.add(icon, lamp);
    const lid = new THREE.Group();
    lid.position.set(0, BH, -BD / 2);
    lid.add(box(M.woodLight, [BW + 0.02, 0.025, BD + 0.02], [0, 0.012, BD / 2]));
    body.add(lid);
    // 누를 자리(보이지 않는 상자)
    const hit = new THREE.Mesh(new THREE.BoxGeometry(BW, BH + 0.2, BD), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, BH / 2 + 0.1, 0);
    hit.userData.box = key;
    body.add(hit);
    g.add(body);
    boxes[key] = { body, lid, lamp, open: 0, openTo: 0, lampT: 0, hit };
    rigid([body], [lid, lamp, icon, hit]);
    small.add(key === 'find' ? FIND.tags.findBox : FIND.tags.makeBox, [x, 0.98, 0.1], { color });
  }

  // ── 카드 받침 + 카드 여섯 장(한 텍스처, 카드마다 메시) ──
  const rack = new THREE.Group();
  rack.add(box(M.woodDark, [1.66, 0.03, 0.2], [0, 0.015, 0.54]));
  rack.add(box(M.wood, [1.66, 0.05, 0.03], [0, 0.05, 0.64]));
  rack.add(box(M.wood, [1.66, 0.12, 0.02], [0, 0.08, 0.46]));
  g.add(rack);
  rigid([rack]);
  const cardTex = canvasTex(1024, 512, (q) => {
    T.cards.forEach((cd, i) => {
      const x = (i % 3) * 341;
      const y = Math.floor(i / 3) * 256;
      drawCard(q, x, y, 341, 256, '', A_COLOR);
      q.fillStyle = '#1e1812';
      q.textAlign = 'center';
      q.textBaseline = 'top';
      q.font = `900 64px ${FONT}`;
      q.fillText(cd.no, x + 170, y + 30);
      let fs = 64;
      q.font = `900 ${fs}px ${FONT}`;
      while (fs > 36 && q.measureText(cd.short).width > 316 * 2) q.font = `900 ${--fs}px ${FONT}`;
      wrapFill(q, cd.short, x + 170, y + 104, 316, fs * 1.1, true, 2);
    });
  });
  const cardM = new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.75, side: THREE.DoubleSide });
  const cards = T.cards.map((_, i) => {
    const geo = new THREE.PlaneGeometry(0.24, 0.18);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const cx = i % 3;
    const cy = Math.floor(i / 3);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / 3 * (1023 / 1024), 1 - (cy + 1 - uv.getY(k)) / 2);
    const m = new THREE.Mesh(geo, cardM);
    m.position.copy(cardHome(i));
    m.rotation.x = -0.45;
    m.userData.card = i;
    g.add(m);
    return m;
  });
  small.add(FIND.tags.stand, [1.08, 0.06, 0.6], { color });
  small.add(FIND.tags.cards, [-1.08, 0.06, 0.6], { color });

  // ── 접시와 푸른곰팡이(그림) — 눌러 돌려 봄 ──
  const dish = new THREE.Group();
  dish.position.set(0, 0, -0.38);
  dish.add(cyl(M.woodDark, 0.05, 0.12, [0, 0.06, 0], 'y', 10));
  dish.add(cyl(M.glass, 0.13, 0.02, [0, 0.13, 0], 'y', 24));
  const moldTex = canvasTex(256, 256, (q) => {
    q.fillStyle = '#efe6c8';
    q.beginPath();
    q.arc(128, 128, 124, 0, Math.PI * 2);
    q.fill();
    for (const [x, y, r] of [
      [100, 110, 40],
      [160, 150, 28],
      [120, 175, 18],
      [170, 90, 14]
    ] as const) {
      q.fillStyle = '#6f9a4a';
      q.beginPath();
      q.arc(x, y, r, 0, Math.PI * 2);
      q.fill();
      q.fillStyle = 'rgba(255,255,255,.45)';
      q.beginPath();
      q.arc(x, y, r * 0.45, 0, Math.PI * 2);
      q.fill();
    }
    // 곰팡이 둘레의 맑은 자리(세균이 자라지 않은 곳 — 그림)
    q.strokeStyle = 'rgba(255,255,255,.7)';
    q.lineWidth = 6;
    q.beginPath();
    q.arc(100, 110, 58, 0, Math.PI * 2);
    q.stroke();
  });
  const moldDisc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 28), new THREE.MeshStandardMaterial({ map: moldTex, roughness: 0.85 }));
  moldDisc.rotation.x = -Math.PI / 2;
  moldDisc.position.y = 0.142;
  dish.add(moldDisc);
  g.add(dish);
  small.add(FIND.tags.dish, [0, 0.36, -0.38], { color });

  // ── 뜻 판(상자 위, 쉬움이면 늘 보임) ──
  const defBoard = (text: string, col: string): Board =>
    new Board(512, 112, 0.62, 0.136, (q, w, h) => {
      q.fillStyle = 'rgba(30,24,18,0.88)';
      q.fillRect(0, 0, w, h);
      q.fillStyle = col;
      q.fillRect(0, 0, 10, h);
      q.fillStyle = '#fbf3e4';
      q.font = `800 30px ${FONT}`;
      q.textAlign = 'left';
      q.textBaseline = 'top';
      wrapFill(q, text, 24, 14, w - 40, 40, false, 2);
    });
  const defs = [defBoard(T.defFind, '#e2a52c'), defBoard(T.defMake, '#e07b39')];
  defs[0]!.mesh.position.set(BOX_X.find, 1.14, 0.1);
  defs[1]!.mesh.position.set(BOX_X.make, 1.14, 0.1);
  for (const d of defs) g.add(d.mesh);
  small.flush(g, 'iv:find:tags');

  const marker = new Marker(0.08);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let defOn = false;
  let sel = -1;
  let demo = false;
  const placed: (BoxKey | null)[] = T.cards.map(() => null);
  const fly: { i: number; t: number; from: THREE.Vector3; to: BoxKey } [] = [];
  let shake = { i: -1, t: 0 };
  let dishSpin = 0;
  let ui: { res: ResLine; list: HTMLElement; count: HTMLElement; defBtn: HTMLButtonElement; boxBtns: HTMLButtonElement[]; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;
  let fast = 1;

  const showDefs = (): void => {
    const on = easy || defOn;
    for (const d of defs) d.mesh.visible = on;
    if (ui) {
      ui.defBtn.style.display = easy ? 'none' : '';
      ui.defBtn.textContent = defOn ? UI.hideDef : UI.showDef;
    }
  };
  const paint = (): void => {
    if (!ui) return;
    ui.list.replaceChildren();
    T.cards.forEach((cd, i) => {
      const b = el('button', placed[i] ? 'done' : i === sel ? 'sel' : '');
      b.type = 'button';
      b.append(`${cd.no} ${cd.text}`);
      if (placed[i]) b.append(el('small', '', `${placed[i] === 'find' ? T.boxFind : T.boxMake} · ${cd.why}`));
      b.addEventListener('click', () => pick(i));
      ui!.list.appendChild(b);
    });
    const left = placed.filter((p) => !p).length;
    ui.count.textContent = fill(T.left, { 수: left });
    for (const b of ui.boxBtns) b.disabled = sel < 0;
  };
  const pick = (i: number): void => {
    if (placed[i]) return;
    sel = sel === i ? -1 : i;
    marker.hide();
    if (sel >= 0) ui?.res.set('info', fill(T.pickNow, { 카드: T.cards[i]!.short }));
    paint();
  };
  const place = (i: number, key: BoxKey): void => {
    const cd = T.cards[i];
    if (!cd || placed[i]) return;
    const b = boxes[key];
    if (cd.ans === key) {
      placed[i] = key;
      sel = -1;
      marker.hide();
      b.openTo = 1;
      b.lamp.material = M.okLamp;
      b.lampT = 1.8;
      fly.push({ i, t: 0, from: cards[i]!.position.clone(), to: key });
      const done = placed.every((p) => p);
      if (done) ui?.res.set('ok', T.ok);
      else ui?.res.set('info', cd.why);
    } else {
      // 뚜껑이 닫힌 채 빨간 불, 카드가 받침에서 흔들림
      b.openTo = 0;
      b.lamp.material = M.badLamp;
      b.lampT = 2.2;
      shake = { i, t: 0.6 };
      marker.at(g, [BOX_X[key], BH + 0.05, BD / 2 + 0.02]);
      const m = cd.ans === 'find' ? (cd.id === 'mold' ? T.wrongChance : T.wrongToMake) : T.wrongToFind;
      ui?.res.set('bad', m.what, m.why);
      sel = i;
    }
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    sel = -1;
    placed.fill(null);
    fly.length = 0;
    marker.hide();
    for (const k of ['find', 'make'] as BoxKey[]) {
      boxes[k].openTo = 0;
      boxes[k].lamp.material = M.offLamp;
      boxes[k].lampT = 0;
    }
    cards.forEach((m, i) => {
      m.visible = true;
      m.position.copy(cardHome(i));
      m.rotation.set(-0.45, 0, 0);
    });
    ui?.res.set('', '');
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(0.6, () => pick(0));
    tl.add(1.0, () => place(0, 'find'));
    tl.add(1.6, () => pick(1));
    tl.add(1.0, () => place(1, 'make'));
    tl.add(1.4, () => {
      demo = false;
      ui?.res.set('info', T.demo);
    });
  };
  const level = (i: number): void => {
    easy = i === 0;
    defOn = false;
    ui?.level.set(i);
    showDefs();
  };

  const hook: FindHook = {
    state: () => ({ easy, defOn, defsVisible: defs[0]!.mesh.visible, sel, placed: [...placed], demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', lamp: { find: (boxes.find.lamp.material as THREE.Material).name, make: (boxes.make.lamp.material as THREE.Material).name }, open: { find: +boxes.find.open.toFixed(2), make: +boxes.make.open.toFixed(2) }, marker: marker.mesh.visible }),
    pick,
    place,
    level,
    demo: runDemo,
    reset,
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    }
  };

  const exp = new Exp({
    title: FIND.title,
    line: FIND.line,
    desc: FIND.desc,
    view: frontView(f, 2.7, 1.55, 0.45),
    orbit: [1.2, 5],
    build: (x: ExperienceCtx, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => level(e ? 0 : 1));
      const defBtn = btn(p.body, UI.showDef, () => {
        defOn = !defOn;
        showDefs();
      });
      const res = resultLine(p.body);
      p.text(T.pick, 'mk-exp-note');
      const count = el('div', 'iv-count');
      p.body.appendChild(count);
      const list = el('div', 'iv-cards');
      p.body.appendChild(list);
      const boxBtns = row(p.body, [
        [T.boxFind, () => sel >= 0 && place(sel, 'find')],
        [T.boxMake, () => sel >= 0 && place(sel, 'make')]
      ]);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset],
        [T.dish, () => (dishSpin = 2.2)]
      ]);
      ui = { res, list, count, defBtn, boxBtns, level: lv };
      easy = true;
      defOn = false;
      reset();
      showDefs();
      stopPick = pickOn(c, [...cards, boxes.find.hit, boxes.make.hit, dish], (hit) => {
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.card === undefined && !o.userData.box && o !== dish) o = o.parent;
        if (!o) return;
        if (o === dish) dishSpin = 2.2;
        else if (o.userData.card !== undefined) pick(o.userData.card as number);
        else if (o.userData.box && sel >= 0) place(sel, o.userData.box as BoxKey);
      });
      setHook('__ideaFind', hook);
      void x;
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[s.id]);
    },
    update: (dt0, t) => {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
    },
    exit: () => {
      tl.cancel();
      demo = false;
      stopPick?.();
      stopPick = null;
      ui = null;
      marker.hide();
      setHook('__ideaFind', null);
      for (const d of defs) d.mesh.visible = true;
    }
  });

  c.kit.station({ id: s.id, title: FIND.title, pos: [s.pos[0] + f.fx * 0.9, s.pos[1] + f.fz * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: FIND.desc });

  const tmp = new THREE.Vector3();
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      for (const k of ['find', 'make'] as BoxKey[]) {
        const b = boxes[k];
        b.open = ease(b.open, b.openTo, dt, 7);
        b.lid.rotation.x = -b.open * 1.75;
        if (b.lampT > 0) {
          b.lampT -= dt;
          if (b.lampT <= 0) {
            b.lamp.material = M.offLamp;
            b.openTo = 0;
          }
        }
      }
      for (let k = fly.length - 1; k >= 0; k--) {
        const fl = fly[k]!;
        fl.t += dt / 0.9;
        const m = cards[fl.i]!;
        const u = Math.min(1, fl.t);
        const to = tmp.set(BOX_X[fl.to], 0.18, 0);
        m.position.lerpVectors(fl.from, to, u);
        m.position.y += Math.sin(u * Math.PI) * 0.45;
        m.rotation.x = -0.45 - u * 1.1;
        if (u >= 1) {
          m.visible = false;
          fly.splice(k, 1);
        }
      }
      if (shake.t > 0) {
        shake.t -= dt;
        const m = cards[shake.i];
        if (m) m.position.x = cardHome(shake.i).x + Math.sin(shake.t * 40) * 0.012 * Math.max(0, shake.t / 0.6);
      }
      if (dishSpin > 0) {
        dishSpin -= dt;
        dish.rotation.y += dt * 2.4;
      }
      void t;
    },
    dispose() {
      exp.exit();
      setHook('__ideaFind', null);
    }
  };
}
