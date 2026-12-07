import React from 'react';
import {Check} from 'lucide-react';

const steps=['신청 접수','팀교수 검토','수업별 확인'];

export function getStudentRequestProgress(request,status){
 const teamApproved=request.teamReview.status==='승인 완료';
 const count=request.reviews.filter(({status})=>['확인 완료','승인 완료'].includes(status)).length;
 const complete=status==='최종 확인 완료';
 const stopped=['반려','신청 취소'].includes(status);
 const confirmedChecks=teamApproved?count+1:0;
 const percent=complete?100:Math.min(99,Math.floor(confirmedChecks/(request.reviews.length+1)*100));
 const badges={
  '팀교수 검토 중':['팀교수 서명 대기','bg-amber-50 text-amber-900'],
  '수업별 확인 중':['강의 담당 교수 확인 대기','bg-amber-50 text-amber-900'],
  '보완 요청':['학생 재제출 대기','bg-amber-50 text-amber-900'],
  '최종 확인 완료':['최종 확인 완료','bg-emerald-50 text-emerald-800'],
  '반려':['신청 반려','bg-rose-50 text-rose-800'],
  '신청 취소':['신청 취소','bg-slate-100 text-slate-700'],
 };
 const [label,badgeClass]=badges[status];
 return {teamApproved,count,complete,stopped,percent,label,badgeClass,rejected:status==='반려'};
}

export default function StudentRequestProgress({progress,compact=false}){
 const {teamApproved,complete,stopped,percent,rejected}=progress;
 const activeStep=teamApproved?2:1;
 return <section aria-label="신청 진행 단계" className={compact?'min-w-0':'px-1 py-1 sm:px-3'}>
  <p className="mb-2 text-right text-xs font-semibold tabular-nums text-muted">확인 진행률 {percent}%</p>
  <ol className="relative grid grid-cols-3 gap-1 text-center">
   <li aria-hidden="true" className={'pointer-events-none absolute left-[16.67%] right-[16.67%] h-0.5 bg-line '+(compact?'top-[9px]':'top-3')}>
    <span className={'block h-full bg-emerald-500 '+(teamApproved?'w-full':'w-1/2')}/>
   </li>
   {steps.map((label,index)=>{
    const done=complete||index<activeStep;
    const current=!done&&index===activeStep;
    const tone=done?'border-emerald-600 bg-emerald-600 text-white':current&&!stopped?'border-amber-500 bg-white':current&&rejected?'border-rose-600 bg-white':'border-slate-300 bg-white';
    return <li key={label} aria-current={current&&!stopped?'step':undefined} className="relative">
     <span aria-hidden="true" className={'mx-auto flex items-center justify-center rounded-full border-2 ring-4 ring-white '+(compact?'h-5 w-5 ':'h-6 w-6 ')+tone}>
      {done&&<Check className={compact?'h-3 w-3':'h-4 w-4'}/>}
     </span>
     <span className={'mt-2 block font-semibold text-ink '+(compact?'text-[11px]':'text-xs sm:text-sm')}>{label}</span>
     <span className="sr-only">{done?'완료':current&&!stopped?'현재 단계':stopped?'종료':'대기'}</span>
    </li>;
   })}
  </ol>
 </section>;
}

