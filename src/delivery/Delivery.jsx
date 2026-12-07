import React from 'react';
import {Check, Code2, Copy, Download, File, Folder, Loader2} from 'lucide-react';
import {download} from '../lib/domain.js';
import {files} from './projectFiles.js';

async function makeIcon(size){
 const c=document.createElement('canvas');c.width=size;c.height=size;const x=c.getContext('2d');
 x.fillStyle='#1F3A5F';x.fillRect(0,0,size,size);x.strokeStyle='white';x.lineWidth=size*.035;
 x.strokeRect(size*.27,size*.2,size*.46,size*.6);x.beginPath();x.moveTo(size*.4,size*.38);x.lineTo(size*.4,size*.63);x.moveTo(size*.6,size*.38);x.lineTo(size*.6,size*.63);x.moveTo(size*.4,size*.5);x.lineTo(size*.6,size*.5);x.stroke();
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('아이콘 생성 실패')),'image/png'));
}
export default function Delivery({children}){
 const [open,setOpen]=React.useState(false),[selected,setSelected]=React.useState('README.md'),[query,setQuery]=React.useState(''),[busy,setBusy]=React.useState(false),[message,setMessage]=React.useState(''),[copied,setCopied]=React.useState(false);
 async function zip(){
  setBusy(true);setMessage('');
  try{
   const z=new JSZip();Object.entries(files).forEach(([p,s])=>z.file(p,s));
   z.file('public/icon-192.png',await makeIcon(192));z.file('public/icon-512.png',await makeIcon(512));
   download(await z.generateAsync({type:'blob',compression:'DEFLATE'}),'한동대학교_공인출석계_통합개발판_3.2.zip');
   setMessage('분리 프로젝트를 생성했습니다. 실제 운영에는 DB 마이그레이션과 서버 함수 배포가 필요합니다.');
  }catch(e){setMessage(e.message);}finally{setBusy(false);}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(files[selected]);setCopied(true);setTimeout(()=>setCopied(false),2000);}
  catch{setMessage('복사가 차단되었습니다. ZIP 다운로드 또는 직접 선택 복사를 이용하세요.');}
 }
 const paths=Object.keys(files).sort().filter(p=>p.toLowerCase().includes(query.toLowerCase()));
 return <><section className="no-print relative z-[35] border-b border-line bg-white"><div className="mx-auto flex max-w-[1900px] flex-col justify-between gap-4 px-5 py-4 md:flex-row md:items-center md:px-8"><div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-light text-brand"><Code2 className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-sm font-bold">공인출석계 통합 개발판 · 3.2</p><p className="mt-1 text-[11px] leading-6 text-muted">교수 신청 화면 좌우 통합 · 가입 정보 변경 · 학생 팀교수 설정 · 강의 생성·수정·삭제</p></div></div><div className="flex flex-wrap gap-2"><button type="button" className="btn secondary" aria-expanded={open} onClick={()=>setOpen(!open)}><Folder className="h-4 w-4" aria-hidden="true"/>{open?'파일 구조 닫기':'파일 구조·소스'}</button><button type="button" disabled={busy} className="btn primary" onClick={zip}>{busy?<Loader2 className="h-4 w-4 animate-spin"/>:<Download className="h-4 w-4" aria-hidden="true"/>}{busy?'프로젝트 생성 중…':'분리된 프로젝트 내려받기'}</button></div></div>{message&&<p role="status" className="px-5 pb-4 text-xs leading-6 text-brand md:px-8">{message}</p>}
 {open&&<div className="border-t border-line bg-paper p-4 sm:p-6"><div className="mx-auto grid max-w-[1760px] overflow-hidden rounded border border-line bg-white md:grid-cols-[290px_minmax(0,1fr)]"><section className="border-b border-line md:border-b-0 md:border-r"><div className="p-4"><h2 className="font-bold">프로젝트 파일 <span className="text-xs font-normal text-muted">{Object.keys(files).length+2}개</span></h2><input aria-label="파일 검색" type="search" className="field mt-3" value={query} onChange={e=>setQuery(e.target.value)} placeholder="파일 경로 검색"/></div><nav aria-label="소스 파일 목록" className="max-h-52 overflow-y-auto border-t border-line p-2 md:max-h-[560px]">{paths.map(p=><button type="button" key={p} onClick={()=>{setSelected(p);setCopied(false);}} className={'flex w-full items-start gap-2 rounded px-3 py-2 text-left text-[11px] '+(selected===p?'bg-brand-light font-bold text-brand':'text-muted hover:bg-paper')}><File className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true"/><span className="break-all">{p}</span></button>)}{!paths.length&&<p className="p-4 text-xs text-muted">검색된 파일이 없습니다.</p>}</nav></section><section className="min-w-0"><div className="flex flex-wrap justify-between gap-3 border-b border-line p-4"><h3 className="break-all text-xs font-bold">{selected}</h3><button type="button" className="flex items-center gap-1 text-xs text-brand" onClick={copy}>{copied?<Check className="h-3 w-3"/>:<Copy className="h-3 w-3"/>}{copied?'복사됨':'내용 복사'}</button></div><pre tabIndex="0" aria-label={selected+' 소스'} className="max-h-[650px] overflow-y-auto p-4 font-mono text-[11px] leading-6 text-slate-700">{files[selected]}</pre></section></div></div>}</section>{children}</>;
}
