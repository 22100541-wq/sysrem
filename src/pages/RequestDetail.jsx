import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {Modal,Badge,ErrorText} from '../components/UI.jsx';
import FilePreview from '../components/FilePreview.jsx';
import TeamReview from '../components/TeamReview.jsx';
import DocumentTabs from '../components/DocumentTabs.jsx';
import {ActionRow,Card,Facts,Fold,Folds,ReasonForm,ReviewGrid,ReviewHeader} from '../components/ReviewLayout.jsx';
import {courseTitle,dayLabel,periodLabel,statusLabel,statusTone,toneClass} from '../lib/status.js';
import {courseSchedule} from '../lib/enrollment.js';
import StudentRequestProgress,{getStudentRequestProgress} from '../components/StudentRequestProgress.jsx';
import {state,editable,fmt} from '../lib/domain.js';
import {generatedAttendanceName} from '../services/attendance-form.js';

const progressTone={
 done:{card:'border-emerald-200 bg-emerald-50 text-emerald-800',bar:'bg-emerald-600'},
 active:{card:'border-amber-200 bg-amber-50 text-amber-900',bar:'bg-amber-600'},
 attention:{card:'border-rose-200 bg-rose-50 text-rose-800',bar:'bg-rose-600'},
 waiting:{card:'border-slate-200 bg-slate-50 text-slate-700',bar:'bg-slate-500'},
};

function StudentRequestDetail({request,status,teamName,professors,logs,canEdit,busy,error,onClose,onEdit,onWithdraw,onFile}){
 const {teamReview,reviews}=request;
 const progress=getStudentRequestProgress(request,status);
 const {count,complete,stopped}=progress;
 const needsChanges=status==='보완 요청';
 const feedbackStatus=needsChanges?'보완 요청':status==='반려'?'반려':'';
 const comments=feedbackStatus ? [
  ...(teamReview.status===feedbackStatus&&teamReview.feedback?[{id:'team',source:'팀교수',text:teamReview.feedback}]:[]),
  ...reviews.filter(row=>row.status===feedbackStatus&&row.feedback).map(row=>({id:row.courseId,source:row.courseName,text:row.feedback})),
 ] : [];
 const student=request.studentSnapshot||{name:request.studentName};
 const signed=request.artifacts?.signed;
 const documents=[
  ...(signed?[{file:signed,label:'팀교수 서명본 PDF'}]:[]),
  ...(request.artifacts?.original?[{file:request.artifacts.original,label:'공인출석계 원본 PDF'}]:[]),
  ...(request.manual?[{file:request.manual,label:request.manual.name===generatedAttendanceName?'자동 작성한 공인출석계':'직접 첨부한 원문'}]:[]),
  ...(request.evidence||[]).map(file=>({file,label:file.name})),
 ];
 const period=request.start===request.end?fmt(request.start):fmt(request.start)+' ~ '+fmt(request.end);
 const courseSummary=reviews.length>2
  ? reviews.slice(0,2).map(row=>row.courseName).join(', ')+' 외 '+(reviews.length-2)+'개'
  : reviews.map(row=>row.courseName).join(', ');
 const panels={
  '팀교수 검토 중':{title:'팀교수의 서명을 기다리고 있어요',tone:'active'},
  '수업별 확인 중':{title:'강의 담당 교수가 확인하고 있어요',tone:'active',description:'신청 수업 '+reviews.length+'개 중 '+count+'개 확인'},
  '보완 요청':{title:'신청서를 수정해 주세요',tone:'active',description:comments.length?'':'보완 요청을 반영해 신청서를 다시 제출해 주세요.'},
  '최종 확인 완료':{title:'모든 수업의 확인이 끝났어요',tone:'done'},
  '반려':{title:'공인출석계가 반려됐어요',tone:'attention'},
  '신청 취소':{title:'신청이 취소됐어요',tone:'waiting'},
 };
 const panel=panels[status];
 const disclosure='rounded-lg border border-line bg-white';
 const summaryClass='cursor-pointer px-4 py-3 font-semibold';

 return <Modal title="공인출석계 상세" wide backLabel="내 신청 목록" busy={busy} onClose={onClose}>
  <div className="space-y-4">
   <section aria-label="현재 상태" className={'rounded-xl border p-4 sm:p-5 '+progressTone[panel.tone].card}>
    <div className="flex flex-wrap items-center justify-between gap-4">
     <div className="min-w-0 flex-1">
      <span className="inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-bold">{progress.label}</span>
      <h3 className="mt-2 text-xl font-bold text-ink sm:text-2xl">{panel.title}</h3>
      {panel.description&&<p className="mt-2 text-sm">{panel.description}</p>}
      {!!comments.length&&<ul className="mt-2 space-y-1 text-sm">
       {comments.map(item=><li key={item.id} className="whitespace-pre-wrap break-words"><strong>{item.source} {feedbackStatus}</strong> · {item.text}</li>)}
      </ul>}
     </div>
     {needsChanges&&canEdit&&<button type="button" disabled={busy} className="btn primary" onClick={onEdit}>신청서 수정하기</button>}
     {complete&&signed&&<button type="button" className="btn primary" onClick={()=>onFile(signed)}>서명본 보기</button>}
    </div>
   </section>

   <StudentRequestProgress progress={progress}/>

   <section className="rounded-lg border border-line p-4" aria-labelledby="student-summary">
    <h3 id="student-summary" className="mb-2 font-bold">신청 요약</h3>
    <dl className="divide-y divide-line rounded border border-line text-sm">
     {[
      ['결석 기간',period],
      ['신청 사유',request.note||request.reasonDescription||request.reason],
      ['신청 수업',courseSummary],
      ['담당 팀교수',teamName],
     ].map(([label,value])=><div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)]">
      <dt className="bg-paper px-3 py-2 font-semibold text-muted">{label}</dt>
      <dd className="min-w-0 px-3 py-2"><span className="line-clamp-2 whitespace-pre-wrap break-words">{value||'미등록'}</span></dd>
     </div>)}
    </dl>
    <details className="mt-3 text-sm">
     <summary className="cursor-pointer text-brand">신청 세부 정보</summary>
     <div className="mt-3 space-y-3 rounded bg-paper p-3">
      <p className="break-all text-xs text-muted">{request.id} · {request.revision}차 · {fmt(request.submitted)}</p>
      <p className="break-words">{[student.name,student.studentNumber,student.department||student.majorDepartment,student.rc].filter(Boolean).join(' · ')}</p>
      <p className="break-words text-xs text-muted">{[
       student.enrolledSemesters&&student.enrolledSemesters+'학기째',student.email,student.major1,student.major2,
      ].filter(Boolean).join(' · ')}</p>
      <p>제{request.reasonCode}호 · {request.reasonDescription} · {request.year}학년도 {request.semester}</p>
      {request.note&&<p className="whitespace-pre-wrap break-words">{request.note}</p>}
      {teamReview.feedback&&!feedbackStatus&&<p className="whitespace-pre-wrap break-words">팀교수 의견 · {teamReview.feedback}</p>}
      {teamReview.approvedAt&&<p>팀교수 승인 {new Date(teamReview.approvedAt).toLocaleString('ko-KR')}</p>}
      <ul className="space-y-2">{reviews.map(row=><li key={row.courseId} className="rounded bg-white p-3">
       <div className="flex flex-wrap justify-between gap-2"><strong>{row.courseName}{row.section&&' · '+row.section+'분반'}</strong><Badge value={row.status}/></div>
       <p className="mt-1 text-xs text-muted">{[row.code,professors.find(item=>item.id===row.professorId)?.name].filter(Boolean).join(' · ')}</p>
       <p className="mt-1 text-xs text-muted">결석 날짜 · {(row.dates||[]).map(fmt).join(', ')||'미등록'}</p>
       {row.feedback&&<p className="mt-1 whitespace-pre-wrap break-words">{row.feedback}</p>}
      </li>)}</ul>
     </div>
    </details>
   </section>

   <details className={disclosure}>
    <summary className={summaryClass}>제출 서류 {documents.length}건</summary>
    <div className="border-t border-line px-4 py-3">
     {documents.length?<ul className="divide-y divide-line">{documents.map(({file,label})=><li key={file.key+':'+label}><button type="button" className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm text-brand" onClick={()=>onFile(file)}><span className="break-all">{label}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true"/></button></li>)}</ul>:<p className="text-sm text-muted">제출된 서류가 없습니다.</p>}
    </div>
   </details>

   <details className={disclosure}>
    <summary className={summaryClass}>처리 이력</summary>
    <div className="space-y-4 border-t border-line px-4 py-3">
     {logs.length?<ol className="space-y-2 text-sm">{logs.map(log=><li key={log.id}>{log.actor} · {log.description||log.action}<span className="block text-xs text-muted">{new Date(log.at).toLocaleString('ko-KR')}</span></li>)}</ol>:<p className="text-sm text-muted">표시할 처리 이력이 없습니다.</p>}
     {(request.history||[]).map(version=><details key={version.revision} className="rounded bg-paper p-3 text-sm">
      <summary className="cursor-pointer font-semibold">{version.revision}차 이전 제출본</summary>
      <p className="mt-2 whitespace-pre-wrap break-words">{version.note}</p>
      <div className="mt-2 flex flex-wrap gap-2">{[version.artifacts?.original,version.artifacts?.signed,...(version.evidence||[])].filter(Boolean).map(file=><button type="button" key={file.key} className="btn secondary" onClick={()=>onFile(file)}>{file.name}</button>)}</div>
     </details>)}
    </div>
   </details>
   <ErrorText value={error}/>
   {!complete&&!stopped&&<div className="flex justify-end gap-4 text-sm">
    {canEdit&&!needsChanges&&<button type="button" disabled={busy} className="text-brand underline" onClick={onEdit}>신청서 수정하기</button>}
    <button type="button" disabled={busy} className="text-muted underline" onClick={onWithdraw}>신청 취소</button>
   </div>}
  </div>
 </Modal>;
}



function ProfessorDetail({store,request:r,role,rows,status,canReviewTeam,canReviewCourse,onOpenSign,onClose,onFile}){
 const [pick,setPick]=useState(null),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const reasonRef=useRef(null);
 useEffect(()=>{if(pick?.decision)reasonRef.current?.focus();},[pick?.decision]);
 const s=r.studentSnapshot||{name:r.studentName},professors=store.db.professors;
 const mine=rows.filter(canReviewCourse),teamName=r.teamReview.signerName||r.teamName||professors.find(p=>p.id===r.teamReview.professorId)?.name;
 const teamDone=r.teamReview.status==='승인 완료',label=statusLabel(status);
 const myTurn=canReviewTeam||mine.length>0;
 const course=courseTitle(r,role==='professor'?store.me.id:'');
 const myDates=[...new Set(rows.flatMap(v=>v.dates||[]))].sort();
 async function decide(row,decision,text=''){
  setBusy(true);setError('');
  try{await store.act('course',{id:r.id,revision:r.revision,courseId:row.courseId,decision,feedback:text});setPick(null);setFeedback('');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const docs=[
  r.artifacts?.signed&&{id:'signed',label:'서명된 공인출석계',file:r.artifacts.signed},
  !r.artifacts?.signed&&r.artifacts?.original&&{id:'original',label:'공인출석계',file:r.artifacts.original},
  ...(r.evidence||[]).map((f,i)=>({id:'e'+i,label:(r.evidence.length>1?'증빙 '+(i+1):'증빙자료'),file:f})),
 ];
 const facts=[
  ['학생',[s.name,s.studentNumber].filter(Boolean).join(' · '),[s.department||s.majorDepartment,s.year&&s.year+'학년'].filter(Boolean).join(' ')],
  ['결석 날짜',role==='professor'&&myDates.length?myDates.map(dayLabel).join(', '):periodLabel(r.start,r.end)],
  role==='professor'?['내 수업',rows.map(v=>v.courseName+(v.section?' '+v.section+'분반':'')).join(', '),rows.map(courseSchedule).filter(v=>v!=='시간 미등록').join(' · ')]
   :['수업',r.reviews.map(v=>v.courseName).join(', ')],
  ['사유',r.reasonDescription?`${r.reasonDescription} (제${r.reasonCode}호)`:r.reason,r.note&&r.note!==r.reason?r.note:''],
  ['팀 교수',teamDone?`${teamName||'팀 교수'} 서명 완료`:`${teamName||'팀 교수'} 서명 대기`,teamDone&&r.teamReview.approvedAt?new Date(r.teamReview.approvedAt).toLocaleDateString('ko-KR'):'',teamDone],
 ];
 const notes=[
  ...(r.teamReview.feedback?[['팀 교수 의견',r.teamReview.feedback]]:[]),
  ...r.reviews.filter(v=>v.feedback).map(v=>[v.courseName+' 의견',v.feedback]),
 ];
 const waiting=r.withdrawn?'학생이 신청을 취소했어요':status==='보완 요청'?'학생이 고쳐서 다시 제출하기를 기다리고 있어요':status==='반려'?'반려된 신청이에요':status==='최종 확인 완료'?'모든 확인이 끝났어요':!teamDone?'팀 교수 서명을 기다리고 있어요':role==='professor'?'내 수업 확인은 끝났어요':'담당 교수 확인을 기다리고 있어요';
 const logs=store.db.logs.filter(l=>l.requestId===r.id).slice(0,20);

 return <Modal title={`${s.name} · ${course}`} wide width="max-w-6xl" busy={busy} onClose={onClose}>
  <ReviewHeader chip={myTurn?(canReviewTeam?'내 서명 차례':'내 확인 차례'):label} chipClass={myTurn?'bg-brand-light text-brand':toneClass[statusTone(status)]}
   subtitle={`${periodLabel(r.start,r.end)} 결석 · ${r.reasonDescription||r.reason||''}`}/>
  <ReviewGrid document={<DocumentTabs key={r.id+':'+r.revision} store={store} items={docs}/>}>
   <Card title="확인할 내용"><Facts items={facts}/></Card>
   {canReviewTeam?<Card title="서명" hint="서명은 PDF의 팀교수 확인 칸에 들어가요" strong>
    <button type="button" className="btn primary h-[54px] w-full rounded-2xl text-base" onClick={onOpenSign}>서명하러 가기</button>
   </Card>
   :mine.length?<Card title="확인 결과" hint={mine.length>1?'수업마다 결과를 남겨 주세요':'결석 날짜가 내 수업과 맞는지 확인해 주세요'} strong>
    <div className="space-y-5">{mine.map(row=><div key={row.courseId}>
     {mine.length>1&&<p className="mb-2 text-[15px] font-semibold">{row.courseName}{row.section&&' · '+row.section+'분반'}</p>}
     {pick?.courseId===row.courseId&&pick.decision
      ?<ReasonForm decision={pick.decision} value={feedback} onChange={setFeedback} busy={busy} inputRef={reasonRef} onCancel={()=>{setPick(null);setFeedback('');}} onSubmit={()=>decide(row,pick.decision,feedback.trim())}/>
      :<ActionRow primary="확인 완료" busy={busy} onPrimary={()=>decide(row,'확인 완료')} onFix={()=>{setPick({courseId:row.courseId,decision:'보완 요청'});setFeedback('');}} onReject={()=>{setPick({courseId:row.courseId,decision:'반려'});setFeedback('');}}/>}
    </div>)}</div>
    {!pick&&<p className="mt-3 text-[13px] text-muted">보완 요청과 반려는 사유를 적어 학생에게 보내요</p>}
    <ErrorText value={error}/>
   </Card>
   :<Card><p className="text-[15px] font-semibold">{waiting}</p>{notes.length>0&&<ul className="mt-3 space-y-2">{notes.map(([k,v],i)=><li key={i} className="rounded-xl bg-paper p-3 text-sm"><span className="block font-semibold">{k}</span><span className="mt-1 block whitespace-pre-wrap break-words">{v}</span></li>)}</ul>}</Card>}
  </ReviewGrid>

  <Folds>
   {r.reviews.length>1||role!=='professor'?<Fold title="신청 수업별 상태" meta={r.reviews.length+'개'}>
    <ul className="divide-y divide-line">{r.reviews.map(v=><li key={v.courseId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
     <span>{v.courseName}{v.section&&' · '+v.section+'분반'}<span className="block text-muted">{professors.find(p=>p.id===v.professorId)?.name||'담당 교수'} · {(v.dates||[]).map(dayLabel).join(', ')}</span></span><Badge value={v.status}/>
    </li>)}</ul>
   </Fold>:null}
   <Fold title="학생 정보 전체" meta="RC · 전공 · 이메일">
    <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">{[['학부',s.department||s.majorDepartment],['등록 학기',s.enrolledSemesters&&s.enrolledSemesters+'학기째'],['RC',s.rc],['이메일',s.email],['1전공',s.major1],['2전공',s.major2],['신청 학기',r.year+'학년도 '+r.semester],['제출일',fmt(r.submitted)+' · '+r.revision+'차']].map(([k,v])=><div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 break-words">{v||'미등록'}</dd></div>)}</dl>
   </Fold>
   {r.manual&&r.manual.name!==generatedAttendanceName&&<Fold title="학생이 첨부한 원문"><button type="button" className="text-sm text-brand underline" onClick={()=>onFile(r.manual)}>{r.manual.name}</button></Fold>}
   <Fold title="처리 이력" meta={logs.length+'건'}>
    {logs.length?<ol className="space-y-2 text-sm">{logs.map(l=><li key={l.id}>{l.actor} · {l.description||l.action}<span className="block text-xs text-muted">{new Date(l.at).toLocaleString('ko-KR')}</span></li>)}</ol>:<p className="text-sm text-muted">아직 이력이 없어요</p>}
   </Fold>
   <Fold title="이전 제출본" meta={r.history?.length?r.history.length+'개':'없음'}>
    {r.history?.length?r.history.map((h,i)=><div key={i} className="mb-3 rounded-xl bg-paper p-3 text-sm"><p className="font-semibold">{h.revision}차 제출본</p><p className="mt-1 whitespace-pre-wrap break-words">{h.note}</p><div className="mt-2 flex flex-wrap gap-2">{[h.artifacts?.original,h.artifacts?.signed,...(h.evidence||[])].filter(Boolean).map(f=><button type="button" className="btn secondary" key={f.key} onClick={()=>onFile(f)}>{f.name}</button>)}</div></div>):<p className="text-sm text-muted">이전 제출본이 없어요</p>}
   </Fold>
  </Folds>
 </Modal>;
}

export default function RequestDetail({store,request:r,scope,onClose,onEdit}){
 const role=scope||store.role;
 const canReviewTeam=role==='team'&&store.me.roles.includes('team')&&r.teamReview.professorId===store.me.id&&r.teamReview.status==='검토 중'&&!r.withdrawn;
 const [file,setFile]=useState(null),[team,setTeam]=useState(canReviewTeam),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const rows=role==='professor'?r.reviews.filter(v=>v.professorId===store.me.id):r.reviews;
 const status=state(r),canEdit=role==='student'&&editable(r);
 const canReviewCourse=v=>role==='professor'&&store.me.roles.includes('professor')&&v.professorId===store.me.id&&v.status==='검토 중'&&r.teamReview.status==='승인 완료'&&!r.withdrawn;
 async function run(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 if(team)return <TeamReview store={store} request={r} onClose={onClose} onDetails={()=>setTeam(false)}/>;
 if(role==='student')return <>
  <StudentRequestDetail request={r} status={status} teamName={r.teamReview.signerName||r.teamName||store.db.professors.find(p=>p.id===r.teamReview.professorId)?.name}
   professors={store.db.professors} logs={store.db.logs.filter(log=>log.requestId===r.id).slice(0,20)} canEdit={canEdit} busy={busy} error={error}
   onClose={onClose} onEdit={onEdit} onFile={setFile}
   onWithdraw={()=>{if(confirm('신청을 취소할까요? 기록은 보존됩니다.'))void run(()=>store.act('withdraw',{id:r.id,revision:r.revision}));}}/>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </>;
 return <>
  <ProfessorDetail store={store} request={r} role={role} rows={rows} status={status} canReviewTeam={canReviewTeam} canReviewCourse={canReviewCourse}
   onOpenSign={()=>setTeam(true)} onClose={onClose} onFile={setFile}/>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </>;
}
