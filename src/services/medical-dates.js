import {validDate} from '../lib/domain.js';

const medicalTitle=/(진\s*단\s*서|(?:진\s*료|통\s*원|입\s*퇴\s*원|입\s*원|치\s*료)\s*확\s*인\s*서|진\s*료\s*소\s*견\s*서)/;
const labels=/(진\s*료\s*기\s*간|통\s*원\s*기\s*간|치\s*료\s*기\s*간|입\s*원\s*기\s*간|진\s*료\s*일(?:\s*[자시]|\s*날\s*짜)?|통\s*원\s*일(?:\s*자)?|내\s*원\s*일(?:\s*자)?|수\s*진\s*일(?:\s*자)?|초\s*진\s*일(?:\s*자)?|입\s*원\s*일(?:\s*자)?|퇴\s*원\s*일(?:\s*자)?|발\s*급\s*일(?:\s*자)?|발\s*행\s*일(?:\s*자)?|작\s*성\s*일(?:\s*자)?|진\s*단\s*일(?:\s*자)?|생\s*년\s*월\s*일)(?![가-힣])/g;
const datePrefix=/^(\d{4})\s*(?:년|[./-])\s*(\d{1,2})\s*(?:월|[./-])\s*(\d{1,2})(?!\d)\s*(?:일|\.)?/;
const visitLabel=/^(진료|통원|내원|수진|초진)일/;
const rangeSeparator=/^\s*(?:[~～–—−-]|부터|에서|내지)\s*/;

const nameLabel=/(?:^|[ \t|])(?<label>환\s*자\s*(?:성\s*명|이\s*름|명)|성\s*명|이\s*름)(?=[\s:：=]|$)/gm;
const extraField=/[|\r\n(（]|\s+(?:생\s*년\s*월\s*일|주\s*민\s*등\s*록|환\s*자\s*번\s*호|성\s*별|나\s*이|진\s*료\s*일|발\s*급\s*일|연\s*락\s*처|주\s*소)|\s*\d/;
const otherPerson=/(?:의사|의료인|작성자|발급자|보호자|담당자|신청인)\s*$/;
const nameValue=/^[\p{L}\p{M}]+(?:[ '\u2019·-]+[\p{L}\p{M}]+)*$/u;
const normalizeName=name=>String(name||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();

export function isMedicalDocumentName(name){
 return medicalTitle.test(String(name||''));
}

function extractPatientName(text){
 const explicit=new Map(),generic=new Map();
 let hasPatientLabel=false;
 for(const match of text.matchAll(nameLabel)){
  const label=match.groups.label.replace(/\s/g,'');
  const lineStart=text.lastIndexOf('\n',match.index)+1;
  if(!label.startsWith('환자')&&otherPerson.test(text.slice(lineStart,match.index)))continue;
  if(label.startsWith('환자'))hasPatientLabel=true;
  const value=text.slice(match.index+match[0].length).replace(/^[\s:：=]+/,'').split(extraField,1)[0].trim();
  const name=normalizeName(value);
  if(!nameValue.test(value)||name.length<2||name.length>60||/^(?:생년월일|주민등록|환자번호|성별|나이|진료일|발급일|발행일|작성일|진단일|연락처|주소|성명|이름)/.test(name))continue;
  (label.startsWith('환자')?explicit:generic).set(normalizeName(value),value);
 }
 const candidates=hasPatientLabel?explicit:generic;
 return candidates.size===1?candidates.values().next().value:null;
}

export function verifyMedicalPatient(result,studentName){
 const patient=normalizeName(result?.patientName);
 if(!patient)throw Error('문서에서 환자 이름을 확인할 수 없어요. 이름이 선명한 증빙으로 바꿔 주세요.');
 if(patient!==normalizeName(studentName))throw Error('증빙의 환자 이름이 신청자 이름과 일치하지 않아요. 본인 명의의 증빙을 올려 주세요.');
}



function readDate(value){
 const match=datePrefix.exec(value);
 if(!match)return null;
 const [,year,month,day]=match;
 const date=[year,month.padStart(2,'0'),day.padStart(2,'0')].join('-');
 return validDate(date)&&Number(year)>=2000&&Number(year)<=2100?{date,rest:value.slice(match[0].length)}:null;
}

export function extractMedicalDates(input){
 const text=String(input||'').normalize('NFKC');
 const fields=[...text.matchAll(labels)];
 const visits=new Set(),admissions=new Set(),discharges=new Set(),periods=new Map();
 let medical=medicalTitle.test(text);
 let unclearRange=false;
 for(const [index,match] of fields.entries()){
  const label=match[0].replace(/\s/g,'');
  if(!visitLabel.test(label)&&!label.endsWith('기간')&&!/^(입원|퇴원)일/.test(label))continue;
  const value=text.slice(match.index+match[0].length,fields[index+1]?.index).replace(/^[\s:：=]+/,'');
  const first=readDate(value);
  if(!first)continue;
  medical=true;
  const separator=rangeSeparator.exec(first.rest);
  if(separator){
   const second=readDate(first.rest.slice(separator[0].length));
   if(second&&first.date<=second.date)periods.set(first.date+'/'+second.date,{start:first.date,end:second.date});
   else unclearRange=true;
  }else if(label.endsWith('기간')){
   if(/^\s*\(\s*1\s*일\s*\)/.test(first.rest))periods.set(first.date+'/'+first.date,{start:first.date,end:first.date});
   else unclearRange=true;
  }else if(label.startsWith('입원일'))admissions.add(first.date);
  else if(label.startsWith('퇴원일'))discharges.add(first.date);
  else{
   visits.add(first.date);
   let rest=first.rest;
   while(/^\s*[,、;]\s*\d/.test(rest)){
    const next=readDate(rest.replace(/^\s*[,、;]\s*/,''));
    if(!next){unclearRange=true;break;}
    visits.add(next.date);
    rest=next.rest;
   }
  }
 }

 if(admissions.size===1&&discharges.size===1){
  const [start]=admissions,[end]=discharges;
  if(start<=end)periods.set(start+'/'+end,{start,end});
  else unclearRange=true;
 }else if(admissions.size||discharges.size)unclearRange=true;
 const dates=[...visits].sort();
 let period=null;
 if(!unclearRange&&periods.size===1){
  const [candidate]=periods.values();
  if(dates.every(date=>date>=candidate.start&&date<=candidate.end))period=candidate;
 }else if(!unclearRange&&!periods.size&&dates.length===1){
  period={start:dates[0],end:dates[0]};
 }
 return {medical,period,dates,patientName:extractPatientName(text)};
}

