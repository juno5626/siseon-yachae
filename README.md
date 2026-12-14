# 🥬 시선야채 (HVM) — 캠퍼스 채소 마켓 주문 웹앱

> 대학 캠퍼스 안 채소 미니마트를 위한 **모바일 장보기·픽업 예약 웹앱**입니다.
> 채소를 **그램(g) 단위로 필요한 만큼** 사거나, 그날 아침 손질한 **오늘의 키트**를 예약하고, 매장 픽업 선반에서 코드로 찾아가요.

**키워드:** 채소 주문 앱, 캠퍼스 마켓, 대학생 장보기, 소분 채소, 픽업 예약, 1인 가구, 로컬푸드, 포항 농산물, Node.js 웹앱, 모바일 웹, 주문 관리, MVP

---

## 목차

- [주요 기능](#주요-기능)
- [화면 구성](#화면-구성)
- [기술 스택](#기술-스택)
- [빠르게 실행하기](#빠르게-실행하기)
- [폴더 구조](#폴더-구조)
- [API](#api)
- [서버 배포 (Oracle Cloud · Ubuntu)](#서버-배포-oracle-cloud--ubuntu)
- [보안 참고](#보안-참고)
- [앞으로 할 일](#앞으로-할-일)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🥕 **그램 단위 구매** | 50g 단위로 필요한 만큼 담기. 혼자 사는 대학생도 남기지 않게 |
| 📦 **묶음 구매** | 1개·1줌·1/4통 같은 묶음 단위로도 선택 가능 |
| 🧺 **오늘의 키트** | 그날 신선한 채소 여러 종을 조금씩 담은 세트(₩6,000), 하루 한정 수량 선착순 |
| ⏰ **픽업 시간 예약** | 날짜와 시간대를 골라 주문하면 매장 픽업 선반에 포장해 둠 |
| 🎟️ **쿠폰·스탬프** | 첫 주문 쿠폰, 스탬프 리워드 할인 |
| 🌱 **산지·보관 팁** | 상품마다 원산지(경북 포항 등)와 보관 방법 안내 |
| 🌐 **한국어 / English** | 유학생도 쓸 수 있도록 KO/EN 전환 |
| 🧾 **매장 주문 관리** | `/admin` 화면에서 주문 확인, 상태 변경(결제 완료 → 준비 완료 → 픽업 완료) |

## 화면 구성

| 탭 | 경로 | 내용 |
|---|---|---|
| 장보기 | `#/` | 카테고리별(잎채소·뿌리채소·열매채소·버섯·양념·글로벌 식재료) 상품 목록 |
| 오늘의 키트 | `#/kits` | 오늘 키트 구성과 남은 수량, 예약 |
| 장바구니 | `#/cart` | 수량 조절, 결제 단계로 이동 |
| 주문내역 | `#/orders` | 픽업 코드와 주문 상태 확인 |
| 매장 관리 | `/admin` | 들어온 주문 목록과 상태 변경 |

## 기술 스택

- **서버:** Node.js 18+ 내장 모듈(`http`, `fs`, `crypto`)만 사용 — **외부 의존성 0개**, `npm install` 불필요
- **프런트엔드:** Vanilla JS(해시 라우팅), CSS, [Pretendard](https://github.com/orioncactus/pretendard) 폰트, [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) 이미지
- **데이터:** 주문은 서버 메모리에 저장(MVP 데모용, 재시작하면 초기화). 상품 정보는 `public/catalog.js` 하나를 브라우저와 서버가 함께 사용
- **배포:** systemd + nginx 리버스 프록시

## 빠르게 실행하기

```bash
git clone https://github.com/juno5626/siseon-yachae.git
cd siseon-yachae
npm start
```

브라우저에서 <http://localhost:3000> 을 열면 됩니다. 매장 관리 화면은 <http://localhost:3000/admin> 입니다.

포트를 바꾸려면:

```bash
PORT=8080 npm start
```

## 폴더 구조

```
siseon-yachae/
├─ server.js            # 정적 파일 + 주문 API (의존성 없음)
├─ package.json
├─ public/
│  ├─ index.html        # 손님용 앱
│  ├─ app.js            # 화면·장바구니·결제 로직 (KO/EN)
│  ├─ app.css
│  ├─ catalog.js        # 상품·가격·키트·규칙 (브라우저와 서버 공용)
│  └─ admin.html        # 매장 주문 관리 화면
└─ deploy/
   ├─ setup.sh                    # 서버 설치 스크립트
   ├─ siseon-yachae.service       # systemd 서비스
   └─ nginx-siseon-yachae.conf    # nginx 설정 (:80 → :3000)
```

상품, 가격, 키트 구성을 바꾸려면 `public/catalog.js`만 고치면 됩니다.

## API

| 메서드 | 경로 | 설명 |
|---|---|---|
| `GET` | `/api/kits/stock?date=YYYY-MM-DD` | 날짜별 키트 남은 수량 |
| `POST` | `/api/orders` | 주문 생성 (가격·재고는 서버에서 다시 계산) |
| `GET` | `/api/orders/:id` | 주문 조회 |
| `GET` | `/api/admin/orders` | 전체 주문 목록 (매장용) |
| `POST` | `/api/admin/orders/:id/status` | 주문 상태 변경 `paid` / `ready` / `done` |
| `GET` | `/health` | 상태 확인 |

## 서버 배포 (Oracle Cloud · Ubuntu)

서버의 홈 폴더(`~/siseon-yachae`)에 이 레포를 올린 뒤 실행하세요.

```bash
bash ~/siseon-yachae/deploy/setup.sh
```

스크립트가 하는 일:

1. Node.js 20 설치 (18 이상이 이미 있으면 건너뜀)
2. 앱을 `/opt/siseon-yachae`로 복사
3. systemd 서비스 등록 (재부팅·오류 시 자동 재시작)
4. nginx 리버스 프록시 설정 (80 → 3000)
5. 서버 방화벽(iptables)에서 80/443 열기

> Oracle Cloud는 콘솔의 **VCN Security List(또는 NSG)** 에서도 80/443 인바운드 규칙을 따로 열어야 접속됩니다.

## 보안 참고

> ⚠️ **`/api/admin/*` 에는 아직 인증이 없습니다.** 주소를 아는 사람은 누구나 주문 목록을 보고 상태를 바꿀 수 있어요. 실제 손님 정보를 받기 전에 관리자 비밀번호(PIN)나 로그인을 꼭 추가하세요.

- 비밀값(API 키 등)은 코드에 넣지 말고 환경 변수나 `.env` 파일로 관리하세요. `.gitignore`에 `*.env`가 들어 있습니다.

## 앞으로 할 일

- [ ] 관리자 화면 인증 (PIN 또는 로그인)
- [ ] 주문 데이터 파일/DB 저장 (재시작해도 유지)
- [ ] 실제 결제 연동
- [ ] 픽업 준비 완료 알림
