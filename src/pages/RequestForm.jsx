import React,{useState,useEffect,useRef} from 'react';
import {Check, ChevronLeft, ChevronRight, Eye, Plus, Trash2, Upload, X} from 'lucide-react';

import {Modal,Field,Note,ErrorText} from '../components/UI.jsx';
import PdfViewer from '../components/PdfViewer.jsx';
import FilePreview from '../components/FilePreview.jsx';
import {StudentEnrollments} from './EnrollmentPage.jsx';
import {approvedCourseIds,courseDateMatches,courseSchedule} from '../lib/enrollment.js';
import {inspect} from '../services/files.js';
import {readMedicalEvidence} from '../services/medical-evidence.js';
import {isMedicalDocumentName,verifyMedicalPatient} from '../services/medical-dates.js';
import {validateRequest,validateRequestReason,validateRequestCourses,validateRequestFiles,buildRequest,fmt,studentGrade,validDate} from '../lib/domain.js';
import {prepareDocument} from '../services/pdf.js';
import {createAttendanceForm,generatedAttendanceName} from '../services/attendance-form.js';
import {dayLabel,periodLabel} from '../lib/status.js';
const weekdays=['일','월','화','수','목','금','토'];

function AbsenceDates({value,start,end,suggestedDates,onChange}){
 const [viewedMonth,setViewedMonth]=useState('');
 const dates=[...new Set(value.split(',').map(date=>date.trim()).filter(Boolean))].sort();
 const hasPeriod=validDate(start)&&validDate(end)&&start<=end;
 const inPeriod=date=>validDate(date)&&date>=start&&date<=end;
 const suggested=hasPeriod?suggestedDates.filter(inPeriod):[];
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
  {!!suggested.length&&<div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
   <span>증빙에서 읽은 진료일</span>
   {suggested.map(date=><button key={date} type="button" aria-pressed={dates.includes(date)}
    className={'rounded-full border px-2 py-1 font-semibold '+(dates.includes(date)?'border-brand bg-brand text-white':'border-line bg-white text-brand')}
    onClick={()=>toggle(date)}>{fmt(date)}</button>)}
  </div>}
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


function datesForCourse(row,medicalDate){
 return row.dates||(row.useEvidenceDate===false?'':medicalDate);
}

function CourseRow({row,index,courses,professors,start,end,suggestedDates,medicalDate,onChange,onDelete}){
 const [editingDates,setEditingDates]=useState(false);
 const usingEvidenceDate=Boolean(!row.dates&&row.useEvidenceDate!==false&&medicalDate);
 const current=courses.find(course=>course.id===row.courseId);
 const [code,setCode]=useState(current?.code||''),[query,setQuery]=useState('');
 const search=query.trim().toLowerCase();
 const matching=courses.filter(course=>
  course.code===code||[course.name,course.englishName,course.code,course.department,course.category,course.categoryName,course.major]
   .filter(Boolean).join(' ').toLowerCase().includes(search),
 );
 const subjects=[...new Map(matching.map(course=>[course.code,course])).values()];
 const sections=courses.filter(course=>course.code===code);
 return <fieldset className="rounded-2xl bg-white p-5 ring-1 ring-line">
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
  {usingEvidenceDate&&!editingDates ? <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded bg-paper px-3 py-2 text-sm">
   <p>결석일 <strong>{fmt(medicalDate)}</strong><span className="ml-2 text-xs text-muted">증빙 날짜 적용</span></p>
   <button type="button" className="text-xs font-semibold text-brand underline" onClick={()=>setEditingDates(true)}>날짜 변경</button>
  </div> : <AbsenceDates key={row.courseId} value={datesForCourse(row,medicalDate)} start={start} end={end}
   suggestedDates={suggestedDates} onChange={dates=>onChange({...row,dates,useEvidenceDate:false})}/>}
  <button type="button" className="mt-3 text-xs text-brand" onClick={onDelete}>수업 삭제</button>
 </fieldset>;
}

// 단계: 증빙 먼저 → 읽은 내용 확인 → 수업 → (필요할 때만) 첨부 → 제출 확인
const UPLOAD=0,INFO=1,CLASSES=2,FILES=3,REVIEW=4;
const steps=['진료확인서를 올려 주세요','이 내용이 맞나요?','어떤 수업에 빠졌나요?','서류를 첨부해 주세요','제출 내용을 확인해 주세요'];
const subtitles=['이름·날짜·사유를 읽어서 다음 단계를 대신 채워 드려요','문서에서 읽은 내용이에요. 다르면 바로 고칠 수 있어요','','공인출석계 PDF와 증빙을 확인해 주세요','제출하면 팀 교수에게 먼저 전달돼요'];

function InfoRow({label,value,sub,editing,onEdit,children}){
 return <div className="border-t border-paper px-5 py-3.5">
  <div className="flex min-h-11 items-center gap-3">
   <span className="w-[76px] shrink-0 text-[15px] text-muted">{label}</span>
   <span className="min-w-0 flex-1"><span className="block break-words text-base font-semibold">{value}</span>{sub&&<span className="mt-0.5 block break-words text-[13px] text-muted">{sub}</span>}</span>
   {onEdit&&<button type="button" aria-expanded={editing} onClick={onEdit} className="shrink-0 rounded-[10px] bg-paper px-3 py-2 text-sm text-[#333D4B] hover:bg-line">{editing?'접기':'수정'}</button>}
  </div>
  {editing&&<div className="mt-3 space-y-3">{children}</div>}
 </div>;
}

export default function RequestForm({store,existing,onClose}){
 const {me,db}=store;
 const [f,setF]=useState(()=>({
  id:existing?.id,revision:existing?.revision,year:existing?.year||'2026',semester:existing?.semester||'2학기',
  rc:existing?.rc||me.rc,teamId:existing?.teamReview.professorId||me.teamId||'',
  reasonCode:existing?.reasonCode||'2',note:existing?.note||'',start:existing?.start||'',end:existing?.end||'',
  classes:existing?.reviews.map((v,key)=>({key,courseId:v.courseId,dates:v.dates.join(', ')}))||[{key:0,courseId:'',dates:''}],
  manual:existing?.manual?.name===generatedAttendanceName?null:existing?.manual||null,evidence:existing?.evidence||[],
 }));
 const [step,setStep]=useState(existing?INFO:UPLOAD),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [manualEntry,setManualEntry]=useState(Boolean(existing)),[editing,setEditing]=useState({}),[manualCourse,setManualCourse]=useState(false),[dragging,setDragging]=useState(false);
 const [blob,setBlob]=useState(null),[consent,setConsent]=useState(false),[file,setFile]=useState(null);
 const [showReasons,setShowReasons]=useState(false),[medical,setMedical]=useState(null),[medicalIssue,setMedicalIssue]=useState('');
 const suggestedDates=medical&&f.evidence.includes(medical.attachment)?medical.dates:[];
 const singleVisit=medical?.period?.start;
 const medicalDate=f.reasonCode==='2'&&suggestedDates.length===1&&singleVisit===medical?.period?.end
  &&suggestedDates[0]===singleVisit&&validDate(f.start)&&validDate(f.end)&&singleVisit>=f.start&&singleVisit<=f.end?singleVisit:'';
 const requestForm={...f,classes:f.classes.map(row=>({...row,dates:datesForCourse(row,medicalDate)}))};
 const [editAttachments,setEditAttachments]=useState(false),[preparedManual,setPreparedManual]=useState(null),[courseHelp,setCourseHelp]=useState(false);
 const grade=studentGrade(me);
 const canGenerate=/^[1-4]$/.test(f.reasonCode);
 const hasVerifiedUpload=medical&&f.evidence.includes(medical.attachment)&&f.reasonCode==='2';
 const skipAttachments=Boolean(hasVerifiedUpload&&(f.manual||grade)&&!editAttachments);
 // 증빙 단계에서는 자동 입력 경로(첨부 단계 생략)를 기준으로 단계 수를 보여 줘 숫자가 중간에 바뀌지 않게 한다
 const expectSkip=skipAttachments||step===UPLOAD&&!manualEntry&&Boolean(f.manual||grade);
 const visible=[...(existing?[]:[UPLOAD]),INFO,CLASSES,...(expectSkip?[]:[FILES]),REVIEW];
 const stepCount=visible.length,stepNumber=Math.max(1,visible.indexOf(step)+1);
 const previousStep=visible[visible.indexOf(step)-1];
 const heading=useRef(null),nextRowKey=useRef(f.classes.length),checkedEvidence=useRef(new WeakMap());
 const approved=approvedCourseIds(db.enrollments||[],me.id,db.courses);
 const previouslySelected=new Set((existing?.reviews||[]).map(review=>review.courseId));
 const offered=db.courses.filter(course=>course.isActive!==false&&String(course.year)===String(f.year)&&course.semester===f.semester
  &&(store.live||!course.requiresEnrollment||approved.has(course.id)||previouslySelected.has(course.id)));
 const recommendations=courseDateMatches(offered.filter(course=>approved.has(course.id)),f.start,f.end,f.reasonCode==='2'?suggestedDates:[]);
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

 function selectRecommendation(courseId,dates,checked){
  if(!checked){update(current=>({classes:current.classes.filter(row=>row.courseId!==courseId)}));return;}
  const key=nextRowKey.current++;
  const onlyEvidenceDate=dates.length===1&&dates[0]===medicalDate;
  update(current=>{
   const available=current.classes.findIndex(row=>!row.courseId&&!row.dates);
   const newRow={key,courseId,dates:onlyEvidenceDate?'':dates.join(', ')};
   return {classes:available<0?[...current.classes,newRow]:current.classes.map((row,index)=>index===available?newRow:row)};
  });
 }

 function move(to){
  setError('');
  setStep(to);
 }
 useEffect(()=>{
  if(step===visible[0] && !heading.current?.dataset.visited){
   heading.current.dataset.visited='true';
   return;
  }
  heading.current?.focus();
 },[step]);

 async function readEvidence(file){
  if(!file||busy)return;
  setBusy(true);setError('');setMedical(null);setMedicalIssue('');
  try{
   const mime=await inspect(file);
   const result=await readMedicalEvidence(file,mime).catch(()=>null);
   verifyMedicalPatient(result,me.name);

   const existing=f.evidence.find(item=>item.local&&item.local.name===file.name&&item.local.size===file.size&&item.local.lastModified===file.lastModified);
   if(!existing&&f.evidence.length>=10)throw Error('증빙은 최대 10개입니다.');
   const attachment={local:file,name:file.name,mime};
   checkedEvidence.current.set(attachment,result);
   const {period,dates}=result;
   const exactDates=dates.length?dates:period&&period.start===period.end?[period.start]:[];
   setMedical({attachment,period,dates:exactDates});
   const note=period?(period.start===period.end?fmt(period.start):fmt(period.start)+' ~ '+fmt(period.end))+' 병원 진료':'병원 진료';
   update(current=>{
    const changes={};
    changes.evidence=existing?current.evidence.map(item=>item===existing?attachment:item):[...current.evidence,attachment];
    if(result.medical&&!current.note.trim()&&db.settings.reasons.some(reason=>reason.code==='2')){
     changes.reasonCode='2';changes.note=note;
    }
    if(period&&(!current.start||current.start===period.start)&&(!current.end||current.end===period.end)){
     changes.start=period.start;changes.end=period.end;
    }
    return changes;
   });
   setManualEntry(false);
   setEditing(period?{}:{dates:true});
   setStep(INFO);
  }catch(cause){
   setMedicalIssue(cause.message||'증빙에서 환자 이름을 읽지 못했어요. 다른 파일을 올려 주세요.');
  }finally{setBusy(false);}
 }

 async function verifyEvidenceNames(){
  const needsMedicalProof=f.reasonCode==='2';
  let matched=false;
  for(const item of f.evidence){
   const named=isMedicalDocumentName(item.name);
   if(!needsMedicalProof&&!named&&!checkedEvidence.current.has(item))continue;
   try{
    if(!checkedEvidence.current.has(item)){
     let result=null;
     try{
      const file=item.local||await store.getFile(item.key);
      const mime=item.mime||file.type||(/\.pdf$/i.test(item.name)?'application/pdf':'');
      result=await readMedicalEvidence(file,mime);
     }catch(error){if(named)throw Error('증빙을 읽을 수 없어요. 이름이 선명한 파일로 바꿔 주세요.');}
     checkedEvidence.current.set(item,result);
    }
    const result=checkedEvidence.current.get(item);
    if(named||result?.medical||result?.patientName){
     verifyMedicalPatient(result,me.name);
     matched=true;
    }
   }catch(cause){throw Error(item.name+' · '+cause.message);}
  }
  if(needsMedicalProof&&!matched)throw Error('환자 이름이 확인되는 본인 명의의 진료확인서 또는 진단서를 첨부해 주세요.');
 }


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

 function validateAttachmentInputs(){
  validateRequestFiles(f,!canGenerate);
  if(!f.manual&&!grade)throw Error('내 정보에 학년을 저장하거나 작성한 공인출석계 PDF를 첨부하세요.');
 }

 async function preview(){
  setBusy(true);setError('');
  try{
   validateAttachmentInputs();
   const request=buildRequest(requestForm,me,db,existing);
   const manual=f.manual||{
    local:new File([await createAttendanceForm(request,grade,db.settings.reasons)],generatedAttendanceName,{type:'application/pdf'}),
    name:generatedAttendanceName,mime:'application/pdf',
   };
   validateRequest({...requestForm,manual},me,db);
   const original=manual.local||await store.getFile(manual.key);
   const prepared=await prepareDocument(request,await original.arrayBuffer());
   setPreparedManual(manual);
   setBlob(new Blob([prepared.bytes],{type:'application/pdf'}));
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }

 async function next(){
  if(busy)return;
  try{
   if(step===UPLOAD){
    if(!medical||medicalIssue)throw Error('진료확인서를 올리거나, 진료가 아닌 사유를 선택해 주세요.');
    move(INFO);return;
   }
   if(step===INFO){
    if(medicalIssue)return;
    validateRequestReason(f,me,db);
    // 결석 요일과 맞는 승인된 수업은 미리 골라 둔다(학생이 해제할 수 있음)
    if(!f.classes.some(row=>row.courseId))for(const {course,dates} of recommendations)if(dates.length)selectRecommendation(course.id,dates,true);
    move(CLASSES);return;
   }
   if(step===CLASSES||step===FILES){
    try{
     if(!/^\d{4}$/.test(String(f.year))||Number(f.year)<2000||Number(f.year)>2100)throw Error('학년도를 확인하세요.');
     validateRequestCourses(requestForm,db);
    }catch(cause){
     if(step===FILES)setStep(CLASSES);
     throw cause;
    }
   }
   const toReview=step===FILES||step===CLASSES&&skipAttachments;
   if(!toReview){move(FILES);return;}
   validateAttachmentInputs();
   setBusy(true);
   try{await verifyEvidenceNames();}catch(cause){
    if(step===CLASSES){setEditAttachments(true);setStep(FILES);}
    throw cause;
   }finally{setBusy(false);}
   move(REVIEW);
   if(team&&!blob)void preview();
  }catch(e){setError(e.message);}
 }

 async function submit(e){
  e.preventDefault();
  if(busy)return;
  if(step<REVIEW){void next();return;}
  if(!blob||!consent||!preparedManual)return;
  setBusy(true);setError('');const uploaded=[];
  try{
   validateRequest({...requestForm,manual:preparedManual},me,db);
   const convert=async(file,kind)=>{if(!file.local)return file;const m=await store.upload(file.local,kind);uploaded.push(m.key);return m;};
   const manual=await convert(preparedManual,'manual'),evidence=[];
   for(const file of f.evidence)evidence.push(await convert(file,'evidence'));
   const classes=requestForm.classes.map(({courseId,dates})=>({courseId,dates}));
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

 const recIds=new Set(recommendations.map(({course})=>course.id));
 const manualRows=f.classes.map((row,index)=>({row,index})).filter(({row})=>!recIds.has(row.courseId));
 const showManualRows=manualCourse||!recommendations.length||manualRows.some(({row})=>row.courseId);
 const selectedCount=f.classes.filter(row=>row.courseId).length;
 const absenceText=validDate(f.start)&&validDate(f.end)?periodLabel(f.start,f.end):'날짜를 골라 주세요';
 const verified=Boolean(medical&&f.evidence.includes(medical.attachment)&&!medicalIssue);
 const toggle=key=>setEditing(current=>({...current,[key]:!current[key]}));
 const openReasons=manualEntry||editing.reason||!f.note.trim();
 const openDates=manualEntry||editing.dates||!validDate(f.start)||!validDate(f.end);
 const classesSubtitle=validDate(f.start)?`${absenceText}에 있는 내 수업을 골랐어요`:'결석한 날의 수업을 골라 주세요';
 const nextLabel=step===CLASSES&&selectedCount?selectedCount+'개 선택 · 다음':step===INFO&&verified&&!manualEntry?'맞아요, 다음':'다음';
 const pickFile=list=>{const file=list?.[0];if(file)void readEvidence(file);};

 return <Modal title={existing?'공인출석계 수정':'공인출석계 신청'} wide busy={busy} onClose={onClose}>
  <form className="mx-auto max-w-[600px]" noValidate onSubmit={submit}>
   <div className="mb-8 flex gap-1.5" role="progressbar" aria-label={`${stepCount}단계 중 ${stepNumber}단계`} aria-valuemin={1} aria-valuemax={stepCount} aria-valuenow={stepNumber}>
    {visible.map((_,i)=><span key={i} className={'h-1 flex-1 rounded-full '+(i<stepNumber?'bg-brand':'bg-line')}/>)}
   </div>
   <p className="mb-2 text-sm text-muted">{stepNumber} / {stepCount}</p>
   <h3 ref={heading} tabIndex={-1} className="text-[26px] font-extrabold tracking-tight">{step===INFO&&manualEntry?'언제, 왜 결석했나요?':steps[step]}</h3>
   <p className="mb-7 mt-2 text-base leading-relaxed text-[#4E5968]">{step===CLASSES?classesSubtitle:step===INFO&&manualEntry?'결석 날짜와 사유를 적어 주세요':subtitles[step]}</p>

   <section hidden={step!==UPLOAD}>
    {verified?<div className="flex items-center gap-3 rounded-3xl bg-white p-5 ring-1 ring-line">
     <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-paper text-[10px] font-bold text-muted ring-1 ring-line">{/pdf/i.test(medical.attachment.mime)?'PDF':'IMG'}</span>
     <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{medical.attachment.name}</span><span className="block text-[13px] text-emerald-700">환자 이름 확인됨 · {me.name}</span></span>
     <label className="shrink-0 cursor-pointer rounded-[10px] bg-paper px-3 py-2 text-sm hover:bg-line">바꾸기<input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" disabled={busy} onChange={e=>{pickFile(e.target.files);e.target.value='';}}/></label>
    </div>:<label onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)pickFile(e.dataTransfer.files);}}
     className={'flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-11 text-center focus-within:ring-2 focus-within:ring-brand '+(dragging?'border-brand bg-brand-light':'border-[#C9D3E6] bg-white hover:bg-[#F9FAFB]')}>
     <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-light"><Upload className="h-6 w-6 text-brand" aria-hidden="true"/></span>
     <span className="text-[17px] font-bold">{busy?'문서를 읽고 있어요…':'파일을 끌어 놓거나 눌러서 선택'}</span>
     <span className="text-sm text-muted">PDF, JPG, PNG · 10MB까지 · 사진 촬영도 돼요</span>
     <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" disabled={busy} aria-label="진료확인서 파일 선택" onChange={e=>{pickFile(e.target.files);e.target.value='';}}/>
    </label>}
    {busy&&<p role="status" className="sr-only">증빙에서 이름과 진료일을 확인하고 있어요</p>}
    {medicalIssue&&<div role="alert" className="mt-4 flex items-start gap-3 rounded-2xl bg-red-50 p-4">
     <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-alert text-[13px] font-extrabold text-white">!</span>
     <span className="text-sm leading-relaxed text-red-900"><b>{medicalIssue}</b><br/>이름이 확인되어야 다음으로 넘어갈 수 있어요.</span>
    </div>}
    <div className="mt-4 flex items-start gap-3.5 rounded-2xl bg-white p-5">
     <span aria-hidden="true" className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-paper text-[13px] font-bold text-[#4E5968]">i</span>
     <span className="text-sm leading-relaxed text-[#4E5968]">환자 이름이 <b className="text-ink">내 프로필 이름({me.name})</b>과 같아야 다음으로 넘어갈 수 있어요. 파일은 이 브라우저에서만 읽어요.</span>
    </div>
    <button type="button" disabled={busy} onClick={()=>{setManualEntry(true);setMedicalIssue('');setEditing({});if(f.reasonCode==='2'&&!f.note.trim())update({reasonCode:db.settings.reasons.find(r=>r.code!=='2')?.code||f.reasonCode});move(INFO);}}
     className="mt-2 flex min-h-14 w-full items-center gap-2 rounded-xl px-1 text-left text-[15px] text-[#4E5968] hover:text-ink">
     <span className="flex-1">진료가 아닌 사유예요 (경조사·대회 등)</span><ChevronRight className="h-[18px] w-[18px] text-[#B0B8C1]" aria-hidden="true"/>
    </button>
   </section>

   <section hidden={step!==INFO}>
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
     {verified&&!manualEntry&&<>
      <div className="flex items-center gap-3 px-5 py-4">
       <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-paper text-[10px] font-bold text-muted ring-1 ring-line">{/pdf/i.test(medical.attachment.mime)?'PDF':'IMG'}</span>
       <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{medical.attachment.name}</span>
       <button type="button" className="shrink-0 rounded-lg px-2 py-2 text-sm text-muted hover:text-ink" onClick={()=>move(UPLOAD)}>바꾸기</button>
      </div>
      <div className="mx-5 mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800"><Check className="h-[18px] w-[18px] shrink-0" aria-hidden="true"/>환자 이름이 프로필과 같아요 · <b>{me.name}</b></div>
      {!medical.period&&<p className="mx-5 mb-4 rounded-xl bg-paper px-3.5 py-3 text-sm text-[#4E5968]">{medical.dates.length?'진료일이 여러 개예요. 결석 기간을 직접 골라 주세요.':'진료일을 읽지 못했어요. 결석 날짜를 직접 골라 주세요.'}</p>}
     </>}
     <InfoRow label="결석 날짜" value={absenceText} sub={verified&&!manualEntry&&medical.period?'문서의 진료일에서 읽었어요':''} editing={openDates} onEdit={manualEntry?null:()=>toggle('dates')}>
      <div className="grid gap-3 sm:grid-cols-2">
       <Field id="rq-start" label="시작 날짜"><input id="rq-start" type="date" className="field" value={f.start} onChange={e=>update({start:e.target.value})}/></Field>
       <Field id="rq-end" label="종료 날짜"><input id="rq-end" type="date" min={f.start} className="field" value={f.end} onChange={e=>update({end:e.target.value})}/></Field>
      </div>
     </InfoRow>
     <InfoRow label="사유" value={reason?`제${reason.code}호 · ${reason.description.length>22?reason.description.slice(0,22)+'…':reason.description}`:'사유를 골라 주세요'} sub={f.note} editing={openReasons} onEdit={manualEntry?null:()=>toggle('reason')}>
      <Field id="rq-reason" label="공인출석 사유"><select id="rq-reason" className="field" value={f.reasonCode} onChange={e=>update({reasonCode:e.target.value})}>
       {db.settings.reasons.map(item=><option key={item.code} value={item.code}>제{item.code}호 · {item.description}</option>)}
      </select></Field>
      <button type="button" aria-expanded={showReasons} className="text-sm text-brand underline" onClick={()=>setShowReasons(!showReasons)}>전체 사유 {showReasons?'접기':'보기'}</button>
      {showReasons&&<ul className="space-y-2 rounded-xl bg-paper p-4 text-[13px] leading-6">{db.settings.reasons.map(item=><li key={item.code}>제{item.code}호 · {item.description}</li>)}</ul>}
      <Field id="rq-note" label="구체적 사유"><textarea id="rq-note" rows="3" maxLength="3000" className="field" placeholder="행사명 등 구체적 사유를 적어 주세요" value={f.note} onChange={e=>update({note:e.target.value})}/></Field>
     </InfoRow>
     <InfoRow label="학년" value={grade?grade+'학년':'프로필에 학년이 없어요'} sub={grade?'프로필에서 가져왔어요':'내 정보에 학년을 저장하거나, 작성한 PDF를 첨부 단계에서 올려 주세요'}/>
    </div>
   </section>

   <section hidden={step!==CLASSES} className="space-y-3">
    {recommendations.map(({course,dates})=>{
     const on=f.classes.some(row=>row.courseId===course.id),professor=db.professors.find(p=>p.id===course.professorId);
     return <label key={course.id} className={'flex min-h-[72px] cursor-pointer items-center gap-3.5 rounded-[18px] bg-white px-5 py-3 focus-within:ring-2 focus-within:ring-brand '+(on?'ring-2 ring-brand':'ring-1 ring-line hover:bg-[#F9FAFB]')}>
      <input type="checkbox" className="h-5 w-5 shrink-0" checked={on} onChange={event=>selectRecommendation(course.id,dates,event.target.checked)}/>
      <span className="min-w-0 flex-1"><span className="block break-words text-base font-bold">{course.name} · {course.section}분반</span>
       <span className="mt-0.5 block text-sm text-muted">{courseSchedule(course)}{professor&&' · '+professor.name+' 교수'}</span>
       {!dates.length&&<span className="mt-0.5 block text-[13px] text-muted">기간이 길어 결석 날짜는 아래에서 골라 주세요</span>}</span>
      {dates.length>0&&<span className="shrink-0 rounded-lg bg-brand-light px-2 py-1 text-xs font-bold text-brand">{dates.length===1?dayLabel(dates[0]):dates.length+'일'}</span>}
     </label>;
    })}
    {!recommendations.length&&!store.live&&<p className="rounded-2xl bg-white p-5 text-[15px] leading-relaxed text-[#4E5968]">{approved.size?'결석한 요일에 있는 내 수업이 없어요. 보강 등은 아래에서 직접 고를 수 있어요.':'아직 등록 승인된 수업이 없어요. 교수님이 수강 등록을 수락하면 여기에 보여요.'}</p>}
    {recommendations.length>0&&!showManualRows&&<button type="button" className="flex min-h-14 w-full items-center gap-2 rounded-2xl bg-white px-5 text-left text-[15px] text-[#4E5968] hover:bg-[#F9FAFB]" onClick={()=>setManualCourse(true)}><span className="flex-1">다른 수업 직접 고르기</span><ChevronRight className="h-[18px] w-[18px] text-[#B0B8C1]" aria-hidden="true"/></button>}
    {showManualRows&&<div className="space-y-3">
     {manualRows.map(({row,index})=><CourseRow key={f.year+':'+f.semester+':'+row.key} index={index} row={row} start={f.start} end={f.end} suggestedDates={suggestedDates} medicalDate={medicalDate} courses={offered} professors={db.professors}
      onChange={value=>update(current=>({classes:current.classes.map((item,i)=>i===index?value:item)}))}
      onDelete={()=>update(current=>({classes:current.classes.filter((_,i)=>i!==index)}))}/>)}
     <button type="button" className="btn secondary" onClick={()=>{const key=nextRowKey.current++;update(current=>({classes:[...current.classes,{key,courseId:'',dates:''}]}));}}><Plus className="h-4 w-4"/>수업 추가</button>
    </div>}
    <details className="rounded-2xl bg-white px-5 py-3 text-sm">
     <summary className="cursor-pointer text-muted">{f.year}학년도 {f.semester} · 학기 바꾸기</summary>
     <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Field id="rq-year" label="학년도"><input id="rq-year" type="number" min="2000" max="2100" className="field" value={f.year} onChange={e=>update({year:e.target.value,classes:f.classes.map(row=>({...row,courseId:''}))})}/></Field>
      <Field id="rq-sem" label="수업 학기"><select id="rq-sem" className="field" value={f.semester} onChange={e=>update({semester:e.target.value,classes:f.classes.map(row=>({...row,courseId:''}))})}>
       {['1학기','여름학기','2학기','겨울학기'].map(term=><option key={term}>{term}</option>)}
      </select></Field>
     </div>
    </details>
    {!store.live&&<p className="px-1 pt-1 text-sm leading-relaxed text-muted">목록에 없는 수업은 교수님의 등록 승인이 필요해요. <button type="button" className="font-semibold text-brand underline" onClick={()=>setCourseHelp(true)}>내 수업에서 등록 요청하기</button></p>}
   </section>

   <section hidden={step!==FILES} className="space-y-5">
    <div className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-line">
     <h4 className="font-bold">공인출석계 PDF</h4>
     {canGenerate&&!f.manual&&<p className="text-sm text-[#4E5968]">{grade
      ? '내 정보의 학년과 신청 내용으로 PDF를 자동으로 만들어요.'
      : '내 정보에 학년을 저장하면 PDF를 자동으로 만들 수 있어요. 작성한 PDF를 직접 올려도 돼요.'}</p>}
     {canGenerate&&grade&&!f.manual ? <details>
      <summary className="cursor-pointer text-sm text-brand">이미 작성한 PDF 올리기</summary>
      <div className="mt-2">{manualField}</div>
     </details> : manualField}
     {f.manual&&<div className="flex gap-3"><button type="button" className="min-w-0 flex-1 break-all text-left text-sm text-brand" onClick={()=>setFile(f.manual)}>{f.manual.name}</button><button type="button" disabled={busy} aria-label="공인출석계 PDF 삭제" onClick={()=>update({manual:null})}><Trash2 className="h-4 w-4"/></button></div>}
    </div>
    <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
     <h4 className="font-bold">증빙자료</h4>{f.reasonCode==='2'&&<p className="mt-1 text-sm text-muted">환자 이름이 확인되는 본인 명의의 서류를 첨부해 주세요.</p>}
     {f.reasonCode==='9'&&<div className="mt-2"><Note>조기취업인 경우 재직증명서와 건강보험자격득실확인서(직장가입자)를 첨부하세요.</Note></div>}
     <div className="mt-3 rounded-2xl border-2 border-dashed border-[#C9D3E6] p-5 text-center" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)void add(e.dataTransfer.files,'evidence');}}>
      <label className="btn secondary cursor-pointer focus-within:ring-2 focus-within:ring-brand"><Upload className="h-4 w-4" aria-hidden="true"/>증빙 파일 추가<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" disabled={busy} onChange={e=>{void add(e.target.files,'evidence');e.target.value='';}}/></label>
      <p className="mt-2 text-[13px] text-muted">PDF·JPG·PNG · 각 10MB 이하 · 최대 10개</p>
     </div>
     <ul className="mt-2 divide-y divide-line">{f.evidence.map((item,i)=><li key={item.key||i} className="flex gap-3 py-2.5">
      <button type="button" className="min-w-0 flex-1 truncate text-left text-sm text-brand" onClick={()=>setFile(item)}>{item.name}</button>
      <button type="button" disabled={busy} aria-label={item.name+' 삭제'} onClick={()=>update(current=>({evidence:current.evidence.filter((_,j)=>i!==j)}))}><Trash2 className="h-4 w-4"/></button>
     </li>)}</ul>
    </div>
   </section>

   {step===REVIEW&&<section className="space-y-4">
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
     <InfoRow label="신청자" value={me.name+' · '+me.studentNumber} sub={grade?grade+'학년':''}/>
     <InfoRow label="결석 날짜" value={absenceText}/>
     <InfoRow label="사유" value={reason?`제${reason.code}호 · ${reason.description}`:''} sub={f.note}/>
     <InfoRow label="수업" value={requestForm.classes.map(row=>{const course=offered.find(item=>item.id===row.courseId);return course?course.name+' '+course.section+'분반':'';}).filter(Boolean).join(', ')}
      sub={requestForm.classes.map(row=>row.dates.split(',').map(v=>v.trim()).filter(Boolean).map(dayLabel).join(', ')).filter(Boolean).join(' / ')}/>
     <InfoRow label="첨부" value={(f.manual?.name||'공인출석계 자동 작성')+' · 증빙 '+f.evidence.length+'개'} editing={false} onEdit={()=>{setEditAttachments(true);move(FILES);}}/>
     <InfoRow label="팀 교수" value={team?team.name+' 교수':'선택해 주세요'} sub={team?'서명 후 담당 교수에게 전달돼요':''}/>
    </div>
    {team ? !existing&&<details className="rounded-2xl bg-white px-5 py-3"><summary className="cursor-pointer text-sm text-muted">팀 교수 바꾸기</summary>{teamFields}</details> : <div className="rounded-2xl bg-white p-5">{teamFields}</div>}
    {busy&&!blob&&<p role="status" className="text-sm text-muted">제출할 PDF를 만들고 있어요</p>}
    {blob ? <details className="rounded-2xl bg-white px-5 py-3"><summary className="cursor-pointer text-sm font-semibold">제출 PDF 미리보기</summary><div className="mt-3"><PdfViewer blob={blob}/></div></details>
     : team&&!busy&&<button type="button" className="btn secondary" onClick={preview}><Eye className="h-4 w-4"/>제출 PDF 만들기</button>}
    <label className="flex items-start gap-3 rounded-2xl bg-white p-5 text-[15px] leading-6"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" disabled={!blob||busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/>
     <span>신청 내용과 첨부자료를 확인했고, 팀 교수와 담당 교수에게 제공하는 데 동의해요.</span>
    </label>
   </section>}

   <ErrorText value={error}/>
   <div className="mt-8 flex gap-2">
    <button type="button" className="btn secondary h-14 rounded-2xl px-6" disabled={busy} onClick={()=>previousStep===undefined?onClose():move(previousStep)}>{previousStep===undefined?'취소':'이전'}</button>
    {step<REVIEW ? <button key="next" type="button" className="btn primary h-14 flex-1 rounded-2xl text-[17px]" disabled={busy||(step===UPLOAD&&!verified)||(step===INFO&&!!medicalIssue)} onClick={next}>{nextLabel}</button>
     : <button key="submit" type="submit" className="btn primary h-14 flex-1 rounded-2xl text-[17px]" disabled={busy||!blob||!consent}>{busy?'처리 중…':'팀 교수에게 제출'}</button>}
   </div>
  </form>
  {courseHelp&&<Modal title="내 수업" wide onClose={()=>setCourseHelp(false)}><StudentEnrollments store={store}/></Modal>}
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </Modal>;
}
