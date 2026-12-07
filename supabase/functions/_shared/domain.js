export const uid=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
export const RC=['장기려 RC','토레이 RC','카이퍼 RC','손양원 RC','열송학사 RC','카마이클 RC','로뎀 RC','RC 미소속'];
export const REASONS=[
 ['1','직계가족의 사망 및 이와 동등한 사고'],
 ['2','학생의 질병 또는 부상으로 인한 입원 및 통원치료'],
 ['3','병역판정검사, 예비군 훈련 등 병역의무'],
 ['4','군제대 복학 시 개강 후 4주이내 복학자'],
 ['5','교육실습, 현장실습, 국내외 학술대회 또는 회의참가 등의 교육활동'],
 ['6','정부, 지방자치단체, 공공기관 및 산하 기관 공식 요청 및 행사 참가'],
 ['7','국제회합 및 이에 준하는 학생활동'],
 ['8','졸업예정자로서 국가, 기업체의 채용 또는 대학원 진학 시험에 응시하는 사유'],
 ['9','졸업예정자(7학기 이상 등록자)의 조기취업 등으로 인한 사유'],
 ['0','기타 총장이 허가하는 경우']
].map(([code,description])=>({code,description}));
export const SETTINGS={reasons:REASONS,rcOptions:RC,templateVersion:'학생프로젝트-3.2',allowAutoPdf:false};
export const isProfessor=r=>r==='team'||r==='professor';
export const roleName=r=>r==='student'?'학생':r==='admin'?'관리자':'교수님';
export const fmt=v=>v?new Intl.DateTimeFormat('ko-KR').format(new Date(v.length===10?v+'T12:00:00':v)):'미등록';
export function state(r){
 if(r.withdrawn)return '신청 취소';
 if(r.teamReview.status==='반려'||r.reviews.some(v=>v.status==='반려'))return '반려';
 if(r.teamReview.status==='보완 요청'||r.reviews.some(v=>v.status==='보완 요청'))return '보완 요청';
 if(r.teamReview.status!=='승인 완료')return '팀교수 검토 중';
 return r.reviews.length&&r.reviews.every(v=>['확인 완료','승인 완료'].includes(v.status))?'최종 확인 완료':'수업별 확인 중';
}
export const editable=r=>!r.withdrawn&&(r.teamReview.status==='검토 중'||state(r)==='보완 요청');
export const visible=(r,role,id)=>role==='admin'||role==='student'&&r.studentId===id||role==='team'&&r.teamReview.professorId===id||role==='professor'&&r.teamReview.status==='승인 완료'&&r.reviews.some(v=>v.professorId===id);
export function validDate(v){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;
 const d=new Date(v+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v;
}
export function validateEnrollment(f,rcOptions){
 if(!/^\d{6,12}$/.test(String(f.studentNumber||'')))throw Error('학번은 숫자 6~12자리로 입력하세요.');
 if(!String(f.department||'').trim()||String(f.department).length>120)throw Error('소속 학부를 입력하세요.');
 if(!Number.isInteger(Number(f.enrolledSemesters))||Number(f.enrolledSemesters)<1||Number(f.enrolledSemesters)>10)throw Error('등록 학기 수는 1~10 중 선택하세요.');
 if(!rcOptions.includes(f.rc))throw Error('RC를 선택하세요.');
}
export function validateProfile(f,db){
 validateEnrollment(f,db.settings.rcOptions);
 if(!f.name?.trim()||f.name.length>80)throw Error('이름을 입력하세요.');
 for(const k of ['firstMajorId','secondMajorId']){
  if(!['undecided','none'].includes(f[k])&&!db.majors.some(m=>m.id===f[k]&&m.isActive!==false))throw Error('등록된 세부 전공을 선택하세요.');
 }
 if(!['undecided','none'].includes(f.firstMajorId)&&f.firstMajorId===f.secondMajorId)throw Error('1전공과 2전공은 중복될 수 없습니다.');
 if(f.teamId&&!db.professors.some(p=>p.id===f.teamId&&p.rc===f.rc&&p.roles.includes('team')&&p.accountStatus==='활성'))throw Error('선택한 RC의 활성 팀교수를 선택하세요.');
}
export function studentGrade(profile){
 return /^([1-5])(?:\s*학년)?$/.exec(String(profile?.year||'').trim())?.[1]||'';
}
export function safeProfile(f,majors){
 const n=id=>id==='none'?'해당 없음':id==='undecided'?'전공 미정':majors.find(m=>m.id===id)?.name||'';
 return {name:f.name.trim(),studentNumber:String(f.studentNumber),department:f.department.trim(),
 majorDepartment:f.department.trim(),rc:f.rc,enrolledSemesters:Number(f.enrolledSemesters),year:String(f.year||''),
 firstMajorId:f.firstMajorId,secondMajorId:f.secondMajorId,major1:n(f.firstMajorId),major2:n(f.secondMajorId),teamId:f.teamId||''};
}
export const courseKey=c=>[c.year,c.semester,String(c.code).trim().toUpperCase(),String(c.section).trim()].join('|');
export function validateCourse(c){
 for(const k of ['year','semester','category','department','name','englishName','code','section','credits','room'])if(!String(c[k]??'').trim())throw Error('강의 필수 정보를 입력하세요.');
 if(!/^\d{4}$/.test(String(c.year))||Number(c.year)<2000||Number(c.year)>2100)throw Error('학년도를 확인하세요.');
 if(!['교양','전공'].includes(c.category)||!['1학기','여름학기','2학기','겨울학기'].includes(c.semester))throw Error('강의 구분과 학기를 확인하세요.');
 if(!Number.isFinite(Number(c.credits))||Number(c.credits)<0||Number(c.credits)>30)throw Error('학점을 확인하세요.');
 if(!c.times?.length||c.times.some(t=>!['월','화','수','목','금','토','일'].includes(t.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.end)||t.start>=t.end))throw Error('수업 시작·종료 시간을 확인하세요.');
}
export function validateRequestReason(f,s,db){
 if(!s.profileCompleted)throw Error('내 정보에서 학생 기본 정보를 완료하세요.');
 if(!db.settings.reasons.some(v=>v.code===f.reasonCode))throw Error('사유를 선택하세요.');
 if(!f.note?.trim()||f.note.length>3000)throw Error('구체적 사유는 1~3,000자입니다.');
 if(!validDate(f.start)||!validDate(f.end)||f.start>f.end)throw Error('시작·종료 날짜를 확인하세요.');
}
function validateRequestTeam(f,db){
 if(!db.professors.some(p=>p.id===f.teamId&&p.rc===f.rc&&p.roles.includes('team')&&p.accountStatus==='활성'))throw Error('담당 팀교수를 선택하세요.');
}
export function validateRequestCourses(f,db){
 if(!f.classes?.length||f.classes.length>30)throw Error('수업은 1~30개 선택하세요.');
 const seen=new Set();
 for(const row of f.classes){
  const c=db.courses.find(c=>c.id===row.courseId&&c.isActive!==false);
  if(!c||!['공식 데이터 등록 완료','등록 승인 완료','교수님 직접 등록'].includes(c.registrationStatus)||String(c.year)!==String(f.year)||c.semester!==f.semester)throw Error('해당 학기의 유효한 과목과 분반을 선택하세요.');
  if(seen.has(c.id))throw Error('동일 분반은 중복 신청할 수 없습니다.');seen.add(c.id);
  const dates=String(row.dates??'').split(',').map(v=>v.trim()).filter(Boolean);
  const course=c.name+(c.section?' '+c.section+'분반':'');
  if(!dates.length)throw Error(course+' 수업의 결석 날짜를 달력에서 선택해 주세요.');
  if(dates.some(date=>!validDate(date)))throw Error(course+' 수업에 올바르지 않은 결석 날짜가 있어요. 달력에서 다시 선택해 주세요.');
  const outside=dates.find(date=>date<f.start||date>f.end);
  if(outside)throw Error(course+' 수업의 결석 날짜 '+outside+'은(는) 신청 기간('+f.start+' ~ '+f.end+') 밖이에요. 해당 날짜를 삭제하거나 이전 단계에서 기간을 수정해 주세요.');
 }
}
export function validateRequestFiles(f,requireManual=true){
 if(requireManual&&!f.manual)throw Error('공인출석계 PDF를 첨부하세요.');
 if(!f.evidence?.length||f.evidence.length>10)throw Error('증빙자료는 1~10개 첨부하세요.');
}
export function validateRequest(f,s,db){
 validateRequestReason(f,s,db);
 validateRequestTeam(f,db);
 validateRequestCourses(f,db);
 validateRequestFiles(f);
}
export function buildRequest(f,s,db,old){
 const reason=db.settings.reasons.find(v=>v.code===f.reasonCode);
 const snapshot=old?(({history,...rest})=>rest)(old):null;
 return {
 id:old?.id||uid(),revision:(old?.revision||0)+1,studentId:s.id,studentName:s.name,studentSnapshot:structuredClone(s),
 year:String(f.year),semester:f.semester,rc:f.rc,reasonCode:reason.code,reasonDescription:reason.description,
 reasonSnapshot:structuredClone(db.settings.reasons),note:f.note.trim(),reason:f.note.trim().slice(0,100),
 start:f.start,end:f.end,submitted:today(),updatedAt:now(),manual:f.manual,evidence:f.evidence,
 templateVersion:SETTINGS.templateVersion,teamName:db.professors.find(p=>p.id===f.teamId)?.name,
 teamReview:{professorId:f.teamId,status:'검토 중',feedback:''},artifacts:{},withdrawn:false,
 reviews:f.classes.map(row=>{const c=db.courses.find(c=>c.id===row.courseId);return {...c,courseId:c.id,courseName:c.name,dates:row.dates.split(',').map(v=>v.trim()).filter(Boolean),status:'전달 대기',feedback:''};}),
 history:old?[snapshot,...(old.history||[])]:[]
 };
}
export function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);}
export function csv(rows,name){
 const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 download(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name);
}
