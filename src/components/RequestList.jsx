import React,{useState} from 'react';
import {Download, Search} from 'lucide-react';

import {visible,state,fmt,csv} from '../lib/domain.js';
import {FILTERS,courseTitle,statusLabel} from '../lib/status.js';
import {Chevron,Empty,ErrorText,StatusChip} from './UI.jsx';

// 전체 목록 화면. 홈에는 요약만 두고 검색·필터·선택 작업은 여기서 한다.
export default function RequestList({store,scope,onOpen,initialFilter='전체'}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(FILTERS.includes(initialFilter)?initialFilter:'전체'),[selected,setSelected]=useState([]),[hidden,setHidden]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const {me,db}=store,role=scope||store.role,archives=db.archives[me.id]||[];
 const all=db.requests.filter(r=>visible(r,role,me.id));
 const rows=all.filter(r=>(hidden?archives.includes(r.id):!archives.includes(r.id))&&(filter==='전체'||state(r)===filter)&&`${r.studentName} ${r.note} ${r.id} ${r.reviews.map(v=>v.courseName).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
 const student=role==='student',team=role==='team',professor=role==='professor',allowed=!['team','professor'].includes(role)||me.roles.includes(role);
 async function run(fn){setBusy(true);setError('');try{await fn();setSelected([]);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const pendingMine=r=>r.reviews.some(v=>v.professorId===me.id&&v.status==='검토 중');
 if(!allowed)return <section className="panel"><Empty title={team?'팀 교수 역할이 없어요':'담당 교수 역할이 없어요'}>이 계정에 배정된 역할만 처리할 수 있어요.</Empty></section>;

 return <section className="panel min-w-0 overflow-hidden">
  <div className="flex flex-wrap gap-2 p-4">
   <div className="relative min-w-0 flex-[999_1_260px]"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true"/><input type="search" aria-label="신청 검색" className="field pl-10" value={query} onChange={e=>setQuery(e.target.value)} placeholder={student?'수업명이나 사유로 검색':'학생 이름, 수업명으로 검색'}/></div>
   <select aria-label="상태 필터" className="field min-w-0 flex-[1_1_180px]" value={filter} onChange={e=>setFilter(e.target.value)}>{FILTERS.map(v=><option key={v} value={v}>{v==='전체'?'모든 상태':statusLabel(v)}</option>)}</select>
   {!student&&<button type="button" aria-label="현재 목록 CSV로 내려받기" title="CSV로 내려받기" className="btn secondary shrink-0 px-3" onClick={()=>csv([['신청번호','이름','수업','사유','상태'],...rows.map(r=>[r.id,r.studentName,r.reviews.map(v=>v.courseName).join(' / '),r.note,statusLabel(state(r))])],'공인출석계_목록.csv')}><Download className="h-4 w-4"/></button>}
  </div>

  {rows.length>0&&<div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line px-5 py-2.5 text-[13px]">
   <label className="flex items-center gap-2"><input type="checkbox" checked={rows.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/>전체 선택</label>
   {selected.length>0&&<>
    <span className="text-muted">{selected.length}건 선택</span>
    {professor&&<button type="button" disabled={busy} className="font-semibold text-brand" onClick={()=>run(async()=>{for(const r of rows.filter(r=>selected.includes(r.id)))for(const v of r.reviews.filter(v=>v.professorId===me.id&&v.status==='검토 중'))await store.act('course',{id:r.id,revision:r.revision,courseId:v.courseId,decision:'확인 완료'});})}>일괄 확인</button>}
    <button type="button" className="text-muted hover:text-ink" disabled={busy} onClick={()=>{if(confirm('완료·반려·취소된 신청을 내 목록에서 숨길까요? 원본은 그대로 남아요.'))run(()=>store.act('archive',{ids:selected}));}}>목록에서 숨기기</button>
   </>}
   <label className="ml-auto flex items-center gap-1.5 text-muted"><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/>숨긴 신청 보기</label>
   {hidden&&<button type="button" className="text-brand" onClick={()=>run(()=>store.act('restore'))}>모두 복원</button>}
  </div>}

  <ul className="px-2 py-2">
   {rows.map(r=>{
    const mine=professor&&pendingMine(r);
    return <li key={r.id} className="tap flex items-center gap-3 rounded-2xl pl-3">
     <input aria-label={courseTitle(r)+' 선택'} type="checkbox" checked={selected.includes(r.id)} onChange={e=>setSelected(v=>e.target.checked?[...v,r.id]:v.filter(id=>id!==r.id))}/>
     <button type="button" className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 py-3 pr-3 text-left" onClick={()=>onOpen(r.id,role)}>
      <span className="min-w-0 flex-1">
       <span className="block truncate text-base font-semibold">{student?courseTitle(r):r.studentName+' · '+courseTitle(r,professor?me.id:'')}</span>
       <span className="mt-0.5 block truncate text-sm text-muted">{(r.start===r.end?fmt(r.start):fmt(r.start)+' ~ '+fmt(r.end))+(r.reason?' · '+r.reason:'')}</span>
      </span>
      {mine?<span className="shrink-0 whitespace-nowrap rounded-lg bg-brand-light px-2.5 py-1.5 text-[13px] font-semibold text-brand">내 확인 차례</span>:<StatusChip request={r}/>}
      <Chevron/>
     </button>
    </li>;
   })}
  </ul>
  {!rows.length&&<Empty title={query||filter!=='전체'?'조건에 맞는 신청이 없어요':'아직 신청이 없어요'}>{query||filter!=='전체'?'검색어나 상태를 바꿔 보세요.':team?'팀 학생이 제출하면 여기에 보여요.':professor?'팀 교수 서명이 끝난 신청이 여기에 보여요.':student?'홈에서 신청하기를 눌러 시작하세요.':''}</Empty>}
  <ErrorText value={error}/>
 </section>;
}
