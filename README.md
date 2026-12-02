# 한동대학교 공인출석계 통합 개발판

## 중요
실제 운영 서비스 배포 완료물이 아니라 실행 가능한 프런트엔드와 서버 소스입니다.
RC 교수진 이미지 6개·공식 전공·개설 강의 원본은 제공되지 않았습니다.
임의로 공식 이메일과 전공·강의를 생성하지 않습니다.
학교 공식 승인·실제 이메일 수신·통합 테스트가 완료되었다고 주장하지 않습니다.

가장 최근 요구사항을 적용해 새 공인출석계 자동 발급은 제외합니다.
학생이 직접 첨부한 PDF를 보존하고 프로젝트 서명 확인 페이지만 추가합니다.
기존 학생 서명·팀교수 PDF 내부 서명·원본/서명본 분리 기능은 유지합니다.
TA·HISNet 직접 연동·학교 공식 출석 기록 변경·교무팀 결재권 부여는 없습니다.

## 로컬 실행

ZIP을 풀고 `package.json`이 있는 폴더를 VS Code에서 엽니다.
Node.js 20.19 이상 또는 22.12 이상을 권장합니다.

```bash
npm ci
npm run dev
```

터미널에 표시된 주소를 열고 **인증 없는 로컬 시연 열기**를 선택합니다.
`.env.local`에 Supabase 설정을 입력하면 서버 모드를 사용합니다.

```bash
npm test
npm run build
```

## 파일 구조

| 경로 | 역할 |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | React 진입점과 화면 전환 |
| `src/pages/` | 로그인, 내 정보, 신청 목록·작성·상세, 강의·관리자 화면 |
| `src/components/request/` | 신청자 정보, 팀교수, 수업 선택, 사유, PDF, 증빙 첨부 |
| `src/components/` | 공통 UI, 모달, PDF 뷰어, 서명, 파일 미리보기 |
| `src/hooks/` | 계정·신청 상태와 데이터 새로고침 |
| `src/services/` | Supabase API, 로컬 저장소, 파일 검사, PDF, CSV·Excel 읽기 |
| `src/lib/`, `src/data/` | 공통 검증·상태 계산과 시연 데이터 |
| `src/styles/` | Tailwind 진입점, 기본 CSS, 공통 컴포넌트, 인쇄·모션 스타일 |
| `supabase/` | DB 마이그레이션, 초기 데이터, Edge Function |
| `docs/` | 배포 검증 체크리스트 |

## 기존 자료
기존 localStorage 키와 IndexedDB 저장소 이름을 유지합니다.
기존 로컬 신청·PDF·파일·이력을 삭제하지 않습니다.
이전 프로필의 전공 ID가 없는 경우 전공 미정/해당 없음으로 수정할 수 있습니다.
기존 PDF가 없는 오래된 시연 신청은 새 제출본으로 시험하세요.
기존 서버 자료는 백업 후 별도 개발 프로젝트에서 마이그레이션을 먼저 검증하세요.
과거 att_courses의 분반 중복이 있으면 고유 인덱스 생성 전 정리가 필요합니다.

## 서버 구성
1. Supabase 프로젝트 생성.
2. SQL Editor에서 supabase/migrations/003_accounts_courses.sql 실행.
3. supabase/seed.sql 실행.
4. 기존 프로젝트라면 002의 테이블·버킷 정책과 충돌 여부를 먼저 검토.
5. Authentication Site URL과 Redirect URL을 실제 배포 주소로 설정.
6. 공개 가입 대신 이 프로젝트의 서버 인증번호 가입 경로를 사용.
   Auth 트리거는 검증된 서버의 app_metadata가 없는 직접 가입을 차단합니다.
7. .env.example을 .env.local로 복사해 공개 프로젝트 URL과 anon 키만 입력.

VITE_SUPABASE_URL=https://프로젝트참조값.supabase.co
VITE_SUPABASE_ANON_KEY=공개anon키

서비스 역할 키·Resend 키·OTP_SECRET은 VITE_에 넣지 않습니다.

## 서버 함수 배포
supabase link --project-ref 실제프로젝트참조값
supabase functions deploy attendance-api --no-verify-jwt

verify_jwt=false는 공개 인증번호 API 때문에 사용합니다.
보호된 작업은 함수 안에서 getUser·계정 활성·역할을 검사합니다.
DB 쓰기는 클라이언트에 열지 않고 서비스 역할만 사용합니다.

supabase secrets set APP_ORIGIN=https://실제서비스주소
supabase secrets set OTP_SECRET=32자이상의암호학적무작위비밀값
supabase secrets set RESEND_API_KEY=실제비밀키
supabase secrets set MAIL_FROM="공인출석계 <attendance@인증한도메인>"
supabase secrets set TEST_MODE=true
supabase secrets set MAIL_MODE=test
supabase secrets set TEST_MAIL_TO=동의받은테스트수신주소
supabase secrets set CRON_SECRET=32자이상의별도무작위비밀값

APP_ORIGIN 끝에 /를 붙이지 않습니다.
Resend 발신 도메인 인증 및 계정 발송 제한을 먼저 확인하세요.

인증번호는 실제 가입/변경 주소로 보냅니다.
알림 메일만 테스트 모드에서 TEST_MAIL_TO로 제한됩니다.
로뎀 RC 테스트 데이터는 TEST_MODE=true일 때만 노출합니다.

## 최초 관리자
학생 이메일 인증으로 계정을 생성한 뒤 SQL Editor에서 해당 UUID만 관리자 지정:

update public.att_profiles
set roles=array['admin']::text[]
where id='확인한-auth-users-UUID';

관리자는 UI에서 임의 가입·승격할 수 없습니다.
운영 관리자는 MFA와 별도 접근 정책을 추가해야 합니다.

## 가입 흐름
학생: 학교 이메일 아이디 → 실제 6자리 인증 → 비밀번호·동의 → 가입
→ 로그인 → DB profileCompleted 확인 → 기본 정보 등록 또는 메인

교수: RC/이름 선택 → 서버가 교수 ID로 공식 이메일 조회
→ 실제 인증 → 비밀번호·동의 → 가입 → 관리자 승인 → 활성

이메일 일부만 공개 카탈로그에 표시합니다.
교수 이메일을 클라이언트 요청의 이메일 값으로 바꿔 보낼 수 없습니다.
코드는 5분, 재발송 60초, 입력 최대 5회입니다.
HMAC 해시만 DB에 저장하고 서버가 검증·소비합니다.
가입 실패 시 소비한 인증 요청은 재사용하지 않으므로 다시 인증해야 합니다.
인증번호 요청은 주소당 시간 제한을 적용합니다.
운영 전 IP별 게이트웨이 제한·CAPTCHA·메일 남용 방지도 추가하세요.

## 교수·학부·강의 데이터
관리자 CSV 양식을 내려받아 공식 자료와 대조한 뒤 등록합니다.
교수 이메일을 이름으로 추정하지 않습니다.
동명이인은 교수 ID·학부·연구실·내선·출처를 대조해 통합합니다.
이미지 출처와 공식 홈페이지 출처는 따로 저장합니다.
이메일 자료 확인은 소유 인증을 의미하지 않습니다.
기존 계정 이메일·역할은 디렉터리 자료 변경만으로 자동 재배정하지 않습니다.

공식 학부·세부 전공 데이터는 출처 URL과 확인 날짜를 요구합니다.
등록 전에는 전공 미정·해당 없음만 선택할 수 있습니다.
실제 강의 등록의 교수번호는 교수 계정 UUID를 사용합니다.

로뎀 RC:
교수 디렉터리 ID TEST-PROF-001
이예찬
22100541@handong.ac.kr
테스트 전용
이메일 인증을 생략하지 않습니다.
학생·교수 동일 이메일 중복 계정은 허용하지 않으므로 별도 테스트 프로젝트를 쓰세요.

## 강의 검증
교수 직접 등록·수정·담당 변경 요청 → 관리자 검증
→ 승인된 데이터만 학생 선택에 반영.
기존 공식 담당 강의는 교수 UUID로 자동 조회합니다.
본인 아닌 강의를 임의로 수정하거나 권한을 획득할 수 없습니다.
테스트 모드의 로뎀 RC 강의만 즉시 등록할 수 있습니다.
분반 고유 인덱스로 동일 학년도·학기·코드·분반 중복을 방지합니다.
강의 비활성화는 기존 신청 스냅샷과 승인 기록을 유지합니다.

## 신청과 파일
학생 기본 정보 완료 전 제출을 서버에서 차단합니다.
여러 수업, 기간 내 결석 날짜, 학생 서명, PDF, 증빙을 검증합니다.
원문 PDF·프로젝트 제출 원본·팀교수 서명본은 서로 다른 파일입니다.
서버가 원본 해시 확인 후 PDF 내부에 서명합니다.
승인과 재제출은 DB 잠금으로 제출 차수를 재검사합니다.
다른 신청에 서명을 자동 재사용하지 않습니다.

비공개 evidence 버킷:
사용자UUID/manual: 학생 공인출석계 원문
사용자UUID/evidence: 증빙
사용자UUID/original: 제출 원본
교수UUID/team-signed: 팀교수 서명본

학생 본인·담당 팀교수·승인 이후 해당 수업 교수만 읽습니다.
관리자 운영상 접근은 명시적으로 허용하므로 운영 정책·감사 검토가 필요합니다.
파일 헤더와 해시 검사는 악성코드 검사·법적 서명 효력을 대신하지 않습니다.

## 알림과 이메일
내부 알림과 문서 상태는 DB 커밋에 연결됩니다.
이메일은 Outbox 예약 처리로 발송합니다.
1~5분마다 서버 예약 작업에서 호출:

POST https://프로젝트참조값.supabase.co/functions/v1/attendance-api
Content-Type: application/json
x-cron-secret: 서버비밀값

{"action":"dispatch","args":{}}

교수별 중복 알림은 제출 차수별 고유키로 막습니다.
수업 확인 상태는 분반별로 독립적입니다.
Resend idempotency 키와 DB 선점·최대 5회 재시도를 사용합니다.
메일 전송 직후 장애 등 모든 상황에서 영구 exactly-once를 보장하지 않습니다.

실제 운영 알림은 학교 승인·참여자 동의 후:
MAIL_MODE=production
SCHOOL_APPROVED=true
TEST_MODE=false

## 배포·PWA
npm run build
dist를 HTTPS 호스팅에 배포합니다.
정적 앱만 캐시하며 민감한 API·PDF·증빙은 서비스워커 런타임 캐시하지 않습니다.
기기 간 공유는 로컬 시연이 아니라 서버 연결 모드에서 검증하세요.

## 검증과 남은 작업
npm test는 일부 도메인 단위 테스트입니다.
실제 메일 수신·교차 계정 권한·다른 기기·동시 승인 등의 통합 테스트 결과가 아닙니다.
docs/검증목록.md를 실제 환경에서 수행하고 결과를 기록하세요.
학교 승인, 공식 자료, 개인정보처리방침·민감정보 근거·보유/파기,
악성코드 검사·파일 격리, IP 제한·봇 차단, MFA, 백업·복원,
의존성 점검과 CDN/폰트 자체 호스팅은 운영 전 별도 완료해야 합니다.
