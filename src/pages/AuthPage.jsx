import React,{useState,useEffect} from 'react';
import {ArrowRight, Briefcase, Mail, User} from 'lucide-react';

import {api,client} from '../services/api.js';
import {RC,validateEnrollment} from '../lib/domain.js';
import {Field,Note,ErrorText} from '../components/UI.jsx';
import StudentFields from '../components/StudentFields.jsx';
export default function AuthPage({live,onDemo}){
 const [mode,setMode]=useState('login'),[kind,setKind]=useState('student'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[consent,setConsent]=useState(false);
 const [f,setF]=useState({studentNumber:'',department:'',enrolledSemesters:'',rc:''});
 const [rc,setRc]=useState(''),[department,setDepartment]=useState(''),[professorId,setProfessorId]=useState('');
 const [catalog,setCatalog]=useState({rcOptions:RC,departments:[],professors:[]}),[challenge,setChallenge]=useState(null),[code,setCode]=useState(''),[verified,setVerified]=useState(false);
 const [clock,setClock]=useState(Date.now()),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{if(live)api('catalog').then(setCatalog).catch(e=>setError(e.message));},[live]);
 useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),1000);return ()=>clearInterval(t);},[]);
 const remaining=Math.max(0,Math.ceil(((challenge?.expiresAt||0)-clock)/1000)),cooldown=Math.max(0,Math.ceil(((challenge?.resendAt||0)-clock)/1000));
 const profs=catalog.professors.filter(p=>p.rc===rc&&p.department===department);
 const selected=catalog.professors.find(p=>p.id===professorId);
 const depts=[...new Set(catalog.professors.filter(p=>p.rc===rc).map(p=>p.department).filter(Boolean))];
 const invalidate=()=>{setChallenge(null);setVerified(false);setCode('');};
 function changeMode(v){setMode(v);setError('');setMessage('');setPassword('');setConfirm('');invalidate();}
 async function run(fn){setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function send(){
  await run(async()=>{
   if(kind==='student'&&!/^[A-Za-z0-9._+-]{1,64}$/.test(email))throw Error('학교 이메일 아이디만 입력하세요.');
   if(kind==='professor'&&(!rc||!department||!professorId))throw Error('RC·학부·본인 이름을 선택하세요.');
   const q=await api('otpSend',{kind,emailId:email,professorId,rc,department});
   setChallenge({...q,expiresAt:Date.parse(q.expiresAt),resendAt:Date.parse(q.resendAt)});setCode('');setVerified(false);setMessage('인증번호를 발송했습니다.');
  });
 }
 async function submit(e){
  e.preventDefault();await run(async()=>{
   if(mode==='login'){
    if(!live)throw Error('서버가 연결되지 않았습니다. 아래 로컬 시연을 선택하세요.');
    const q=await client.auth.signInWithPassword({email:email.includes('@')?email:email+'@handong.ac.kr',password});if(q.error)throw q.error;
   }else{
    if(!verified||!challenge)throw Error('학교 이메일 인증을 먼저 완료하세요.');
    if(kind==='student')validateEnrollment(f,catalog.rcOptions);
    if(password.length<12||!/[A-Za-z]/.test(password)||!/\d/.test(password))throw Error('비밀번호는 영문·숫자를 포함해 12자 이상 설정하세요.');
    if(password!==confirm)throw Error('비밀번호 확인이 일치하지 않습니다.');
    if(!consent)throw Error('개인정보 처리 안내에 동의하세요.');
    await api('register',{challengeId:challenge.id,password,consent:true,enrollment:kind==='student'?f:null});
    setMode('login');invalidate();setPassword('');setConfirm('');
    setMessage(kind==='student'?'회원가입을 완료했습니다. 로그인 후 이름과 담당 팀교수를 확인하세요.':'가입을 완료했습니다. 관리자 승인 후 이용할 수 있습니다.');
   }
  });
 }
 return <main className="mx-auto max-w-6xl px-5 py-10 md:py-16"><div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_480px] lg:gap-20"><section className="pt-4"><div className="mb-12 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded bg-brand text-xl font-bold text-white">한</span><div><p className="font-bold">한동대학교</p><p className="mt-1 text-xs text-muted">공인출석계 · 비공식 학생 프로젝트</p></div></div><p className="mb-4 text-sm font-bold text-brand">신청과 확인, 한곳에서</p><h1 className="text-3xl font-bold leading-snug tracking-tight lg:text-4xl">학생에게는 간편한 제출,<br/>교수님에게는 한눈에 보는 신청.</h1><p className="mt-5 max-w-md text-sm leading-7 text-muted">학생 서명 없이 서류를 제출하세요. 교수님은 같은 페이지에서 팀 학생과 담당 강의 학생의 신청을 나란히 확인합니다.</p><ol className="my-9 space-y-5">{['학생 신청서·증빙 제출 · 서명 불필요','팀교수 PDF 서명 및 승인','각 강의 교수의 수업별 확인'].map((v,i)=><li key={v} className="flex items-center gap-3 text-sm"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-white text-xs font-bold">{i+1}</span>{v}</li>)}</ol><Note>HISNet 직접 연동이나 학교 공식 학사 서비스가 아닙니다. 실제 운영 전 학교 승인과 공식 자료 확인이 필요합니다.</Note></section>
 <section className="panel p-6 sm:p-8"><p className="mb-3 text-xs font-semibold text-brand">한동대학교 공인출석계</p><h2 className="text-2xl font-bold">{mode==='login'?'로그인':'회원가입'}</h2><p className="mb-7 mt-3 text-xs leading-6 text-muted">{mode==='login'?'학생·교수님 모두 같은 화면에서 로그인합니다.':'먼저 학생인지 교수님인지 선택하세요. 실제 인증은 서버에서 처리합니다.'}</p>
 <form onSubmit={submit} className="space-y-5">
 {mode==='signup'&&<fieldset><legend className="label">사용자 유형</legend><div className="grid grid-cols-2 gap-3">{[['student','학생',User],['professor','교수님',Briefcase]].map(([k,label,Icon])=><button type="button" key={k} aria-pressed={kind===k} disabled={busy} className={'flex items-center justify-center gap-2 rounded border p-3 font-semibold '+(kind===k?'border-brand bg-brand-light text-brand':'border-line hover:bg-paper')} onClick={()=>{setKind(k);invalidate();setError('');}}><Icon aria-hidden="true" className="h-4 w-4"/>{label}</button>)}</div></fieldset>}
 {mode==='signup'&&kind==='professor'?<><div className="grid gap-4 sm:grid-cols-2"><Field id="auth-rc" label="소속 RC"><select id="auth-rc" required disabled={busy} className="field" value={rc} onChange={e=>{setRc(e.target.value);setDepartment('');setProfessorId('');invalidate();}}><option value="">선택하세요</option>{catalog.rcOptions.map(v=><option key={v}>{v}</option>)}</select></Field><Field id="auth-dept" label="소속 학부"><select id="auth-dept" required disabled={busy||!rc} className="field" value={department} onChange={e=>{setDepartment(e.target.value);setProfessorId('');invalidate();}}><option value="">학부 선택</option>{depts.map(v=><option key={v}>{v}</option>)}</select></Field></div><Field id="auth-professor" label="교수님 이름"><select id="auth-professor" required disabled={busy||!department} className="field" value={professorId} onChange={e=>{setProfessorId(e.target.value);invalidate();}}><option value="">등록된 명단에서 본인 선택</option>{profs.map(p=><option key={p.id} value={p.id}>{p.name}{p.test?' · 테스트 전용':''}</option>)}</select></Field><div className="flex items-center gap-2 rounded border border-line bg-paper p-3 text-xs"><Mail className="h-4 w-4" aria-hidden="true"/>{selected?.maskedEmail||'공식 이메일 자동 지정 · 직접 수정 불가'}</div>{!live&&<p className="text-xs leading-6 text-muted">공식 교수 명단은 서버 연결 후 불러옵니다. 로컬 시연은 아래 버튼을 이용하세요.</p>}</>:<Field id="auth-email" label={mode==='login'?'이메일 또는 학교 이메일 아이디':'한동대학교 이메일'}><div className="flex rounded border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-brand"><input id="auth-email" name="email" autoComplete="username" required disabled={busy} className="min-w-0 flex-1 rounded bg-transparent p-3 text-sm" value={email} onChange={e=>{setEmail(e.target.value);invalidate();}}/>{mode==='signup'&&<span className="flex items-center border-l border-line bg-paper px-3 text-xs text-muted">@handong.ac.kr</span>}</div></Field>}
 {mode==='signup'&&<><button type="button" disabled={busy||cooldown>0||verified} onClick={send} className="btn secondary w-full">{cooldown?`${cooldown}초 후 재발송`:challenge?'인증번호 재발송':'인증번호 발송'}</button>{challenge&&<div><Field id="auth-code" label="6자리 인증번호"><div className="flex gap-2"><input id="auth-code" autoComplete="one-time-code" inputMode="numeric" maxLength="6" disabled={busy||verified} className="field" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/><button type="button" disabled={busy||verified||remaining===0||code.length!==6} className="btn secondary shrink-0" onClick={()=>run(async()=>{await api('otpVerify',{challengeId:challenge.id,code});setVerified(true);setMessage('학교 이메일 인증을 완료했습니다.');})}>{verified?'완료':'확인'}</button></div></Field><p className="mt-2 text-xs text-muted">{verified?'인증 완료':remaining?`남은 시간 ${Math.floor(remaining/60)}분 ${remaining%60}초 · 최대 5회 입력`:'인증번호 만료 · 재발송하세요.'}</p></div>}{kind==='student'&&<StudentFields value={f} onChange={setF} rcOptions={catalog.rcOptions} departments={catalog.departments} prefix="signup" disabled={busy}/>}</>}
 {(mode==='login'||verified)&&<><Field id="auth-password" label={mode==='login'?'비밀번호':'비밀번호 · 영문·숫자 12자 이상'}><input id="auth-password" type="password" required disabled={busy} autoComplete={mode==='login'?'current-password':'new-password'} className="field" value={password} onChange={e=>setPassword(e.target.value)}/></Field>{mode==='signup'&&<><Field id="auth-confirm" label="비밀번호 확인"><input id="auth-confirm" type="password" required autoComplete="new-password" className="field" disabled={busy} value={confirm} onChange={e=>setConfirm(e.target.value)}/></Field><label className="flex items-start gap-2 text-xs leading-6"><input type="checkbox" className="mt-1.5" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>가입 정보와 이메일 인증 기록 처리에 동의합니다. 제출 증빙은 담당 교수에게 제공되며, 운영용 개인정보 처리방침은 학교 검토 후 확정해야 합니다.</span></label></>}<button type="submit" disabled={busy} className="btn primary w-full">{busy?'처리 중…':mode==='login'?'로그인':'회원가입 완료'}</button></>}
 </form><ErrorText value={error}/>{message&&<p role="status" className="mt-4 text-sm leading-6 text-brand">{message}</p>}
 <div className="mt-6 border-t border-line pt-5 text-center">{mode==='login'?<><p className="mb-3 text-xs text-muted">아직 계정이 없으신가요?</p><button type="button" className="btn secondary w-full" disabled={busy} onClick={()=>changeMode('signup')}>회원가입</button></>:<button type="button" className="text-sm font-semibold text-brand hover:underline" disabled={busy} onClick={()=>changeMode('login')}>로그인으로 돌아가기</button>}</div>
 {!live&&<div className="mt-5 border-t border-line pt-5"><button type="button" className="btn secondary w-full" onClick={onDemo}>로컬 시연 열기 <ArrowRight className="h-4 w-4"/></button><p className="mt-2 text-[11px] leading-6 text-muted">실제 인증을 우회해 성공 처리하지 않습니다. 가상 역할로 화면과 신청 흐름만 확인합니다.</p></div>}</section></div></main>;
}
