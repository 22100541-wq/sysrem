import {state} from './domain.js';
import {approvedCourseIds,enrollmentStatus} from './enrollment.js';

// 화면에 보여 줄 상태명: 지금 누구 차례인지 바로 읽히도록 내부 상태값을 바꿔 보여 준다.
const LABELS={
 '팀교수 검토 중':'팀 교수 서명 대기',
 '수업별 확인 중':'담당 교수 확인 대기',
 '보완 요청':'보완 필요',
 '최종 확인 완료':'확인 완료',
 '반려':'반려',
 '신청 취소':'신청 취소',
};
export const statusLabel=value=>LABELS[value]||value;

// 내 차례(빨강), 기다림(회색), 완료(초록)
export function statusTone(value){
 if(['최종 확인 완료','확인 완료','승인 완료','등록 완료','등록 승인 완료','활성'].includes(value))return 'done';
 if(['보완 요청','반려'].includes(value))return 'action';
 return 'wait';
}
export const toneClass={
 done:'bg-emerald-50 text-emerald-700',
 action:'bg-red-50 text-red-700',
 wait:'bg-paper text-muted',
};
export function requestStatus(request){
 const value=state(request);
 return {value,label:statusLabel(value),className:toneClass[statusTone(value)]};
}

export const byRecent=(a,b)=>String(b.updatedAt||b.submitted||'').localeCompare(String(a.updatedAt||a.submitted||''));
export function courseTitle(request,professorId){
 const names=[...new Set(request.reviews.filter(v=>!professorId||v.professorId===professorId).map(v=>v.courseName).filter(Boolean))];
 if(!names.length)return request.reason||'공인출석계';
 return names.length>1?names[0]+' 외 '+(names.length-1)+'개':names[0];
}

export function studentSummary(db,me){
 const mine=db.requests.filter(r=>r.studentId===me.id);
 const fixes=mine.filter(r=>!r.withdrawn&&state(r)==='보완 요청');
 const enrollments=(db.enrollments||[]).filter(e=>e.studentId===me.id);
 return {
  mine,fixes,recent:[...mine].filter(r=>!r.withdrawn).sort(byRecent).slice(0,3),
  approvedCourses:approvedCourseIds(db.enrollments||[],me.id,db.courses||[]).size,
  pendingEnrollments:enrollments.filter(e=>e.status===enrollmentStatus.pending).length,
 };
}

export function professorSummary(db,me,live){
 const team=me.roles.includes('team'),professor=me.roles.includes('professor');
 const sign=team?db.requests.filter(r=>!r.withdrawn&&r.teamReview.professorId===me.id&&r.teamReview.status==='검토 중'):[];
 const check=professor?db.requests.filter(r=>!r.withdrawn&&r.teamReview.status==='승인 완료'&&r.reviews.some(v=>v.professorId===me.id&&v.status==='검토 중')):[];
 const enroll=professor&&!live?(db.enrollments||[]).filter(e=>e.professorId===me.id&&e.status===enrollmentStatus.pending):[];
 const seen=new Set(),recent=[];
 for(const r of [...db.requests].sort(byRecent)){
  if(recent.length>=3)break;
  const asTeam=team&&r.teamReview.professorId===me.id;
  const asProfessor=professor&&r.teamReview.status==='승인 완료'&&r.reviews.some(v=>v.professorId===me.id);
  if(seen.has(r.id)||!(asTeam||asProfessor))continue;
  seen.add(r.id);recent.push({request:r,scope:asTeam?'team':'professor'});
 }
 return {team,professor,sign,check,enroll,recent,total:sign.length+check.length+enroll.length};
}

const SEEN='handong-attendance-seen:';
export function readSeen(id){try{return localStorage.getItem(SEEN+id)||'';}catch{return '';}}
export function writeSeen(id,at){try{localStorage.setItem(SEEN+id,at);}catch{/* 저장이 막힌 브라우저에서는 이번 화면에서만 읽음 처리 */}}

const WEEK=['일','월','화','수','목','금','토'];
// "2026-12-01" → "12월 1일(화)"
export function dayLabel(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return value||'';
 const d=new Date(value+'T12:00:00Z');
 return `${d.getUTCMonth()+1}월 ${d.getUTCDate()}일(${WEEK[d.getUTCDay()]})`;
}
export function periodLabel(start,end){
 if(!start)return '';
 if(!end||start===end)return dayLabel(start);
 const days=Math.round((new Date(end+'T12:00:00Z')-new Date(start+'T12:00:00Z'))/86400000)+1;
 return `${dayLabel(start)} ~ ${dayLabel(end)} · ${days}일`;
}

// 목록 필터 탭: 내부 상태값 대신 "끝났는지, 아직인지"로 묶어 보여 준다.
export const GROUPS=[
 {key:'all',label:'전체',test:()=>true},
 {key:'mine',label:'내 차례',professorOnly:true,urgent:true},
 {key:'progress',label:'진행 중',test:v=>v==='팀교수 검토 중'||v==='수업별 확인 중'},
 {key:'fix',label:'보완 필요',test:v=>v==='보완 요청',urgent:true},
 {key:'done',label:'완료',test:v=>v==='최종 확인 완료'},
 {key:'closed',label:'반려·취소',test:v=>v==='반려'||v==='신청 취소'},
];
const LEGACY_FILTER={'전체':'all','보완 요청':'fix','팀교수 검토 중':'mine','수업별 확인 중':'mine','최종 확인 완료':'done','반려':'closed','신청 취소':'closed'};
export const groupKey=value=>LEGACY_FILTER[value]||(GROUPS.some(g=>g.key===value)?value:'all');

// 목록용 짧은 날짜: 12월 1일(화) / 12월 1일(화) 외 2일
export function shortPeriod(start,end){
 if(!start)return '';
 if(!end||start===end)return dayLabel(start);
 const days=Math.round((new Date(end+'T12:00:00Z')-new Date(start+'T12:00:00Z'))/86400000)+1;
 return `${dayLabel(start)} 외 ${days-1}일`;
}
// 신청일: 올해면 "12월 2일", 다른 해면 "2025. 12. 2."
export function submittedLabel(value){
 if(!/^\d{4}-\d{2}-\d{2}/.test(value||''))return value||'';
 const [y,m,d]=value.slice(0,10).split('-').map(Number);
 return y===new Date().getFullYear()?`${m}월 ${d}일`:`${y}. ${m}. ${d}.`;
}
