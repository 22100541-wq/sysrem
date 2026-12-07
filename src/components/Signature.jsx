import React,{useRef,useEffect} from 'react';
import {RefreshCw} from 'lucide-react';

export default function Signature({value,onChange,disabled}){
 const ref=useRef(),drawing=useRef(false),ink=useRef(false),latest=useRef(value);latest.current=value;
 useEffect(()=>{
  const c=ref.current;let active=true;
  const resize=()=>{
   const r=c.getBoundingClientRect(),ratio=devicePixelRatio||1;c.width=Math.round(r.width*ratio);c.height=Math.round(r.height*ratio);
   const ctx=c.getContext('2d');ctx.scale(ratio,ratio);ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';
   if(latest.current){const src=latest.current,img=new Image();img.onload=()=>{if(active&&latest.current===src)ctx.drawImage(img,0,0,r.width,r.height);};img.src=src;}
  };
  const o=new ResizeObserver(resize);o.observe(c);return ()=>{active=false;o.disconnect();};
 },[]);
 useEffect(()=>{if(!value){const c=ref.current;c.getContext('2d').clearRect(0,0,c.width,c.height);}},[value]);
 const point=e=>{const r=ref.current.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 const end=e=>{if(!drawing.current)return;drawing.current=false;if(ink.current)onChange(ref.current.toDataURL('image/png'));if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 return <div><div className="mb-3 flex justify-between gap-3"><p className="font-semibold">팀교수 본인 직접 서명</p><button type="button" disabled={disabled} className="flex items-center gap-1 text-xs text-brand" onClick={()=>onChange('')}><RefreshCw className="h-3 w-3"/>지우기</button></div><canvas ref={ref} className="signature rounded border border-slate-400" aria-label="팀교수 마우스 또는 터치 서명" onPointerDown={e=>{if(disabled)return;e.preventDefault();drawing.current=true;ink.current=false;e.currentTarget.setPointerCapture(e.pointerId);const c=ref.current.getContext('2d');c.beginPath();c.moveTo(...point(e));}} onPointerMove={e=>{if(!drawing.current)return;e.preventDefault();ink.current=true;const c=ref.current.getContext('2d');c.lineTo(...point(e));c.stroke();}} onPointerUp={end} onPointerCancel={end}/><p className="mt-2 text-xs leading-relaxed text-muted">학생 서명은 필요하지 않습니다. 이번 신청에 한해 팀교수 서명을 PDF에 삽입합니다.</p></div>;
}
