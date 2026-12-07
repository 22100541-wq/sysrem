import React,{useEffect,useState} from 'react';

import PdfViewer from './PdfViewer.jsx';
import FilePreview from './FilePreview.jsx';
import {download} from '../lib/domain.js';

const isPdf=f=>f&&(f.mime==='application/pdf'||/\.pdf$/i.test(f.name||''));

// 교수님이 봐야 할 서류를 화면 안에서 탭으로 바꿔 본다.
// items: [{id,label,file}] 또는 이미 불러온 blob이 있으면 {id,label,file,blob,pdf:{target,signature,onSign}}
export default function DocumentTabs({store,items,emptyText='첨부된 서류가 없어요'}){
 const list=items.filter(Boolean);
 const [active,setActive]=useState(list[0]?.id),[blob,setBlob]=useState(null),[url,setUrl]=useState(''),[error,setError]=useState(''),[zoom,setZoom]=useState(null);
 const item=list.find(v=>v.id===active)||list[0];
 useEffect(()=>{
  let alive=true,u='';setBlob(null);setUrl('');setError('');
  if(!item)return;
  (async()=>{
   try{
    const b=item.blob||item.file?.local||await store.getFile(item.file.key);
    if(!alive)return;
    setBlob(b);if(!isPdf(item.file)){u=URL.createObjectURL(b);setUrl(u);}
   }catch(e){if(alive)setError(e.message||'파일을 불러오지 못했어요.');}
  })();
  return ()=>{alive=false;if(u)URL.revokeObjectURL(u);};
 },[item?.id,item?.blob,item?.file?.key]);

 if(!list.length)return <section className="rounded-3xl bg-white p-8 text-center text-[15px] text-muted ring-1 ring-line">{emptyText}</section>;
 return <section aria-label="서류 미리보기" className="rounded-3xl bg-white p-3 ring-1 ring-line sm:p-4">
  {list.length>1&&<div role="tablist" aria-label="서류 선택" className="mb-3 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-paper p-1">
   {list.map(v=><button type="button" role="tab" key={v.id} aria-selected={v.id===item.id} onClick={()=>setActive(v.id)}
    className={'whitespace-nowrap rounded-[9px] px-4 py-2 text-sm '+(v.id===item.id?'bg-white font-bold text-ink shadow-sm':'font-medium text-muted hover:text-ink')}>{v.label}</button>)}
  </div>}
  <div className="overflow-hidden rounded-2xl bg-paper">
   {error?<p role="alert" className="p-8 text-center text-sm text-red-700">{error}</p>
    :!blob?<p role="status" className="p-10 text-center text-sm text-muted">서류를 불러오는 중이에요</p>
    :isPdf(item.file)?<PdfViewer blob={blob} name={item.file?.name} compact {...(item.pdf||{})}/>
    :<img src={url} alt={item.label} className="max-h-[62dvh] w-full object-contain"/>}
  </div>
  {blob&&<div className="flex flex-wrap gap-4 px-1 pb-1 pt-3 text-sm text-muted">
   {item.file&&<button type="button" className="hover:text-ink" onClick={()=>setZoom(item.file)}>크게 보기</button>}
   {!isPdf(item.file)&&<button type="button" className="hover:text-ink" onClick={()=>download(blob,item.file?.name||'서류')}>내려받기</button>}
  </div>}
  {zoom&&<FilePreview store={store} file={zoom} onClose={()=>setZoom(null)}/>}
 </section>;
}
