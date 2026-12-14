# 시선야채 (HVM)

캠퍼스 채소 미니마트 주문 앱 MVP. Node.js 18+ 내장 모듈만 사용합니다(의존성 없음).

```bash
npm start   # http://localhost:3000
```

- `public/` — 주문 화면(`index.html`)과 관리자 화면(`admin.html`)
- `deploy/` — systemd 서비스, nginx 설정, 설치 스크립트

> ⚠️ `/api/admin/*` 에는 아직 인증이 없습니다. 실제 운영 전에 관리자 인증을 추가하세요.
