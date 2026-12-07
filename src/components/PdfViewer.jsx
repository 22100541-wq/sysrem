import React,{useEffect,useRef,useState} from 'react';
import {Download, Minus, Plus} from 'lucide-react';

import {download} from '../lib/domain.js';
function Page({doc,index,scale,target,onSign,signature}){
 const ref=useRef(),[base,setBase]=useState(null);
 useEffect(()=>{
  let active=true,task;
  doc.getPage(index+1).then(async p=>{
   if(!active)return;const v=p.getViewport({scale}),b=p.getViewport({scale:1}),ratio=Math.min(devicePixelRatio||1,2),c=ref.current;
   c.width=v.width*ratio;c.height=v.height*ratio;setBase({w:b.width,h:b.height,width:v.width});
   task=p.render({canvasContext:c.getContext('2d'),viewport:v,transform:ratio===1?null:[ratio,0,0,ratio,0,0]});
   try{await task.promise;}catch(e){if(e.name!=='RenderingCancelledException')console.error(e);}
  });return ()=>{active=false;task?.cancel();};
 },[doc,index,scale]);
 const signable=target?.pageIndex===index&&base&&onSign;
 const position=(x,y,w,h)=>({left:x/base.w*100+'%',top:(base.h-y-h)/base.h*100+'%',width:w/base.w*100+'%',height:h/base.h*100+'%'});
 return <div className="pdf-page relative mx-auto mb-4 max-w-full bg-white" style={{width:base?.width}}>
  <canvas ref={ref} aria-label={`PDF ${index+1}쪽`}/>
  {signable&&<button type="button" onClick={onSign} className={'absolute border-2 border-dashed border-blue-500 text-xs font-bold text-brand '+(signature?'':'bg-brand-light/80')}
   style={position(target.x,target.y,target.w,target.h)} aria-label="팀교수 서명란 열기">
   {!signature&&(target.w<150?'서명':'팀교수 서명란 · 눌러서 서명')}
  </button>}
  {signable&&signature&&<img src={signature} alt="팀교수 서명 미리보기" className="pointer-events-none absolute object-contain"
   style={target.w<150?position(target.x+4,target.y+4,target.w-8,target.h-8):position(target.x+285,target.y+30,140,43)}/>}
 </div>;
}
export default function PdfViewer({blob,name='공인출석계.pdf',target,onSign,signature,compact=false}){
 const [doc,setDoc]=useState(null),[scale,setScale]=useState(()=>compact && typeof window!=='undefined' ? Math.max(.4,Math.min(.7,(window.innerHeight-395)/842)) : .85),[error,setError]=useState(''),[url,setUrl]=useState('');const frame=useRef();
 useEffect(()=>{
  let active=true,task;setDoc(null);setError('');const u=URL.createObjectURL(blob);setUrl(u);
  blob.arrayBuffer().then(b=>{if(!active)return;task=window.pdfjsLib.getDocument({data:new Uint8Array(b)});return task.promise;}).then(v=>{if(active)setDoc(v);}).catch(e=>{if(active)setError(e.message);});
  return ()=>{active=false;task?.destroy();URL.revokeObjectURL(u);};
 },[blob]);
 return <section className={compact?'overflow-hidden':'overflow-hidden rounded border border-line'}>
  <div className="flex flex-wrap justify-between gap-2 border-b border-line bg-white px-3 py-2">
   <div className="flex items-center gap-3">
    <button type="button" aria-label="PDF 축소" onClick={()=>setScale(v=>Math.max(.4,v-.15))}><Minus className="h-4 w-4"/></button>
    <span className="text-xs tabular-nums">{Math.round(scale*100)}%</span>
    <button type="button" aria-label="PDF 확대" onClick={()=>setScale(v=>Math.min(1.8,v+.15))}><Plus className="h-4 w-4"/></button>
   </div>
   <div className="flex gap-2">
    <button type="button" className="btn secondary" onClick={()=>download(blob,name)}><Download className="h-3 w-3"/>다운로드</button>
    {!compact&&<button type="button" className="btn secondary" onClick={()=>{try{frame.current.contentWindow.focus();frame.current.contentWindow.print();}catch{window.open(url,'_blank','noopener');}}}>인쇄</button>}
   </div>
  </div>
  <div className={(compact?'max-h-[62dvh]':'max-h-[620px]')+' overflow-y-auto bg-slate-100 p-3'}>
   {error?<p role="alert">{error}</p>:!doc?<p role="status" className="p-8 text-center">PDF 불러오는 중…</p>:Array.from({length:doc.numPages},(_,i)=><Page key={i} doc={doc} index={i} scale={scale} target={target} onSign={onSign} signature={signature}/>)}
  </div>
  {!compact&&<>
   <iframe className="hidden" ref={frame} src={url} title="PDF 인쇄 문서"/>
   <p className="bg-white p-3 text-[11px] text-muted">인쇄가 차단되면 내려받은 PDF를 별도 뷰어에서 인쇄하세요.</p>
  </>}
 </section>;
}

