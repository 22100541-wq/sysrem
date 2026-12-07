# 한동대학교 공인출석계 통합 개발판 3.2

## 이번 변경
- 교수 페이지 하나에서 왼쪽 팀 학생 / 오른쪽 강의 학생 목록 표시.
- 좁은 화면은 팀 목록 다음 강의 목록 순서로 표시.
- 학생 서명 제거, 팀교수 PDF 내부 서명 필수 유지.
- 로그인 버튼 아래 회원가입.
- 가입 유형 먼저 선택.
- 학생 가입: 학교 이메일 인증, 학번, 학부, 등록 학기 수 1~10, RC, 비밀번호, 동의.
- 학생 이름과 담당 팀교수는 로그인 후 내 정보에서 확인.
- 가입 정보를 DB에 저장하고 최초 기본 정보 화면에 자동 표시.
- 내 정보에서 학부·학기·RC·팀교수·전공 수정.
- 학번은 관리자 변경 요청, 이메일은 재인증.
- 교수 가입: RC → 학부 → 등록 명단의 본인 → 공식 이메일 인증.
- 교수의 강의 생성·수정·삭제 지원.
- 신청 이력이 있는 강의 삭제는 비활성화.
- 이전 학생 스냅샷·PDF·서명·처리 이력 보존.

## 실행
Node.js 20.19 이상 또는 22.12 이상 권장.

npm install
npm run dev
npm test
npm run build

환경변수가 없으면 실제 인증과 구분되는 로컬 시연입니다.
실제 진료자료나 개인정보를 로컬 시연에 입력하지 마세요.

## 파일 구조
src/pages: 로그인, 내 정보, 교수 통합 신청 화면, 신청 폼, 상세, 강의, 관리자, 안내.
src/components: 공통 UI, 두 종류의 신청 목록, PDF, 첨부 미리보기, 팀교수 서명.
src/services: 로컬 저장소, 파일, API, PDF.
src/styles/index.css: 공통 CSS.
supabase/functions: 인증·가입·서버 권한·문서 처리·메일.
supabase/migrations: 데이터베이스 및 비공개 파일 정책.

## 기존 자료
기존 localStorage 키 handong-attendance-local-v4 및 IndexedDB를 유지합니다.
등록 학기 수가 없던 학생은 로그인 후 내 정보 확인으로 이동합니다.
학년이나 학번으로 등록 학기 수를 추정하지 않습니다.
기존 PDF의 학생 서명을 삭제하거나 문서를 변조하지 않습니다.
새 신청·재제출에서는 학생 서명을 수집하지 않습니다.

기존 Supabase를 사용했다면 백업 후 개발 환경에서 004 SQL을 먼저 검토하세요.
기존 분반·대기 강의 요청의 중복이 있으면 고유 인덱스 적용 전 정리해야 합니다.
마이그레이션과 서버 함수, _shared 파일을 함께 배포하세요.
기존 원본·서명 파일은 삭제하지 않습니다.

## Supabase 설정
1. SQL Editor에서 migrations/004_unified_professor.sql 실행.
2. seed.sql 실행.
3. Authentication Site URL 설정.
4. .env.example을 .env.local로 복사.
5. 공개 URL·anon 키만 프런트엔드에 입력.

VITE_SUPABASE_URL=https://실제프로젝트참조값.supabase.co
VITE_SUPABASE_ANON_KEY=실제공개anon키

서비스 역할 키와 비밀값을 프런트엔드에 넣지 마세요.

supabase link --project-ref 실제프로젝트참조값
supabase functions deploy attendance-api --no-verify-jwt

공개 인증 API 때문에 verify_jwt=false를 사용하나,
보호 작업은 함수 내부에서 getUser·활성 계정·역할을 검증합니다.
클라이언트 테이블 직접 접근은 차단합니다.

supabase secrets set APP_ORIGIN=https://실제서비스주소
supabase secrets set OTP_SECRET=32자이상의암호학적무작위비밀값
supabase secrets set RESEND_API_KEY=실제발송키
supabase secrets set MAIL_FROM="공인출석계 <attendance@인증한도메인>"
supabase secrets set TEST_MODE=true
supabase secrets set MAIL_MODE=test
supabase secrets set TEST_MAIL_TO=동의받은테스트수신주소
supabase secrets set CRON_SECRET=32자이상의별도무작위비밀값

APP_ORIGIN 끝에 /를 붙이지 않습니다.
가입 OTP는 실제 가입 주소로 보내고, 일반 알림은 테스트 수신 주소로 제한합니다.
인증번호 5분·재발송 60초·최대 입력 5회·주소별 시간당 발송 제한을 적용합니다.
인증번호는 HMAC 해시만 저장합니다.
학교 도메인·학번 고유값·교수 명단 ID를 서버에서도 검사합니다.
추가 IP 제한·CAPTCHA·메일 남용 방지는 운영 전 설정해야 합니다.

## 최초 관리자
정상 학교 이메일 가입을 마친 사용자 UUID만 직접 확인하여 지정합니다.

update public.att_profiles
set roles=array['admin']::text[]
where id='확인한-auth-users-UUID';

## 공식 데이터
교수진 원본 이미지 6개 및 실제 학부·전공·개설 강의 자료가 필요합니다.
화면에서 학부 직접 입력은 가능하지만 공식 명단 확인을 뜻하지 않습니다.
관리자 CSV 양식으로 명단·출처·확인 날짜를 등록하세요.
교수 이메일을 이름으로 추정하지 않습니다.
등록 데이터 이메일 확인과 실제 소유 인증은 다릅니다.
RC·학부·교수 선택 시 서버 디렉터리 이메일로만 OTP를 발송합니다.
교수 계정은 관리자 승인 전 기능을 사용할 수 없습니다.
역할은 기존 team/professor 코드로 유지하되 교수 페이지는 하나입니다.

로뎀 RC / 이예찬 / TEST-PROF-001
22100541@handong.ac.kr
테스트 전용이며 실제 이메일 인증·관리자 승인을 생략하지 않습니다.
테스트 명단은 TEST_MODE=true일 때만 표시합니다.
같은 이메일로 학생·교수를 시험하려면 별도 개발 프로젝트를 사용하세요.

## 강의
교수는 본인 강의만 관리합니다.
운영 모드에서는 생성·수정·담당 변경이 관리자 검증 대기로 저장됩니다.
승인 강의만 학생 수업 선택 목록에 반영합니다.
로컬 및 테스트 모드의 로뎀 계정 강의는 즉시 반영합니다.
본인 강의 삭제는 서버 RPC로 검증합니다.
신청 이력이 있으면 비활성화하고 없으면 강의 테이블에서 삭제합니다.
동일 학년도·학기·과목코드·분반 중복을 차단합니다.
강의 데이터가 변경되어도 과거 신청서의 수업 스냅샷은 유지합니다.

## PDF·파일
학생 서명은 필요하지 않습니다.
직접 첨부 원문, 제출용 부속 페이지 포함 원본, 팀교수 서명본은 분리 보관합니다.
팀교수 서명본은 서버가 원본 해시 확인 후 생성합니다.
비공개 evidence 버킷:
학생UUID/manual
학생UUID/evidence
학생UUID/original
교수UUID/team-signed

원본 PDF와 증빙을 이메일에 첨부하지 않습니다.
학생 본인, 담당 팀교수, 팀 승인 후 해당 수업 교수, 관리자의 접근을 검사합니다.
해시 및 이미지 서명은 인증서 기반 법적 전자서명이나 악성코드 검사를 대신하지 않습니다.
학생은 보완 요청이나 승인 전 검토 상태에서만 새 버전으로 수정합니다.

## 메일 발송 예약
1~5분마다 서버 예약 작업에서 다음 엔드포인트를 호출하세요.
내부 알림은 DB에 저장되고 프런트엔드는 12초 간격으로 갱신합니다.

POST https://프로젝트참조값.supabase.co/functions/v1/attendance-api
Content-Type: application/json
x-cron-secret: 서버비밀값

{"action":"dispatch","args":{}}

발송 선점·최대 5회 재시도·교수별 중복 키·Resend idempotency 키를 사용합니다.
모든 장애 상황의 영구 exactly-once를 보장하지 않습니다.

학교 승인과 참여자 동의 후:
MAIL_MODE=production
SCHOOL_APPROVED=true
TEST_MODE=false

## 배포 및 검증
npm run build 후 dist를 HTTPS 호스팅에 배포하세요.
PWA는 정적 자원만 캐시하고 민감 API·PDF·증빙은 런타임 캐시하지 않습니다.
단위 테스트는 포함했지만 이 대화에서 실행하지 않았습니다.
실제 이메일 수신·두 기기 공유·동시 승인·파일 권한·백업 복원은 별도 검증해야 합니다.
운영 전 MFA, 개인정보 보유·파기, 파일 격리, 의존성 보안 점검, 감사 기록 정책이 필요합니다.
HISNet 직접 연동·TA 기능·공식 출석 변경·교무팀 결재권은 구현하지 않습니다.

## 로컬 개발 화면

`npm install` 후 `npm run dev`로 실행하고 터미널에 표시되는 주소를 엽니다.
루트 화면에는 원본의 파일 보기와 ZIP 다운로드 메뉴가 포함됩니다.
원본 단일 HTML도 프로젝트 폴더에 보관되어 있습니다.
브라우저 저장소는 출처별로 구분되므로 원본 HTML을 파일로 열었거나 이전 주소·포트가 달랐다면 새 주소에서 기존 데모 데이터가 자동으로 보이지 않을 수 있습니다.
