// 뉴럴링크 관(PRD 4-5): 네모 26×22 m, 보라 주제색.
// 전시대: 반투명 큰 뇌 · N1 이식 장치(확대) · 실 심는 로봇(확대) · 체험 「생각으로 커서 움직이기」 · 의료 목적/임상 시험 · 블라인드사이트(개발 중) · 퀴즈.

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { Particles, glowSprite } from '../../kit/fx';
import { textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { TEXT } from './data';
import { buildBrain, STEM_BOTTOM, type BrainModel } from './brain';
import { emissive, stainless } from '../../kit/mats';
import { buildImplant, type ImplantModel } from './implant';
import { buildRobot, STEP_COUNT, type RobotModel } from './robot';
import { CursorExperience, CursorLab } from './cursor';
import { buildBlind, buildQuiz, buildTrial, drawChain, drawNeuron, drawTimeline, type Prop } from './props';

const COLOR = 0x9b5cf0;
const W = 26;
const D = 22;

// ───────── 체험들 ─────────

class BrainExperience implements Experience {
  private spin = true;
  constructor(private brain: BrainModel, private pos: [number, number, number]) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.brain;
    x.panel.title(T.title, TEXT.kicker);
    x.panel.text(T.desc);
    x.panel.slider({
      label: '겉면 투명도',
      min: 0,
      max: 100,
      value: 55,
      format: (v) => `${v}%`,
      ends: ['속이 훤히', '겉면이 또렷'],
      onInput: (v) => this.brain.setShell(v / 100)
    });
    x.panel.button('돌리기 멈춤/계속', () => (this.spin = !this.spin));
    this.brain.setShell(0.55);
    x.focus({ pos: [this.pos[0] + 3.2, 2.1, this.pos[2] + 3.6], target: [this.pos[0] + 0.5, 1.5, this.pos[2]] }, 1.0);
    x.setOrbitLimits(2.4, 8);
  }
  update(dt: number): void {
    if (this.spin) this.brain.spin.rotation.y += dt * 0.35;
  }
  exit(): void {
    this.brain.setShell(0.55);
    this.spin = true;
  }
}

class ImplantExperience implements Experience {
  constructor(private imp: ImplantModel, private pos: [number, number, number]) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.implant;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    const c1 = x.panel.card();
    c1.set(T.threadsCard[0]!, T.threadsCard[1]!, T.threadsCard[2]!);
    const c2 = x.panel.card();
    c2.set(T.electrodesCard[0]!, T.electrodesCard[1]!, T.electrodesCard[2]!);
    x.panel.slider({
      label: T.explode,
      min: 0,
      max: 100,
      value: 100,
      format: (v) => (v < 5 ? T.explodeEnds[0]! : v > 95 ? T.explodeEnds[1]! : `${v}%`),
      ends: [T.explodeEnds[0]!, T.explodeEnds[1]!],
      onInput: (v) => this.imp.setReveal(v / 100)
    });
    let on = true;
    x.panel.button(T.sweep, () => {
      on = !on;
      this.imp.setSignal(on);
    });
    x.panel.text(T.note, 'mk-exp-note');
    this.imp.setReveal(1);
    x.focus({ pos: [this.pos[0] + 0.7, 2.0, this.pos[2] + 3.9], target: [this.pos[0] - 0.4, 0.95, this.pos[2]] }, 1.0);
    x.setOrbitLimits(1.8, 6);
  }
  update(): void {}
  exit(): void {
    this.imp.setReveal(1);
    this.imp.setSignal(true);
  }
}

class SurgeryExperience implements Experience {
  private meter: { set(k: number, text?: string): void } | null = null;
  private step: HTMLElement | null = null;
  private saved = 1;
  constructor(private bot: RobotModel, private pos: [number, number, number]) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.surgery;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.meter = x.panel.meter(T.stepsLabel);
    this.step = x.panel.text('', 'mk-exp-note');
    this.saved = this.bot.speed;
    x.panel.slider({
      label: T.speed,
      min: 0.4,
      max: 4,
      step: 0.1,
      value: this.bot.speed,
      format: (v) => `×${v.toFixed(1)}`,
      ends: [T.speedEnds[0]!, T.speedEnds[1]!],
      onInput: (v) => (this.bot.speed = v)
    });
    const pause = x.panel.button(T.pause, () => {
      this.bot.paused = !this.bot.paused;
      pause.textContent = this.bot.paused ? T.resume : T.pause;
    });
    x.panel.button(T.restart, () => this.bot.restart());
    x.focus({ pos: [this.pos[0] + 1.9, 2.7, this.pos[2] + 3.1], target: [this.pos[0] - 0.1, 1.2, this.pos[2] - 0.5] }, 1.0);
    x.setOrbitLimits(2.4, 8);
  }
  update(): void {
    const T = TEXT.surgery;
    const n = this.bot.planted;
    this.meter?.set(n / STEP_COUNT, `${n} / ${STEP_COUNT} ${T.unit}`);
    if (this.step) this.step.textContent = this.bot.finished ? T.done : `${T.steps[this.bot.phase]}…`;
  }
  exit(): void {
    this.bot.speed = this.saved;
    this.bot.paused = false;
  }
}

// ───────── 관 ─────────

export default function createHall(): Hall {
  let brain: BrainModel | null = null;
  
  let implant: ImplantModel | null = null;
  let robot: RobotModel | null = null;
  let lab: CursorLab | null = null;
  let particles: Particles | null = null;
  const props: Prop[] = [];

  return {
    id: 'neuralink',
    name: TEXT.name,
    color: COLOR,
    build(kit: HallKit): void {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: 6.5,
        color: COLOR,
        color2: 0xe2b8ff,
        doors: [{ to: 'lobby', label: '로비', kicker: 'LOBBY', wall: 's', offset: 0, color: 0xbfd6ff }]
      });

      // 1. 반투명 큰 뇌
      brain = buildBrain({ scale: 1.1, neurons: 220, pulses: 36 });
      brain.group.position.y = 0.0 - STEM_BOTTOM * 1.1;
      // 투명 받침 원판 + 뇌줄기를 받치는 컵(뇌가 떠 보이지 않게)
      const brainStand = new THREE.Group();
      const acrylic = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 48), new THREE.MeshPhysicalMaterial({ color: 0xd9c8ff, roughness: 0.08, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.35, depthWrite: false }));
      acrylic.position.y = 0.05;
      brainStand.add(acrylic);
      const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.06, 32), stainless({ color: 0xd8dbe4, rough: 0.2 }));
      cupMesh.position.y = 0.13;
      brainStand.add(cupMesh);
      const standRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.012, 8, 64), emissive(0xb87dff, 3));
      standRing.rotation.x = Math.PI / 2;
      standRing.position.y = 0.1;
      brainStand.add(standRing);
      brain.group.add(brainStand);
      brainStand.position.y = -brain.group.position.y;
      kit.station({
        id: 'brain-model',
        title: TEXT.brain.title,
        pos: [-6.5, 2.5],
        object: brain.group,
        size: 1.25,
        height: 0.5,
        verb: TEXT.brain.verb,
        bubbleY: 2.3,
        experience: new BrainExperience(brain, [-6.5, 0.5, 2.5])
      });

      // 2. N1 이식 장치(확대)
      implant = buildImplant();
      const impGroup = new THREE.Group();
      impGroup.add(implant.group);
      const addCall = (txt: string, p: THREE.Vector3, col: number, css: string): void => {
        const s = textSprite(txt, 0.17, { size: 56, color: '#ffffff', glow: css });
        s.position.copy(p).add(new THREE.Vector3(0, 0.22, 0));
        impGroup.add(s);
        const dot = glowSprite(col, 0.16, 0.95);
        dot.position.copy(p);
        impGroup.add(dot);
      };
      addCall(TEXT.implant.labelBody, implant.anchors.body, 0xffffff, '#9b5cf0');
      addCall(TEXT.implant.labelThreads, implant.anchors.threads, 0xd6b8ff, '#9b5cf0');
      addCall(TEXT.implant.labelElectrodes, implant.anchors.electrodes, 0xffd36e, '#f0a020');
      kit.station({
        id: 'n1-implant',
        title: TEXT.implant.title,
        pos: [6.5, 2.5],
        object: impGroup,
        size: 1.5,
        height: 0.5,
        verb: TEXT.implant.verb,
        bubbleY: 2.2,
        experience: new ImplantExperience(implant, [6.5, 0.5, 2.5])
      });

      // 3. 실을 심는 수술 로봇(확대)
      robot = buildRobot();
      robot.group.scale.setScalar(1.3);
      kit.station({
        id: 'surgery-robot',
        title: TEXT.surgery.title,
        pos: [-6.5, -4.6],
        object: robot.group,
        size: 2.05,
        height: 0.4,
        verb: TEXT.surgery.verb,
        bubbleY: 2.4,
        experience: new SurgeryExperience(robot, [-6.5, 0.4, -4.6])
      });

      // 4. 체험: 생각으로 커서 움직이기
      lab = new CursorLab();
      kit.station({
        id: 'mind-cursor',
        title: TEXT.cursor.title,
        pos: [0, -6.4],
        object: lab.group,
        size: 3.1,
        height: 0.3,
        verb: TEXT.cursor.verb,
        bubbleY: 3.0,
        reach: 5,
        spot: false,
        experience: new CursorExperience(lab)
      });

      // 5. 의료 목적과 임상 시험
      const trial = buildTrial();
      props.push(trial);
      kit.station({
        id: 'medical-purpose',
        title: TEXT.medical.title,
        pos: [6.5, -4.6],
        object: trial.object,
        size: 1.5,
        height: 0.45,
        verb: TEXT.medical.verb,
        bubbleY: 2.5,
        desc: TEXT.medical.desc
      });

      // 6. 블라인드사이트(개발 중)
      const blind = buildBlind();
      props.push(blind);
      kit.station({
        id: 'blindsight',
        title: TEXT.blind.title,
        pos: [-10, 7.3],
        object: blind.object,
        size: 1.0,
        height: 0.5,
        verb: TEXT.blind.verb,
        bubbleY: 2.7,
        desc: TEXT.blind.desc
      });

      // 7. 퀴즈(마지막)
      const quiz = buildQuiz();
      props.push(quiz);
      kit.station({
        id: 'quiz',
        title: TEXT.quiz.title,
        pos: [10, 7.3],
        object: quiz.object,
        size: 0.95,
        height: 0.5,
        quiz: TEXT.quiz.items
      });

      // 벽 패널
      kit.panel({ title: TEXT.wallIntro.title, kicker: TEXT.wallIntro.kicker, body: TEXT.wallIntro.body, color: COLOR, pos: [-8.4, -D / 2 + 0.06], y: 3.4, width: 4.4, ratio: 0.5, draw: drawChain, drawAt: 'bottom' });
      kit.panel({ title: TEXT.wallNeuron.title, kicker: TEXT.wallNeuron.kicker, body: TEXT.wallNeuron.body, color: COLOR, pos: [-W / 2 + 0.06, -3.2], rotY: Math.PI / 2, y: 2.9, width: 4.0, ratio: 0.55, draw: drawNeuron, drawAt: 'bottom' });
      kit.panel({ title: TEXT.wallTimeline.title, kicker: TEXT.wallTimeline.kicker, body: TEXT.wallTimeline.body, color: COLOR, pos: [W / 2 - 0.06, -3.2], rotY: -Math.PI / 2, y: 2.9, width: 4.0, ratio: 0.55, draw: drawTimeline, drawAt: 'bottom' });
      kit.panel({ title: TEXT.notice.title, kicker: TEXT.notice.kicker, body: TEXT.notice.body, color: 0xf0a020, pos: [-W / 2 + 0.06, 4.6], rotY: Math.PI / 2, y: 2.6, width: 3.4, ratio: 0.5 });
      kit.panel({ title: TEXT.notice.title, kicker: TEXT.notice.kicker, body: TEXT.notice.body, color: 0xf0a020, pos: [W / 2 - 0.06, 4.6], rotY: -Math.PI / 2, y: 2.6, width: 3.4, ratio: 0.5 });

      // 떠다니는 신호 가루
      particles = new Particles({ kind: 'glow', count: 90, rate: 16, life: [4, 7], size: [0.05, 0.1], velocity: [0, 0.14, 0], spread: 0.08, gravity: 0, drag: 0.02, radius: 9, color: 0xb98cff, opacity: 0.6 });
      particles.position.set(0, 0.4, 0);
      kit.root.add(particles);

      kit.spawn(0, 8.4, Math.PI);
      void sfx;
    },
    update(dt: number, t: number): void {
      brain?.update(dt, t);
      implant?.update(dt, t);
      robot?.update(dt, t);
      lab?.update(dt, t);
      particles?.update(dt);
      for (const p of props) p.update(dt, t);
    },
    dispose(): void {
      brain = null;
      implant = null;
      robot = null;
      lab = null;
      particles = null;
      props.length = 0;
    }
  };
}
