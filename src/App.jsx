import React,{useState,useEffect,useRef} from 'react';
import {RefreshCw, X} from 'lucide-react';

import {useAttendance} from './hooks/useAttendance.js';
import {client} from './services/api.js';
import Layout from './components/Layout.jsx';
import {Note,ErrorText} from './components/UI.jsx';
import RequestList from './components/RequestList.jsx';
import AuthPage from './pages/AuthPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ProfessorPage from './pages/ProfessorPage.jsx';
import StudentHome from './pages/StudentHome.jsx';
import RequestForm from './pages/RequestForm.jsx';
import RequestDetail from './pages/RequestDetail.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import {ProfessorEnrollments,StudentEnrollments} from './pages/EnrollmentPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import GuidePage from './pages/GuidePage.jsx';
import {isProfessor,visible} from './lib/domain.js';
export default function App(){
 const store=useAttendance(),[demo,setDemo]=useState(false),[page,setPage]=useState('dashboard'),[modal,setModal]=useState(null),[listFilter,setListFilter]=useState('all'),linked=useRef('');
 const professor=isProfessor(store.role);
 useEffect(()=>{setPage(professor?'professor':'dashboard');setModal(null);},[store.role,store.me?.id]);
 function open(id,scope){setModal({type:'detail',id,scope});}
 function go(next,filter='all'){setListFilter(filter);setPage(next);window.scrollTo?.(0,0);}
 function navigate(next){setListFilter('all');setPage(next);}
 useEffect(()=>{
  if(!page.startsWith('request:'))return;
  const id=page.slice(8),r=store.db?.requests.find(v=>v.id===id);
  open(id,professor?(store.me.roles.includes('team')&&r?.teamReview.professorId===store.me.id?'team':'professor'):store.role);
  setPage(professor?'professor':'dashboard');
 },[page]);
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get('request'),key=store.me?.id+':'+id;
  if(!id||!store.db||!store.me||linked.current===key)return;
  const r=store.db.requests.find(v=>v.id===id&&store.me.roles.some(role=>visible(v,role,store.me.id)));
  if(r){linked.current=key;open(id,professor?(r.teamReview.professorId===store.me.id&&store.me.roles.includes('team')?'team':'professor'):store.role);setPage(professor?'professor':'dashboard');}
 },[store.db,store.me?.id,professor]);
 if(store.live&&!store.session&&!store.loading||!store.live&&!demo)return <AuthPage live={store.live} onDemo={()=>setDemo(true)}/>;
 if(store.loading)return <main role="status" className="p-16 text-center text-muted"><RefreshCw className="mx-auto mb-4 h-6 w-6 animate-spin text-brand"/>불러오는 중이에요</main>;
 if(!store.db||!store.me)return <main className="mx-auto max-w-xl p-8"><h1 className="text-xl font-bold">서비스를 불러오지 못했습니다</h1><ErrorText value={store.error}/><button type="button" className="btn primary" onClick={store.refresh}>다시 시도</button>{store.live&&<button type="button" className="btn secondary ml-3" onClick={()=>client.auth.signOut()}>로그아웃</button>}</main>;
 if(store.live&&store.me.accountStatus!=='활성')return <main className="mx-auto max-w-xl space-y-5 p-8"><h1 className="text-2xl font-bold">교수 계정 승인 대기</h1><Note>이메일 인증을 완료했습니다. 관리자가 RC·학부·역할을 검증한 후 계정을 활성화합니다.</Note><p>현재 상태: {store.me.accountStatus}</p><button type="button" className="btn primary" onClick={store.refresh}>상태 새로고침</button><button type="button" className="btn secondary ml-2" onClick={()=>client.auth.signOut()}>로그아웃</button></main>;
 const needs=store.role==='student'&&(!store.me.profileCompleted||!store.me.enrolledSemesters||!store.me.department);
 const r=modal?.id?store.db.requests.find(v=>v.id===modal.id&&store.me.roles.some(role=>visible(v,role,store.me.id))):null;
 const newRequest=()=>needs?(setPage('profile'),store.setNotice('학생 정보를 먼저 확인하세요.')):setModal({type:'form'});
 return <><Layout store={store} page={needs?'profile':page} setPage={navigate} onExit={()=>setDemo(false)}><ErrorText value={store.error}/>
 {needs||page==='profile'&&store.role==='student'?<ProfilePage key={store.me.id} store={store} onDone={()=>setPage('dashboard')}/>:<>
 {(page==='professor'||page==='dashboard')&&professor&&<ProfessorPage store={store} onOpen={open} go={go}/>}
 {page==='dashboard'&&store.role==='student'&&<StudentHome store={store} onNew={newRequest} onOpen={open} go={go}/>}
 {page==='dashboard'&&store.role==='admin'&&<RequestList key={store.me.id} store={store} onOpen={open}/>}
 {page==='requests'&&store.role==='student'&&<RequestList key={store.me.id+':'+listFilter} store={store} onOpen={open} initialFilter={listFilter}/>}
 {page==='team'&&professor&&<RequestList key={'team-'+store.me.id+':'+listFilter} store={store} scope="team" onOpen={open} initialFilter={listFilter}/>}
 {page==='classes'&&professor&&<RequestList key={'class-'+store.me.id+':'+listFilter} store={store} scope="professor" onOpen={open} initialFilter={listFilter}/>}
 {page==='courses'&&<CoursesPage store={store}/>}
 {!store.live&&page==='enrollments'&&(store.role==='student'?<StudentEnrollments key={store.me.id} store={store}/>
  : store.me.roles.includes('professor')&&<ProfessorEnrollments key={store.me.id} store={store}/>)}
 {page==='admin'&&store.role==='admin'&&<AdminPage store={store}/>}
 {page==='guide'&&<GuidePage/>}
 {page==='profile'&&professor&&<section className="panel max-w-2xl p-6 sm:p-7"><dl className="space-y-5">{Object.entries({'성명':store.me.name,'RC':store.me.rc,'학부':store.me.department||'자료 필요','공식 이메일':store.me.email||'미확인','고유 ID':store.me.id,'계정 상태':store.me.accountStatus}).map(([k,v])=><div key={k}><dt className="text-[13px] text-muted">{k}</dt><dd className="mt-1 break-all text-[15px]">{v}</dd></div>)}</dl><p className="mt-5 text-xs leading-6 text-muted">소속·이메일·권한 변경은 관리자 확인을 거쳐요. 처리할 일은 교수 홈에서 한 번에 볼 수 있어요.</p></section>}
 </>}</Layout>
 {modal?.type==='form'&&store.role==='student'&&!needs&&<RequestForm store={store} existing={r} onClose={()=>setModal(null)}/>}
 {modal?.type==='detail'&&r&&<RequestDetail key={r.id+':'+modal.scope} store={store} request={r} scope={modal.scope} onClose={()=>setModal(null)} onEdit={()=>setModal({type:'form',id:r.id})}/>}
 {store.notice&&<div role="status" aria-live="polite" className="fixed bottom-5 left-1/2 z-[80] flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 items-start gap-3 rounded-2xl bg-ink p-4 text-white shadow-xl"><p className="flex-1 text-sm leading-6">{store.notice}</p><button type="button" aria-label="알림 닫기" onClick={()=>store.setNotice('')}><X className="h-4 w-4"/></button></div>}</>;
}
