import React,{useState,useEffect,useRef} from 'react';
import {ChevronLeft, ChevronRight, Eye, Plus, Trash2, Upload, X} from 'lucide-react';

import {Modal,Field,Note,ErrorText} from '../components/UI.jsx';
import PdfViewer from '../components/PdfViewer.jsx';
import FilePreview from '../components/FilePreview.jsx';
import {inspect} from '../services/files.js';
import {validateRequest,validateRequestReason,validateRequestCourses,validateRequestFiles,buildRequest,validDate} from '../lib/domain.js';
import {prepareDocument} from '../services/pdf.js';
import {createAttendanceForm,generatedAttendanceName} from '../services/attendance-form.js';
const weekdays=['일','월','화','수','목','금','토'];

function AbsenceDates({value,start,end,onChange}){
 const [viewedMonth,setViewedMonth]=useState('');
 const dates=[...new Set(value.split(',').map(date=>date.trim()).filter(Boolean))].sort();
 const hasPeriod=validDate(start)&&validDate(end)&&start<=end;
 const inPeriod=date=>validDate(date)&&date>=start&&date<=end;
 const firstMonth=hasPeriod?start.slice(0,7):'';
 const lastMonth=hasPeriod?end.slice(0,7):'';
 const preferredMonth=viewedMonth||dates.find(inPeriod)?.slice(0,7)||firstMonth;
 const month=preferredMonth<firstMonth||preferredMonth>lastMonth?firstMonth:preferredMonth;

 function toggle(date){
  const next=dates.includes(date)?dates.filter(item=>item!==date):[...dates,date].sort();
  onChange(next.join(', '));
 }

 function changeMonth(offset){
  const date=new Date(month+'-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);
  setViewedMonth(date.toISOString().slice(0,7));
 }

 let offset=0,dayCount=0;
 if(hasPeriod){
  const first=new Date(month+'-01T00:00:00Z');
  offset=first.getUTCDay();
  first.setUTCMonth(first.getUTCMonth()+1,0);
  dayCount=first.getUTCDate();
 }

 return <div className="mt-4">
  {hasPeriod ? <details className="rounded border border-line bg-paper px-3 py-2">
   <summary className="cursor-pointer text-sm font-semibold text-brand">
    결석 날짜 선택{dates.length>0&&' · '+dates.length+'일'}
   </summary>
   <div className="mt-3 max-w-xs" role="group" aria-label="결석 날짜 달력">
    <div className="mb-2 flex items-center justify-between gap-2">
     <button type="button" aria-label="이전 달" disabled={month===firstMonth} onClick={()=>changeMonth(-1)} className="rounded p-2 text-brand disabled:opacity-30"><ChevronLeft className="h-4 w-4" aria-hidden="true"/></button>
     <p aria-live="polite" className="text-sm font-semibold">{month.slice(0,4)}년 {Number(month.slice(5))}월</p>
     <button type="button" aria-label="다음 달" disabled={month===lastMonth} onClick={()=>changeMonth(1)} className="rounded p-2 text-brand disabled:opacity-30"><ChevronRight className="h-4 w-4" aria-hidden="true"/></button>
    </div>
    <div className="grid grid-cols-7 gap-1 text-center text-sm">
     {weekdays.map(day=><span key={day} aria-hidden="true" className="py-1 text-xs text-muted">{day}</span>)}
     {Array.from({length:offset},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
     {Array.from({length:dayCount},(_,i)=>{
      const day=i+1,date=month+'-'+String(day).padStart(2,'0'),selected=dates.includes(date);
      return <button key={date} type="button" aria-label={date} aria-pressed={selected}
       disabled={!inPeriod(date)} onClick={()=>toggle(date)}
       className={'min-h-9 rounded font-medium focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30 '+(selected?'bg-brand text-white':'bg-white text-ink hover:bg-brand-light')}>
       {day}
      </button>;
     })}
    </div>
   </div>
  </details> : <p className="text-sm text-muted">공인출석 기간을 먼저 선택하세요.</p>}
  {hasPeriod&&dates.some(date=>!inPeriod(date))&&<p className="mt-2 text-xs text-red-700">기간 밖 날짜를 지우거나 이전 단계에서 기간을 바꿔 주세요.</p>}
  {!!dates.length&&<ul aria-label="선택한 결석 날짜" className="mt-2 flex flex-wrap gap-2">
   {dates.map(date=><li key={date}>
    <button type="button" aria-label={date+' 선택 해제'} onClick={()=>toggle(date)}
     className={'inline-flex items-center gap-2 rounded border px-2 py-1 text-sm '+(hasPeriod&&!inPeriod(date)?'border-red-300 text-red-700':'border-line bg-white text-brand')}>
     {date}<X className="h-3 w-3" aria-hidden="true"/>
    </button>
   </li>)}
  </ul>}
 </div>;
}


function CourseRow({row,index,courses,professors,start,end,onChange,onDelete}){
 const current=courses.find(course=>course.id===row.courseId);
 const [code,setCode]=useState(current?.code||''),[query,setQuery]=useState('');
 const search=query.trim().toLowerCase();
 const matching=courses.filter(course=>
  course.code===code||[course.name,course.englishName,course.code,course.department,course.category,course.categoryName,course.major]
   .filter(Boolean).join(' ').toLowerCase().includes(search),
 );
 const subjects=[...new Map(matching.map(course=>[course.code,course])).values()];
 const sections=courses.filter(course=>course.code===code);
 return <fieldset className="rounded border border-line p-4">
  <legend className="px-1 text-sm font-semibold">신청 수업 {index+1}</legend>
  <div className="grid gap-3 sm:grid-cols-2">
   <div className="sm:col-span-2"><Field id={'cs-q'+index} label="과목 검색">
    <input id={'cs-q'+index} className="field" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="과목명, 코드, 학부로 검색"/>
   </Field></div>
   <Field id={'cs-code'+index} label="과목"><select id={'cs-code'+index} className="field" value={code} onChange={e=>{
    const selected=e.target.value;
    const available=courses.filter(course=>course.code===selected);
    setCode(selected);onChange({...row,courseId:available.length===1?available[0].id:''});
   }}>
    <option value="">{subjects.length?'과목 선택':'검색 결과 없음'}</option>
    {subjects.map(course=><option key={course.code} value={course.code}>{course.name} · {course.code}</option>)}
   </select></Field>
   <Field id={'cs-section'+index} label="분반"><select id={'cs-section'+index} className="field" disabled={!code} value={row.courseId} onChange={e=>onChange({...row,courseId:e.target.value})}>
    <option value="">분반 선택</option>
    {sections.map(course=><option key={course.id} value={course.id}>{course.section}분반 · {professors.find(p=>p.id===course.professorId)?.name||'담당 교수 미등록'}</option>)}
   </select></Field>
  </div>
  <AbsenceDates key={row.courseId} id={'cs-dates'+index} value={row.dates} start={start} end={end} onChange={dates=>onChange({...row,dates})}/>
  <button type="button" className="mt-3 text-xs text-brand" onClick={onDelete}>수업 삭제</button>
 </fieldset>;
}

const steps = ['언제, 왜 결석했나요?', '어떤 수업에 빠졌나요?', '서류를 첨부해 주세요', '제출 내용을 확인해 주세요'];

export default function RequestForm({store,existing,onClose}){
 const {me,db}=store;
 const [f,setF]=useState(()=>({
  id:existing?.id,revision:existing?.revision,year:existing?.year||'2026',semester:existing?.semester||'2학기',
  rc:existing?.rc||me.rc,teamId:existing?.teamReview.professorId||me.teamId||'',
  reasonCode:existing?.reasonCode||'2',note:existing?.note||'',start:existing?.start||'',end:existing?.end||'',
  classes:existing?.reviews.map((v,key)=>({key,courseId:v.courseId,dates:v.dates.join(', ')}))||[{key:0,courseId:'',dates:''}],
  manual:existing?.manual?.name===generatedAttendanceName?null:existing?.manual||null,evidence:existing?.evidence||[],
 }));
 const [step,setStep]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [blob,setBlob]=useState(null),[consent,setConsent]=useState(false),[file,setFile]=useState(null);
 const [showReasons,setShowReasons]=useState(false);
 const [grade,setGrade]=useState(''),[preparedManual,setPreparedManual]=useState(null);
 const canGenerate=/^[1-4]$/.test(f.reasonCode);
 const heading=useRef(null),nextRowKey=useRef(f.classes.length);
 const offered=db.courses.filter(c=>c.isActive!==false&&String(c.year)===String(f.year)&&c.semester===f.semester);
 const teamOptions=db.professors.filter(p=>p.rc===f.rc&&p.roles.includes('team')&&p.accountStatus==='활성');
 const team=teamOptions.find(p=>p.id===f.teamId);
 const reason=db.settings.reasons.find(v=>v.code===f.reasonCode);

 function update(changes){
  setF(current=>({...current,...(typeof changes==='function'?changes(current):changes)}));
  setError('');
  setBlob(null);
  setPreparedManual(null);
  setConsent(false);
 }

 function move(to){
  setError('');
  setStep(to);
 }
 useEffect(()=>{
  if(step===0 && !heading.current?.dataset.visited){
   heading.current.dataset.visited='true';
   return;
  }
  heading.current?.focus();
 },[step]);

 async function add(list,kind){
  const files=[...list];
  if(!files.length)return;
  setBusy(true);setError('');
  try{
   if(kind==='evidence'&&f.evidence.length+files.length>10)throw Error('증빙은 최대 10개입니다.');
   for(const item of files)await inspect(item,kind==='manual');
   if(kind==='manual')update({manual:{local:files[0],name:files[0].name,mime:'application/pdf'}});
   else update(current=>({evidence:[...current.evidence,...files.map(local=>({local,name:local.name,mime:local.type}))]}));
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }

 async function preview(){
  setBusy(true);setError('');
  try{
   if(!f.manual&&(!canGenerate||!grade))throw Error('공인출석계 PDF를 첨부하거나 자동 작성에 필요한 학년을 선택하세요.');
   const request=buildRequest(f,me,db,existing);
   const manual=f.manual||{
    local:new File([await createAttendanceForm(request,grade,db.settings.reasons)],generatedAttendanceName,{type:'application/pdf'}),
    name:generatedAttendanceName,mime:'application/pdf',
   };
   validateRequest({...f,manual},me,db);
   const original=manual.local||await store.getFile(manual.key);
   const prepared=await prepareDocument(request,await original.arrayBuffer());
   setPreparedManual(manual);
   setBlob(new Blob([prepared.bytes],{type:'application/pdf'}));
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }

 function next(){
  if(busy)return;
  try{
   if(step===0)validateRequestReason(f,me,db);
   if(step===1){
    if(!/^\d{4}$/.test(String(f.year))||Number(f.year)<2000||Number(f.year)>2100)throw Error('학년도를 확인하세요.');
    validateRequestCourses(f,db);
   }
   if(step===2){
    validateRequestFiles(f,!canGenerate);
    if(!f.manual&&!grade)throw Error('공인출석계에 표시할 학년을 선택하세요.');
   }
   move(step+1);
   if(step===2&&team&&!blob)void preview();
  }catch(e){setError(e.message);}
 }

 async function submit(e){
  e.preventDefault();
  if(busy)return;
  if(step<steps.length-1){next();return;}
  if(!blob||!consent||!preparedManual)return;
  setBusy(true);setError('');const uploaded=[];
  try{
   validateRequest({...f,manual:preparedManual},me,db);
   const convert=async(file,kind)=>{if(!file.local)return file;const m=await store.upload(file.local,kind);uploaded.push(m.key);return m;};
   const manual=await convert(preparedManual,'manual'),evidence=[];
   for(const file of f.evidence)evidence.push(await convert(file,'evidence'));
   const classes=f.classes.map(({courseId,dates})=>({courseId,dates}));
   await store.act('submit',{...f,classes,manual,evidence});onClose();
  }catch(e){for(const key of uploaded)await store.discard(key).catch(()=>{});setError(e.message);}finally{setBusy(false);}
 }

 const manualField=<Field id="rq-pdf" label="공인출석계 PDF"><input id="rq-pdf" type="file" accept=".pdf" disabled={busy} className="field" onChange={e=>{void add(e.target.files,'manual');e.target.value='';}}/></Field>;
 const teamFields=<div className="mt-3 grid gap-3 sm:grid-cols-2">
  <Field id="rq-rc" label="RC"><select id="rq-rc" disabled={busy||!!existing} className="field" value={f.rc} onChange={e=>update({rc:e.target.value,teamId:''})}>
   {db.settings.rcOptions.map(rc=><option key={rc}>{rc}</option>)}
  </select></Field>
  <Field id="rq-team" label="담당 팀교수"><select id="rq-team" disabled={busy||!!existing} className="field" value={f.teamId} onChange={e=>update({teamId:e.target.value})}>
   <option value="">선택하세요</option>{teamOptions.map(professor=><option key={professor.id} value={professor.id}>{professor.name}</option>)}
  </select></Field>
 </div>;

 return <Modal title={existing?'공인출석계 수정':'공인출석계 신청'} wide busy={busy} onClose={onClose}>
  <form className="mx-auto max-w-3xl" noValidate onSubmit={submit}>
   <progress className="h-2 w-full accent-brand" aria-label="신청서 작성 진행률" max={steps.length} value={step+1}/>
   <p className="mt-2 text-xs font-semibold text-brand">{step+1} / {steps.length}</p>
   <h3 ref={heading} tabIndex={-1} className="mb-5 mt-2 text-2xl font-bold">{steps[step]}</h3>

   <section hidden={step!==0} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
     <Field id="rq-start" label="시작 날짜"><input id="rq-start" type="date" className="field" value={f.start} onChange={e=>update({start:e.target.value})}/></Field>
     <Field id="rq-end" label="종료 날짜"><input id="rq-end" type="date" min={f.start} className="field" value={f.end} onChange={e=>update({end:e.target.value})}/></Field>
    </div>
    <Field id="rq-reason" label="공인출석 사유"><select id="rq-reason" className="field" value={f.reasonCode} onChange={e=>update({reasonCode:e.target.value})}>
     {db.settings.reasons.map(item=><option key={item.code} value={item.code}>제{item.code}호 · {item.description}</option>)}
    </select></Field>
    <button type="button" aria-expanded={showReasons} className="text-xs text-brand underline" onClick={()=>setShowReasons(!showReasons)}>전체 사유 {showReasons?'접기':'보기'}</button>
    {showReasons&&<ul className="space-y-2 rounded bg-paper p-4 text-xs leading-6">{db.settings.reasons.map(item=><li key={item.code}>제{item.code}호 · {item.description}</li>)}</ul>}
    <Field id="rq-note" label="구체적 사유"><textarea id="rq-note" rows="3" maxLength="3000" className="field" placeholder="행사명 등 구체적 사유를 적어 주세요." value={f.note} onChange={e=>update({note:e.target.value})}/></Field>
   </section>

   <section hidden={step!==1} className="space-y-4">
    <details className="rounded border border-line px-4 py-3">
     <summary className="cursor-pointer text-sm font-semibold">{f.year}학년도 {f.semester} · 학기 변경</summary>
     <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Field id="rq-year" label="학년도"><input id="rq-year" type="number" min="2000" max="2100" className="field" value={f.year} onChange={e=>update({year:e.target.value,classes:f.classes.map(row=>({...row,courseId:''}))})}/></Field>
      <Field id="rq-sem" label="수업 학기"><select id="rq-sem" className="field" value={f.semester} onChange={e=>update({semester:e.target.value,classes:f.classes.map(row=>({...row,courseId:''}))})}>
       {['1학기','여름학기','2학기','겨울학기'].map(term=><option key={term}>{term}</option>)}
      </select></Field>
     </div>
    </details>
    <div className="space-y-3">{f.classes.map((row,index)=><CourseRow key={f.year+':'+f.semester+':'+row.key} index={index} row={row} start={f.start} end={f.end} courses={offered} professors={db.professors}
     onChange={value=>update(current=>({classes:current.classes.map((item,i)=>i===index?value:item)}))}
     onDelete={()=>update(current=>({classes:current.classes.filter((_,i)=>i!==index)}))}/>)}</div>
    <button type="button" className="btn secondary" onClick={()=>{const key=nextRowKey.current++;update(current=>({classes:[...current.classes,{key,courseId:'',dates:''}]}));}}><Plus className="h-4 w-4"/>다른 수업 추가</button>
   </section>

   <section hidden={step!==2} className="space-y-5">
    <div className="space-y-3">
     {canGenerate&&!f.manual&&<>
      <p className="text-sm text-brand">신청 정보로 공인출석계 PDF를 자동 작성해요.</p>
      <Field id="rq-grade" label="학년"><select id="rq-grade" className="field max-w-48" disabled={busy} value={grade} onChange={e=>{setGrade(e.target.value);setBlob(null);setPreparedManual(null);setConsent(false);setError('');}}>
       <option value="">학년 선택</option>{[1,2,3,4].map(value=><option key={value} value={value}>{value}학년</option>)}
      </select></Field>
     </>}
     {canGenerate&&!f.manual ? <details>
      <summary className="cursor-pointer text-sm text-brand">이미 작성한 PDF 첨부하기</summary>
      <div className="mt-2">{manualField}</div>
     </details> : manualField}
     {f.manual&&<div className="mt-2 flex gap-3"><button type="button" className="min-w-0 flex-1 break-all text-left text-sm text-brand" onClick={()=>setFile(f.manual)}>{f.manual.name}</button><button type="button" disabled={busy} aria-label="공인출석계 PDF 삭제" onClick={()=>update({manual:null})}><Trash2 className="h-4 w-4"/></button></div>}
    </div>

    <div>
     <h4 className="mb-2 font-semibold">증빙자료</h4>
     {f.reasonCode==='9'&&<Note>조기취업인 경우 재직증명서와 건강보험자격득실확인서(직장가입자)를 첨부하세요.</Note>}
     <div className="mt-2 rounded border border-dashed border-line bg-paper p-4 text-center" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)void add(e.dataTransfer.files,'evidence');}}>
      <p className="mb-2 text-xs text-muted">PDF·JPG·PNG · 각 10MB 이하 · 최대 10개</p>
      <label className="btn secondary cursor-pointer focus-within:ring-2 focus-within:ring-brand"><Upload className="h-4 w-4" aria-hidden="true"/>증빙 파일 추가<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" disabled={busy} onChange={e=>{void add(e.target.files,'evidence');e.target.value='';}}/></label>
     </div>
     <ul className="divide-y divide-line">{f.evidence.map((item,i)=><li key={item.key||i} className="flex gap-3 py-2">
      <button type="button" className="min-w-0 flex-1 truncate text-left text-sm text-brand" onClick={()=>setFile(item)}>{item.name}</button>
      <button type="button" disabled={busy} aria-label={item.name+' 삭제'} onClick={()=>update(current=>({evidence:current.evidence.filter((_,j)=>i!==j)}))}><Trash2 className="h-4 w-4"/></button>
     </li>)}</ul>
    </div>
   </section>

   {step===3&&<section className="space-y-4">
    <dl className="space-y-3 rounded border border-line bg-paper p-4 text-sm">
     <div><dt className="font-semibold">신청자</dt><dd className="mt-1 break-words">{me.name} · {me.studentNumber}</dd></div>
     <div><dt className="font-semibold">신청 기간과 사유</dt><dd className="mt-1">{f.start} ~ {f.end} · 제{f.reasonCode}호</dd><dd className="mt-1 break-words text-muted">{reason?.description} · {f.note}</dd></div>
     <div><dt className="font-semibold">수업별 결석 날짜</dt><dd className="mt-1"><ul className="space-y-2">{f.classes.map(row=>{
      const course=offered.find(item=>item.id===row.courseId);
      const professor=db.professors.find(item=>item.id===course?.professorId);
      return <li key={row.courseId} className="break-words">{course?.name} · {course?.section}분반{professor&&' · '+professor.name}<span className="block text-muted">{row.dates}</span></li>;
     })}</ul></dd></div>
     <div><dt className="font-semibold">첨부</dt><dd className="mt-1 break-words">{f.manual?.name||generatedAttendanceName} · 증빙 {f.evidence.length}개</dd></div>
     <div><dt className="font-semibold">제출 대상</dt><dd className="mt-1">{team ? team.name+' 팀교수 검토 후 강의 담당 교수에게 전달' : '담당 팀교수를 선택해 주세요.'}</dd></div>
    </dl>
    {team ? !existing&&<details><summary className="cursor-pointer text-sm text-brand">담당 팀교수 변경</summary>{teamFields}</details> : teamFields}
    {busy&&!blob&&<p role="status" className="text-sm text-muted">제출 PDF를 준비하고 있어요.</p>}
    {blob ? <details className="rounded border border-line p-3"><summary className="cursor-pointer text-sm font-semibold">제출 PDF 보기</summary><div className="mt-3"><PdfViewer blob={blob}/></div></details>
     : team&&!busy&&<button type="button" className="btn secondary" onClick={preview}><Eye className="h-4 w-4"/>제출 PDF 준비</button>}
    <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1" disabled={!blob||busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/>
     <span>신청 내용과 첨부자료를 확인했으며, 팀교수와 강의 담당 교수에게 제공하는 데 동의합니다.</span>
    </label>
   </section>}

   <ErrorText value={error}/>
   <div className="mt-6 flex justify-between gap-3 border-t border-line pt-4">
    <button type="button" className="btn secondary" disabled={busy} onClick={()=>step===0?onClose():move(step-1)}>{step===0?'취소':'이전'}</button>
    {step<3 ? <button key="next" type="button" className="btn primary" disabled={busy} onClick={next}>다음</button>
     : <button key="submit" type="submit" className="btn primary" disabled={busy||!blob||!consent}>{busy?'처리 중…':'팀교수에게 제출'}</button>}
   </div>
  </form>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </Modal>;
}

