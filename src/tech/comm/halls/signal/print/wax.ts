// signal-type-wax 직지의 금속 활자 만들기: 밀랍 글자 → 밀랍 줄기 → 흙 틀 → 가마 → 쇳물 → 활자 여섯 단계를 한 줄 선반에 놓은 모형.
// 체험: 여섯 단계 카드를 차례로 눌러요(틀리면 모형의 표지가 그 단계로 가지 못하고 멈춰요). 분해 보기: 흙 틀을 반으로 갈라 안의 밀랍 줄기를 봐요.
// 앞쪽에는 활자 한 개의 모양(글자가 거꾸로 새겨져, 찍으면 바로 읽혀요)을 크게 놓았다(크기는 실제와 달라요).
import * as THREE from 'three';
import { type Ctx, type TagBag, B_COLOR, Demo, OK_COLOR, addNote, addStation, canvasTex, hangPhoto, levelChoice, light, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, cyl, easelAt, loc, mergePieces, mesh, panelView, stand } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';

const S = TEXT.typeWax;
const SLOT = SLOTS['signal-type-wax']!;
const XS = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];
const BASE = 0.06;

export function buildWax(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.55, 0.65, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const waxM = c.P.get('sg:wax', () => new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.55 }));
  const clayM = c.P.get('sg:clay', () => new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.95 }));
  const brickM = c.P.get('sg:brick', () => new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: 0.9 }));
  const typeM = c.P.get('sg:typeMetal', () => new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.35, metalness: 0.85 }));
  const moltenM = c.P.get('sg:molten', () => new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: c.bright ? 1.4 : 2.2, roughness: 0.4 }));

  // 선반 바닥
  box(3.2, 0.06, 0.62, M.woodLight, 0, 0.03, -0.18, st);
  box(3.3, 0.02, 0.7, M.brass, 0, 0.065, -0.18, st);

  // ── 정적 모양(재질별로 합쳐짐): 1 종이+밀랍 막대, 4 가마, 5 도가니 틀 ──
  // 1단계: 거꾸로 쓴 글자 종이 + 밀랍 막대
  box(0.2, 0.012, 0.16, M.hanji, XS[0]!, BASE + 0.006, -0.18, st);
  box(0.07, 0.07, 0.26, waxM, XS[0]!, BASE + 0.04, -0.18, st).rotation.y = 0.3;
  // 4단계: 가마(벽돌 상자 + 불 구멍 + 굴뚝)
  box(0.3, 0.28, 0.26, brickM, XS[3]!, BASE + 0.14, -0.18, st);
  box(0.1, 0.12, 0.05, M.ink, XS[3]!, BASE + 0.1, -0.04, st);
  cyl(0.04, 0.05, 0.16, brickM, XS[3]!, BASE + 0.36, -0.2, st, 10);
  // 5단계: 쇳물 붓는 틀 + 도가니
  cyl(0.07, 0.085, 0.2, clayM, XS[4]!, BASE + 0.1, -0.18, st, 14);
  const cr = cyl(0.07, 0.05, 0.1, M.iron, XS[4]! - 0.1, BASE + 0.34, -0.18, st, 12);
  cr.rotation.z = -0.6;

  // ── 움직이는 것 ──
  const glow = mesh(new THREE.SphereGeometry(0.045, 8, 6), moltenM, XS[3]!, BASE + 0.1, -0.03, dyn); // 가마 속 불빛
  glow.scale.set(1.2, 0.8, 0.5);
  const stream = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), moltenM, XS[4]! - 0.03, BASE + 0.3, -0.18, dyn);
  stream.rotation.z = 0.0;
  stream.visible = false;
  const moltenTop = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), moltenM, XS[4]!, BASE + 0.205, -0.18, dyn);
  moltenTop.visible = false;
  // 2단계: 밀랍 줄기(줄기 + 곁가지 여섯)
  const branchGeo = mergePieces([
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), p: [0, 0.13, 0] },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ geo: new THREE.BoxGeometry(0.045, 0.045, 0.045), p: [Math.cos((i / 6) * Math.PI * 2) * 0.045, 0.06 + (i % 3) * 0.07, Math.sin((i / 6) * Math.PI * 2) * 0.045] as [number, number, number], r: [0, (i / 6) * Math.PI * 2, 0] as [number, number, number] }))
  ]);
  const branchOf = (mat: THREE.Material): THREE.Mesh => new THREE.Mesh(branchGeo, mat);
  const branchWax = branchOf(waxM);
  branchWax.position.set(XS[1]!, BASE, -0.18);
  dyn.add(branchWax);
  // 3단계: 흙 틀(반쪽 둘) + 안의 밀랍 줄기
  const halfGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.3, 16, 1, false, 0, Math.PI);
  const moldL = mesh(halfGeo, clayM, 0, 0.15, 0, dyn);
  moldL.rotation.y = Math.PI / 2; // 왼쪽 반
  const moldR = mesh(halfGeo, clayM, 0, 0.15, 0, dyn);
  moldR.rotation.y = -Math.PI / 2; // 오른쪽 반
  const moldWrap = new THREE.Group();
  moldWrap.position.set(XS[2]!, BASE, -0.18);
  dyn.add(moldWrap);
  moldWrap.add(moldL, moldR);
  const innerBranch = branchOf(waxM);
  innerBranch.scale.setScalar(0.85);
  moldWrap.add(innerBranch);
  // 6단계: 쇠 활자 줄기 + 떨어져 나온 활자 하나
  const typeBranch = branchOf(typeM);
  typeBranch.position.set(XS[5]! - 0.05, BASE, -0.18);
  dyn.add(typeBranch);
  const doneType = mesh(new THREE.BoxGeometry(0.06, 0.1, 0.06), typeM, XS[5]! + 0.1, BASE + 0.05, -0.1, dyn);
  void doneType;

  // 표지(지금 단계) + 마친 표시 여섯
  const ptrM = c.P.get('sg:ptr', () => new THREE.MeshStandardMaterial({ color: B_COLOR, emissive: B_COLOR, emissiveIntensity: 1.2, roughness: 0.4 }));
  const ptr = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), ptrM, XS[0]!, 0.62, -0.18, dyn);
  ptr.rotation.x = Math.PI;
  const offC = new THREE.Color(0x3a3028);
  const onC = new THREE.Color(OK_COLOR);
  const marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 14), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 6);
  const dummy = new THREE.Object3D();
  XS.forEach((x, i) => {
    dummy.position.set(x, 0.083, 0.12);
    dummy.updateMatrix();
    marks.setMatrixAt(i, dummy.matrix);
    marks.setColorAt(i, offC);
  });
  dyn.add(marks);

  // ── 활자 한 개의 모양(크게) ──
  const GL = '식'; // 좌우가 다른 글자라야 거울 꼴이 눈에 보인다(「소」는 좌우가 같아 거꾸로 새겨도 같아 보임)
  const typeBig = new THREE.Group();
  typeBig.position.set(-1.05, 0, 0.4);
  st.add(typeBig);
  const blockM = typeM;
  mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), blockM, 0, 0.17 + 0.0, 0, typeBig);
  const mirrorTex = canvasTex(160, 160, (g) => {
    g.fillStyle = '#7d8087';
    g.fillRect(0, 0, 160, 160);
    g.translate(160, 0);
    g.scale(-1, 1);
    g.fillStyle = '#17181a';
    g.font = '800 124px "Malgun Gothic","Noto Sans KR",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(GL, 80, 86);
  });
  const faceM = new THREE.MeshStandardMaterial({ map: mirrorTex, roughness: 0.4, metalness: 0.4 });
  const face = mesh(new THREE.PlaneGeometry(0.2, 0.2), faceM, 0, 0.342, 0, typeBig);
  face.rotation.x = -Math.PI / 2;
  const paperTex = canvasTex(160, 160, (g) => {
    g.fillStyle = '#f2e8d2';
    g.fillRect(0, 0, 160, 160);
    g.fillStyle = '#17110c';
    g.font = '800 124px "Malgun Gothic","Noto Sans KR",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(GL, 80, 86);
  });
  const paperM = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9 });
  const paperFace = mesh(new THREE.PlaneGeometry(0.2, 0.2), paperM, -0.4, 0.008, 0, typeBig);
  paperFace.rotation.x = -Math.PI / 2;
  // 화살표(활자 → 종이)
  box(0.14, 0.012, 0.03, M.brass, -0.2, 0.01, 0, typeBig);
  box(0.04, 0.012, 0.07, M.brass, -0.29, 0.01, 0, typeBig);

  const tg = (t: string, x: number, y: number, z: number): void => tags.add(t, loc(px, PH, pz, yaw, x, y, z), { yaw, color: B_COLOR });
  tg(S.tags.paper, XS[0]!, 0.2, -0.18);
  tg(S.tags.branch, XS[1]!, 0.4, -0.18);
  tg(S.tags.mold, XS[2]!, 0.44, -0.18);
  tg(S.tags.kiln, XS[3]!, 0.5, -0.18);
  tg(S.tags.metal, XS[4]!, 0.5, -0.18);
  tg(S.tags.type, XS[5]!, 0.4, -0.18);
  tg(TX.wax.typeTitle, -1.25, 0.44, 0.56);
  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.7), px, pz, yaw, 2.1, 0.15);
  light(c, [px + Math.sin(yaw) * 2.2, 3.9, pz + Math.cos(yaw) * 2.2], [px, PH + 0.5, pz], { intensity: 150, angle: 0.5, color: 0xffe2b8 });

  // 분해 보기(흙 틀을 반으로)
  const ex = new Explode(
    [
      { obj: moldL, dir: [-1, 0, 0], dist: 0.16, label: S.tags.mold, labelOffset: [-0.1, 0.22, 0] },
      { obj: moldR, dir: [1, 0, 0], dist: 0.16 },
      { obj: innerBranch, label: TX.wax.inner, labelOffset: [0, 0.34, 0] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.05 }
  );
  moldWrap.add(ex.labels);

  // ── 체험 ──
  const stt = { lv: 0 as 0 | 1, done: 0, busy: false, ptrX: XS[0]!, shake: 0, glowK: 0 };
  const demo = new Demo();
  let ui: null | { status: ReturnType<typeof statusTop>; cards: HTMLButtonElement[]; sl: { set(k: number): void } } = null;
  const order = [3, 0, 5, 2, 4, 1]; // 카드를 섞어 놓은 자리(체험용)

  const applyStage = (): void => {
    const d = stt.done;
    for (let i = 0; i < 6; i++) marks.setColorAt(i, i < d ? onC : offC);
    marks.instanceColor!.needsUpdate = true;
    glow.visible = d >= 4 && d < 6;
    stream.visible = d === 5;
    moltenTop.visible = d >= 5;
    typeBranch.visible = d >= 6;
    doneType.visible = d >= 6;
    stt.ptrX = XS[Math.min(5, d)]!;
    moldWrap.visible = true;
  };
  /** 걷는 동안(체험 밖)은 모든 단계의 물건이 다 보이게 한다 */
  const showAll = (): void => {
    for (let i = 0; i < 6; i++) marks.setColorAt(i, offC);
    marks.instanceColor!.needsUpdate = true;
    glow.visible = true;
    stream.visible = false;
    moltenTop.visible = true;
    typeBranch.visible = true;
    doneType.visible = true;
    ptr.visible = false;
  };
  const paintCards = (): void => {
    if (!ui) return;
    ui.cards.forEach((b, k) => {
      const i = order[k]!;
      const isDone = i < stt.done;
      b.classList.toggle('mk-btn-primary', isDone);
      b.disabled = false;
      const head = stt.lv === 0 ? `${TX.wax.stepNo(i)} · ` : '';
      b.textContent = isDone || stt.lv === 0 ? `${head}${S.steps[i]}` : `${TX.wax.kinds[i]}`;
      b.style.textAlign = 'left';
    });
  };
  const click = (i: number): void => {
    if (!ui || stt.busy) return;
    if (i < stt.done) return;
    if (i === stt.done) {
      stt.done++;
      applyStage();
      paintCards();
      if (stt.done === 6) ui.status.set(S.ok, 'ok');
      else ui.status.set(`${TX.wax.done(stt.done)} ${S.steps[i]}`, 'info');
      return;
    }
    stt.shake = 0.6;
    if (i === 4) ui.status.set(S.badPour, 'bad');
    else if (i === 3 && stt.done <= 2) ui.status.set(S.badDry, 'bad');
    else ui.status.set(TX.wax.wrongOrder, 'bad');
  };
  const resetAll = (): void => {
    demo.stop();
    stt.done = 0;
    stt.busy = false;
    applyStage();
    paintCards();
    ui?.status.set(TX.wax.start, 'info');
  };
  const startDemo = (): void => {
    if (!ui) return;
    resetAll();
    ui.status.set(TX.wax.start, 'info');
    demo.start([
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: 0.6 + i * 1.5, run: () => click(i) })),
      { at: 10.4, run: () => ui?.status.set(TEXT.ui.demoEnd, 'info') }
    ]);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 3.4, 1.9, -0.02, 0.15),
      viewPhone: panelView(px, PH, pz, yaw, 3.8, 2.3, 0, 0.1),
      six: S.six,
      sixStart: 'build',
      notes: ['size'],
      more: S.more,
      orbit: [1.6, 6.5],
      build(x, p) {
        const status = statusTop(p);
        status.set(TX.wax.start, 'info');
        levelChoice(p, (lv) => {
          stt.lv = lv;
          paintCards();
        }, 0);
        subHead(p, TX.wax.cardsTitle);
        const list = document.createElement('div');
        list.style.cssText = 'display:grid;gap:6px;margin:6px 0;';
        p.body.appendChild(list);
        const cards = order.map((i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.cssText = 'text-align:left;padding:8px 10px;';
          b.addEventListener('click', () => click(i));
          list.appendChild(b);
          return b;
        });
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;margin:6px 0;';
        p.body.appendChild(row);
        const mkb = (label: string, f: () => void): void => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.flex = '1 1 auto';
          b.textContent = label;
          b.addEventListener('click', f);
          row.appendChild(b);
        };
        mkb(TEXT.ui.demo, () => (demo.running ? (demo.stop(), resetAll()) : startDemo()));
        mkb(TEXT.ui.reset, resetAll);
        subHead(p, TEXT.ui.explode);
        p.text(TX.wax.explodeHint, 'mk-exp-note');
        const sl = explodeSlider(p, ex);
        ui = { status, cards, sl };
        addNote(p, 'simple');
        ptr.visible = true;
        applyStage();
        paintCards();
        void x;
      },
      update(dt, t) {
        demo.update(dt);
        ex.update(dt);
        stt.shake = Math.max(0, stt.shake - dt);
        const tx = stt.ptrX + Math.sin(t * 40) * 0.02 * (stt.shake > 0 ? 1 : 0);
        ptr.position.x += (tx - ptr.position.x) * Math.min(1, dt * 6);
        ptr.position.y = 0.62 + Math.sin(t * 3) * 0.02;
        if (stt.done === 6) {
          stt.glowK = Math.min(1, stt.glowK + dt);
          doneType.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
        }
      },
      exit() {
        demo.stop();
        ex.set(0, true);
        stt.done = 0;
        ptr.position.x = XS[0]!;
        showAll();
        ui = null;
      }
    },
    S.id
  );
  showAll();
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.2 });
  void B_COLOR;
  return {
    stations: 1,
    update(dt, t) {
      void dt;
      void t;
    }
  };
}
