import React,{useState} from 'react';
import {ChevronRight, Download, File, Search, User} from 'lucide-react';

import {visible,state,fmt,csv} from '../lib/domain.js';
import {Badge,Empty,ErrorText} from './UI.jsx';
import StudentRequestProgress,{getStudentRequestProgress} from './StudentRequestProgress.jsx';
export default function RequestList({store,scope,onOpen,compact=false}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('전체'),[selected,setSelected]=useState([]),[hidden,setHidden]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const {me,db}=store,role=scope||store.role,archives=db.archives[me.id]||[];
 const all=db.requests.filter(r=>visible(r,role,me.id));
 const rows=all.filter(r=>(hidden?archives.includes(r.id):!archives.includes(r.id))&&(filter==='전체'||state(r)===filter)&&`${r.studentName} ${r.note} ${r.id}`.toLowerCase().includes(query.toLowerCase()));
 const student=role==='student',team=role==='team',professor=role==='professor',allowed=!['team','professor'].includes(role)||me.roles.includes(role),Icon=team?User:File;
 async function run(fn){setBusy(true);setError('');try{await fn();setSelected([]);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const pending=all.filter(r=>!r.withdrawn&&(team?r.teamReview.status==='검토 중':professor?r.reviews.some(v=>v.professorId===me.id&&v.status==='검토 중'):!['반려','최종 확인 완료','신청 취소'].includes(state(r)))).length;
 return <section className="panel min-w-0 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 p-5"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded bg-brand-light text-brand"><Icon aria-hidden="true" className="h-4 w-4"/></span><div><h2 className="font-bold">{team?'팀 학생 신청 목록':professor?'강의 학생 신청 목록':'신청서 목록'}</h2><p className="mt-1 text-[11px] text-muted">{team?'담당 팀 학생 · 서명 후 승인':professor?'팀교수 승인 후 전달 · 수업별 확인':'제출 내역과 처리 상태'}</p></div></div><span className="rounded bg-paper px-2 py-1 text-xs text-muted">대기 <strong className="text-brand">{pending}</strong>건</span></div><div className="flex divide-x divide-line border-y border-line bg-paper/50 text-center">{[['전체',all.length],['진행 중',pending],['완료',all.filter(r=>state(r)==='최종 확인 완료').length]].map(([k,n])=><div key={k} className="flex-1 p-3"><p className="text-[11px] text-muted">{k}</p><p className="mt-1 text-xl font-bold tabular-nums">{n}<span className="ml-1 text-[11px] font-normal text-muted">건</span></p></div>)}</div>
 {!allowed?<Empty>{team?'이 계정에 배정된 팀교수 역할이 없습니다.':'이 계정에 배정된 강의교수 역할이 없습니다.'}<br/>페이지는 통합하지만 실제 승인 권한은 따로 검증합니다.</Empty>:<><div className="space-y-3 p-4"><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted" aria-hidden="true"/><input type="search" aria-label={(team?'팀':'강의')+' 신청 검색'} className="field pl-9" value={query} onChange={e=>setQuery(e.target.value)} placeholder="이름, 사유 또는 신청번호 검색"/></div><div className="flex gap-2"><select aria-label="상태 필터" className="field flex-1" value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','팀교수 검토 중','수업별 확인 중','보완 요청','반려','최종 확인 완료','신청 취소'].map(v=><option key={v}>{v}</option>)}</select><button type="button" aria-label="현재 신청 목록 내려받기" className="btn secondary shrink-0" onClick={()=>csv([['신청번호','이름','사유','상태'],...rows.map(r=>[r.id,r.studentName,r.note,state(r)])],'공인출석계_목록.csv')}><Download className="h-4 w-4"/></button></div></div><div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-line px-4 py-3 text-[11px]"><label className="flex items-center gap-2"><input type="checkbox" checked={!!rows.length&&rows.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/>전체 선택</label><span className="text-muted">{selected.length}건</span>{professor&&<button type="button" disabled={busy||!selected.length} className="font-semibold text-brand" onClick={()=>run(async()=>{for(const r of rows.filter(r=>selected.includes(r.id)))for(const v of r.reviews.filter(v=>v.professorId===me.id&&v.status==='검토 중'))await store.act('course',{id:r.id,revision:r.revision,courseId:v.courseId,decision:'확인 완료'});})}>일괄 확인</button>}<button type="button" className="text-brand" disabled={busy||!selected.length} onClick={()=>{if(confirm('완료·반려·취소 항목을 내 목록에서 숨길까요? 원본은 보존됩니다.'))run(()=>store.act('archive',{ids:selected}));}}>목록 삭제</button><label className="ml-auto flex items-center gap-1 text-muted"><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/>숨긴 내역</label>{hidden&&<button type="button" onClick={()=>run(()=>store.act('restore'))}>복원</button>}</div><div className={student?'grid gap-3 bg-paper/50 p-3 xl:grid-cols-2':compact?'max-h-[700px] divide-y divide-line overflow-y-auto':'divide-y divide-line'}>
 {rows.map(r=>{
  const status=state(r);
  const progress=student?getStudentRequestProgress(r,status):null;
  return <article key={r.id} className={student?'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-lg border border-line bg-white p-4':'flex gap-3 p-4 hover:bg-paper'}>
   <input aria-label={r.note+' 선택'} type="checkbox" className="mt-1" checked={selected.includes(r.id)}
    onChange={e=>setSelected(value=>e.target.checked?[...value,r.id]:value.filter(id=>id!==r.id))}/>
   <button type="button" className="min-w-0 flex-1 text-left" onClick={()=>onOpen(r.id,role)}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
     <span className="text-xs font-bold">{r.studentName}</span>
     {progress?<span className={'rounded-full px-2 py-1 text-[11px] font-semibold '+progress.badgeClass}>{progress.label}</span>:<Badge value={status}/>}
    </div>
    <h3 className={'line-clamp-2 text-sm font-semibold leading-6 '+(status==='최종 확인 완료'&&!student?'text-muted line-through':'')}>{r.note||r.reason}</h3>
    <p className="mt-2 truncate text-xs text-muted">{r.reviews.filter(v=>!professor||v.professorId===me.id).map(v=>v.courseName).join(', ')}</p>
    <p className="mt-3 text-[11px] text-muted">{r.start===r.end&&student?fmt(r.start):fmt(r.start)+' ~ '+fmt(r.end)}</p>
   </button>
   <button type="button" aria-label="신청 상세 보기" className="self-center text-muted" onClick={()=>onOpen(r.id,role)}><ChevronRight className="h-4 w-4"/></button>
   {progress&&<div className="col-span-2 col-start-2 border-t border-line pt-2"><StudentRequestProgress progress={progress} compact/></div>}
  </article>;
 })}
</div>{!rows.length&&<Empty>{query||filter!=='전체'?'검색어나 상태 필터를 변경하세요.':team?'담당 팀 학생이 제출하면 이곳에 표시됩니다.':professor?'팀교수의 서명 승인이 끝나면 전달됩니다.':'신청 버튼으로 공인출석계를 제출하세요.'}</Empty>}<ErrorText value={error}/><p className="border-t border-line p-4 text-[11px] text-muted">총 {rows.length}건 · 기록은 목록 삭제로 지워지지 않습니다.</p></>}
 </section>;
}
