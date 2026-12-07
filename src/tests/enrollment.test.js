import {afterEach,describe,expect,it,vi} from 'vitest';
import {initial} from '../data/demo.js';
import {catalogCourses,catalogProfessors} from '../data/demo-catalog.js';
import {action,courses,KEY,load} from '../services/local.js';
import {approvedCourseIds,courseDateMatches,enrollmentStatus,sectionRequest} from '../lib/enrollment.js';

function store(seed=initial()){
 const cache=new Map([[KEY,JSON.stringify(seed)]]);
 vi.stubGlobal('localStorage',{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)});
 return load();
}

const actor=(person,role)=>({...person,role});
afterEach(()=>vi.unstubAllGlobals());

describe('로컬 수강 등록 및 수업 추천',()=>{
 it('시연 학부별 과목과 교수 데이터를 기존 로컬 기록에 추가한다',()=>{
  const seed=initial();
  const names=new Set(seed.students.map(student=>student.department));
  expect(new Set(catalogCourses.map(course=>course.department))).toEqual(names);
  expect(catalogCourses).toHaveLength(18);
  expect(catalogProfessors).toHaveLength(12);
  const original={id:'original'};
  const db=store({...seed,version:9,professors:seed.professors.filter(p=>!catalogProfessors.some(item=>item.id===p.id)),requests:[original]});
  expect(db.requests).toEqual([original]);
  expect(catalogProfessors.every(p=>db.professors.some(item=>item.id===p.id))).toBe(true);
  expect(load().professors.length).toBe(db.professors.length);
 });

 it('담당 교수만 수락할 수 있고 수락된 분반만 해당 요일에 추천한다',async()=>{
  const db=store(),catalog=courses(db);
  const student=actor(db.students[0],'student');
  const course=catalog.find(item=>item.code==='ECE10020'&&item.section==='01');
  const otherSection=catalog.find(item=>item.code===course.code&&item.section==='02');
  const professor=actor(db.professors.find(p=>p.id===course.professorId),'professor');
  const other=actor(db.professors.find(p=>p.id===otherSection.professorId),'professor');
  const requested=await action('requestEnrollment',{courseId:course.id},student);
  const [entry]=requested.enrollments;
  expect(entry.status).toBe(enrollmentStatus.pending);
  expect(approvedCourseIds(requested.enrollments,student.id,catalog).size).toBe(0);
  expect(requested.mails[0]).toMatchObject({target:professor.id,page:'enrollments'});
  await expect(action('requestEnrollment',{courseId:otherSection.id},student)).rejects.toThrow('같은 과목');
  await expect(action('decideEnrollment',{id:entry.id,approve:true},other)).rejects.toThrow('처리할 수 있는');
  const decision=await action('decideEnrollment',{id:entry.id,approve:true},professor);
  const approved=approvedCourseIds(decision.enrollments,student.id,catalog);
  expect([...approved]).toEqual([course.id]);
  expect(approvedCourseIds(decision.enrollments,db.students[1].id,catalog).size).toBe(0);
  expect(courseDateMatches(catalog.filter(item=>approved.has(item.id)),'2026-12-02','2026-12-04').map(item=>item.dates)).toEqual([['2026-12-03']]);
  expect(courseDateMatches([course],'2026-12-04','2026-12-04')).toEqual([]);
 });

 it('반려된 요청은 추천에서 빠지고 다시 요청할 수 있다',async()=>{
  const db=store(),catalog=courses(db),course=catalog.find(item=>item.requiresEnrollment);
  const student=actor(db.students[0],'student');
  const professor=actor(db.professors.find(p=>p.id===course.professorId),'professor');
  const {enrollments:[entry]}=await action('requestEnrollment',{courseId:course.id},student);
  const rejected=await action('decideEnrollment',{id:entry.id,approve:false},professor);
  expect(approvedCourseIds(rejected.enrollments,student.id,catalog).size).toBe(0);
  const requested=await action('requestEnrollment',{courseId:course.id},student);
  expect(requested.enrollments[0].status).toBe(enrollmentStatus.pending);
 });
 it('같은 과목의 한 분반만 요청되고 다른 분반에는 상태를 복사하지 않는다',()=>{
  const one={id:'c-01',code:'X100',year:'2026',semester:'2학기',section:'01'};
  const two={id:'c-02',code:'X100',year:'2026',semester:'2학기',section:'02'};
  const other={id:'c-99',code:'Y200',year:'2026',semester:'2학기',section:'01'};
  const byId=new Map([one,two,other].map(c=>[c.id,c]));
  const entries=[{id:'e1',courseId:'c-01',section:'01',status:enrollmentStatus.pending}];
  expect(sectionRequest(one,entries,byId)).toEqual({own:entries[0],sibling:null});
  expect(sectionRequest(two,entries,byId)).toEqual({own:null,sibling:entries[0]});
  expect(sectionRequest(other,entries,byId)).toEqual({own:null,sibling:null});
  const rejected=[{...entries[0],status:enrollmentStatus.rejected}];
  expect(sectionRequest(two,rejected,byId)).toEqual({own:null,sibling:null});
 });
});
