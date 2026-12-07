import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {Modal,ErrorText} from './UI.jsx';
import DocumentTabs from './DocumentTabs.jsx';
import {ActionRow,Card,Facts,Folds,ReasonForm,ReviewGrid,ReviewHeader} from './ReviewLayout.jsx';
import {periodLabel} from '../lib/status.js';
import Signature from './Signature.jsx';
import {digest} from '../services/pdf.js';

export default function TeamReview({store,request,onClose,onDetails}){
 const [original,setOriginal]=useState(null);
 const [signature,setSignature]=useState('');
 const [decision,setDecision]=useState('');
 const [feedback,setFeedback]=useState('');
 const [busy,setBusy]=useState(false);
 const [loadError,setLoadError]=useState('');
 const [error,setError]=useState('');
 const pad=useRef(null),feedbackInput=useRef(null),saving=useRef(false);
 const student=request.studentSnapshot||{name:request.studentName};
 const evidence=request.evidence||[];
 const originalFile=request.artifacts?.original;
 const canSign=Boolean(original&&request.signatureTarget);
 const subject=request.reviews[0]?.courseName||'';
 const courses=request.reviews.length>1?subject+' 외 '+(request.reviews.length-1)+'개':subject||'미등록';

 useEffect(()=>{
  let active=true;
  (async()=>{
   setOriginal(null);setLoadError('');
   try{
    if(!originalFile)throw Error('이 신청에는 서명할 원본 PDF가 없습니다.');
    const blob=await store.getFile(originalFile.key);
    if(await digest(await blob.arrayBuffer())!==originalFile.hash)throw Error('원본 PDF가 저장된 문서와 일치하지 않습니다.');
    if(active)setOriginal(blob);
   }catch(cause){if(active)setLoadError(cause.message);}
  })();
  return ()=>{active=false;};
 },[request.id,request.revision,originalFile?.key,originalFile?.hash]);

 useEffect(()=>{if(decision)feedbackInput.current?.focus();},[decision]);

 async function save(result){
  if(saving.current)return;
  const approving=result==='승인 완료';
  if(approving&&(!canSign||!signature))return;
  if(!approving&&!feedback.trim()){setError('학생에게 전달할 사유를 입력해 주세요.');return;}
  saving.current=true;setBusy(true);setError('');
  try{
   await store.act('team',{
    id:request.id,revision:request.revision,decision:result,feedback:feedback.trim(),signature:approving?signature:'',
   });
   onClose();
  }catch(cause){setError(cause.message);}
  finally{saving.current=false;setBusy(false);}
 }

 function choose(result){
  setDecision(result);setFeedback('');setError('');
 }

 const docs=[
  original&&{id:'original',label:'공인출석계',file:originalFile,blob:original,pdf:{target:request.signatureTarget,signature,onSign:()=>pad.current?.querySelector('canvas')?.focus()}},
  ...evidence.map((f,i)=>({id:'e'+i,label:evidence.length>1?'증빙 '+(i+1):'증빙자료',file:f})),
 ];
 const facts=[
  ['학생',[student.name,student.studentNumber].filter(Boolean).join(' · '),[student.department||student.majorDepartment,student.year&&student.year+'학년'].filter(Boolean).join(' ')],
  ['결석 날짜',periodLabel(request.start,request.end)],
  ['수업',request.reviews.map(v=>v.courseName+(v.section?' '+v.section+'분반':'')).join(', ')],
  ['사유',request.reasonDescription?`${request.reasonDescription} (제${request.reasonCode}호)`:request.reason,request.note&&request.note!==request.reason?request.note:''],
  request.revision>1&&['제출',request.revision+'차 제출본','이전 보완 요청을 반영해 다시 냈어요'],
 ];

 return <Modal title={`${student.name} · ${courses}`} wide width="max-w-6xl" busy={busy} onClose={onClose}>
  <ReviewHeader chip="내 서명 차례" subtitle={`${periodLabel(request.start,request.end)} 결석 · ${request.reasonDescription||request.reason||''}`}/>
  {loadError&&<ErrorText value={loadError}/>}
  <ReviewGrid document={!original&&!loadError?<section className="rounded-3xl bg-white p-10 text-center text-sm text-muted ring-1 ring-line" role="status">서류를 불러오는 중이에요</section>:<DocumentTabs key={request.id+':'+request.revision+':'+Boolean(original)} store={store} items={docs}/>}>
   <Card title="확인할 내용"><Facts items={facts}/></Card>
   <Card title={decision||'서명'} hint={decision?'':'서명은 PDF의 팀교수 확인 칸에 들어가요'} strong>
    {decision?<>
     <ReasonForm decision={decision} value={feedback} onChange={setFeedback} busy={busy} inputRef={feedbackInput} onCancel={()=>choose('')} onSubmit={()=>void save(decision)}/>
     <ErrorText value={error}/>
    </>:<>
     <div ref={pad}><Signature value={signature} disabled={busy||!canSign} onChange={setSignature}/></div>
     {original&&!request.signatureTarget&&<ErrorText value="이 문서에는 팀교수 서명 위치가 없어요."/>}
     <ErrorText value={error}/>
     <div className="mt-4"><ActionRow primary="서명하고 승인" busy={busy} disabled={!canSign||!signature} onPrimary={()=>void save('승인 완료')} onFix={()=>choose('보완 요청')} onReject={()=>choose('반려')}/></div>
    </>}
   </Card>
  </ReviewGrid>
  {onDetails&&<Folds><button type="button" disabled={busy} onClick={onDetails} className="tap flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left text-[15px]"><span className="flex-1">신청 전체 정보 · 처리 이력</span><ChevronRight className="h-4 w-4 text-[#B0B8C1]" aria-hidden="true"/></button></Folds>}
 </Modal>;
}
