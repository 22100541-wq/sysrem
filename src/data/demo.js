import {SETTINGS} from '../lib/domain.js';
export function initial(){return {
 version:8,settings:structuredClone(SETTINGS),
 students:[{id:'demo-student',name:'김민준',studentNumber:'22601432',email:'',roles:['student'],rc:'카이퍼 RC',department:'전공 미정',majorDepartment:'전공 미정',enrolledSemesters:4,year:'2',firstMajorId:'undecided',secondMajorId:'none',major1:'전공 미정',major2:'해당 없음',teamId:'demo-prof-3',profileCompleted:true,accountStatus:'활성',demo:true}],
 professors:[
 {id:'demo-prof-1',name:'이서연',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['professor'],accountStatus:'활성',demo:true},
 {id:'demo-prof-2',name:'박지훈',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['professor'],accountStatus:'활성',demo:true},
 {id:'demo-prof-3',name:'정수빈',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['team','professor'],accountStatus:'활성',demo:true},
 {id:'TEST-PROF-001',name:'이예찬',email:'22100541@handong.ac.kr',rc:'로뎀 RC',department:'테스트 전용',roles:['team','professor'],accountStatus:'활성',demo:true,test:true}
 ],courses:[],requests:[],mails:[],logs:[],archives:{},rc:[],majors:[],registrations:[],profileChanges:[]
};}
export const demoCourses=[
 {id:'demo-stat',code:'시연-통계',name:'기초통계학',englishName:'Introductory Statistics',category:'교양',department:'교양',categoryName:'기초교육',major:'해당 없음',section:'01',professorId:'demo-prof-3',year:'2026',semester:'2학기',credits:'3',room:'시연 강의실',times:[{day:'화',start:'10:00',end:'11:15'}],registrationStatus:'교수님 직접 등록',isActive:true,isTest:true},
 {id:'demo-sw',code:'시연-소프트웨어',name:'소프트웨어 입문',englishName:'Introduction to Software',category:'전공',department:'시연 학부',categoryName:'전공기초',major:'시연 전공',section:'01',professorId:'demo-prof-2',year:'2026',semester:'2학기',credits:'3',room:'시연 강의실',times:[{day:'수',start:'13:00',end:'14:15'}],registrationStatus:'교수님 직접 등록',isActive:true,isTest:true}
];
