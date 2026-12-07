import {validDate} from './domain.js';

export const enrollmentStatus={pending:'승인 대기',approved:'등록 완료',rejected:'반려'};
export const weekdays=['일','월','화','수','목','금','토'];

export function isAvailableCourse(course){
 return Boolean(course&&course.isActive!==false&&!course.deleted
  &&['공식 데이터 등록 완료','등록 승인 완료','교수님 직접 등록'].includes(course.registrationStatus));
}

export function approvedCourseIds(enrollments,studentId,courses){
 const active=new Map(courses.filter(isAvailableCourse).map(course=>[course.id,course.professorId]));
 return new Set(enrollments.filter(entry=>entry.studentId===studentId&&entry.status===enrollmentStatus.approved
  &&active.get(entry.courseId)===entry.professorId).map(entry=>entry.courseId));
}

export function courseSchedule(course){
 return (course.times||[]).map(({day,start,end})=>day+' '+start+'–'+end).join(' · ')||'시간 미등록';
}

export function courseDateMatches(courses,start,end,explicitDates=[]){
 if(!validDate(start)||!validDate(end)||start>end)return [];
 const explicit=[...new Set(explicitDates.filter(date=>validDate(date)&&date>=start&&date<=end))].sort();
 const first=new Date(start+'T00:00:00Z').getTime(),last=new Date(end+'T00:00:00Z').getTime();
 const dayMs=86_400_000,days=(last-first)/dayMs+1;
 const dates=explicit.length?explicit:days<=31?Array.from({length:days},(_,index)=>new Date(first+index*dayMs).toISOString().slice(0,10)):[];
 return courses.flatMap(course=>{
  const courseDays=new Set((course.times||[]).map(({day})=>day));
  const matching=dates.filter(date=>courseDays.has(weekdays[new Date(date+'T00:00:00Z').getUTCDay()]));
  return matching.length||!dates.length&&courseDays.size?[{course,dates:matching}]:[];
 });
}

