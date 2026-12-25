// story-life 「우리 생활 속 발명과 생각해 보기」(작업자 d/) — 받침 위 왼쪽: 세벌식 한글 타자기 모형(첫소리·가운뎃소리·끝소리 키 묶음 셋 + 종이),
// 오른쪽: 뚜껑이 열린 김치냉장고(김치 통·온도 눈금과 알맞은 띠), 가운데 뒤: 생각해 보기 메모판(저장한 생각이 쪽지로 붙음).
// 체험 셋(창 위쪽 단추로 고름): ① 한글 타자기 — 첫소리 → 가운뎃소리 → 끝소리를 차례로 눌러 「한」 만들기. 끝소리 없이 종이를 꺼내면 받침 없는 글자(N1-159).
//   ② 김치냉장고 — 온도 눈금을 알맞은 띠 안으로 맞추기(N1-163). 띠 밖이면 알맞지 않다고 알려 줌. ③ 생각해 보기 — 불편을 한 줄 적어 저장(이 기기에만 남음, 정답 없음).
// 자판 배열·눈금·띠 위치는 체험용 모양이다. 글은 data.ts 의 LIFE. 검증 훅 window.__srLife.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Board, Marker, Timeline, el, btn, resultLine, infoInto, setHook, rigid, pickOn, focusFit, ease, lerp, D_COLOR } from '../common';
import { LIFE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { sixCard } from '../../../../shared/sixCard';
import { FONT } from '../../../../../musk/kit/text';
import { stand, box, cyl } from '../c/kit';

const TW = LIFE.cells.typewriter;
const KC = LIFE.cells.kimchi;
const ACT = LIFE.act;
const MINE_KEY = 'tm:inv:story:mine';
/** 타자기 자리 · 키 묶음 x(타자기 가운데 기준) */
const TX = -0.7;
const BANK_DX = [-0.28, 0, 0.28];
/** 김치냉장고 자리 */
const FX = 0.75;
const FH = 0.42;
const DIAL: [number, number] = [FX - 0.33, 0.26];
const BAND: [number, number] = [38, 62];
const GLYPH = ['ㅎ', 'ㅏ', 'ㄴ'];
const SHOWN = ['', 'ㅎ', '하', '한'];
const MAXNOTE = 6;

function readMine(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stand(c, s, tags, M.glowD, D_COLOR);
  const g = st.g;
  const lampOn = c.P.get('sr:lampOn', () => new THREE.MeshStandardMaterial({ color: 0x38c070, emissive: 0x38c070, emissiveIntensity: 1.6, roughness: 0.4 }));
  const lampOff = c.P.get('sr:lampOff', () => new THREE.MeshStandardMaterial({ color: 0x5a2a24, roughness: 0.6 }));
  const kimchiM = c.P.get('sr:kimchi', () => new THREE.MeshStandardMaterial({ color: 0xb83a2a, metalness: 0, roughness: 0.75 }));
  const bankM = [M.red, M.blue, M.green];

  // ── 정적: 타자기 몸·키 묶음 판·키 꾸밈·종이 시렁 / 냉장고 몸·뚜껑·김치 통 / 메모판 기둥 ──
  const fixed = new THREE.Group();
  g.add(fixed);
  fixed.add(box(M.iron, [0.96, 0.1, 0.5], [TX, 0.05, 0.02]));
  fixed.add(box(M.dark, [0.96, 0.03, 0.14], [TX, 0.115, -0.2]));
  fixed.add(cyl(M.steel, 0.02, 0.96, [TX, 0.2, -0.22], 'x', 10));
  for (let b = 0; b < 3; b++) {
    const bx = TX + BANK_DX[b]!;
    fixed.add(box(M.dark, [0.25, 0.012, 0.3], [bx, 0.106, 0.1]));
    // 누르지 않는 키(꾸밈)
    for (const [kx, kz] of [
      [-0.07, -0.02],
      [0.07, -0.02],
      [-0.07, 0.07],
      [0.07, 0.07],
      [0, -0.09]
    ] as const) {
      fixed.add(box(bankM[b]!, [0.05, 0.02, 0.05], [bx + kx, 0.125, 0.1 + kz]));
    }
  }
  // 냉장고(위가 열린 통 + 뒤로 젖힌 뚜껑)
  fixed.add(box(M.white, [0.9, FH, 0.55], [FX, FH / 2, 0]));
  fixed.add(box(M.dark, [0.8, 0.02, 0.45], [FX, FH + 0.001, 0]));
  const lidG = new THREE.Group();
  lidG.position.set(FX, FH, -0.275);
  lidG.rotation.x = -1.9;
  lidG.add(box(M.white, [0.9, 0.04, 0.55], [0, 0.02, 0.275]));
  fixed.add(lidG);
  fixed.add(box(kimchiM, [0.66, 0.2, 0.4], [FX, FH + 0.07, 0]));
  fixed.add(box(M.white, [0.7, 0.03, 0.44], [FX, FH + 0.18, 0]));
  fixed.add(box(M.dark, [0.74, 0.012, 0.5], [FX, 0.006, 0]));
  // 메모판 기둥
  fixed.add(cyl(M.woodDark, 0.015, 0.4, [0, 0.2, -0.42], 'y', 8));
  fixed.add(box(M.woodDark, [0.2, 0.02, 0.14], [0, 0.01, -0.42]));
  rigid([fixed]);

  // ── 누르는 키 셋(움직임) + 키 위 글자 ──
  const caps: THREE.Mesh[] = [];
  const capY = 0.145;
  for (let b = 0; b < 3; b++) {
    const cap = box(bankM[b]!, [0.11, 0.045, 0.11], [TX + BANK_DX[b]!, capY, 0.2]);
    const gl = new Board(96, 96, 0.085, 0.085, (gg, w, h) => {
      gg.fillStyle = '#f6f2e8';
      gg.fillRect(0, 0, w, h);
      gg.fillStyle = '#25201a';
      gg.font = `900 70px ${FONT}`;
      gg.textAlign = 'center';
      gg.textBaseline = 'middle';
      gg.fillText(GLYPH[b]!, w / 2, h / 2 + 4);
    });
    gl.mesh.rotation.x = -Math.PI / 2;
    gl.mesh.position.y = 0.0235;
    cap.add(gl.mesh);
    cap.userData.bank = b;
    g.add(cap);
    caps.push(cap);
  }
  // 종이(뒤로 기대 선 판): 친 글자가 보임
  let shown = 0;
  let paperUp = 0;
  const paper = new Board(256, 192, 0.4, 0.3, (gg, w, h) => {
    gg.fillStyle = '#f3ead6';
    gg.fillRect(0, 0, w, h);
    gg.strokeStyle = 'rgba(80,60,30,.25)';
    gg.lineWidth = 2;
    for (let y = 40; y < h; y += 28) {
      gg.beginPath();
      gg.moveTo(14, y);
      gg.lineTo(w - 14, y);
      gg.stroke();
    }
    const t = SHOWN[shown]!;
    if (t) {
      gg.fillStyle = '#2a2318';
      gg.font = `900 120px ${FONT}`;
      gg.textAlign = 'center';
      gg.textBaseline = 'middle';
      gg.fillText(t, w / 2, h / 2 + 6);
    }
  });
  paper.mesh.rotation.x = -0.3;
  g.add(paper.mesh);

  // ── 냉장고 앞면: 온도 눈금판(알맞은 띠가 초록) · 손잡이 · 표시등 ──
  const dialPlate = new Board(256, 256, 0.26, 0.26, (gg, w, h) => {
    // 판 바탕은 냉장고 흰색, 그 위 둥근 눈금판
    gg.fillStyle = '#f1ede6';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#dcd5c8';
    gg.beginPath();
    gg.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    gg.fill();
    const ang = (v: number): number => ((lerp(-225, 45, v / 100) * Math.PI) / 180);
    // 알맞은 띠
    gg.strokeStyle = '#2f9a56';
    gg.lineWidth = 22;
    gg.beginPath();
    gg.arc(w / 2, h / 2, w / 2 - 38, ang(BAND[0]), ang(BAND[1]));
    gg.stroke();
    gg.strokeStyle = '#2a2318';
    gg.lineWidth = 4;
    for (let v = 0; v <= 100; v += 10) {
      const a = ang(v);
      gg.beginPath();
      gg.moveTo(w / 2 + Math.cos(a) * (w / 2 - 20), h / 2 + Math.sin(a) * (w / 2 - 20));
      gg.lineTo(w / 2 + Math.cos(a) * (w / 2 - 52), h / 2 + Math.sin(a) * (w / 2 - 52));
      gg.stroke();
    }
  });
  dialPlate.mesh.position.set(DIAL[0], DIAL[1], 0.2765);
  g.add(dialPlate.mesh);
  const knob = new THREE.Group();
  knob.position.set(DIAL[0], DIAL[1], 0.285);
  knob.add(cyl(M.iron, 0.045, 0.03, [0, 0, 0.012], 'z', 16));
  knob.add(box(M.red, [0.012, 0.05, 0.012], [0, 0.034, 0.03]));
  rigid([knob]);
  g.add(knob);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), lampOff);
  lamp.position.set(FX + 0.34, 0.12, 0.28);
  g.add(lamp);

  // ── 메모판(저장한 생각이 노란 쪽지로 붙음) ──
  const memo = new Board(256, 192, 0.5, 0.36, (gg, w, h) => {
    gg.fillStyle = '#c49a64';
    gg.fillRect(0, 0, w, h);
    gg.strokeStyle = '#4e3019';
    gg.lineWidth = 10;
    gg.strokeRect(5, 5, w - 10, h - 10);
  });
  memo.mesh.position.set(0, 0.5, -0.4);
  memo.mesh.rotation.x = -0.18;
  g.add(memo.mesh);
  const noteMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.004), M.note, MAXNOTE);
  noteMesh.count = 0;
  noteMesh.frustumCulled = false; // 처음 쪽지 수가 0 이라 둘레 구가 비어 잘려 나가지 않게
  g.add(noteMesh);
  const noteM4 = new THREE.Matrix4();
  const noteQ = new THREE.Quaternion();
  const showNotes = (n: number): void => {
    const k = Math.min(MAXNOTE, n);
    for (let i = 0; i < k; i++) {
      const col = i % 3;
      const rowI = Math.floor(i / 3);
      noteQ.setFromEuler(new THREE.Euler(-0.18, 0, (i % 2 ? 1 : -1) * 0.1));
      noteM4.compose(new THREE.Vector3(-0.15 + col * 0.15, 0.56 - rowI * 0.12, -0.388 + rowI * 0.0), noteQ, new THREE.Vector3(1, 1, 1));
      noteMesh.setMatrixAt(i, noteM4);
    }
    noteMesh.count = k;
    noteMesh.instanceMatrix.needsUpdate = true;
  };
  showNotes(readMine().length);

  // ── 이름표 ──
  st.tag(LIFE.title, [0, 1.12, -0.1]);
  st.tag(TW.labels.first, [TX + BANK_DX[0]!, 0.075, 0.48]);
  st.tag(TW.labels.mid, [TX + BANK_DX[1]!, 0.075, 0.76]);
  st.tag(TW.labels.last, [TX + BANK_DX[2]!, 0.075, 0.48]);
  st.tag(TW.labels.paper, [TX, 0.6, -0.26]);
  st.tag(KC.labels.box, [FX + 0.02, 0.74, 0.0]);
  st.tag(KC.labels.dial, [DIAL[0] - 0.04, 0.1, 0.36]);
  // 초록 띠(눈금판 위쪽) 바로 오른쪽
  st.tag(KC.labels.band, [DIAL[0] + 0.45, 0.33, 0.3]);
  st.tag(LIFE.think.title, [0, 0.82, -0.4]);

  const marker = new Marker(0.09);
  const tl = new Timeline();
  const demoTl = new Timeline();
  // ── 상태 ──
  let fast = 1;
  let tab = 0;
  let demo = false;
  const typed = [false, false, false];
  let twDone = false;
  let dial = 12;
  let dialV = 12;
  const keyY = [0, 0, 0];
  let paperY = 0.26;
  let offPick: (() => void) | null = null;
  let ui: {
    r1: ResultLine;
    r2: ResultLine;
    keyBtns: HTMLButtonElement[];
    finishBtn: HTMLButtonElement;
    slider: { set(v: number): void };
    list: HTMLElement;
    secs: HTMLElement[];
    tabs: { set(i: number): void };
    x: ExperienceCtx;
  } | null = null;
  const say1 = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.r1.set(k, t);
  const say2 = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.r2.set(k, t);
  const inBand = (v: number): boolean => v >= BAND[0] && v <= BAND[1];

  const redrawPaper = (): void => {
    shown = typed[2] ? 3 : typed[1] ? 2 : typed[0] ? 1 : 0;
    paper.redraw();
  };
  const twReset = (): void => {
    typed.fill(false);
    twDone = false;
    paperUp = 0;
    marker.hide();
    redrawPaper();
  };
  const paintTw = (): void => {
    if (!ui) return;
    const next = twDone ? -1 : !typed[0] ? 0 : !typed[1] ? 1 : !typed[2] ? 2 : 3;
    ui.keyBtns.forEach((b, i) => {
      b.disabled = demo || twDone || typed[i]! || (i > 0 && !typed[i - 1]);
      b.classList.toggle('sr-blink', !demo && next === i);
      b.classList.toggle('sr-done', !!typed[i]);
    });
    ui.finishBtn.disabled = demo || twDone || !typed[1];
    ui.finishBtn.classList.toggle('sr-blink', !demo && next === 3);
  };
  const press = (i: number): void => {
    if (twDone || typed[i] || (i > 0 && !typed[i - 1])) return;
    typed[i] = true;
    keyY[i] = 1;
    marker.hide();
    redrawPaper();
    say1('info', TW.exp.how);
    paintTw();
  };
  const finish = (): void => {
    if (twDone || !typed[1]) return;
    if (!typed[2]) {
      marker.at(g, [TX + BANK_DX[2]!, 0.2, 0.2]);
      say1('bad', TW.exp.fail);
      return;
    }
    twDone = true;
    paperUp = 1;
    demo = false;
    say1('ok', TW.exp.ok);
    paintTw();
  };
  const twFull = (): void => {
    twReset();
    say1('info', TW.exp.how);
    paintTw();
  };

  const setDial = (v: number): void => {
    dial = Math.max(0, Math.min(100, v));
    const ok = inBand(dial);
    lamp.material = ok ? lampOn : lampOff;
    if (ok) say2('ok', KC.exp.ok);
    else say2('bad', KC.exp.fail);
  };
  const kimchiReset = (): void => {
    dial = 12;
    ui?.slider.set(12);
    lamp.material = lampOff;
    say2('info', KC.exp.how);
  };

  const mineList = (): void => {
    if (!ui) return;
    ui.list.textContent = '';
    const l = readMine();
    if (l.length) {
      ui.list.appendChild(el('p', 'sr-sec', LIFE.think.saved));
      for (const t of l) ui.list.appendChild(el('p', 'mk-exp-note', t));
    }
  };
  const save = (text: string): boolean => {
    const t = text.trim().slice(0, 60);
    if (!t) return false;
    const l = readMine();
    l.unshift(t);
    try {
      localStorage.setItem(MINE_KEY, JSON.stringify(l.slice(0, 8)));
    } catch {
      /* 저장할 수 없으면 이번만 보여 준다 */
    }
    showNotes(Math.min(l.length, MAXNOTE));
    mineList();
    return true;
  };

  const views = [st.view(2.2, 1.2, 0.15, TX + 0.25), st.view(2.3, 1.15, 0.42, FX - 0.3), st.view(2.1, 1.1, 0.4, 0.1)];
  const overview = st.view(2.5, 1.3, 0.25, 0);
  const goTab = (i: number): void => {
    tab = i;
    ui?.secs.forEach((e, k) => (e.style.display = k === i ? '' : 'none'));
    ui?.tabs.set(i);
    if (ui) focusFit(ui.x, views[i]!);
  };
  const startDemo = (): void => {
    goTab(tab === 1 ? 1 : 0);
    if (tab === 1) {
      kimchiReset();
      demoTl.cancel();
      demoTl.add(0.6, () => {
        ui?.slider.set(50);
        setDial(50);
      });
      return;
    }
    demo = true;
    tl.cancel();
    demoTl.cancel();
    twReset();
    say1('info', TW.exp.how);
    paintTw();
    demoTl.add(0.5, () => press(0));
    demoTl.add(0.9, () => press(1));
    demoTl.add(0.9, () => press(2));
    demoTl.add(1.0, () => finish());
  };

  const exp = new Exp({
    title: LIFE.title,
    line: LIFE.line,
    desc: LIFE.desc,
    view: overview,
    orbit: [0.8, 4.5],
    build: (x: ExperienceCtx, p) => {
      const tabs = p.choices([TW.title, KC.title, LIFE.think.title], (i) => goTab(i));
      // ① 한글 타자기
      const s1 = el('div');
      const r1 = resultLine(s1);
      const kb = el('div', 'sr-col');
      const keyBtns = [TW.labels.first, TW.labels.mid, TW.labels.last].map((t, i) => btn(kb, t, () => !demo && press(i)));
      const finishBtn = btn(kb, ACT.finish, () => !demo && finish());
      s1.appendChild(kb);
      s1.appendChild(el('p', 'mk-exp-note', TW.layoutNote));
      // 첫 칸 「왜」는 기록이 없어 답이 있는 「누가·언제」부터 보인다
      sixCard(s1, TW.six, { mode: 'tabs', color: D_COLOR, start: 'who' });
      // ② 김치냉장고
      const s2 = el('div');
      const r2 = resultLine(s2);
      const slider = p.slider({
        label: KC.labels.dial,
        min: 0,
        max: 100,
        step: 1,
        value: 12,
        format: () => '',
        onInput: (v) => !demo && setDial(v)
      });
      s2.appendChild(slider.el);
      sixCard(s2, KC.six, { mode: 'tabs', color: D_COLOR, start: 'who' });
      // ③ 생각해 보기
      const s3 = el('div');
      s3.appendChild(el('p', 'mk-exp-note', LIFE.think.body));
      const ta = el('textarea');
      ta.rows = 3;
      ta.maxLength = 60;
      ta.style.cssText = 'width:100%;box-sizing:border-box;border-radius:10px;padding:8px;font:inherit;margin:4px 0';
      ta.setAttribute('aria-label', LIFE.think.title);
      s3.appendChild(ta);
      const r3 = resultLine(s3);
      btn(s3, ACT.save, () => {
        const done = save(ta.value);
        if (done) ta.value = '';
        r3.set('info', done ? ACT.saved : ACT.empty);
      });
      const list = el('div');
      s3.appendChild(list);
      const rr = el('div', 'sr-row');
      btn(rr, UI.demo, startDemo);
      btn(rr, UI.reset, () => {
        demo = false;
        demoTl.cancel();
        twFull();
        kimchiReset();
      });
      p.body.append(s1, s2, s3, rr);
      ui = { r1, r2, keyBtns, finishBtn, slider, list, secs: [s1, s2, s3], tabs, x };
      offPick = pickOn(c, caps, (hit) => {
        // 키 위 글자 판을 눌러도 그 키로 친다
        const cap = caps.includes(hit.object as THREE.Mesh) ? hit.object : hit.object.parent;
        if (tab === 0 && !demo && cap) press(cap.userData.bank as number);
      });
      twFull();
      kimchiReset();
      mineList();
      goTab(0);
      setHook('__srLife', hook);
    },
    after: (_x, p) => infoInto(p, { ...STATIONS[LIFE.id], six: undefined }, D_COLOR),
    exit: () => {
      offPick?.();
      offPick = null;
      demo = false;
      tl.cancel();
      demoTl.cancel();
      twReset();
      dial = 12;
      lamp.material = lampOff;
      ui = null;
      setHook('__srLife', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    tab: (i: number) => goTab(i),
    key: (i: number) => press(i),
    finish: () => finish(),
    dial: (v: number) => {
      ui?.slider.set(v);
      setDial(v);
    },
    save: (t: string) => save(t),
    demo: () => startDemo(),
    state: () => ({ id: LIFE.id, tab, demo, typed: [...typed], twDone, dial, shown: SHOWN[shown], notes: noteMesh.count, marker: marker.mesh.visible, kind: (tab === 0 ? ui?.r1 : ui?.r2)?.kind() ?? '', text: (tab === 0 ? ui?.r1 : ui?.r2)?.el.textContent ?? '' })
  };
  c.kit.station({ id: LIFE.id, title: LIFE.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.5, experience: exp, desc: LIFE.desc });
  twReset();

  const capBase = caps.map((m) => m.position.y);
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      demoTl.update(dt);
      marker.update(t);
      // 키가 눌렸다 올라옴
      for (let i = 0; i < 3; i++) {
        keyY[i] = Math.max(0, keyY[i]! - dt * 4);
        caps[i]!.position.y = capBase[i]! - Math.sin(Math.min(1, keyY[i]!) * Math.PI) * 0.02;
      }
      // 종이: 꺼내면 위로
      const py = 0.26 + paperUp * 0.06;
      paperY = ease(paperY, py, dt, 5);
      paper.mesh.position.set(TX, paperY, -0.27);
      // 손잡이: 값에 따라 돎(−225° ~ 45°)
      dialV = ease(dialV, dial, dt, 8);
      knob.rotation.z = -((lerp(-225, 45, dialV / 100) + 90) * Math.PI) / 180;
    },
    dispose() {
      offPick?.();
      setHook('__srLife', null);
    }
  };
}
