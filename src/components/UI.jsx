import React,{useRef,useEffect} from 'react';
import {CheckCircle, ChevronLeft, Clock, Folder, Info, X} from 'lucide-react';

export function Note({children}){return <div className="flex gap-2 rounded-md border border-line bg-brand-light p-4 text-xs leading-relaxed text-brand"><Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0"/><div>{children}</div></div>;}
export function Field({id,label,children}){return <div className="min-w-0"><label className="label" htmlFor={id}>{label}</label>{children}</div>;}
export function ErrorText({value}){return value?<p role="alert" className="my-4 rounded border border-red-200 bg-red-50 p-3 text-sm leading-relaxed text-red-700">{value}</p>:null;}
export function Empty({children}){return <div className="px-5 py-12 text-center"><Folder aria-hidden="true" className="mx-auto mb-3 h-7 w-7 text-muted"/><p className="text-sm font-semibold">표시할 신청이 없습니다</p><p className="mt-3 text-xs leading-6 text-muted">{children}</p></div>;}
export function Badge({value}){const ok=['확인 완료','승인 완료','최종 확인 완료','등록 승인 완료','활성'].includes(value),Icon=ok?CheckCircle:Clock;return <span className="inline-flex shrink-0 items-center gap-1 rounded bg-brand-light px-2 py-1 text-[10px] text-brand"><Icon className="h-3 w-3" aria-hidden="true"/>{value}</span>;}
let stack=[];
export function Modal({title,onClose,busy=false,wide=false,width=wide?'max-w-5xl':'max-w-xl',backLabel,children}){
 const ref=useRef(),close=useRef(onClose),lock=useRef(busy),id=React.useId();close.current=onClose;lock.current=busy;
 useEffect(()=>{
  const opener=document.activeElement,node=ref.current,overflow=document.body.style.overflow;stack.push(node);document.body.style.overflow='hidden';
  (node.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')||node).focus();
  const key=e=>{
   if(stack.at(-1)!==node)return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!lock.current)close.current();}
   if(e.key==='Tab'){
    const a=[...node.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(v=>v.getClientRects().length);
    if(!a.length){e.preventDefault();return;}
    if(e.shiftKey&&(document.activeElement===a[0]||document.activeElement===node)){e.preventDefault();a.at(-1).focus();}
    else if(!e.shiftKey&&(document.activeElement===a.at(-1)||document.activeElement===node)){e.preventDefault();a[0].focus();}
   }
  };
  node.addEventListener('keydown',key);
  return ()=>{stack=stack.filter(v=>v!==node);node.removeEventListener('keydown',key);document.body.style.overflow=stack.length?'hidden':overflow;if(opener?.isConnected)opener.focus();};
 },[]);
 return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-5"><section ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex="-1" className={'flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-lg bg-white shadow-xl '+width}><div className="flex items-center justify-between gap-4 border-b border-line p-5"><div>{backLabel&&<button type="button" disabled={busy} onClick={onClose} className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-brand"><ChevronLeft className="h-4 w-4" aria-hidden="true"/>{backLabel}</button>}<h2 id={id} className="text-lg font-bold">{title}</h2></div><button type="button" disabled={busy} aria-label="창 닫기" className="rounded p-1 hover:bg-paper" onClick={onClose}><X className="h-5 w-5"/></button></div><div className="overflow-y-auto p-5 sm:p-6">{children}</div></section></div>;
}
