import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {Modal,Field,ErrorText} from './UI.jsx';
import Signature from './Signature.jsx';
import PdfViewer from './PdfViewer.jsx';
import FilePreview from './FilePreview.jsx';
import {fmt} from '../lib/domain.js';
import {digest} from '../services/pdf.js';

export default function TeamReview({store,request,onClose,onDetails}){
 const [original,setOriginal]=useState(null);
 const [signature,setSignature]=useState('');
 const [decision,setDecision]=useState('');
 const [feedback,setFeedback]=useState('');
 const [file,setFile]=useState(null);
 const [busy,setBusy]=useState(false);
 const [loadError,setLoadError]=useState('');
 const [error,setError]=useState('');
 const pad=useRef(null),feedbackInput=useRef(null),saving=useRef(false);
 const student=request.studentSnapshot||{name:request.studentName};
 const evidence=request.evidence||[];
 const originalFile=request.artifacts?.original;
 const canSign=Boolean(original&&request.signatureTarget);
 const period=request.start===request.end?fmt(request.start):[fmt(request.start),fmt(request.end)].join(' ~ ');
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

 return <Modal title="공인출석계 검토" wide width="max-w-7xl" backLabel="팀 학생 신청 목록" busy={busy} onClose={onClose}>
  <div className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">팀교수 서명 대기</span>
    {onDetails&&<button type="button" disabled={busy} onClick={onDetails} className="text-sm text-brand underline">신청 상세 보기</button>}
   </div>
   <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-line bg-paper px-4 py-3 lg:grid-cols-[1fr_1fr_1.3fr_1fr]">
    {[
     ['학생',[student.name,student.studentNumber].filter(Boolean).join(' · ')],
     ['결석 기간',period],
     ['사유',request.note||request.reasonDescription||request.reason],
     ['수업',courses],
    ].map(([label,value])=><div key={label} className="min-w-0">
     <dt className="text-xs text-muted">{label}</dt><dd className="mt-1 line-clamp-2 break-words text-sm font-semibold" title={value}>{value||'미등록'}</dd>
    </div>)}
   </dl>

   <div className="grid items-start gap-4 lg:grid-cols-[1.15fr_1fr]">
    <section className="min-w-0 overflow-hidden rounded-lg border border-line" aria-labelledby="team-pdf-title">
     <h3 id="team-pdf-title" className="bg-brand px-4 py-3 font-bold text-white">공인출석계 PDF</h3>
     {loadError?<div className="px-4"><ErrorText value={loadError}/></div>
      : original?<PdfViewer blob={original} target={request.signatureTarget} signature={signature} compact onSign={()=>pad.current?.querySelector('canvas')?.focus()}/>
      : <p role="status" className="bg-paper p-8 text-center text-sm text-muted">PDF 불러오는 중…</p>}
    </section>

    <section className="min-w-0 overflow-hidden rounded-lg border border-line" aria-labelledby="team-sign-title">
     <h3 id="team-sign-title" className="bg-brand px-4 py-3 font-bold text-white">팀교수 서명</h3>
     <div className="space-y-4 p-4">
      {evidence.length===1&&<button type="button" className="flex w-full items-center justify-between gap-2 rounded-md bg-paper p-3 text-left text-sm text-brand" onClick={()=>setFile(evidence[0])}>증빙자료 1건 보기<ChevronRight className="h-4 w-4" aria-hidden="true"/></button>}
      {evidence.length>1&&<details className="rounded-md bg-paper p-3 text-sm text-brand">
       <summary className="cursor-pointer">증빙자료 {evidence.length}건 보기</summary>
       <ul className="mt-2 space-y-2">{evidence.map(item=><li key={item.key}><button type="button" className="break-all text-left underline" onClick={()=>setFile(item)}>{item.name}</button></li>)}</ul>
      </details>}

      {decision ? <form onSubmit={event=>{event.preventDefault();void save(decision);}}>
       <Field id="team-comment" label={decision+' 사유'}>
        <textarea ref={feedbackInput} id="team-comment" className="field" rows={4} maxLength={2000} value={feedback} disabled={busy} onChange={event=>setFeedback(event.target.value)} placeholder="학생이 확인할 사유를 입력해 주세요."/>
       </Field>
       <ErrorText value={error}/>
       <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn secondary" disabled={busy} onClick={()=>choose('')}>취소</button>
        <button type="submit" className="btn primary" disabled={busy||!feedback.trim()}>{busy?'저장 중…':decision==='반려'?'반려 확정':'보완 요청 보내기'}</button>
       </div>
      </form> : <>
       <div ref={pad}><Signature value={signature} disabled={busy||!canSign} onChange={setSignature}/></div>
       <p className="text-xs leading-5 text-muted">서명은 PDF의 팀교수 칸에 들어갑니다.</p>
       {original&&!request.signatureTarget&&<ErrorText value="이 문서에 팀교수 서명 위치가 등록되어 있지 않습니다."/>}
       <ErrorText value={error}/>
       <button type="button" className="btn primary w-full" disabled={busy||!canSign||!signature} onClick={()=>void save('승인 완료')}>{busy?'승인 중…':'서명하고 승인'}</button>
       <div className="flex justify-center gap-4 text-sm">
        <button type="button" disabled={busy} onClick={()=>choose('보완 요청')} className="text-brand underline">보완 요청</button>
        <span aria-hidden="true" className="text-line">|</span>
        <button type="button" disabled={busy} onClick={()=>choose('반려')} className="text-red-700 underline">반려</button>
       </div>
      </>}
     </div>
    </section>
   </div>
  </div>
  {file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}
 </Modal>;
}

