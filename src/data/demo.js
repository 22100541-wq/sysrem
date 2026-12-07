import {SETTINGS} from '../lib/domain.js';
import {catalogCourses,catalogProfessors} from './demo-catalog.js';
const demoStudents=[
 {id:'demo-student',name:'김민준',studentNumber:'22601432',department:'AI컴퓨터전자공학부',enrolledSemesters:4,year:'2'},
 {id:'demo-student-2',name:'박서연',studentNumber:'90000002',department:'경영경제학부',enrolledSemesters:4,year:'2'},
 {id:'demo-student-3',name:'윤하늘',studentNumber:'90000003',department:'기계제어공학부',enrolledSemesters:5,year:'3'},
 {id:'demo-student-4',name:'최지호',studentNumber:'90000004',department:'생명과학부',enrolledSemesters:6,year:'3'},
 {id:'demo-student-5',name:'한유진',studentNumber:'90000005',department:'국제어문학부',enrolledSemesters:7,year:'4'},
 {id:'demo-student-6',name:'정다은',studentNumber:'90000006',department:'콘텐츠융합디자인학부',enrolledSemesters:3,year:'2'},
];

export function initial(){return {
 version:10,settings:structuredClone(SETTINGS),
 students:demoStudents.map(student=>({
  ...student,majorDepartment:student.department,email:'',roles:['student'],rc:'카이퍼 RC',
  firstMajorId:'undecided',secondMajorId:'none',major1:'전공 미정',major2:'해당 없음',
  teamId:'demo-prof-3',profileCompleted:true,accountStatus:'활성',demo:true,
 })),
 professors:[
 ...catalogProfessors,
 {id:'demo-prof-1',name:'이서연',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['professor'],accountStatus:'활성',demo:true},
 {id:'demo-prof-2',name:'박지훈',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['professor'],accountStatus:'활성',demo:true},
 {id:'demo-prof-3',name:'정수빈',email:'',rc:'카이퍼 RC',department:'시연 학부',roles:['team','professor'],accountStatus:'활성',demo:true},
 {id:'TEST-PROF-001',name:'이예찬',email:'22100541@handong.ac.kr',rc:'로뎀 RC',department:'테스트 전용',roles:['team','professor'],accountStatus:'활성',demo:true,test:true}
 ],courses:[],enrollments:[],requests:[],mails:[],logs:[],archives:{},rc:[],majors:[],registrations:[],profileChanges:[]
};}
export const demoCourses=[
 ...catalogCourses,
 {id:'demo-stat',code:'시연-통계',name:'기초통계학',englishName:'Introductory Statistics',category:'교양',department:'교양',categoryName:'기초교육',major:'해당 없음',section:'01',professorId:'demo-prof-3',year:'2026',semester:'2학기',credits:'3',room:'시연 강의실',times:[{day:'화',start:'10:00',end:'11:15'}],registrationStatus:'교수님 직접 등록',isActive:true,isTest:true},
 {id:'demo-sw',code:'시연-소프트웨어',name:'소프트웨어 입문',englishName:'Introduction to Software',category:'전공',department:'시연 학부',categoryName:'전공기초',major:'시연 전공',section:'01',professorId:'demo-prof-2',year:'2026',semester:'2학기',credits:'3',room:'시연 강의실',times:[{day:'수',start:'13:00',end:'14:15'}],registrationStatus:'교수님 직접 등록',isActive:true,isTest:true}
];
