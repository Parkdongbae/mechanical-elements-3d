// steam-watt-why 「와트와 식는 실린더」 — 둥근 받침 위 「뜨거운 실린더와 분리 응축기」 상징 모형(단순하게 그린 모형, 크기 근거 없음).
// 실린더(온도에 따라 붉은빛 ↔ 푸른빛) 곁에 찬물 통 속 응축기, 둘을 잇는 관. 값 표 T1-075 ~ T1-083.
// 체험 둘(창 위 고르기):
//   「응축기를 밖으로」: 식히는 곳(실린더 안 / 따로 된 통)을 고르고 「한 번 움직임」 → 든 연료·실린더 온도 막대.
//     실린더 안 → failCool(T1-075). 따로 된 통 → 쉬움: 성공 + 「3분의 1쯤」 카드(T1-083), 보통: 까닭 고르기.
//   「누가 무엇을 했을까」: 이름 카드 → 한 일 카드 짝 맞추기(얼굴 그림 없이 글만). 틀리면 그 일이 나오는 전시대 이름.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, plinthFor, rod, ease, rng, A_COLOR, GAS, COOL } from '../common';
import { WATT_WHY, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const WW = WATT_WHY;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  // 실린더(반투명 몸 + 온도 빛) + 피스톤
  const cx = -0.3;
  const cylMat = new THREE.MeshStandardMaterial({ color: 0xc0703a, emissive: 0xff5a20, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.4, transparent: true, opacity: 0.55, depthWrite: false });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 28, 1, true), cylMat);
  cyl.position.set(cx, 0.45, 0);
  g.add(cyl);
  for (const y of [0.1, 0.8]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 28), M.iron);
    cap.position.set(cx, y, 0);
    g.add(cap);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 24), M.ironDark);
  g.add(piston);
  const pRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 8), M.rail);
  g.add(pRod);
  // 실린더 안 찬물 뿜기(안에서 식힐 때만)
  const sprayMat = new THREE.MeshStandardMaterial({ color: 0x6fb6ff, emissive: COOL, emissiveIntensity: 0.6 });
  const spray: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), sprayMat);
    d.visible = false;
    spray.push(d);
    g.add(d);
  }
  // 찬물 통 속 응축기 + 잇는 관(밖에서 식힐 때만 보임)
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.4), new THREE.MeshStandardMaterial({ color: 0x5a4a35, roughness: 0.8, transparent: true, opacity: 0.5, depthWrite: false }));
  tank.position.set(0.42, 0.18, 0);
  const wtr = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.36), M.water);
  wtr.position.set(0.42, 0.32, 0);
  const cond = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 16), M.copper);
  cond.position.set(0.42, 0.17, 0);
  g.add(tank, wtr, cond);
  const link = new THREE.Group();
  link.add(rod([cx + 0.2, 0.16, 0], [0.2, 0.16, 0], 0.025, M.iron), rod([0.2, 0.16, 0], [0.34, 0.17, 0], 0.025, M.iron));
  g.add(link);
  // 보일러에서 오는 증기 관(작게)
  g.add(rod([cx - 0.2, 0.7, 0], [cx - 0.45, 0.7, 0], 0.025, M.iron), rod([cx - 0.45, 0.7, 0], [cx - 0.45, 0.02, 0], 0.025, M.iron));
  tags.add(WW.title, [x, top + 1.4, z - 0.05], { yaw: s.yaw, color: A_COLOR });
  light(c, [x, 5.6, z - 2.4], [x, top + 0.5, z], { intensity: 150, angle: 0.36, lens: 'warm', color: GAS });

  // 상태
  let place: 0 | 1 = 1; // 0 실린더 안, 1 따로 된 통
  let pPos = 0.2;
  let temp = 1;
  let fuel = 0;
  let strokeT = -1;
  let easy = true;
  let inExp = false;
  let tab = 0;
  let demoT = -1;
  let host: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let mFuel: { set(k: number, text?: string): void } | null = null;
  let mTemp: { set(k: number, text?: string): void } | null = null;
  let why: HTMLElement | null = null;
  let ask: HTMLElement | null = null;
  let placeSeg: { set(i: number): void } | null = null;
  let panelRef: import('../../../../../musk/kit/ui').ExpPanel | null = null;

  const endStroke = (): void => {
    if (place === 0) {
      res?.set('bad', WW.exp.failCool);
      if (why) why.textContent = easy ? WW.exp.whyCold : '';
      return;
    }
    if (why) why.textContent = easy ? WW.exp.whyHot : '';
    if (easy || demoT >= 0) {
      res?.set('ok', `${WW.exp.success} — ${WW.exp.card}`);
      return;
    }
    if (!ask) return;
    ask.innerHTML = '';
    ask.appendChild(el('div', 'st-sec', WW.exp.ask));
    WW.exp.askChoices.forEach((t, i) => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.style.width = '100%';
      b.addEventListener('click', () => {
        if (i === 0) res?.set('ok', `${WW.exp.success} — ${WW.exp.card}`);
        else res?.set('bad', WW.exp.askWrong);
      });
      ask!.appendChild(b);
    });
  };
  const stroke = (): void => {
    if (strokeT >= 0) return;
    strokeT = 0;
    res?.set('', '');
    if (ask) ask.innerHTML = '';
    fuel = Math.min(1, fuel + (place === 0 ? 0.3 : 0.1));
  };

  const renderCondenser = (p: import('../../../../../musk/kit/ui').ExpPanel, h: HTMLElement): void => {
    const cur = p.body;
    // ExpPanel 의 도우미는 body 에 붙이므로 잠시 host 를 body 처럼 쓴다
    (p as unknown as { body: HTMLElement }).body = h;
    levelRow(p, WW.exp.easy, WW.exp.normal, (e) => {
      easy = e;
    });
    p.text(WW.exp.how);
    placeSeg = p.choices(WW.exp.place, (i) => {
      place = i as 0 | 1;
      fuel = 0;
      temp = 1;
      res?.set('', '');
      if (why) why.textContent = '';
      if (ask) ask.innerHTML = '';
    }, place);
    const b = p.button(WW.exp.stroke, () => {
      demoT = -1;
      stroke();
    }, true);
    b.style.width = '100%';
    mFuel = p.meter(WW.exp.fuel);
    mTemp = p.meter(WW.exp.temp);
    h.appendChild(noteEl('exp'));
    why = el('div', 'st-tip');
    h.appendChild(why);
    ask = el('div');
    h.appendChild(ask);
    res = resultLine(h);
    const demo = el('button', 'mk-btn', UI.demo);
    demo.type = 'button';
    demo.addEventListener('click', () => {
      demoT = 0;
      fuel = 0;
      if (why) why.textContent = WW.exp.demoLine;
    });
    h.appendChild(demo);
    (p as unknown as { body: HTMLElement }).body = cur;
  };

  const renderMatch = (h: HTMLElement): void => {
    const M2 = WW.match;
    h.appendChild(el('p', '', M2.how));
    h.appendChild(el('p', 'mk-exp-note', easy ? M2.easy : M2.normal));
    const lv = el('div', 'mk-exp-seg');
    UI.levels.forEach((t, i) => {
      const b = el('button', i === (easy ? 0 : 1) ? 'is-on' : '', t);
      b.type = 'button';
      b.addEventListener('click', () => {
        easy = i === 0;
        rerender();
      });
      lv.appendChild(b);
    });
    h.prepend(lv);
    const grid = el('div', 'st-cards');
    const left = el('div', 'col');
    const right = el('div', 'col');
    grid.append(left, right);
    h.appendChild(grid);
    const r = resultLine(h);
    res = r;
    let sel = -1;
    let done = 0;
    const pairs = WW.match.pairs;
    const nameBtns = pairs.map((pr, i) => {
      const b = el('button', '', pr.name);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (b.classList.contains('done')) return;
        sel = i;
        nameBtns.forEach((nb, k) => nb.classList.toggle('sel', k === i));
        r.set('', '');
      });
      left.appendChild(b);
      return b;
    });
    const order = pairs.map((_, i) => i);
    // 한 일 카드는 늘 섞는다(쉬움은 첫 글자 힌트만 더함)
    const rr = rng(easy ? 5 : 11);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rr() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    for (const i of order) {
      const pr = pairs[i]!;
      const b = el('button', '', pr.did);
      b.type = 'button';
      if (easy) b.appendChild(el('i', '', pr.name.slice(0, 1)));
      b.addEventListener('click', () => {
        if (b.classList.contains('done')) return;
        if (sel < 0) {
          r.set('info', M2.pickName);
          return;
        }
        if (sel === i) {
          b.classList.add('done');
          nameBtns[i]!.classList.add('done');
          nameBtns[i]!.classList.remove('sel');
          sel = -1;
          done++;
          r.set(done === pairs.length ? 'ok' : 'info', done === pairs.length ? M2.done : M2.ok);
        } else {
          // 왜 틀렸나: 고른 이름의 사람이 실제로 한 일을 한 줄로 보여 준다
          const who = pairs[sel]!;
          const last = who.name.charCodeAt(who.name.length - 1) - 0xac00;
          const josa = last >= 0 && last < 11172 && last % 28 !== 0 ? '은' : '는';
          r.set('bad', fill(M2.wrong, { 이름: who.name, 조사: josa, 한일: who.did, 전시대: pr.station }));
        }
      });
      right.appendChild(b);
    }
  };

  const rerender = (): void => {
    if (!host || !panelRef) return;
    host.innerHTML = '';
    res = null;
    mFuel = mTemp = null;
    why = ask = null;
    if (tab === 0) renderCondenser(panelRef, host);
    else renderMatch(host);
  };

  const exp = new Exp({
    title: WW.title,
    line: WW.line,
    desc: WW.desc,
    view: { pos: [x, top + 1.15, z - 2.3], target: [x, top + 0.45, z] },
    orbit: [1.2, 4.5],
    build: (_x, p) => {
      ensureCss();
      inExp = true;
      panelRef = p;
      place = 1;
      fuel = 0;
      temp = 1;
      tab = 0;
      p.choices([WW.exp.title, WW.match.title], (i) => {
        tab = i;
        demoT = -1;
        rerender();
      });
      host = el('div');
      p.body.appendChild(host);
      rerender();
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => infoInto(p, STATIONS[WW.id], A_COLOR),
    update: (dt) => {
      if (demoT < 0) return;
      const before = demoT;
      demoT += dt;
      const at = (t: number): boolean => before < t && demoT >= t;
      if (at(0.3)) {
        place = 0;
        placeSeg?.set(0);
        stroke();
      }
      if (at(3.6)) {
        place = 1;
        placeSeg?.set(1);
        fuel = 0;
        stroke();
      }
      if (demoT > 7.5) demoT = -1;
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      host = null;
      panelRef = null;
      res = null;
      mFuel = mTemp = null;
      why = ask = null;
      placeSeg = null;
    }
  });
  c.kit.station({ id: WW.id, title: WW.title, pos: [x + Math.sin(s.yaw) * 1.35, z + Math.cos(s.yaw) * 1.35], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, experience: exp, desc: STATIONS[WW.id].desc });

  const hot = new THREE.Color(0xc0703a);
  const coldC = new THREE.Color(0x5f8fbf);
  return {
    update(dt, t) {
      let jet = false;
      if (!inExp) {
        // 걷는 동안: 따로 된 통에서 식히며 천천히 오르내림
        place = 1;
        pPos = 0.5 + 0.4 * Math.sin(t * 0.9);
        temp = 1;
      } else if (strokeT >= 0) {
        strokeT += dt;
        const u = Math.min(1, strokeT / 2.6);
        pPos = 0.2 + 0.7 * Math.sin(u * Math.PI);
        if (place === 0 && u > 0.45 && u < 0.7) {
          jet = true;
          temp = ease(temp, 0.05, dt, 5);
        } else if (place === 0 && u >= 0.7) temp = ease(temp, 0.6, dt, 1.2);
        if (u >= 1) {
          strokeT = -1;
          endStroke();
        }
      }
      piston.position.set(cx, 0.15 + 0.6 * pPos, 0);
      pRod.position.set(cx, 0.15 + 0.6 * pPos + 0.3, 0);
      cylMat.color.copy(hot).lerp(coldC, 1 - temp);
      cylMat.emissiveIntensity = 0.1 + 0.6 * temp;
      const outside = place === 1;
      tank.visible = wtr.visible = cond.visible = link.visible = outside;
      spray.forEach((d, i) => {
        d.visible = jet;
        if (!jet) return;
        const ph = (t * 2 + i / spray.length) % 1;
        const a = i * 2.3;
        d.position.set(cx + Math.cos(a) * 0.12 * ph, 0.14 + ph * 0.5 * pPos, Math.sin(a) * 0.12 * ph);
      });
      mFuel?.set(fuel, '');
      mTemp?.set(temp, temp > 0.5 ? WW.exp.hot : WW.exp.cold);
    },
    dispose() {
      exp.exit();
    }
  };
}
