import React,{useEffect,useRef,useState} from 'react';
import {Bell, ChevronLeft, ChevronRight, X} from 'lucide-react';

import {isProfessor,roleName} from '../lib/domain.js';
import {readSeen,writeSeen} from '../lib/status.js';
import {client} from '../services/api.js';

// 역할별 홈과 메뉴. 홈이 아닌 화면은 상단에 "홈" 뒤로가기와 제목만 둔다.
export function menuFor(role,me,live){
 if(role==='student')return [['dashboard','학생 홈'],['requests','내 신청'],...(!live?[['enrollments','내 수업']]:[]),['profile','내 정보·팀 교수'],['guide','이용 안내']];
 if(role==='admin')return [['dashboard','전체 신청 현황'],['courses','강의 관리'],['admin','데이터·요청 검증'],['guide','이용 안내']];
 return [['professor','교수 홈'],...(me.roles.includes('team')?[['team','팀 학생 서명']]:[]),...(me.roles.includes('professor')?[['classes','담당 수업 확인']]:[]),...(!live&&me.roles.includes('professor')?[['enrollments','수강 등록 요청']]:[]),['courses','강의 관리'],['profile','내 정보'],['guide','이용 안내']];
}
export const homeOf=role=>isProfessor(role)?'professor':'dashboard';
const when=at=>{try{return new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(at));}catch{return '';}};

export default function Layout({store,page,setPage,onExit,children}){
 const [panel,setPanel]=useState(''),[seen,setSeen]=useState('');
 const {me,role,db,live}=store,home=homeOf(role),items=menuFor(role,me,live);
 const mails=(db.mails||[]).filter(m=>m.target===me.id).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
 const unread=mails.filter(m=>m.at&&m.at>seen).length;
 const headerRef=useRef();
 useEffect(()=>{setSeen(readSeen(me.id));setPanel('');},[me.id]);
 useEffect(()=>{
  if(!panel)return;
  const close=e=>{if(e.key==='Escape'||e.type==='mousedown'&&!headerRef.current?.contains(e.target))setPanel('');};
  document.addEventListener('keydown',close);document.addEventListener('mousedown',close);
  return ()=>{document.removeEventListener('keydown',close);document.removeEventListener('mousedown',close);};
 },[panel]);
 function openAlerts(){
  if(panel==='alerts'){setPanel('');return;}
  setPanel('alerts');
  const latest=mails[0]?.at;
  if(latest&&latest>seen)setTimeout(()=>{setSeen(latest);writeSeen(me.id,latest);},1500);
 }
 const go=p=>{setPage(p);setPanel('');window.scrollTo?.(0,0);};
 const roles=live?[...(me.roles.includes('student')?['student']:[]),...(me.roles.some(isProfessor)?[me.roles.includes('professor')?'professor':'team']:[]),...(me.roles.includes('admin')?['admin']:[])]:['student','professor','admin'];
 const selected=isProfessor(role)?(roles.find(isProfessor)||role):role;
 const switchRole=value=>{store.setRole(value);go(homeOf(value));};
 const title=items.find(v=>v[0]===page)?.[1];
 const isHome=page===home;

 return <div className="min-h-screen">
  <header ref={headerRef} className="no-print sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
   <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-3 px-5">
    <button type="button" onClick={()=>go(home)} className="rounded-lg py-2 text-[15px] font-bold text-ink">한동 공인출석계</button>
    <div className="flex items-center gap-1">
     <div className="relative">
      <button type="button" aria-label={unread?`알림, 읽지 않은 알림 ${unread}건`:'알림'} aria-expanded={panel==='alerts'} onClick={openAlerts} className="relative flex h-11 w-11 items-center justify-center rounded-xl hover:bg-paper">
       <Bell className="h-6 w-6 text-[#4E5968]" aria-hidden="true"/>
       {unread>0&&<span aria-hidden="true" className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-alert px-1 text-[11px] font-bold leading-none text-white">{unread>99?'99+':unread}</span>}
      </button>
      {panel==='alerts'&&<section aria-label="알림" className="absolute right-0 top-12 w-80 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
       <div className="flex items-center justify-between px-5 pb-2 pt-4"><h2 className="text-base font-bold">알림</h2><button type="button" aria-label="알림 닫기" className="rounded-lg p-1 hover:bg-paper" onClick={()=>setPanel('')}><X className="h-4 w-4"/></button></div>
       <div className="max-h-96 overflow-y-auto px-2 pb-2">
        {mails.length?mails.slice(0,20).map(m=><button type="button" key={m.id} onClick={()=>go(m.page||(m.requestId?'request:'+m.requestId:'courses'))} className="tap flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left">
         <span aria-hidden="true" className={'mt-2 h-1.5 w-1.5 shrink-0 rounded-full '+(m.at>seen?'bg-alert':'bg-transparent')}/>
         <span className="min-w-0"><span className="block text-sm font-semibold leading-6">{m.kind}</span><span className="block text-xs text-muted">{when(m.at)}</span></span>
        </button>):<p className="px-3 pb-4 pt-2 text-sm text-muted">새 알림이 없어요.</p>}
       </div>
      </section>}
     </div>
     <div className="relative">
      <button type="button" aria-label="내 메뉴" aria-expanded={panel==='menu'} onClick={()=>setPanel(panel==='menu'?'':'menu')} className="flex h-11 items-center gap-2 rounded-xl px-1.5 hover:bg-paper sm:px-2">
       <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-light text-sm font-bold text-brand">{me.name?.[0]||'나'}</span>
       <span className="hidden text-sm font-medium sm:inline">{me.name||'이름 등록 필요'}</span>
      </button>
      {panel==='menu'&&<nav aria-label="내 메뉴" className="absolute right-0 top-12 w-64 overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl">
       <p className="px-3 pb-2 pt-2 text-xs text-muted">{me.name} · {roleName(role)}</p>
       {items.map(([k,label])=><button type="button" key={k} aria-current={page===k?'page':undefined} onClick={()=>go(k)} className={'tap flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-[15px] '+(page===k?'font-bold text-brand':'')}>{label}<ChevronRight className="h-4 w-4 text-[#B0B8C1]" aria-hidden="true"/></button>)}
       {live&&roles.length>1&&<label className="mt-1 block px-3 pb-1 pt-3 text-xs text-muted">역할 전환<select value={selected} className="field mt-2 py-2 text-sm" onChange={e=>switchRole(e.target.value)}>{roles.map(v=><option key={v} value={v}>{roleName(v)}</option>)}</select></label>}
       <div className="mx-3 my-1 border-t border-line"/>
       <button type="button" className="tap w-full rounded-xl px-3 py-3 text-left text-[15px] text-muted" onClick={()=>live?client.auth.signOut():onExit()}>로그아웃</button>
      </nav>}
     </div>
    </div>
   </div>
  </header>

  <main className="mx-auto max-w-[1040px] px-5 pb-16 pt-8 md:pt-10">
   {!isHome&&!String(page).startsWith('request:')&&<div className="mb-6">
    <button type="button" onClick={()=>go(home)} className="-ml-2 mb-2 inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted hover:bg-white"><ChevronLeft className="h-4 w-4" aria-hidden="true"/>홈</button>
    <h1 className="text-[28px] font-extrabold tracking-tight">{title||'공인출석계'}</h1>
   </div>}
   {children}
  </main>

  <footer className="no-print mx-auto max-w-[1040px] px-5 pb-10">
   {!live&&<details className="rounded-2xl bg-white/70 px-5 py-4 text-sm">
    <summary className="cursor-pointer font-semibold text-muted">시연 설정</summary>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
     <label className="text-xs text-muted">시연 역할<select aria-label="시연 역할" value={selected} className="field mt-2" onChange={e=>switchRole(e.target.value)}>{roles.map(v=><option key={v} value={v}>{roleName(v)}</option>)}</select></label>
     {role==='student'&&<label className="text-xs text-muted">시연 학생 계정<select aria-label="시연 학생 계정" className="field mt-2" value={me.id} onChange={e=>{store.setStudentId(e.target.value);store.setNotice('');go('dashboard');}}>{db.students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.department}</option>)}</select></label>}
     {isProfessor(role)&&<label className="text-xs text-muted">시연 교수 계정<select aria-label="시연 교수 계정" className="field mt-2" value={store.profId} onChange={e=>{store.setProfId(e.target.value);go('professor');}}>{db.professors.map(p=><option key={p.id} value={p.id}>{p.rc} · {p.name}</option>)}</select></label>}
    </div>
    <p className="mt-3 text-xs leading-6 text-muted">로컬 시연은 이 브라우저에만 저장되고 실제 이메일은 보내지 않아요. 정수빈 교수 계정은 팀 교수와 담당 교수 역할을 함께 시연해요.</p>
   </details>}
   <div className="mt-5 flex flex-wrap justify-between gap-3 text-xs text-muted"><p>한동대학교 공인출석계 · 비공식 학생 프로젝트</p><button type="button" className="hover:text-ink" onClick={()=>go('guide')}>이용 안내</button></div>
  </footer>
 </div>;
}
