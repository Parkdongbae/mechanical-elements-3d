// 체험 조작 칸 안에 넣는 그래프·낱말 막대의 스타일. musk.css 는 고칠 수 없어 체험이 열려 있는 동안만 <style> 을 붙인다.

const ID = 'mk-energy-style';

const CSS = /* css */ `
.mk-exp-body>*{flex-shrink:0}
.mke-sticky{position:sticky;top:-14px;z-index:3;margin:-14px -16px 0;padding:24px 16px 8px;background:#0a0e16;border-bottom:1px solid rgba(255,255,255,.08)}
@media (max-width:760px){.mke-sticky{position:static;margin:0;padding:0;background:none;border:0}.mke-graph canvas{height:100px}.mke-intro{display:none}.mke-legend{font-size:11px;margin-top:4px}}
.mke-graph{position:relative;width:100%;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);overflow:hidden}
.mke-graph canvas{display:block;width:100%;height:178px}
.mke-legend{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:12px;color:#c9d3e2}
.mke-legend span{display:inline-flex;align-items:center;gap:5px}
.mke-legend i{width:12px;height:12px;border-radius:3px;display:inline-block}
.mke-row{display:flex;gap:8px}
.mke-row>button{flex:1}
.mke-totals{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mke-totals div{padding:9px 10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700;line-height:1.4}
.mke-totals div.is-bad{border-color:rgba(255,90,90,.6);color:#ffb3b3}
.mke-totals div.is-ok{border-color:rgba(63,224,122,.6);color:#a8f5c4}
.mke-verdict{font-size:14px;font-weight:700;line-height:1.55;padding:10px 12px;border-radius:12px;background:rgba(63,207,106,.1);border:1px solid rgba(63,207,106,.35)}
.mke-verdict.is-bad{background:rgba(255,90,90,.1);border-color:rgba(255,90,90,.4)}
.mke-sent{min-height:68px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:20px;font-weight:800;line-height:1.5;letter-spacing:-.01em;word-break:keep-all}
.mke-sent .mke-new{color:#7dffa0;animation:mke-pop .35s ease-out}
.mke-sent .mke-cur{display:inline-block;width:9px;height:1.1em;margin-left:3px;vertical-align:-3px;background:#f5d63d;animation:mke-blink 1s steps(2) infinite}
.mke-cap{font-size:12px;font-weight:800;color:#9fb0c8;margin:2px 0 -4px;letter-spacing:.02em}
.mke-bars{display:flex;flex-direction:column;gap:7px}
.mke-bar{position:relative;display:flex;align-items:center;justify-content:space-between;min-height:42px;padding:0 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:16px;font-weight:800;text-align:left;overflow:hidden;cursor:pointer;transition:transform .12s,border-color .15s}
.mke-bar:hover{border-color:#f5d63d;transform:translateX(2px)}
.mke-bar:active{transform:scale(.99)}
.mke-bar>b{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,rgba(63,207,106,.5),rgba(245,214,61,.35));transition:width .35s cubic-bezier(.2,.8,.2,1)}
.mke-bar>span,.mke-bar>em{position:relative;font-style:normal}
.mke-bar>em{font-variant-numeric:tabular-nums;color:#f5d63d}
.mke-bar:disabled{opacity:.5;cursor:default;transform:none}
.mke-done{font-size:14px;font-weight:700;line-height:1.55;padding:10px 12px;border-radius:12px;background:rgba(245,214,61,.1);border:1px solid rgba(245,214,61,.4)}
@keyframes mke-pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes mke-blink{50%{opacity:0}}
`;

export function addStyle(): void {
  if (document.getElementById(ID)) return;
  const s = document.createElement('style');
  s.id = ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

export function removeStyle(): void {
  document.getElementById(ID)?.remove();
}
