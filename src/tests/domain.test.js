import {describe,it,expect} from 'vitest';
import {validateEnrollment,validateProfile,validateRequest,buildRequest,visible,state,courseKey,SETTINGS} from '../lib/domain.js';
describe('회원가입·통합 교수 페이지·서명 규칙',()=>{
 const enrollment={studentNumber:'22601432',department:'전공 미정',enrolledSemesters:4,rc:'카이퍼 RC'};
 it('등록 학기 수 1~10을 허용한다',()=>{for(let n=1;n<=10;n++)expect(()=>validateEnrollment({...enrollment,enrolledSemesters:n},['카이퍼 RC'])).not.toThrow();});
 it('0·11학기 및 미선택은 차단한다',()=>{for(const n of [0,11,''])expect(()=>validateEnrollment({...enrollment,enrolledSemesters:n},['카이퍼 RC'])).toThrow();});
 it('가입 시 이름이나 전공을 요구하지 않는다',()=>expect(()=>validateEnrollment(enrollment,['카이퍼 RC'])).not.toThrow());
 it('다른 RC의 팀교수 배정을 차단한다',()=>expect(()=>validateProfile({...enrollment,name:'김민준',firstMajorId:'undecided',secondMajorId:'none',teamId:'t'},{settings:SETTINGS,majors:[],professors:[{id:'t',rc:'토레이 RC',roles:['team'],accountStatus:'활성'}]})).toThrow());
 it('팀·강의 화면은 같아도 전달 권한은 독립적이다',()=>{
 const r={studentId:'s',teamReview:{professorId:'p',status:'검토 중'},reviews:[{professorId:'p',status:'전달 대기'}]};
 expect(visible(r,'team','p')).toBe(true);expect(visible(r,'professor','p')).toBe(false);
 r.teamReview.status='승인 완료';expect(visible(r,'professor','p')).toBe(true);
 });
 it('학생 서명 없이 제0호 신청을 검증한다',()=>{
 const s={id:'s',name:'김민준',profileCompleted:true};
 const db={settings:SETTINGS,professors:[{id:'t',name:'정수빈',rc:'카이퍼 RC',roles:['team'],accountStatus:'활성'}],courses:[{id:'c',name:'기초통계학',professorId:'p',year:'2026',semester:'2학기',registrationStatus:'등록 승인 완료'}]};
 const f={year:'2026',semester:'2학기',rc:'카이퍼 RC',teamId:'t',reasonCode:'0',note:'허가받은 학술 행사 참가',start:'2026-12-02',end:'2026-12-02',classes:[{courseId:'c',dates:'2026-12-02'}],manual:{key:'m'},evidence:[{key:'e'}]};
 expect(()=>validateRequest(f,s,db)).not.toThrow();expect(buildRequest(f,s,db)).not.toHaveProperty('studentSignature');
 expect(()=>validateRequest({...f,start:'2026-02-30'},s,db)).toThrow();
 });
 it('전 수업 확인 후에만 완료한다',()=>{
 const r={teamReview:{status:'승인 완료'},reviews:[{status:'확인 완료'},{status:'검토 중'}]};expect(state(r)).toBe('수업별 확인 중');r.reviews[1].status='확인 완료';expect(state(r)).toBe('최종 확인 완료');
 });
 it('강의 분반 고유 키를 정규화한다',()=>expect(courseKey({year:'2026',semester:'2학기',code:' cs101 ',section:'01'})).toBe('2026|2학기|CS101|01'));
});
