import React,{useState,useEffect} from 'react';
import {ArrowRight, Briefcase, Mail, User} from 'lucide-react';

import {api,client} from '../services/api.js';
import {RC,validateEnrollment} from '../lib/domain.js';
import {Field,ErrorText} from '../components/UI.jsx';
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
   setChallenge({...q,expiresAt:Date.parse(q.expiresAt),resendAt:Date.parse(q.resendAt)});setCode('');setVerified(false);setMessage('인증번호를 보냈어요.');
  });
 }
 async function submit(e){
  e.preventDefault();await run(async()=>{
   if(mode==='login'){
    if(!live)throw Error('서버가 연결되지 않았어요. 아래 계정 없이 둘러보기를 이용해 주세요.');
    const q=await client.auth.signInWithPassword({email:email.includes('@')?email:email+'@handong.ac.kr',password});if(q.error)throw q.error;
   }else{
    if(!verified||!challenge)throw Error('학교 이메일 인증을 먼저 완료하세요.');
    if(kind==='student')validateEnrollment(f,catalog.rcOptions);
    if(password.length<12||!/[A-Za-z]/.test(password)||!/\d/.test(password))throw Error('비밀번호는 영문·숫자를 포함해 12자 이상 설정하세요.');
    if(password!==confirm)throw Error('비밀번호 확인이 일치하지 않습니다.');
    if(!consent)throw Error('개인정보 처리 안내에 동의하세요.');
    await api('register',{challengeId:challenge.id,password,consent:true,enrollment:kind==='student'?f:null});
    setMode('login');invalidate();setPassword('');setConfirm('');
    setMessage(kind==='student'?'가입을 마쳤어요. 로그인한 뒤 이름과 담당 팀 교수를 확인해 주세요.':'가입을 마쳤어요. 관리자 승인 후 이용할 수 있어요.');
   }
  });
 }
 return <main className="mx-auto max-w-[440px] px-5 pb-16 pt-14 md:pt-24">
 <p className="mb-2 text-[15px] font-bold text-brand">한동 공인출석계</p>
 <h1 className="text-[30px] font-extrabold tracking-tight">{mode==='login'?'로그인':'회원가입'}</h1>
 <p className="mb-8 mt-2.5 text-base text-[#4E5968]">{mode==='login'?'학생과 교수님 모두 학교 이메일로 들어와요':'학생인지 교수님인지 먼저 골라 주세요'}</p>
 <form onSubmit={submit} className="space-y-5">
 {mode==='signup'&&<fieldset><legend className="label">사용자 유형</legend><div className="grid grid-cols-2 gap-3">{[['student','학생',User],['professor','교수님',Briefcase]].map(([k,label,Icon])=><button type="button" key={k} aria-pressed={kind===k} disabled={busy} className={'flex items-center justify-center gap-2 rounded border p-3 font-semibold '+(kind===k?'border-brand bg-brand-light text-brand':'border-line hover:bg-paper')} onClick={()=>{setKind(k);invalidate();setError('');}}><Icon aria-hidden="true" className="h-4 w-4"/>{label}</button>)}</div></fieldset>}
 {mode==='signup'&&kind==='professor'?<><div className="grid gap-4 sm:grid-cols-2"><Field id="auth-rc" label="소속 RC"><select id="auth-rc" required disabled={busy} className="field" value={rc} onChange={e=>{setRc(e.target.value);setDepartment('');setProfessorId('');invalidate();}}><option value="">선택하세요</option>{catalog.rcOptions.map(v=><option key={v}>{v}</option>)}</select></Field><Field id="auth-dept" label="소속 학부"><select id="auth-dept" required disabled={busy||!rc} className="field" value={department} onChange={e=>{setDepartment(e.target.value);setProfessorId('');invalidate();}}><option value="">학부 선택</option>{depts.map(v=><option key={v}>{v}</option>)}</select></Field></div><Field id="auth-professor" label="교수님 이름"><select id="auth-professor" required disabled={busy||!department} className="field" value={professorId} onChange={e=>{setProfessorId(e.target.value);invalidate();}}><option value="">등록된 명단에서 본인 선택</option>{profs.map(p=><option key={p.id} value={p.id}>{p.name}{p.test?' · 테스트 전용':''}</option>)}</select></Field><div className="flex items-center gap-2 rounded border border-line bg-paper p-3 text-xs"><Mail className="h-4 w-4" aria-hidden="true"/>{selected?.maskedEmail||'공식 이메일 자동 지정 · 직접 수정 불가'}</div>{!live&&<p className="text-xs leading-6 text-muted">공식 교수 명단은 서버에 연결되면 불러와요. 지금은 아래 계정 없이 둘러보기를 이용해 주세요.</p>}</>:<Field id="auth-email" label={mode==='login'?'이메일 또는 학교 이메일 아이디':'한동대학교 이메일'}><div className="flex overflow-hidden rounded-xl border border-[#D1D6DB] bg-white focus-within:ring-2 focus-within:ring-brand"><input id="auth-email" name="email" autoComplete="username" required disabled={busy} placeholder={mode==='login'?'hong 또는 hong@handong.ac.kr':''} className="min-w-0 flex-1 bg-transparent px-4 py-3 text-base outline-none" value={email} onChange={e=>{setEmail(e.target.value);invalidate();}}/>{mode==='signup'&&<span className="flex items-center border-l border-line bg-paper px-3 text-xs text-muted">@handong.ac.kr</span>}</div></Field>}
 {mode==='signup'&&<><button type="button" disabled={busy||cooldown>0||verified} onClick={send} className="btn secondary w-full">{cooldown?`${cooldown}초 후 재발송`:challenge?'인증번호 재발송':'인증번호 발송'}</button>{challenge&&<div><Field id="auth-code" label="6자리 인증번호"><div className="flex gap-2"><input id="auth-code" autoComplete="one-time-code" inputMode="numeric" maxLength="6" disabled={busy||verified} className="field" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/><button type="button" disabled={busy||verified||remaining===0||code.length!==6} className="btn secondary shrink-0" onClick={()=>run(async()=>{await api('otpVerify',{challengeId:challenge.id,code});setVerified(true);setMessage('학교 이메일 인증을 마쳤어요.');})}>{verified?'완료':'확인'}</button></div></Field><p className="mt-2 text-xs text-muted">{verified?'인증 완료':remaining?`남은 시간 ${Math.floor(remaining/60)}분 ${remaining%60}초 · 최대 5회 입력`:'인증번호 만료 · 재발송하세요.'}</p></div>}{kind==='student'&&<StudentFields value={f} onChange={setF} rcOptions={catalog.rcOptions} departments={catalog.departments} prefix="signup" disabled={busy}/>}</>}
 {(mode==='login'||verified)&&<><Field id="auth-password" label={mode==='login'?'비밀번호':'비밀번호 · 영문·숫자 12자 이상'}><input id="auth-password" type="password" required disabled={busy} autoComplete={mode==='login'?'current-password':'new-password'} className="field" value={password} onChange={e=>setPassword(e.target.value)}/></Field>{mode==='signup'&&<><Field id="auth-confirm" label="비밀번호 확인"><input id="auth-confirm" type="password" required autoComplete="new-password" className="field" disabled={busy} value={confirm} onChange={e=>setConfirm(e.target.value)}/></Field><label className="flex items-start gap-2 text-xs leading-6"><input type="checkbox" className="mt-1.5" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>가입 정보와 이메일 인증 기록 처리에 동의합니다. 제출 증빙은 담당 교수에게 제공되며, 운영용 개인정보 처리방침은 학교 검토 후 확정해야 합니다.</span></label></>}<button type="submit" disabled={busy} className="btn primary h-14 w-full rounded-2xl text-[17px]">{busy?'처리 중…':mode==='login'?'로그인':'회원가입 완료'}</button></>}
 </form><ErrorText value={error}/>{message&&<p role="status" className="mt-4 text-sm leading-6 text-brand">{message}</p>}
 <div className="mt-5 text-center text-sm">{mode==='login'?<span className="text-[#4E5968]">처음이신가요? <button type="button" className="font-semibold text-brand hover:underline" disabled={busy} onClick={()=>changeMode('signup')}>회원가입</button></span>:<button type="button" className="font-semibold text-brand hover:underline" disabled={busy} onClick={()=>changeMode('login')}>로그인으로 돌아가기</button>}</div>
 {!live&&<div className="mt-12 flex items-center gap-3 rounded-2xl bg-white p-5">
  <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">계정 없이 둘러보기</span><span className="mt-0.5 block text-[13px] text-muted">예시 데이터로 학생·교수 화면을 체험해요. 이 브라우저에만 저장돼요.</span></span>
  <button type="button" className="btn h-11 shrink-0 rounded-xl bg-paper px-4 text-sm font-semibold text-[#333D4B] hover:bg-line" onClick={onDemo}>시연 열기<ArrowRight className="h-4 w-4" aria-hidden="true"/></button>
 </div>}
 <p className="mt-8 text-center text-xs leading-relaxed text-muted">비공식 학생 프로젝트예요. HISNet과 연동되지 않고, 실제 운영 전 학교 승인이 필요해요.</p>
</main>;
}
