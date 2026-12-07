import React from 'react';

import {courseTitle,studentSummary} from '../lib/status.js';
import {Chevron,Count,StatusChip} from '../components/UI.jsx';

export default function StudentHome({store,onNew,onOpen,go}){
 const {db,me,live}=store,{fixes,recent,mine,approvedCourses,pendingEnrollments}=studentSummary(db,me);
 const openFixes=()=>fixes.length===1?onOpen(fixes[0].id,'student'):go('requests','보완 요청');
 return <div className="flex flex-col gap-5">
  <div className="px-1 pb-2">
   <p className="mb-1.5 text-[15px] text-muted">{me.name}님, 안녕하세요</p>
   <h1 className="text-[32px] font-extrabold tracking-tight">학생 홈</h1>
  </div>

  <section aria-labelledby="apply-title" className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-white p-7 sm:p-9">
   <div className="min-w-0 flex-[1_1_280px]">
    <h2 id="apply-title" className="mb-2.5 text-[26px] font-extrabold tracking-tight">공인출석계 신청</h2>
    <p className="text-base leading-relaxed text-[#4E5968]">진료확인서를 올려 시작할 수 있어요</p>
   </div>
   <button type="button" onClick={onNew} className="btn primary h-14 w-full min-w-[168px] rounded-2xl px-7 text-[17px] sm:w-auto">신청하기</button>
  </section>

  <section aria-labelledby="todo-title" className="rounded-3xl bg-white px-3 pb-3 pt-6">
   <h2 id="todo-title" className="mb-2 px-4 text-lg font-bold">내가 할 일</h2>
   {fixes.length?<button type="button" onClick={openFixes} className="tap flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
    <span className="min-w-0 flex-1"><span className="block text-base font-bold">보완 필요</span><span className="mt-0.5 block text-sm text-muted">{fixes.length===1?courseTitle(fixes[0])+' · 고쳐서 다시 제출해 주세요':'고쳐서 다시 제출할 신청이 있어요'}</span></span>
    <Count value={fixes.length} label={'보완 필요 '+fixes.length+'건'}/><Chevron/>
   </button>:<p className="px-4 pb-4 pt-1 text-[15px] text-muted">지금 할 일이 없어요</p>}
  </section>

  <div className="flex flex-wrap items-start gap-5">
   <section aria-labelledby="mine-title" className="min-w-0 flex-[999_1_480px] rounded-3xl bg-white px-3 pb-3 pt-6">
    <div className="mb-2 flex items-center justify-between px-4">
     <h2 id="mine-title" className="text-lg font-bold">내 신청</h2>
     {mine.length>0&&<button type="button" onClick={()=>go('requests')} className="rounded-lg py-2 text-sm text-muted hover:text-ink">전체 보기</button>}
    </div>
    {recent.length?recent.map(r=><button type="button" key={r.id} onClick={()=>onOpen(r.id,'student')} className="tap flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
     <span className="min-w-0 flex-1 truncate text-base font-medium">{courseTitle(r)}</span><StatusChip request={r}/>
    </button>):<p className="px-4 pb-4 pt-1 text-[15px] text-muted">아직 신청한 내역이 없어요</p>}
   </section>

   {!live&&<button type="button" onClick={()=>go('enrollments')} className="tap block min-w-0 flex-[1_1_280px] rounded-3xl bg-white px-7 py-6 text-left">
    <span className="flex items-center justify-between gap-3"><span className="text-lg font-bold">내 수업</span><Chevron/></span>
    <span className="mt-4 block text-[15px] text-[#4E5968]">등록된 수업 {approvedCourses}개</span>
    <span className="mt-1.5 block text-[15px] text-muted">{pendingEnrollments?'등록 요청 '+pendingEnrollments+'개 · 교수 승인 대기':'수업을 찾아 등록 요청할 수 있어요'}</span>
   </button>}
  </div>
 </div>;
}
