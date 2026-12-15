// 로비 「머스크 사업 연표」 조작 칸 — 공용 부품(kit/timeline.ts)에 머스크 박물관 글을 넘긴다.

import { TIMELINE, QUOTES, LOBBY_TEXT, type MuskQuote } from './lobbyData';
import { quoteColor } from './lobbyQuotes';
import { buildTimelineUI as buildUI, type TimelineContent, type TimelineUI, type TimelineUIHandlers } from './kit/timeline';

export type { TimelineUI, TimelineUIHandlers };

const CONTENT: TimelineContent = { timeline: TIMELINE, quotes: QUOTES, text: LOBBY_TEXT, quoteColor: (q) => quoteColor(q as MuskQuote) };

export function buildTimelineUI(body: HTMLElement, h: TimelineUIHandlers): TimelineUI {
  return buildUI(body, CONTENT, h);
}
