import {initial,demoCourses} from '../data/demo.js';
import {SETTINGS,uid,now,validateEnrollment,validateProfile,safeProfile,validateCourse,courseKey,validateRequest,buildRequest,state,editable,visible} from '../lib/domain.js';
import {fileStore} from './files.js';
import {approvedCourseIds,enrollmentStatus,isAvailableCourse} from '../lib/enrollment.js';
import {prepareDocument,signDocument,digest} from './pdf.js';
export const KEY='handong-attendance-local-v4';
export function load(){
 const raw=localStorage.getItem(KEY),d=raw?JSON.parse(raw):initial(),seed=initial();
 for(const k of ['students','professors','courses','enrollments','requests','mails','logs','rc','majors','registrations','profileChanges'])d[k]=d[k]||seed[k];
 d.settings={...SETTINGS,...d.settings,templateVersion:SETTINGS.templateVersion,allowAutoPdf:false};d.archives=d.archives||{};
 d.students=d.students.map(s=>({...s,department:s.department||s.majorDepartment||'',enrolledSemesters:s.enrolledSemesters||'',firstMajorId:s.firstMajorId||'undecided',secondMajorId:s.secondMajorId||'none',profileCompleted:s.profileCompleted??Boolean(s.studentNumber),accountStatus:s.accountStatus||'활성'}));
 d.professors=d.professors.map(p=>({...p,accountStatus:p.accountStatus||'활성'}));
 if((d.version||0)<9){
  const primary=seed.students[0];
  d.students=d.students.map(student=>student.id===primary.id
   ? {...student,department:primary.department,majorDepartment:primary.majorDepartment}
   : student);
  const existingIds=new Set(d.students.map(student=>student.id));
  d.students.push(...seed.students.filter(student=>!existingIds.has(student.id)));
  d.version=9;
  localStorage.setItem(KEY,JSON.stringify(d));
 }
 if(d.version<10){
  const ids=new Set(d.professors.map(professor=>professor.id));
  d.professors.push(...seed.professors.filter(professor=>!ids.has(professor.id)));
  d.version=10;
  localStorage.setItem(KEY,JSON.stringify(d));
 }
 return d;
}
export function courses(d){
 const m=new Map(demoCourses.map(c=>[c.id,c]));d.courses.forEach(c=>m.set(c.id,c));return [...m.values()].filter(c=>!c.deleted);
}
function notify(d,r,target,kind){
 if(d.mails.some(m=>m.requestId===r?.id&&m.revision===r?.revision&&m.target===target&&m.kind===kind))return;
 d.mails.unshift({id:uid(),at:now(),requestId:r?.id,revision:r?.revision||0,target,kind,status:'내부 알림 · 이메일 미발송'});
}
function notifyEnrollment(d,target,kind){
 d.mails.unshift({id:uid(),target,kind,page:'enrollments',at:now(),status:'내부 알림 · 이메일 미발송'});
}
export async function action(name,a,actor){
 const d=load(),admin=actor.role==='admin',r=d.requests.find(v=>v.id===a.id);
 const requireRole=role=>{if(!admin&&!actor.roles?.includes(role))throw Error('필요한 권한이 없습니다.');};
 if(name==='profile'){
  requireRole('student');validateProfile(a,{...d,professors:d.professors});
  const s=d.students.find(s=>s.id===actor.id);
  if(s.profileCompleted&&s.studentNumber!==a.studentNumber)throw Error('학번은 아래 관리자 변경 요청을 이용하세요.');
  if(d.students.some(s=>s.id!==actor.id&&s.studentNumber===a.studentNumber))throw Error('중복 학번입니다.');
  Object.assign(s,safeProfile(a,d.majors),{profileCompleted:true,profileCompletedAt:s.profileCompletedAt||now(),updatedAt:now()});
 }else if(name==='studentNumberRequest'){
  requireRole('student');if(!/^\d{6,12}$/.test(a.studentNumber))throw Error('학번을 확인하세요.');
  d.profileChanges.unshift({id:uid(),userId:actor.id,name:actor.name,studentNumber:a.studentNumber,status:'검증 대기',at:now()});
 }else if(name==='profileDecision'){
  requireRole('admin');const c=d.profileChanges.find(c=>c.id===a.id&&c.status==='검증 대기');if(!c)throw Error('대기 중인 요청이 아닙니다.');
  if(a.approve){if(d.students.some(s=>s.id!==c.userId&&s.studentNumber===c.studentNumber))throw Error('중복 학번입니다.');d.students.find(s=>s.id===c.userId).studentNumber=c.studentNumber;}
  c.status=a.approve?'승인 완료':'반려';
 }else if(name==='courseSave'){
  requireRole('professor');validateCourse(a);
  const old=courses(d).find(c=>c.id===a.id);if(old&&!admin&&old.professorId!==actor.id)throw Error('본인 강의만 수정할 수 있습니다.');
  const c={...a,id:a.id||uid(),professorId:admin?a.professorId:actor.id,registrationStatus:'교수님 직접 등록',isTest:true,isActive:true,deleted:false};
  if(courses(d).some(v=>v.id!==c.id&&courseKey(v)===courseKey(c)))throw Error('동일 학년도·학기·코드·분반이 있습니다.');
  d.courses=[c,...d.courses.filter(v=>v.id!==c.id)];
 }else if(name==='courseDelete'||name==='courseDisable'){
  requireRole('professor');const c=courses(d).find(c=>c.id===a.id);if(!c||!admin&&c.professorId!==actor.id)throw Error('본인 강의만 삭제할 수 있습니다.');
  const used=d.requests.some(r=>r.reviews.some(v=>v.courseId===c.id)||(r.history||[]).some(h=>h.reviews?.some(v=>v.courseId===c.id)));
  d.courses=[{...c,isActive:false,deleted:!used,registrationStatus:'비활성화'},...d.courses.filter(v=>v.id!==c.id)];
 }else if(name==='claimCourse'){
  requireRole('professor');const c=courses(d).find(c=>c.id===a.id);if(!c)throw Error('강의를 찾을 수 없습니다.');
  if(c.professorId===actor.id)return d;
  if(d.registrations.some(v=>v.professorId===actor.id&&v.courseId===c.id&&v.status==='검증 대기'))throw Error('이미 요청했습니다.');
  d.registrations.unshift({id:uid(),professorId:actor.id,courseId:c.id,name:c.name,type:'담당 강의 추가',data:c,status:'검증 대기',at:now()});
 }else if(name==='registrationDecision'){
  requireRole('admin');const reg=d.registrations.find(v=>v.id===a.id&&v.status==='검증 대기');if(!reg)throw Error('대기 요청이 아닙니다.');
  if(!a.approve&&!a.reason?.trim())throw Error('반려 사유를 입력하세요.');
  reg.status=a.approve?'승인 완료':'반려';reg.rejectionReason=a.reason||'';
  if(a.approve)d.courses=[{...reg.data,professorId:reg.professorId,registrationStatus:'등록 승인 완료',isActive:true},...d.courses.filter(c=>c.id!==reg.courseId)];
  notify(d,null,reg.professorId,'강의 요청 '+reg.status);
 }else if(name==='accountDecision'){
  requireRole('admin');const p=d.professors.find(v=>v.id===a.id);if(!p)throw Error('교수 계정이 없습니다.');p.accountStatus=a.approve?'활성':'반려';
 }else if(name==='requestEnrollment'){
  if(actor.role!=='student'||!actor.roles?.includes('student')||!d.students.some(student=>student.id===actor.id))throw Error('학생 계정으로 수강 등록을 요청하세요.');
  const available=courses(d);
  const course=available.find(item=>item.id===a.courseId);
  if(!isAvailableCourse(course)||!d.professors.some(p=>p.id===course.professorId&&p.roles.includes('professor')&&p.accountStatus==='활성'))throw Error('담당 교수가 있는 개설 수업을 선택하세요.');
  const duplicates=d.enrollments.some(entry=>{
   if(entry.studentId!==actor.id||entry.status===enrollmentStatus.rejected)return false;
   const other=available.find(item=>item.id===entry.courseId);
   return isAvailableCourse(other)&&other.professorId===entry.professorId
    &&other.code===course.code&&other.year===course.year&&other.semester===course.semester;
  });
  if(duplicates)throw Error('이 학기 같은 과목의 다른 분반을 포함해 이미 요청하거나 등록했습니다.');
  d.enrollments.unshift({id:uid(),studentId:actor.id,professorId:course.professorId,courseId:course.id,courseName:course.name,section:course.section,status:enrollmentStatus.pending,at:now()});
  notifyEnrollment(d,course.professorId,actor.name+' · '+course.name+' 수강 등록 요청');
 }else if(name==='decideEnrollment'){
  if(actor.role!=='professor'||!actor.roles?.includes('professor'))throw Error('강의 담당 교수 계정이 필요합니다.');
  if(typeof a.approve!=='boolean')throw Error('수강 등록 처리 결과를 확인하세요.');
  const entry=d.enrollments.find(item=>item.id===a.id&&item.professorId===actor.id&&item.status===enrollmentStatus.pending);
  if(!entry)throw Error('이 교수님이 처리할 수 있는 대기 요청이 아닙니다.');
  const course=courses(d).find(item=>item.id===entry.courseId);
  if(!isAvailableCourse(course)||course.professorId!==actor.id)throw Error('담당 교수가 변경되었거나 수업이 마감됐습니다.');
  entry.status=a.approve?enrollmentStatus.approved:enrollmentStatus.rejected;
  entry.decidedAt=now();
  notifyEnrollment(d,entry.studentId,course.name+' 수강 등록 '+entry.status);
 }else if(name==='submit'){
  requireRole('student');if(r&&(r.studentId!==actor.id||!editable(r)||r.revision!==a.revision||r.teamReview.professorId!==a.teamId))throw Error('현재 수정할 수 없는 신청입니다.');
  const s=d.students.find(v=>v.id===actor.id),catalog={...d,courses:courses(d)};validateRequest(a,s,catalog);
  const approved=approvedCourseIds(d.enrollments,actor.id,catalog.courses);
  const previous=new Set((r?.reviews||[]).map(review=>review.courseId));
  if(a.classes.some(row=>catalog.courses.some(course=>course.id===row.courseId&&course.requiresEnrollment)
   &&!approved.has(row.courseId)&&!previous.has(row.courseId)))throw Error('담당 교수님이 수락한 수업만 신청할 수 있습니다.');
  const next=buildRequest(a,s,catalog,r),manual=await fileStore('get',a.manual.key);if(!manual)throw Error('원문 파일이 없습니다.');
  const p=await prepareDocument(next,await manual.arrayBuffer()),key=`${s.id}/original/${next.id}-v${next.revision}-${uid()}.pdf`;
  await fileStore('put',key,new Blob([p.bytes],{type:'application/pdf'}));
  next.signatureTarget=p.target;next.artifacts.original={key,name:`${next.id}_v${next.revision}_original.pdf`,mime:'application/pdf',hash:p.hash};
  d.requests=[next,...d.requests.filter(v=>v.id!==next.id)];notify(d,next,a.teamId,'팀교수 서명 승인 요청');
 }else if(['team','course','withdraw'].includes(name)){
  if(!r||r.withdrawn||r.revision!==a.revision)throw Error('신청 상태가 변경되었습니다.');
  if(name==='team'){
   requireRole('team');if(r.teamReview.professorId!==actor.id||r.teamReview.status!=='검토 중')throw Error('담당 팀교수 검토 대상이 아닙니다.');
   if(!['승인 완료','보완 요청','반려'].includes(a.decision))throw Error('처리 결과를 확인하세요.');
   if(a.decision==='승인 완료'){
    const original=await fileStore('get',r.artifacts.original.key);if(!original)throw Error('원본 PDF가 없습니다.');
    const bytes=await original.arrayBuffer();if(await digest(bytes)!==r.artifacts.original.hash)throw Error('원본 무결성 검사 실패');
    const at=now(),p=await signDocument(bytes,r.signatureTarget,a.signature,actor.name,at),key=`${actor.id}/team-signed/${r.id}-v${r.revision}-${uid()}.pdf`;
    await fileStore('put',key,new Blob([p.bytes],{type:'application/pdf'}));
    r.artifacts.signed={key,name:`${r.id}_v${r.revision}_team_signed.pdf`,mime:'application/pdf',hash:p.hash};
    Object.assign(r.teamReview,{signature:a.signature,signerName:actor.name,rc:actor.rc,approvedAt:at});
    [...new Set(r.reviews.map(v=>v.professorId))].forEach(id=>notify(d,r,id,'서명본 수업별 확인 요청'));
   }else if(!a.feedback?.trim())throw Error('보완·반려 사유를 입력하세요.');
   Object.assign(r.teamReview,{status:a.decision,feedback:a.feedback||''});r.reviews.forEach(v=>v.status=a.decision==='승인 완료'?'검토 중':'전달 대기');
  }else if(name==='course'){
   requireRole('professor');const v=r.reviews.find(v=>v.courseId===a.courseId&&v.professorId===actor.id);
   if(!v||v.status!=='검토 중'||r.teamReview.status!=='승인 완료')throw Error('담당 수업 검토 대상이 아닙니다.');
   if(!['확인 완료','보완 요청','반려'].includes(a.decision))throw Error('결과를 확인하세요.');
   if(a.decision!=='확인 완료'&&!a.feedback?.trim())throw Error('검토 의견을 입력하세요.');
   Object.assign(v,{status:a.decision,feedback:a.feedback||'',updatedAt:now()});
  }else{requireRole('student');if(r.studentId!==actor.id||['최종 확인 완료','반려'].includes(state(r)))throw Error('취소할 수 없습니다.');r.withdrawn=true;}
  notify(d,r,r.studentId,name==='team'?'팀교수 '+a.decision:name==='course'?'수업 '+a.decision:'신청 취소');
 }else if(name==='archive'){
  for(const id of a.ids){const q=d.requests.find(r=>r.id===id);if(!q||!actor.roles.some(role=>visible(q,role,actor.id))||!['최종 확인 완료','반려','신청 취소'].includes(state(q)))throw Error('완료·반려·취소 내역만 숨길 수 있습니다.');}
  d.archives[actor.id]=[...new Set([...(d.archives[actor.id]||[]),...a.ids])];
 }else if(name==='restore'){d.archives[actor.id]=[];
 }else if(name==='settings'){
  requireRole('admin');d.settings={...d.settings,reasons:a.reasons,allowAutoPdf:false};
 }else if(name==='import'){
  requireRole('admin');if(!['professors','courses','majors','rc'].includes(a.kind))throw Error('등록 종류를 확인하세요.');
  const m=new Map(d[a.kind].map(v=>[v.id,v]));a.rows.forEach(v=>m.set(v.id,{...m.get(v.id),...v}));d[a.kind]=[...m.values()];
 }else if(name==='assign'){
  requireRole('admin');const s=d.students.find(v=>v.id===a.studentId);if(!s)throw Error('학생이 없습니다.');s.teamId=a.teamId;
 }else throw Error('지원하지 않는 작업입니다.');
 d.logs.unshift({id:uid(),at:now(),actor:actor.name,action:name,requestId:r?.id||(name==='submit'?d.requests[0].id:''),description:a.decision||a.kind||'자료 변경'});
 localStorage.setItem(KEY,JSON.stringify(d));return d;
}
