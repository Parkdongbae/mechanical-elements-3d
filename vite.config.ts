import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    watch: {
      // 쇼츠 산출물(shorts/, assets/shorts/ — 프레임 수천 장·음악 복사 중 EBUSY)도 뺀다. 내려받는 중인 파일(.crdownload)이나 큰 참고 자료 폴더를 감시하다 EBUSY로 서버가 죽는 것을 막는다
      ignored: ['**/mechanical_movements_507/**', '**/*.crdownload', '**/shots/**', '**/parts/**', '**/dist/**', '**/shorts/**', '**/assets/shorts/**']
    }
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      // game507-viewer.html: 게임이 iframe 으로 띄우는 507 임베드 뷰어
      // game507-3d.html: 기계공방 507 의 3D 비교 샘플(3레벨)
      input: { index: 'index.html', game507Viewer: 'game507-viewer.html', game507Sample3d: 'game507-3d.html' }
    }
  }
});
