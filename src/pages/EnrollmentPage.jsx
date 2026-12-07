import React,{useState} from 'react';
import {ErrorText,Field} from '../components/UI.jsx';
import {courseSchedule,enrollmentStatus,isAvailableCourse,sectionRequest} from '../lib/enrollment.js';

function EnrollmentStatus({status}){
 const color=status===enrollmentStatus.approved?'bg-emerald-50 text-emerald-700'
  :status===enrollmentStatus.rejected?'bg-red-50 text-red-700':'bg-paper text-muted';
 return <span className={'whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-semibold '+color}>{status}</span>;
}

export function StudentEnrollments({store}){
 const {db,me}=store;
 const [department,setDepartment]=useState(me.department||''),[query,setQuery]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const catalog=db.courses.filter(isAvailableCourse);
 const departments=[...new Set(catalog.map(course=>course.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
 const selectedDepartment=departments.includes(department)?department:'';
 const byId=new Map(catalog.map(course=>[course.id,course]));
 const mine=db.enrollments.filter(entry=>entry.studentId===me.id);
 const active=mine.filter(entry=>byId.get(entry.courseId)?.professorId===entry.professorId);
 const queryText=query.trim().toLowerCase();
 const results=catalog.filter(course=>(!selectedDepartment||course.department===selectedDepartment)
  &&[course.name,course.code,course.section].join(' ').toLowerCase().includes(queryText)
  &&db.professors.some(professor=>professor.id===course.professorId&&professor.roles.includes('professor')&&professor.accountStatus==='활성'));

 async function request(courseId){
  setBusy(true);setError('');
  try{await store.act('requestEnrollment',{courseId});}
  catch(cause){setError(cause.message);}
  finally{setBusy(false);}
 }

 return <div className="space-y-5">
  <section className="panel space-y-3 p-4">
   <h3 className="font-bold">내 수강 등록 내역</h3>
   {mine.length?<ul className="divide-y divide-line">{mine.map(entry=>{
    const course=byId.get(entry.courseId);
    const professor=db.professors.find(item=>item.id===entry.professorId);
    return <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
     <div><strong>{entry.courseName} · {entry.section}분반</strong><p className="text-xs text-muted">{professor?.name||'담당 교수'}{course&&' · '+course.year+'학년도 '+course.semester+' · '+courseSchedule(course)}</p></div>
     {active.includes(entry)?<EnrollmentStatus status={entry.status}/>:<span className="text-xs text-muted">수업 정보 변경</span>}
    </li>;
   })}</ul>:<p className="text-sm text-muted">아직 등록 요청한 수업이 없어요.</p>}
  </section>
  <section className="panel space-y-3 p-4">
   <h3 className="font-bold">수업 찾아 등록 요청</h3>
   <p className="text-xs leading-5 text-muted">공개 과목명·코드를 사용했으며 분반, 시간, 담당 교수 배정은 시연용입니다.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    <Field id="enrollment-department" label="개설 학부"><select id="enrollment-department" className="field" value={selectedDepartment} onChange={event=>setDepartment(event.target.value)}>
     <option value="">전체 학부</option>{departments.map(value=><option key={value}>{value}</option>)}
    </select></Field>
    <Field id="enrollment-search" label="과목 검색"><input id="enrollment-search" type="search" className="field" value={query} onChange={event=>setQuery(event.target.value)} placeholder="과목명 또는 코드"/></Field>
   </div>
   <ErrorText value={error}/>
   {results.length?<ul className="divide-y divide-line">{results.map(course=>{
    const professor=db.professors.find(item=>item.id===course.professorId);
    const {own,sibling}=sectionRequest(course,active,byId);
    return <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
     <div className="min-w-0">
      <p className="font-semibold">{course.name} · {course.section}분반</p>
      <p className="text-xs leading-5 text-muted">{course.code} · {course.year}학년도 {course.semester} · {professor.name} · {courseSchedule(course)}</p>
      {course.source&&<a href={course.source} target="_blank" rel="noreferrer" className="text-xs text-brand underline">과목 자료</a>}
     </div>
     {own?<EnrollmentStatus status={own.status}/>
      :sibling?<span className="text-right text-[13px] leading-5 text-muted">{sibling.section}분반 {sibling.status===enrollmentStatus.approved?'등록됨':'요청함'}<br/>한 과목은 한 분반만 등록돼요</span>
      :<button type="button" disabled={busy} className="btn secondary" onClick={()=>void request(course.id)}>등록 요청</button>}
    </li>;
   })}</ul>:<p className="text-sm text-muted">조회된 수업이 없습니다.</p>}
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
  <h3 className="font-bold">수강 등록 요청</h3>
  <p className="text-sm text-muted">수락한 학생에게 이 분반이 내 수업으로 연결됩니다.</p>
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

