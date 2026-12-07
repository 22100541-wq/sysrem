import React,{useState} from 'react';
import {ErrorText} from '../components/UI.jsx';
import {enrollmentStatus,isAvailableCourse,sectionRequest} from '../lib/enrollment.js';

function EnrollmentStatus({status}){
 const color=status===enrollmentStatus.approved?'bg-emerald-50 text-emerald-700'
  :status===enrollmentStatus.rejected?'bg-red-50 text-red-700':'bg-paper text-muted';
 return <span className={'whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-semibold '+color}>{status}</span>;
}

// 학생 내 수업: 등록된 수업 / 수업 추가(과목별로 묶고 분반은 하나만 고르기)
export function StudentEnrollments({store}){
 const {db,me}=store;
 const [department,setDepartment]=useState(me.department||''),[query,setQuery]=useState(''),[picked,setPicked]=useState({});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const catalog=db.courses.filter(isAvailableCourse);
 const departments=[...new Set(catalog.map(course=>course.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
 const selectedDepartment=departments.includes(department)?department:'';
 const byId=new Map(catalog.map(course=>[course.id,course]));
 const mine=db.enrollments.filter(entry=>entry.studentId===me.id);
 const active=mine.filter(entry=>byId.get(entry.courseId)?.professorId===entry.professorId);
 const professorName=id=>db.professors.find(item=>item.id===id)?.name||'담당 교수';
 const queryText=query.trim().toLowerCase();
 const results=catalog.filter(course=>(!selectedDepartment||course.department===selectedDepartment)
  &&[course.name,course.code,course.section].join(' ').toLowerCase().includes(queryText)
  &&db.professors.some(professor=>professor.id===course.professorId&&professor.roles.includes('professor')&&professor.accountStatus==='활성'));
 // 같은 학기 같은 과목 코드의 분반을 한 묶음으로
 const subjects=[...results.reduce((map,course)=>{
  const key=[course.code,course.year,course.semester].join('|');
  if(!map.has(key))map.set(key,{key,name:course.name,code:course.code,sections:[]});
  map.get(key).sections.push(course);
  return map;
 },new Map()).values()].map(subject=>({...subject,sections:subject.sections.sort((a,b)=>String(a.section).localeCompare(String(b.section)))}));

 async function request(courseId){
  setBusy(true);setError('');
  try{await store.act('requestEnrollment',{courseId});}
  catch(cause){setError(cause.message);}
  finally{setBusy(false);}
 }
 const shortTime=course=>(course.times||[]).length?[...new Set(course.times.map(t=>t.day))].join('·')+' '+course.times[0].start:'시간 미등록';

 return <div className="flex flex-wrap items-start gap-5">
  <section aria-labelledby="mine-title" className="min-w-0 flex-[1_1_300px] rounded-3xl bg-white px-2 pb-2 pt-5">
   <h3 id="mine-title" className="px-4 text-[17px] font-bold">등록된 수업</h3>
   <p className="mb-2 mt-1 px-4 text-[13px] text-muted">공인출석계에서 고를 수 있는 수업이에요</p>
   {mine.length?<ul>{mine.map(entry=>{
    const course=byId.get(entry.courseId);
    return <li key={entry.id} className="flex min-h-16 items-center gap-2.5 px-4 py-2">
     <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{entry.courseName} · {entry.section}분반</span>
      <span className="block truncate text-[13px] text-muted">{course?shortTime(course)+' · ':''}{professorName(entry.professorId)}</span></span>
     {active.includes(entry)?<EnrollmentStatus status={entry.status}/>:<span className="text-xs text-muted">수업 정보 변경</span>}
    </li>;
   })}</ul>:<p className="px-4 pb-4 pt-2 text-[15px] text-muted">아직 등록한 수업이 없어요</p>}
  </section>

  <section aria-labelledby="add-title" className="min-w-0 flex-[999_1_520px] overflow-hidden rounded-3xl bg-white">
   <div className="px-5 pb-4 pt-5">
    <h3 id="add-title" className="mb-3.5 text-[17px] font-bold">수업 추가</h3>
    <div className="flex flex-wrap gap-2">
     <input type="search" aria-label="과목 검색" className="field min-w-0 flex-[999_1_220px]" value={query} onChange={event=>setQuery(event.target.value)} placeholder="과목명이나 코드로 찾기"/>
     <select aria-label="개설 학부" className="field min-w-0 flex-[1_1_180px]" value={selectedDepartment} onChange={event=>setDepartment(event.target.value)}>
      <option value="">전체 학부</option>{departments.map(value=><option key={value}>{value}</option>)}
     </select>
    </div>
    <p className="mt-3 text-[13px] text-muted">한 과목은 한 분반만 등록돼요. 분반을 고른 뒤 요청하세요.</p>
    <ErrorText value={error}/>
   </div>
   {subjects.length?subjects.map(subject=>{
    const status=subject.sections.map(course=>sectionRequest(course,active,byId)).find(v=>v.own)?.own;
    const choice=picked[subject.key]||(subject.sections.length===1?subject.sections[0].id:'');
    const chosen=subject.sections.find(course=>course.id===choice);
    return <fieldset key={subject.key} className="border-t border-paper px-5 py-5">
     <legend className="sr-only">{subject.name} 분반 선택</legend>
     <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
      <p aria-hidden="true" className="text-base font-bold">{subject.name} <span className="text-[13px] font-medium text-muted">{subject.code}</span></p>
      {subject.sections[0].source&&<a href={subject.sections[0].source} target="_blank" rel="noreferrer" className="text-[13px] text-muted underline hover:text-ink">과목 자료</a>}
     </div>
     <div className="grid gap-2 sm:grid-cols-2">{subject.sections.map(course=>{
      const on=status?status.courseId===course.id:choice===course.id;
      return <label key={course.id} className={'flex items-center gap-3 rounded-[14px] px-4 py-3.5 '+(status?'cursor-default ':'cursor-pointer ')+(on?'bg-[#F7F9FE] ring-2 ring-brand':'ring-1 ring-line')+(status&&!on?' opacity-50':'')}>
       <input type="radio" className="h-5 w-5 shrink-0 accent-brand" name={subject.key} checked={on} disabled={busy||Boolean(status)} onChange={()=>setPicked(v=>({...v,[subject.key]:course.id}))}/>
       <span className="min-w-0"><span className="block text-[15px] font-semibold">{course.section}분반</span><span className="block text-[13px] text-muted">{shortTime(course)} · {professorName(course.professorId)}</span></span>
      </label>;
     })}</div>
     {status?<p className="mt-3 text-sm text-muted">{status.section}분반 {status.status===enrollmentStatus.approved?'등록 완료':'요청함 · '+professorName(status.professorId)+' 교수 승인 대기'}</p>
      :<button type="button" disabled={busy||!chosen} className="btn primary mt-3 h-12 rounded-xl px-5" onClick={()=>void request(chosen.id)}>{chosen?chosen.section+'분반 등록 요청':'분반을 골라 주세요'}</button>}
    </fieldset>;
   }):<p className="border-t border-paper px-5 py-8 text-center text-[15px] text-muted">찾는 수업이 없어요</p>}
   <p className="px-5 pb-4 text-xs leading-5 text-muted">공개 과목명·코드를 사용했고 분반, 시간, 담당 교수 배정은 시연용이에요.</p>
  </section>
 </div>;
}

export function ProfessorEnrollments({store}){
 const {db,me}=store;
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const requests=db.enrollments.filter(entry=>entry.professorId===me.id);
 async function decide(id,approve){
  setBusy(true);setError('');
  try{await store.act('decideEnrollment',{id,approve});}
  catch(cause){setError(cause.message);}
  finally{setBusy(false);}
 }

 return <section className="panel space-y-3 p-4">
  <p className="text-sm text-muted">수락하면 이 분반이 학생의 수업으로 연결돼요.</p>
  <ErrorText value={error}/>
  {requests.length?<ul className="divide-y divide-line">{requests.map(entry=>{
   const student=db.students.find(item=>item.id===entry.studentId);
   return <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
    <div><p className="font-semibold">{student?.name||'학생'} · {student?.studentNumber}</p><p className="text-xs text-muted">{entry.courseName} · {entry.section}분반</p></div>
    {entry.status===enrollmentStatus.pending?<div className="flex gap-2">
     <button type="button" className="btn secondary" disabled={busy} onClick={()=>void decide(entry.id,false)}>반려</button>
     <button type="button" className="btn primary" disabled={busy} onClick={()=>void decide(entry.id,true)}>수락</button>
    </div>:<EnrollmentStatus status={entry.status}/>}
   </li>;
  })}</ul>:<p className="text-sm text-muted">아직 받은 수강 등록 요청이 없어요.</p>}
 </section>;
}

