import React from 'react';

import {courseTitle,professorSummary} from '../lib/status.js';
import {Chevron,Count,StatusChip} from '../components/UI.jsx';

// 교수 홈: 처리할 일이 가장 먼저, 최근 신청은 가볍게.
export default function ProfessorPage({store,onOpen,go}){
 const {db,me,live}=store,s=professorSummary(db,me,live);
 const rows=[
  s.team&&{key:'sign',label:'팀 학생 서명',hint:'증빙을 보고 PDF에 서명해 주세요',count:s.sign.length,to:()=>s.sign.length===1?onOpen(s.sign[0].id,'team'):go('team','팀교수 검토 중')},
  s.professor&&{key:'check',label:'담당 수업 확인',hint:'내 수업의 공인출석계를 확인해 주세요',count:s.check.length,to:()=>s.check.length===1?onOpen(s.check[0].id,'professor'):go('classes','수업별 확인 중')},
  s.professor&&!live&&{key:'enroll',label:'수강 등록 요청',hint:'학생이 보낸 수업 등록을 승인해 주세요',count:s.enroll.length,to:()=>go('enrollments')},
 ].filter(Boolean);
 return <div className="flex flex-col gap-5">
  <div className="px-1 pb-2">
   <p className="mb-1.5 text-[15px] text-muted">{me.name} 교수님, 안녕하세요</p>
   <h1 className="text-[32px] font-extrabold tracking-tight">교수 홈</h1>
  </div>

  <section aria-labelledby="todo-title" className="rounded-3xl bg-white px-3 pb-3 pt-7 shadow-[0_2px_12px_rgba(25,31,40,0.06)] sm:px-4 sm:pt-8">
   <div className="px-4 pb-4 sm:px-5">
    <h2 id="todo-title" className="mb-2 text-[26px] font-extrabold tracking-tight">처리할 일</h2>
    <p className="text-base text-[#4E5968]">{s.total?`확인을 기다리는 일이 ${s.total}건 있어요`:'지금 처리할 일이 없어요'}</p>
   </div>
   <div className="divide-y divide-paper">
    {rows.map(row=><button type="button" key={row.key} onClick={row.to} className="tap flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left sm:px-5">
     <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{row.label}</span><span className="mt-0.5 block text-sm text-muted">{row.hint}</span></span>
     <Count value={row.count} label={row.label+' '+row.count+'건'}/><Chevron/>
    </button>)}
   </div>
  </section>

  <section aria-labelledby="recent-title" className="px-1 pt-4">
   <h2 id="recent-title" className="mb-2 text-base font-bold text-[#4E5968]">최근 신청</h2>
   {s.recent.length?<div className="rounded-2xl bg-white p-1.5">
    {s.recent.map(({request:r,scope})=><button type="button" key={r.id} onClick={()=>onOpen(r.id,scope)} className="tap flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-3 py-2 text-left">
     <span className="w-[72px] shrink-0 text-[15px] font-medium">{r.studentName}</span>
     <span className="min-w-0 flex-[1_1_160px] truncate text-[15px] text-[#4E5968]">{courseTitle(r,scope==='professor'?me.id:'')}</span>
     <StatusChip request={r} plain/>
    </button>)}
   </div>:<p className="text-[15px] text-muted">아직 받은 신청이 없어요</p>}
  </section>
 </div>;
}
