import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {Modal,Badge,ErrorText} from '../components/UI.jsx';
import FilePreview from '../components/FilePreview.jsx';
import TeamReview from '../components/TeamReview.jsx';
import DocumentTabs from '../components/DocumentTabs.jsx';
import {ActionRow,Card,Facts,Fold,Folds,ReasonForm,ReviewGrid,ReviewHeader} from '../components/ReviewLayout.jsx';
import {courseTitle,dayLabel,periodLabel,requestStatus,statusLabel,statusTone,submittedLabel,toneClass} from '../lib/status.js';
import {courseSchedule} from '../lib/enrollment.js';
import {getStudentRequestProgress} from '../components/StudentRequestProgress.jsx';
import {state,editable,fmt} from '../lib/domain.js';
import {generatedAttendanceName} from '../services/attendance-form.js';


// 학생 상세: 지금 내가 할 일(교수 의견·다시 제출) → 진행 상황 타임라인 → 제출 서류 → 접힌 세부 정보 → 맨 아래 신청 취소
const dotClass={
 done:'bg-emerald-700 ring-[6px] ring-inset ring-emerald-50',
 now:'bg-brand ring-[6px] ring-inset ring-brand-light',
 action:'bg-alert ring-[6px] ring-inset ring-red-100',
 todo:'bg-white ring-2 ring-inset ring-[#D1D6DB]',
};
const when=at=>{
 if(!at)return '';
 const d=new Date(at);if(Number.isNaN(d.getTime()))return '';
 const h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0');
 return `${d.getMonth()+1}월 ${d.getDate()}일 ${h<12?'오전':'오후'} ${h%12||12}:${m}`;
};

function StudentRequestDetail({request,status,teamName,professors,logs,canEdit,busy,error,onClose,onEdit,onWithdraw,onFile}){
 const {teamReview,reviews}=request;
 const progress=getStudentRequestProgress(request,status);
 const {count,complete,stopped}=progress;
 const needsChanges=status==='보완 요청',rejected=status==='반려';
 const feedbackStatus=needsChanges?'보완 요청':rejected?'반려':'';
 const comments=feedbackStatus ? [
  ...(teamReview.status===feedbackStatus&&teamReview.feedback?[{id:'team',source:(teamName||'팀')+' 교수',text:teamReview.feedback}]:[]),
  ...reviews.filter(row=>row.status===feedbackStatus&&row.feedback).map(row=>({id:row.courseId,source:row.courseName+' · '+(professors.find(p=>p.id===row.professorId)?.name||'담당')+' 교수',text:row.feedback})),
 ] : [];
 const student=request.studentSnapshot||{name:request.studentName};
 const signed=request.artifacts?.signed;
 const documents=[
  ...(signed?[{file:signed,label:'공인출석계 PDF',meta:'팀 교수 서명본'}]:request.artifacts?.original?[{file:request.artifacts.original,label:'공인출석계 PDF',meta:request.revision+'차 제출본'}]:[]),
  ...(request.manual&&request.manual.name!==generatedAttendanceName?[{file:request.manual,label:'직접 첨부한 원문',meta:''}]:[]),
  ...(request.evidence||[]).map((file,i)=>({file,label:(request.evidence.length>1?'증빙 '+(i+1):'증빙자료'),meta:file.name})),
 ];
 const s=requestStatus(request);
 const teamState=teamReview.status==='승인 완료'?'done':teamReview.status==='검토 중'?'now':['보완 요청','반려'].includes(teamReview.status)?'action':'todo';
 const courseAction=reviews.some(r=>['보완 요청','반려'].includes(r.status));
 const courseState=teamReview.status!=='승인 완료'?'todo':complete?'done':courseAction?'action':'now';
 const steps=[
  {key:'submit',state:'done',title:'신청 접수',sub:when(request.submittedAt||request.createdAt)||submittedLabel(request.submitted)},
  {key:'team',state:request.withdrawn&&teamState==='now'?'todo':teamState,title:teamState==='action'?`팀 교수 ${teamReview.status}${needsChanges?' · 지금 내 차례':''}`:teamState==='done'?'팀 교수 서명':'팀 교수 서명 대기',
   sub:teamState==='done'?(teamName||'')+(teamReview.approvedAt?' · '+when(teamReview.approvedAt):''):teamState==='now'?(teamName||'팀')+' 교수가 확인하고 있어요':''},
  {key:'course',state:request.withdrawn&&courseState==='now'?'todo':courseState,title:courseState==='action'?`담당 교수 ${status}${needsChanges?' · 지금 내 차례':''}`:'담당 교수 확인',
   sub:courseState==='todo'?(needsChanges?'다시 제출하면 팀 교수 서명 뒤 진행돼요':'팀 교수 서명 뒤에 진행돼요'):`수업 ${reviews.length}개 중 ${count}개 확인`},
  {key:'done',state:complete?'done':'todo',title:'확인 완료',sub:''},
 ];
 const headline={
  '팀교수 검토 중':'팀 교수 서명을 기다리고 있어요',
  '수업별 확인 중':'담당 교수가 확인하고 있어요',
  '최종 확인 완료':'모든 확인이 끝났어요',
  '신청 취소':'취소한 신청이에요',
 }[status];

 return <Modal title={courseTitle(request)} wide backLabel="내 신청" busy={busy} onClose={onClose}>
  <div className="mx-auto max-w-[720px] space-y-4">
   <div className="pb-1">
    <span className={'inline-block rounded-lg px-2.5 py-1 text-[13px] font-bold '+s.className}>{s.label}</span>
    <p className="mt-2 text-[15px] text-muted">{periodLabel(request.start,request.end)} 결석 · {submittedLabel(request.submitted)} 신청{request.revision>1?' · '+request.revision+'차 제출':''}</p>
   </div>

   {feedbackStatus?<section className="rounded-3xl bg-white p-6 ring-1 ring-line">
    {comments.length?comments.map(item=><div key={item.id} className="mb-4">
     <p className="mb-2 text-sm font-bold text-red-700">{item.source} 의견</p>
     <p className="whitespace-pre-wrap break-words text-[17px] font-medium leading-relaxed">{item.text}</p>
    </div>):<p className="mb-4 text-[17px] font-medium">{needsChanges?'보완 요청을 받았어요. 신청서를 고쳐서 다시 제출해 주세요.':'반려된 신청이에요.'}</p>}
    {needsChanges&&canEdit&&<>
     <button type="button" disabled={busy} className="btn primary h-14 w-full rounded-2xl text-[17px]" onClick={onEdit}>고쳐서 다시 제출</button>
     <p className="mt-2.5 text-center text-[13px] text-muted">입력한 내용은 그대로 두고 고칠 부분만 바꾸면 돼요</p>
    </>}
    {rejected&&<p className="text-sm text-muted">필요하면 홈에서 새로 신청할 수 있어요.</p>}
   </section>
   :<section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 ring-1 ring-line">
    <p className="text-lg font-bold">{headline}</p>
    {complete&&signed&&<button type="button" className="btn primary rounded-xl" onClick={()=>onFile(signed)}>서명본 보기</button>}
    {canEdit&&!complete&&!stopped&&<button type="button" disabled={busy} className="btn secondary rounded-xl" onClick={onEdit}>신청서 고치기</button>}
   </section>}

   <section className="rounded-3xl bg-white p-6 ring-1 ring-line" aria-labelledby="progress-title">
    <h3 id="progress-title" className="mb-5 text-[17px] font-bold">진행 상황</h3>
    <ol>{steps.map((step,i)=><li key={step.key} className="flex gap-3.5">
     <span className="flex flex-col items-center"><span aria-hidden="true" className={'h-6 w-6 shrink-0 rounded-full '+dotClass[step.state]}/>{i<steps.length-1&&<span className="min-h-[26px] w-0.5 flex-1 bg-line"/>}</span>
     <span className={i<steps.length-1?'pb-5':''}>
      <span className={'block text-[15px] '+(step.state==='todo'?'text-muted':'font-semibold')}>{step.title}<span className="sr-only"> · {{done:'완료',now:'진행 중',action:'확인 필요',todo:'대기'}[step.state]}</span></span>
      {step.sub&&<span className="mt-0.5 block text-[13px] text-muted">{step.sub}</span>}
      {step.key==='course'&&reviews.length>1&&teamReview.status==='승인 완료'&&<ul className="mt-2 space-y-1.5">{reviews.map(row=><li key={row.courseId} className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate">{row.courseName}</span><Badge value={row.status}/></li>)}</ul>}
     </span>
    </li>)}</ol>
   </section>

   {documents.length>0&&<section aria-label="제출 서류" className="rounded-3xl bg-white p-1.5 ring-1 ring-line">
    {documents.map(({file,label,meta})=><button type="button" key={file.key+':'+label} className="tap flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left text-[15px]" onClick={()=>onFile(file)}>
     <span className="flex-1">{label}</span>{meta&&<span className="max-w-[45%] truncate text-sm text-muted">{meta}</span>}<ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#B0B8C1]" aria-hidden="true"/>
    </button>)}
   </section>}

   <Folds>
    <Fold title="신청 세부 정보" meta={`제${request.reasonCode}호 · ${request.year}학년도 ${request.semester}`}>
     <dl className="grid gap-4 text-sm sm:grid-cols-2">{[
      ['사유',`제${request.reasonCode}호 · ${request.reasonDescription||''}`],['구체적 사유',request.note],
      ['신청자',[student.name,student.studentNumber].filter(Boolean).join(' · ')],['학부·RC',[student.department||student.majorDepartment,student.rc].filter(Boolean).join(' · ')],
      ['팀 교수',teamName],['수업별 결석일',reviews.map(row=>row.courseName+' '+(row.dates||[]).map(dayLabel).join(', ')).join(' / ')],
     ].map(([k,v])=><div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{v||'미등록'}</dd></div>)}</dl>
    </Fold>
    <Fold title="처리 이력" meta={logs.length+'건'}>
     {logs.length?<ol className="space-y-2 text-sm">{logs.map(log=><li key={log.id}>{log.actor} · {log.description||log.action}<span className="block text-xs text-muted">{new Date(log.at).toLocaleString('ko-KR')}</span></li>)}</ol>:<p className="text-sm text-muted">아직 이력이 없어요</p>}
    </Fold>
    {(request.history||[]).length>0&&<Fold title="이전 제출본" meta={request.history.length+'개'}>
     {request.history.map(version=><div key={version.revision} className="mb-3 rounded-xl bg-paper p-3 text-sm">
      <p className="font-semibold">{version.revision}차 제출본</p><p className="mt-1 whitespace-pre-wrap break-words">{version.note}</p>
      <div className="mt-2 flex flex-wrap gap-2">{[version.artifacts?.original,version.artifacts?.signed,...(version.evidence||[])].filter(Boolean).map(file=><button type="button" key={file.key} className="btn secondary" onClick={()=>onFile(file)}>{file.name}</button>)}</div>
     </div>)}
    </Fold>}
   </Folds>
   <ErrorText value={error}/>
   {!complete&&!stopped&&<button type="button" disabled={busy} className="mx-auto block p-2.5 text-sm text-muted underline" onClick={onWithdraw}>신청 취소</button>}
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
   onWithdraw={()=>{if(confirm('신청을 취소할까요? 처리 기록은 그대로 남아요.'))void run(()=>store.act('withdraw',{id:r.id,revision:r.revision}));}}/>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </>;
 return <>
  <ProfessorDetail store={store} request={r} role={role} rows={rows} status={status} canReviewTeam={canReviewTeam} canReviewCourse={canReviewCourse}
   onOpenSign={()=>setTeam(true)} onClose={onClose} onFile={setFile}/>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </>;
}
