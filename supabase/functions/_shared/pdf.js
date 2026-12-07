let fontTask;
async function fontData(){
 if(!fontTask)fontTask=fetch('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf').then(r=>{if(!r.ok)throw Error('한글 글꼴을 불러오지 못했습니다.');return r.arrayBuffer();}).catch(e=>{fontTask=null;throw e;});
 return fontTask;
}
export async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');}
export async function prepareDocument(r,manual,runtime=globalThis){
 const {PDFDocument,rgb}=runtime.PDFLib,doc=await PDFDocument.load(manual);
 if(doc.getPageCount()>20)throw Error('공인출석계 PDF는 20쪽 이하로 첨부하세요.');
 doc.registerFontkit(runtime.fontkit);const font=await doc.embedFont(await fontData(),{subset:true});
 let page,y;const text=(s,x,py,size=10)=>page.drawText(String(s||''),{x,y:py,size,font,color:rgb(0,0,0)});
 const fresh=()=>{page=doc.addPage([595.28,841.89]);y=720;text('공인출석계 제출·서명 확인서',135,775,19);text('학생 프로젝트 부속 문서 · 학교 공식 발급·결재 문서 아님',110,749,9);};
 const para=s=>{for(const line of String(s).split('\n')){let row='';for(const ch of line){if(row&&font.widthOfTextAtSize(row+ch,10)>480){if(y<100)fresh();text(row,55,y);y-=18;row='';}row+=ch;}if(y<100)fresh();text(row,55,y);y-=20;}};
 fresh();const s=r.studentSnapshot;
 para(`신청번호: ${r.id} / ${r.revision}차`);
 para(`학생: ${s.name} / 학번: ${s.studentNumber}`);
 para(`학부: ${s.department||s.majorDepartment} / 등록 학기: ${s.enrolledSemesters?s.enrolledSemesters+'학기째':'기존 내역 · 미등록'}`);
 para(`RC: ${s.rc} / 1전공: ${s.major1||'전공 미정'} / 2전공: ${s.major2||'해당 없음'}`);
 para(`기간: ${r.start} ~ ${r.end}`);
 para(`제${r.reasonCode}호: ${r.reasonDescription}`);
 para(`구체적 사유: ${r.note}`);
 para('학생이 첨부한 공인출석계 원문은 앞쪽에 보존되어 있습니다.');
 para('첨부: 증빙자료 별도 보관');
 if(r.reasonCode==='9')para('조기취업인 경우 재직증명서, 건강보험자격득실확인서(직장가입자) 첨부');
 if(y<260)fresh();
 para(`신청 날짜: ${r.submitted}`);para(`신청 학생: ${s.name} · 학생 서명 불필요`);
 const target={pageIndex:doc.getPageCount()-1,x:55,y:y-120,w:480,h:90};
 page.drawRectangle({x:target.x,y:target.y,width:target.w,height:target.h,borderWidth:.8,borderColor:rgb(0,0,0)});
 text('팀교수 별도 서명란',65,target.y+68,11);text(r.teamName||'담당 팀교수',65,target.y+42);
 text('담당·팀장·처장의 결재 권한을 대체하지 않습니다.',65,target.y+12,8);
 text(`${r.id} / ${r.revision}차`,55,30,8);
 const bytes=await doc.save();return {bytes,target,hash:await digest(bytes)};
}
export async function signDocument(original,t,signature,name,at,runtime=globalThis){
 if(!/^data:image\/png;base64,/.test(signature||''))throw Error('팀교수의 직접 서명이 필요합니다.');
 const {PDFDocument,rgb}=runtime.PDFLib,doc=await PDFDocument.load(original);
 doc.registerFontkit(runtime.fontkit);const font=await doc.embedFont(await fontData(),{subset:true});
 const page=doc.getPages()[t.pageIndex];
 if(!page||t.x<0||t.y<0||t.w<440||t.h<80||t.x+t.w>page.getWidth()||t.y+t.h>page.getHeight())throw Error('서명 위치가 유효하지 않습니다.');
 const img=await doc.embedPng(signature),fit=img.scaleToFit(140,43);
 page.drawImage(img,{x:t.x+285,y:t.y+30,width:fit.width,height:fit.height});
 page.drawText(`${name} / ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul'}).format(new Date(at))}`,{x:t.x+260,y:t.y+12,size:8,font,color:rgb(0,0,0)});
 const bytes=await doc.save();return {bytes,hash:await digest(bytes)};
}
