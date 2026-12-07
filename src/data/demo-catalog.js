const university='https://www.handong.edu/kor/major/college/';
const foundation='https://gls.handong.edu/80';
const sources={
 csee:'https://csee.handong.edu/39',
 life:'https://www.handong.edu/dcp/editor/files/2022-2_09_LS.pdf#page=3',
 design:'https://handong.edu/site/handong/res/store/school/2020-2_08-CCD.pdf#page=13',
};

const schools=[
 ['computer-electric','AI컴퓨터전자공학부',['안민규','고윤민'],[
  {code:'ECE10020',name:'공학설계입문',credits:3,source:sources.csee},
  {code:'ECE10002',name:'C프로그래밍',credits:3,source:'https://gls.handong.edu/94/?bmode=view&idx=172662711'},
 ]],
 ['manage-economics','경영경제학부',['강사웅','장근배'],[
  {code:'MEC10001',name:'경제학 입문',credits:3,source:foundation},
  {code:'MEC10002',name:'경영학 입문',credits:3,source:foundation},
 ]],
 ['mechanic-control','기계제어공학부',['나원상','이권영'],[
  {code:'HMM10003',name:'기전공학설계입문',credits:3,source:foundation},
  {code:'DEMO-HMM-ENERGY',name:'에너지공학입문',credits:3,source:'https://gls.handong.edu/71'},
 ]],
 ['life-science','생명과학부',['안태진','김아람'],[
  {code:'BFT20011',name:'분자생물학 1',credits:3,source:sources.life},
  {code:'BFT30006',name:'세포생물학',credits:3,source:sources.life},
 ]],
 ['inter-verbal','국제어문학부',['윤상헌','마민호'],[
  {code:'ISE10002',name:'언어학개론',credits:3,source:foundation},
  {code:'ISE10052',name:'국제관계학입문',credits:3,source:foundation},
 ]],
 ['indus-media','콘텐츠융합디자인학부',['이중섭','박찬송'],[
  {code:'IID10005',name:'드로잉기초 2',credits:3,source:foundation},
  {code:'IID20006',name:'시각디자인기초',credits:3,source:sources.design},
 ]],
];

const professorId=(school,index)=>'demo-hgu-'+school+'-prof-'+(index+1);

export const catalogProfessors=schools.flatMap(([school,department,faculty])=>faculty.map((name,index)=>({
 id:professorId(school,index),name,department,email:'',rc:'',roles:['professor'],accountStatus:'활성',demo:true,
 source:university+school+'/faculty/',
})));

const timetable=[
 {section:'01',days:['화','목'],start:'10:00',end:'11:15'},
 {section:'02',days:['월','수'],start:'14:00',end:'15:15'},
 {section:'01',days:['화','목'],start:'14:00',end:'15:15'},
];

export const catalogCourses=schools.flatMap(([school,department,,subjects])=>timetable.map((slot,index)=>{
 const subject=subjects[index===2?1:0];
 return {
  ...subject,id:'demo-hgu-'+subject.code+'-'+slot.section,department,
  professorId:professorId(school,index===0?0:1),section:slot.section,
  year:'2026',semester:'2학기',category:'전공',categoryName:'학부 과목',
  times:slot.days.map(day=>({day,start:slot.start,end:slot.end})),
  registrationStatus:'교수님 직접 등록',isActive:true,isTest:true,
  demoSchedule:true,requiresEnrollment:true,
 };
}));

