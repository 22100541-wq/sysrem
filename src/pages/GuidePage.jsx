import React,{useState} from 'react';
import {ChevronDown} from 'lucide-react';

const items=[
 ['교수님 화면 구성','교수님 신청 현황 하나에서 왼쪽에는 팀 학생, 오른쪽에는 강의 학생 신청을 표시합니다. 좁은 화면에서는 팀 학생 목록 다음 강의 학생 목록이 이어집니다. 페이지 구분은 없지만 실제 팀 승인·수업 확인 권한은 서버에서 검증합니다.'],
 ['학생 회원가입','학생 유형 선택 → 학교 이메일 인증 → 학번·학부·등록 학기 수(1~10)·RC → 비밀번호·동의 순서입니다. 이름과 담당 팀교수는 로그인 후 내 정보에서 확인합니다. 학년을 등록 학기 수로 자동 추정하지 않습니다.'],
 ['교수님 회원가입','RC와 학부를 선택한 후 등록된 교수 명단에서 본인을 고릅니다. 서버가 교수 ID로 공식 이메일을 조회하고 인증번호를 발송합니다. 이메일 인증과 관리자 승인 전에는 승인 권한을 부여하지 않습니다.'],
 ['학생 서명','학생 서명은 수집하거나 검증하지 않습니다. 팀교수만 이번 신청의 PDF에 직접 서명합니다. 과거 서명 포함 문서와 이력은 삭제하거나 변조하지 않습니다.'],
 ['내 정보 수정','이름·학부·등록 학기 수·RC·팀교수·전공을 수정할 수 있습니다. 학번은 관리자 확인, 이메일은 학교 이메일 재인증 절차를 거칩니다. 이전 신청서에는 제출 당시 정보가 유지됩니다.'],
 ['강의 생성·수정·삭제','본인 강의만 관리할 수 있습니다. 운영 환경에서는 생성·수정·담당 변경을 관리자 검증 후 반영합니다. 신청 이력이 있는 강의 삭제는 비활성화로 처리합니다.'],
 ['서류·전자서명','직접 첨부한 공인출석계 원문을 보존하고 프로젝트용 팀교수 서명 부속 페이지를 추가합니다. 실제 PDF 내부에 서명을 삽입하고 원본과 서명본의 해시를 별도로 저장합니다. 인증서 기반 법적 전자서명을 대신하지 않습니다.'],
 ['서버 연결과 이메일','이 HTML은 로컬 시연과 분리 소스 ZIP을 제공합니다. 실제 인증메일, 다른 기기 공유, 비공개 파일 권한은 Supabase 서버 배포·Resend 설정 후 사용합니다. 내부 알림은 주기적으로 새로 조회합니다.'],
 ['공식 자료와 운영 준비','공식 교수진 이미지 6개, 공식 전공·강의 원본은 현재 포함되지 않았습니다. 학교 승인·개인정보 정책·MFA·파일 악성코드 검사·백업·실제 통합 테스트가 필요합니다.'],
 ['구현하지 않는 기능','TA 기능, HISNet 직접 연동, 학교 공식 출석 기록 자동 변경, 교무팀·팀장·처장 결재권 임의 부여는 제공하지 않습니다.']
];
export default function GuidePage(){
 const [open,setOpen]=useState(0);
 return <section className="panel max-w-5xl p-5 sm:p-7"><h2 className="text-xl font-bold">이용 안내·운영 준비 현황</h2><p className="my-4 text-sm leading-7 text-muted">기능 코드와 실제 운영·공식 확인·테스트 완료는 구분합니다.</p><div className="divide-y divide-line border-y border-line">{items.map(([q,a],i)=><section key={q}><h3><button type="button" aria-expanded={open===i} className="flex w-full justify-between gap-4 py-5 text-left font-semibold" onClick={()=>setOpen(open===i?null:i)}>{q}<ChevronDown aria-hidden="true" className={'h-4 w-4 shrink-0 '+(open===i?'rotate-180':'')}/></button></h3>{open===i&&<p className="max-w-3xl pb-5 text-sm leading-7 text-muted">{a}</p>}</section>)}</div></section>;
}
