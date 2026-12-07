import {attendanceFormSize,attendanceFormSubject,attendanceSignatureBox,fontData} from './pdf.js';

export const generatedAttendanceName='공인출석계-자동작성.pdf';

export async function createAttendanceForm(request,grade,reasons,runtime=globalThis){
 const {PDFDocument,rgb}=runtime.PDFLib;
 const doc=await PDFDocument.create();
 doc.setSubject(attendanceFormSubject);
 doc.registerFontkit(runtime.fontkit);
 const font=await doc.embedFont(await fontData(),{subset:false});
 const ink=rgb(.08,.1,.13),line=rgb(.35,.37,.4);
 const student=request.studentSnapshot;
 const {name,studentNumber}=student;
 const department=student.department||student.majorDepartment||'';
 const date=value=>{
  const [year,month,day]=value.slice(0,10).split('-');
  return year+'년 '+month+'월 '+day+'일';
 };
 const submitted=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date(request.submitted));
 const page=doc.addPage(attendanceFormSize);
 function text(target,value,x,y,size=11){
  target.drawText(String(value),{x,y,size,font,color:ink});
 }
 function box(x,y,width,height){
  page.drawRectangle({x,y,width,height,borderWidth:.65,borderColor:line});
 }
 function center(value,y,size=11){
  text(page,value,(page.getWidth()-font.widthOfTextAtSize(value,size))/2,y,size);
 }
 function wrap(value,width,size=11){
  return String(value).split(/\r?\n/).flatMap(paragraph=>{
   const rows=[];let row='';
   for(const char of paragraph){
    if(row&&font.widthOfTextAtSize(row+char,size)>width){rows.push(row);row='';}
    row+=char;
   }
   return [...rows,row];
  });
 }
 function cell(value,x,y,width){
  const lines=wrap(value,width);
  const size=lines.length<=2?11:8;
  wrap(value,width,size).slice(0,3).forEach((row,i)=>text(page,row,x,y-i*9,size));
 }

 center('공 인 출 석 계',755,25);
 box(55,125,485,565);
 page.drawLine({start:{x:55,y:650},end:{x:540,y:650},thickness:.65,color:line});
 page.drawLine({start:{x:55,y:610},end:{x:540,y:610},thickness:.65,color:line});
 for(const x of [125,350,420])page.drawLine({start:{x,y:610},end:{x,y:690},thickness:.65,color:line});
 text(page,'학 부',76,667);
 text(page,'학 년',370,667);
 text(page,'학 번',76,627);
 text(page,'이 름',370,627);
 cell(department,134,673,204);
 cell(grade+'학년',430,673,100);
 cell(studentNumber,134,633,204);
 cell(name,430,633,100);

 text(page,'공인출석',66,578,14);
 text(page,'A. 기간 : '+date(request.start)+' ~ '+date(request.end),66,550);
 const note=wrap('B. 사유 : 제 '+request.reasonCode+'호, '+request.note,455);
 note.slice(0,5).forEach((row,i)=>text(page,row,66,526-i*15));
 if(note.length>5)text(page,'사유 전체는 신청 상세에서 확인할 수 있습니다.',66,451,9);
 box(65,333,465,104);
 text(page,'제1~4호 공인출석 사유',75,415,11);
 reasons.filter(reason=>/^[1-4]$/.test(reason.code)).forEach((reason,i)=>{
  const value='제 '+reason.code+'호 : '+reason.description;
  wrap(value,438,9).slice(0,2).forEach((row,j)=>text(page,row,75,398-i*17-j*8,9));
 });
 text(page,'첨부 : 증빙서류',66,312);
 page.drawLine({start:{x:55,y:295},end:{x:540,y:295},thickness:.65,color:line});
 center('위와 같이 공인출석계를 제출하오니 허가하여 주시기 바랍니다.',271);
 center(date(submitted),247);
 center('이름 : '+name+' (인)',224);
 const {x,y,w,h}=attendanceSignatureBox;
 const labelWidth=49,headerHeight=64;
 box(x-labelWidth,y,labelWidth+w,h+headerHeight);
 page.drawLine({start:{x,y},end:{x,y:y+h+headerHeight},thickness:.65,color:line});
 page.drawLine({start:{x,y:y+h},end:{x:x+w,y:y+h},thickness:.65,color:line});
 text(page,'경',x-29,y+60,11);
 text(page,'유',x-29,y+43,11);
 ['담임지도','교수','(팀교수)'].forEach((label,i)=>{
  text(page,label,x+(w-font.widthOfTextAtSize(label,11))/2,y+h+headerHeight-19-i*15,11);
 });

 text(page,'신청 정보로 자동 작성된 제출용 문서',55,105,8);

 return doc.save();
}

