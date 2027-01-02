// 영어 화면: 3D 에만 나오는 글의 영어와, HTML 에 적어 둔 글 바꾸기. 2D 와 함께 쓰는 글은 public/game507/js/i18n/en.js 에 있다.
import { tr } from './kit';

const EN: Record<string, string> = {
  "기계공방 507 · 3D": "Machine Workshop 507 · 3D",
  "← 게임으로": "← Back to game",
  "전체 보기": "Whole machine",
  "💡 힌트": "💡 Hint",
  "배기": "Exhaust",
  "설명 숨기기 ▾": "Hide text ▾",
  "설명 보기 ▴": "Show text ▴",
  "3D로 보면 이렇게 움직여요": "Here it is moving in 3D",
  "3D 기계를 준비하는 중…": "Getting the 3D machine ready…",
  "기계 3D 장면. 끌어서 돌려 보고, 휠이나 두 손가락으로 크게 볼 수 있어요.": "3D view of the machine. Drag to turn it, and use the wheel or two fingers to zoom.",
  "레벨 고르기": "Choose a level",
  "이전 레벨": "Previous level",
  "레벨": "Level",
  "다음 레벨": "Next level",
  "가까이 보기": "Close-up view",
  "앞 칸 가까이 보기": "Close-up of the previous part",
  "전체 보기로 돌아가기": "Back to the whole machine",
  "다음 칸 가까이 보기": "Close-up of the next part",
  "부품 상자": "Parts box",
  "레벨 {n}. {title}": "Level {n}. {title}",
  "목표: {goal}": "Goal: {goal}",
  "빈칸": "Empty slot",
  "{n}번 칸": "Slot {n}",
  "{part} 빼기": "Take out {part}",
  "{n}번 칸에 놓기": "Put a part in slot {n}",
  "부품을 누르고, 빛나는 칸을 누르면 놓여요. 화면을 끌면 기계를 돌려 볼 수 있어요.": "Tap a part, then tap a glowing slot to place it. Drag the screen to turn the machine.",
  "빛나는 칸을 눌러 놓아 보세요.": "Tap a glowing slot to place it.",
  "먼저 놓인 부품을 눌러 빼 주세요.": "First tap a placed part to take it out.",
  "‘{part}’을(를) 뺐어요. 다른 부품을 골라 보세요.": "You took out “{part}”. Choose another part.",
  "이 칸에 놓을 부품을 아래에서 골라 주세요.": "Choose a part below for this slot.",
  "준비됐어요! [작동!]을 눌러 보세요.": "Ready! Press [Run!].",
  "좋아요! 남은 칸도 채워 주세요.": "Good! Now fill the other slots.",
  "멈추기": "Stop",
  "아직 빈칸이 있어요. 부품을 모두 놓은 다음 작동해 보세요.": "Some slots are still empty. Place all the parts, then run the machine.",
  "기계가 움직여요. 어디까지 힘이 이어지는지 살펴보세요!": "The machine is moving. Watch how far the force gets!",
  "앗, 아직이에요": "Oops, not yet",
  "다시 해 보기": "Try again",
  "고쳐서 다시 해 보기": "Fix it and try again",
  "{n}점": "{n} points",
  "점수를 저장하는 중…": "Saving your score…",
  "점수를 저장했어요.": "Your score is saved.",
  "점수가 아직 저장되지 않았어요.": "Your score is not saved yet.",
  "놓은 부품을 눌러 빼고, 다른 부품으로 바꿔 보세요.": "Tap a placed part to take it out, and try a different one.",
  "다음 →": "Next →",
  "3D 화면을 열지 못했어요. 새로고침하거나, 2D 게임으로 해 보세요.": "The 3D view could not open. Refresh the page, or play the 2D game.",
  "쇠": "steel",
  "나무": "wood"
};

export function translatePage(): void {
  const i = (window as unknown as { G507?: { i18n?: { lang: string; data: { ui: Record<string, string> } } } }).G507?.i18n;
  if (!i || i.lang !== 'en') return;
  i.data.ui = { ...EN, ...i.data.ui };
  document.title = tr('기계공방 507 · 3D');
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const s = n.textContent!.trim(); if (s && !/^(SCRIPT|NOSCRIPT)$/.test(n.parentElement!.tagName)) n.textContent = tr(s); }
  for (const el of document.querySelectorAll('[aria-label],[title]')) for (const a of ['aria-label', 'title']) { const s = el.getAttribute(a); if (s) el.setAttribute(a, tr(s)); }
}
