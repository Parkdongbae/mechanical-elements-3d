# 507 직접 만들기 — 「3D 모델로 움직임 보기」 단추 (계획서)

## 1. 왜

「507 출력만으로 만들기」(`public/mm507/print/index.html`) 카드에는 그 번호의 3D 모델을 여는
「3D 모델로 움직임 보기」 단추가 있다. 「507 직접 만들기」(`public/mm507/make/index.html`)의
만들기 카드에는 없어서, 만들기 전에 기계가 어떻게 움직이는지 바로 볼 수 없다.

## 2. 무엇을

「507 직접 만들기」의 **만들기 카드를 펼쳤을 때**, 원리 글(`<p class="principle">`) 바로 아래에
단추 한 개를 넣는다.

- 글자: `3D 모델로 움직임 보기`
- 주소: `/#/mm/<번호>` (번호는 앞에 0 을 붙이지 않는다. 예: 96번 → `/#/mm/96`)
- 새 창으로 열기: `target="_blank" rel="noopener"`
- 모양: 출력 쪽과 같은 옅은 단추 — `class="btn alt"`, `<div class="row">` 로 감싼다
  (두 클래스 모두 이 파일에 이미 있다. 새 CSS 를 만들지 않는다)

출력 쪽의 기준 코드(`public/mm507/print/index.html` 279행):

```js
'<a class="btn alt" href="/#/mm/'+it.no+'" target="_blank" rel="noopener">3D 모델로 움직임 보기</a>'
```

## 3. 어디를

`public/mm507/make/index.html` 의 `guideBody(g)` 함수 한 곳만 고친다.
`return '<p class="principle">'+esc(g.principle)+'</p>'+` 바로 다음에 아래 한 줄을 넣는다.

```js
'<div class="row" style="margin:0 0 12px"><a class="btn alt" href="/#/mm/'+g.no+'" target="_blank" rel="noopener">3D 모델로 움직임 보기</a></div>'+
```

## 4. 하지 않는 것

- 다른 파일, 다른 함수, CSS, 자료(JSON) 는 건드리지 않는다.
- ZIP 단추는 넣지 않는다(직접 만들기에는 번호별 ZIP 이 없다).
- git 명령, 서버 실행은 하지 않는다.

## 5. 다 됐는지 보는 법

- `public/mm507/make/index.html` 에 `3D 모델로 움직임 보기` 가 정확히 한 번 나온다.
- 만들기 카드를 펼치면 원리 글 아래에 단추가 보이고, 누르면 그 번호의 3D 모델(`/#/mm/<번호>`)이 새 창에 열린다.
- 화면 확인은 Claude 가 한다.
