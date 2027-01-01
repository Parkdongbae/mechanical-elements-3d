/* 배포 설정: 두 값을 채우면 Supabase 모드, 비워 두면 로컬 저장 모드(이 브라우저에만 저장)로 동작합니다.
   anon(public) 키만 넣으세요. service_role 키는 절대 넣으면 안 됩니다. */
window.G507 = window.G507 || {};
G507.config = {
  SUPABASE_URL: '',       // 예: 'https://xxxx.supabase.co'
  SUPABASE_ANON_KEY: '',
  VIEWER_URL: '/game507-viewer.html', // 성공 후 보여 주는 3D 뷰어 주소. 비우면 3D 칸을 숨깁니다.
  TITLE_IMAGE: ''                    // 로그인 화면 그림(예: 'assets/title.png'). 비우면 표시하지 않습니다.
};
