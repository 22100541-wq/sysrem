import React,{useState} from 'react';
import {Download, Search} from 'lucide-react';

import {visible,state,csv} from '../lib/domain.js';
import {GROUPS,courseTitle,groupKey,shortPeriod,statusLabel,submittedLabel} from '../lib/status.js';
import {Chevron,Empty,ErrorText,StatusChip} from './UI.jsx';

// 전체 목록 화면. 위쪽 탭으로 끝난 것·아직인 것을 나눠 보고, 아래 표에서 결석일·신청일·상태를 한 줄에 본다.
const COLS='sm:grid sm:grid-cols-[minmax(0,1fr)_150px_96px_164px_20px] sm:items-center sm:gap-4';

export default function RequestList({store,scope,onOpen,initialFilter='all'}){
 const {me,db}=store,role=scope||store.role,archives=db.archives[me.id]||[];
 const student=role==='student',team=role==='team',professor=role==='professor',allowed=!['team','professor'].includes(role)||me.roles.includes(role);
 const groups=GROUPS.filter(g=>!g.professorOnly||team||professor);
 const first=groupKey(initialFilter);
 const [query,setQuery]=useState(''),[group,setGroup]=useState(groups.some(g=>g.key===first)?first:'all'),[selected,setSelected]=useState([]),[hidden,setHidden]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(fn){setBusy(true);setError('');try{await fn();setSelected([]);}catch(e){setError(e.message);}finally{setBusy(false);}}

 const myTurn=r=>!r.withdrawn&&(team?r.teamReview.professorId===me.id&&r.teamReview.status==='검토 중'
  :professor&&r.teamReview.status==='승인 완료'&&r.reviews.some(v=>v.professorId===me.id&&v.status==='검토 중'));
 const inGroup=(r,key)=>key==='mine'?myTurn(r):GROUPS.find(g=>g.key===key).test(state(r));
 const pool=db.requests.filter(r=>visible(r,role,me.id)&&(hidden?archives.includes(r.id):!archives.includes(r.id)))
  .sort((a,b)=>String(b.submitted||'').localeCompare(String(a.submitted||''))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
 const counts=Object.fromEntries(groups.map(g=>[g.key,pool.filter(r=>inGroup(r,g.key)).length]));
 const q=query.trim().toLowerCase();
 const rows=pool.filter(r=>inGroup(r,group)&&(!q||`${r.studentName} ${r.note} ${r.reason} ${r.id} ${r.reviews.map(v=>v.courseName).join(' ')}`.toLowerCase().includes(q)));
 const groupLabel=groups.find(g=>g.key===group)?.label;

 if(!allowed)return <section className="panel"><Empty title={team?'팀 교수 역할이 없어요':'담당 교수 역할이 없어요'}>이 계정에 배정된 역할만 처리할 수 있어요.</Empty></section>;

 return <div className="min-w-0">
  <div role="tablist" aria-label="상태별 보기" className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
   {groups.map(g=>{
    // 빨간 배지는 지금 보는 사람이 처리할 묶음에만: 학생은 보완 필요, 교수는 내 차례
    const on=g.key===group,n=counts[g.key],urgent=g.key==='fix'?student:g.urgent;
    return <button type="button" role="tab" key={g.key} aria-selected={on} onClick={()=>{setGroup(g.key);setSelected([]);}}
     className={'flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[15px] transition-colors '+(on?'bg-ink font-bold text-white':'bg-white font-medium text-[#4E5968] ring-1 ring-line hover:bg-[#F9FAFB]')}>
     {g.label}
     {urgent&&n>0&&!on?<span className="count h-5 min-w-5 px-1.5 text-xs">{n}</span>
      :<span className={'text-sm tabular-nums '+(on?'text-white/70':'text-muted')}>{n}</span>}
    </button>;
   })}
  </div>

  <section className="panel min-w-0 overflow-hidden" aria-label={groupLabel+' 신청 목록'}>
   <div className="flex flex-wrap gap-2 p-4">
    <div className="relative min-w-0 flex-[999_1_260px]"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true"/><input type="search" aria-label="신청 검색" className="field pl-10" value={query} onChange={e=>setQuery(e.target.value)} placeholder={student?'수업명이나 사유로 검색':'학생 이름, 수업명으로 검색'}/></div>
    {!student&&<button type="button" aria-label="현재 목록 CSV로 내려받기" title="CSV로 내려받기" className="btn secondary shrink-0 px-3" onClick={()=>csv([['신청번호','이름','수업','결석 시작','결석 종료','신청일','상태'],...rows.map(r=>[r.id,r.studentName,r.reviews.map(v=>v.courseName).join(' / '),r.start,r.end,r.submitted,statusLabel(state(r))])],'공인출석계_목록.csv')}><Download className="h-4 w-4"/></button>}
   </div>

   {rows.length>0&&<div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-5 py-2.5 text-[13px]">
    <label className="flex items-center gap-2"><input type="checkbox" checked={rows.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/>전체 선택</label>
    {selected.length>0&&<>
     <span className="text-muted">{selected.length}건 선택</span>
     {professor&&<button type="button" disabled={busy} className="font-semibold text-brand" onClick={()=>run(async()=>{for(const r of rows.filter(r=>selected.includes(r.id)))for(const v of r.reviews.filter(v=>v.professorId===me.id&&v.status==='검토 중'))await store.act('course',{id:r.id,revision:r.revision,courseId:v.courseId,decision:'확인 완료'});})}>일괄 확인</button>}
     <button type="button" className="text-muted hover:text-ink" disabled={busy} onClick={()=>{if(confirm('완료·반려·취소된 신청을 내 목록에서 숨길까요? 원본은 그대로 남아요.'))run(()=>store.act('archive',{ids:selected}));}}>목록에서 숨기기</button>
    </>}
    <label className="ml-auto flex items-center gap-1.5 text-muted"><input type="checkbox" checked={hidden} onChange={e=>{setHidden(e.target.checked);setSelected([]);}}/>숨긴 신청 보기</label>
    {hidden&&<button type="button" className="text-brand" onClick={()=>run(()=>store.act('restore'))}>모두 복원</button>}
   </div>}

   {rows.length>0&&<div aria-hidden="true" className={'hidden border-y border-line bg-[#F9FAFB] py-2.5 pl-[52px] pr-5 text-[13px] font-medium text-muted '+COLS}>
    <span>{student?'수업':'학생 · 수업'}</span><span>결석일</span><span>신청일</span><span>상태</span><span/>
   </div>}

   <ul className="px-2 py-2">
    {rows.map(r=>{
     const turn=!student&&myTurn(r),title=student?courseTitle(r):r.studentName+' · '+courseTitle(r,professor?me.id:'');
     return <li key={r.id} className="tap flex items-center gap-3 rounded-2xl pl-3">
      <input aria-label={title+' 선택'} type="checkbox" checked={selected.includes(r.id)} onChange={e=>setSelected(v=>e.target.checked?[...v,r.id]:v.filter(id=>id!==r.id))}/>
      <button type="button" className={'flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-3 pr-3 text-left '+COLS} onClick={()=>onOpen(r.id,role)}>
       <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">{title}</span>
        {r.reason&&<span className="mt-0.5 hidden truncate text-sm text-muted sm:block">{r.reason}{r.revision>1&&' · '+r.revision+'차 제출'}</span>}
        <span className="mt-1 block text-[13px] leading-5 text-muted sm:hidden">신청 {submittedLabel(r.submitted)}<br/>결석 {shortPeriod(r.start,r.end)}</span>
       </span>
       <span className="hidden text-[15px] sm:block">{shortPeriod(r.start,r.end)}</span>
       <time dateTime={r.submitted} className="hidden text-[15px] tabular-nums sm:block">{submittedLabel(r.submitted)}</time>
       <span className="flex justify-end sm:justify-start">{turn?<span className="whitespace-nowrap rounded-lg bg-brand-light px-2.5 py-1.5 text-[13px] font-semibold text-brand">내 차례</span>:<StatusChip request={r}/>}</span>
       <Chevron/>
      </button>
     </li>;
    })}
   </ul>
   {!rows.length&&<Empty title={q?'검색 결과가 없어요':pool.length?`${groupLabel} 신청이 없어요`:hidden?'숨긴 신청이 없어요':'아직 신청이 없어요'}>
    {q?'다른 검색어로 찾아보세요.':pool.length?'다른 탭을 눌러 보세요.':team?'팀 학생이 제출하면 여기에 보여요.':professor?'팀 교수 서명이 끝난 신청이 여기에 보여요.':student?'홈에서 신청하기를 눌러 시작하세요.':''}
   </Empty>}
   <ErrorText value={error}/>
  </section>
 </div>;
}
