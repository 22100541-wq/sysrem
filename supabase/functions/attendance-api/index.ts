import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.8';
import * as PDFLib from 'https://esm.sh/pdf-lib@1.17.1';
import fontkit from 'https://esm.sh/@pdf-lib/fontkit@1.1.1';
import {SETTINGS,RC,validateEnrollment,validateProfile,safeProfile,validateCourse,courseKey,validateRequest,buildRequest,visible,state,editable} from '../_shared/domain.js';
import {prepareDocument,signDocument,digest} from '../_shared/pdf.js';
const env=(k:string)=>Deno.env.get(k)||'',test=()=>env('TEST_MODE')==='true';
function must(v:unknown,m:string):asserts v{if(!v)throw Error(m);}
function check(q:any){if(q.error)throw Error(q.error.message);return q.data;}
function profile(p:any){return {...p.data,id:p.id,name:p.name,email:p.email,emailVerified:p.email_verified,roles:p.roles,accountStatus:p.account_status,studentNumber:p.student_number||p.data?.studentNumber||''};}
function mask(s:string){const [a,b]=s.split('@');return a.slice(0,2)+'***@'+b;}
async function otpHash(id:string,code:string){
 must(env('OTP_SECRET').length>=32,'인증 비밀값 설정이 필요합니다.');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env('OTP_SECRET')),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(id+':'+code)))].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function code6(){const a=new Uint32Array(1),limit=Math.floor(4294967296/1000000)*1000000;do{crypto.getRandomValues(a);}while(a[0]>=limit);return String(a[0]%1000000).padStart(6,'0');}
async function sendMail(to:string,subject:string,text:string,id:string){
 must(env('RESEND_API_KEY')&&env('MAIL_FROM'),'메일 발송 설정이 필요합니다.');
 const q=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env('RESEND_API_KEY'),'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify({from:env('MAIL_FROM'),to:[to],subject,text})});
 must(q.ok,'이메일 발송에 실패했습니다.');
}
Deno.serve(async req=>{
 const origin=env('APP_ORIGIN'),headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type,x-cron-secret','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json; charset=utf-8','Vary':'Origin'};
 const reply=(d:unknown,status=200)=>new Response(JSON.stringify(d),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({error:'허용되지 않는 요청입니다.'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'허용되지 않은 출처입니다.'},403);
 const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY')),runtime={PDFLib,fontkit},generated:string[]=[];
 try{
  const text=await req.text();must(new TextEncoder().encode(text).length<=2500000,'요청 크기가 너무 큽니다.');
  const {action,args={}}=JSON.parse(text),cron=action==='dispatch'&&env('CRON_SECRET').length>=32&&req.headers.get('x-cron-secret')===env('CRON_SECRET');
  let raw:any=null,me:any=null;
  if(!['catalog','otpSend','otpVerify','register'].includes(action)&&!cron||action==='otpSend'&&args.kind==='emailChange'){
   const auth=await db.auth.getUser((req.headers.get('authorization')||'').replace(/^Bearer /,''));
   must(!auth.error&&auth.data.user,'로그인이 필요합니다.');
   raw=check(await db.from('att_profiles').select('*').eq('id',auth.data.user!.id).single());me=profile(raw);
   must(me.emailVerified,'이메일 인증이 필요합니다.');if(action!=='state')must(me.accountStatus==='활성','관리자 승인 후 이용하세요.');
  }
  const admin=me?.roles.includes('admin');
  const sr=check(await db.from('att_settings').select('data').eq('id',true).maybeSingle());
  const settings={...SETTINGS,...sr?.data,templateVersion:SETTINGS.templateVersion,allowAutoPdf:false,rcOptions:(sr?.data?.rcOptions||RC).filter((v:string)=>test()||v!=='로뎀 RC')};
  const people=async()=>check(await db.from('att_profiles').select('*'));
  const directory=async()=>check(await db.from('att_directory').select('*'));
  const majors=async()=>check(await db.from('att_majors').select('data')).map((v:any)=>v.data);
  const audit=async(description:string)=>check(await db.from('att_events').insert({actor_id:me?.id,action,description}));
  if(action==='catalog'){
   const ps=(await directory()).filter((p:any)=>(test()||!p.test)&&p.email);
   return reply({rcOptions:settings.rcOptions,departments:[...new Set((await majors()).map((m:any)=>m.department))],professors:ps.map((p:any)=>({id:p.id,name:p.name,rc:p.rc,department:p.metadata.department||'',maskedEmail:mask(p.email),test:p.test}))});
  }
  if(action==='otpSend'){
   must(['student','professor','emailChange'].includes(args.kind),'인증 유형을 확인하세요.');
   let email='',professorId=null;
   if(args.kind==='professor'){
    const p=check(await db.from('att_directory').select('*').eq('id',args.professorId).single());
    must(p&&(!p.test||test())&&p.email&&p.rc===args.rc&&p.metadata.department===args.department,'RC·학부·교수 정보를 확인하세요.');
    email=p.email.toLowerCase();professorId=p.id;
   }else{must(/^[A-Za-z0-9._+-]{1,64}$/.test(args.emailId||''),'학교 이메일 아이디만 입력하세요.');email=(args.emailId+'@handong.ac.kr').toLowerCase();}
   must(!check(await db.from('att_profiles').select('id').ilike('email',email).maybeSingle()),'이미 가입한 이메일입니다.');
   const id=crypto.randomUUID(),code=code6();
   check(await db.rpc('att_begin_challenge',{p_id:id,p_email:email,p_kind:args.kind,p_professor:professorId,p_actor:me?.id||null,p_hash:await otpHash(id,code)}));
   try{await sendMail(email,'공인출석계 이메일 인증번호',`인증번호: ${code}\n유효시간: 5분\n요청하지 않았다면 무시하세요.\n비공식 학생 프로젝트 인증입니다.`,`attendance-otp/${id}`);}
   catch(e){await db.from('att_challenges').update({consumed_at:new Date().toISOString()}).eq('id',id);throw e;}
   return reply({id,expiresAt:new Date(Date.now()+300000).toISOString(),resendAt:new Date(Date.now()+60000).toISOString()});
  }
  if(action==='otpVerify'){
   must(/^\d{6}$/.test(args.code||''),'6자리 인증번호를 입력하세요.');
   const q=check(await db.rpc('att_check_challenge',{p_id:args.challengeId,p_hash:await otpHash(args.challengeId,args.code)}));must(q.ok,q.message);return reply({ok:true});
  }
  if(action==='register'){
   must(args.consent===true,'개인정보 처리 안내에 동의하세요.');
   must(typeof args.password==='string'&&args.password.length>=12&&args.password.length<=128&&/[A-Za-z]/.test(args.password)&&/\d/.test(args.password),'비밀번호는 영문·숫자 12~128자입니다.');
   const preview=check(await db.from('att_challenges').select('kind').eq('id',args.challengeId).single());
   let enrollment:any=null;
   if(preview.kind==='student'){
    validateEnrollment(args.enrollment||{},settings.rcOptions);
    enrollment={studentNumber:String(args.enrollment.studentNumber),department:args.enrollment.department.trim(),majorDepartment:args.enrollment.department.trim(),enrolledSemesters:Number(args.enrollment.enrolledSemesters),rc:args.enrollment.rc};
    must(!check(await db.from('att_profiles').select('id').eq('student_number',enrollment.studentNumber).maybeSingle()),'이미 등록된 학번입니다.');
   }
   const c=check(await db.rpc('att_consume_challenge',{p_id:args.challengeId,p_kind:'register',p_actor:null}));
   if(c.kind==='professor'){
    const p=check(await db.from('att_directory').select('*').eq('id',c.professor_id).single());
    must(p.email.toLowerCase()===c.email&&(!p.test||test()),'교수 명단이 변경되었습니다. 다시 인증하세요.');
   }else must(c.email.endsWith('@handong.ac.kr')&&enrollment,'학교 이메일과 학생 가입 정보를 확인하세요.');
   const q=await db.auth.admin.createUser({email:c.email,password:args.password,email_confirm:true,app_metadata:{attendance_verified:true,attendance_kind:c.kind,directory_id:c.professor_id,attendance_enrollment:enrollment},user_metadata:{consented_at:new Date().toISOString()}});
   if(q.error)throw Error('가입하지 못했습니다. 중복 학번·이메일을 확인하고 다시 인증하세요.');return reply({ok:true});
  }
  if(action==='emailChange'){
   must(me.roles.includes('student'),'학생 계정만 변경할 수 있습니다.');
   const c=check(await db.rpc('att_consume_challenge',{p_id:args.challengeId,p_kind:'emailChange',p_actor:me.id}));
   must(c.email.endsWith('@handong.ac.kr'),'학교 이메일만 허용합니다.');
   const q=await db.auth.admin.updateUserById(me.id,{email:c.email,email_confirm:true});if(q.error)throw q.error;await audit('학교 이메일 재인증 변경');return reply({ok:true});
  }
  if(action==='state'){
   const empty={me,settings,students:[],professors:[],courses:[],requests:[],mails:[],logs:[],archives:{},rc:[],majors:[],registrations:[],profileChanges:[]};
   if(me.accountStatus!=='활성')return reply(empty);
   const ps=await people(),all=check(await db.from('att_requests').select('*').order('updated_at',{ascending:false}));
   const requests=all.map((v:any)=>v.document).filter((r:any)=>me.roles.some((role:string)=>visible(r,role,me.id))).map((r:any)=>{
    if(admin||r.studentId===me.id||me.roles.includes('team')&&r.teamReview.professorId===me.id)return r;
    return {...r,reviews:r.reviews.filter((v:any)=>v.professorId===me.id),history:[],studentSignature:undefined,teamReview:{...r.teamReview,signature:undefined}};
   });
   const professors=ps.filter((p:any)=>p.roles.some((r:string)=>['team','professor'].includes(r))&&(test()||p.data.rc!=='로뎀 RC')).map(profile).map((p:any)=>({...p,email:admin||p.id===me.id?p.email:''}));
   if(admin)for(const p of await directory())if(!ps.some((v:any)=>v.directory_id===p.id))professors.push({...p.metadata,id:p.id,name:p.name,email:p.email,rc:p.rc,roles:p.roles,test:p.test,accountStatus:'미가입'});
   return reply({...empty,students:admin?ps.filter((p:any)=>p.roles.includes('student')).map(profile):[],professors,requests,
    courses:check(await db.from('att_courses').select('*')).filter((c:any)=>admin||c.professor_id===me.id||c.data.isActive!==false&&['공식 데이터 등록 완료','등록 승인 완료','교수님 직접 등록'].includes(c.data.registrationStatus)).map((c:any)=>c.data),
    majors:await majors(),rc:admin?check(await db.from('att_rc').select('data')).map((v:any)=>v.data):[],archives:{[me.id]:raw.archives},
    registrations:check(await db.from('att_registrations').select('*')).filter((v:any)=>admin||v.professor_id===me.id).map((v:any)=>({id:v.id,professorId:v.professor_id,courseId:v.course_id,name:v.data.name,type:v.type,data:v.data,status:v.status,rejectionReason:v.rejection_reason,at:v.at})),
    mails:check(await db.from('att_outbox').select('*').order('at',{ascending:false}).limit(1000)).filter((m:any)=>admin||m.target===me.id).map((m:any)=>({id:m.id,target:m.target,requestId:m.request_id,revision:m.revision,kind:m.kind,status:m.status,at:m.at})),
    logs:check(await db.from('att_events').select('*').order('at',{ascending:false}).limit(2000)).filter((l:any)=>admin||l.actor_id===me.id||requests.some((r:any)=>r.id===l.request_id)).map((l:any)=>({id:l.id,at:l.at,actor:ps.find((p:any)=>p.id===l.actor_id)?.name||'시스템',requestId:l.request_id,action:l.action,description:l.description})),
    profileChanges:admin?check(await db.from('att_profile_changes').select('*')).map((v:any)=>({id:v.id,userId:v.user_id,name:ps.find((p:any)=>p.id===v.user_id)?.name,studentNumber:v.student_number,status:v.status})):[]
   });
  }
  if(action==='profile'){
   must(me.roles.includes('student'),'학생 계정만 수정할 수 있습니다.');
   const ms=await majors(),professors=(await people()).map(profile);
   validateProfile(args,{settings,majors:ms,professors});
   if(me.profileCompleted)must(args.studentNumber===me.studentNumber,'학번 변경은 관리자 확인이 필요합니다.');
   const data=safeProfile(args,ms);
   check(await db.from('att_profiles').update({name:data.name,student_number:data.studentNumber,data:{...raw.data,...data,profileCompleted:true,profileCompletedAt:raw.data.profileCompletedAt||new Date().toISOString(),updatedAt:new Date().toISOString()}}).eq('id',me.id));
   await audit('학생 기본 정보·팀교수 수정');return reply({ok:true});
  }
  if(action==='studentNumberRequest'){
   must(me.roles.includes('student')&&/^\d{6,12}$/.test(args.studentNumber),'변경 학번을 확인하세요.');
   check(await db.from('att_profile_changes').insert({user_id:me.id,student_number:args.studentNumber}));return reply({ok:true});
  }
  if(action==='profileDecision'){
   must(admin,'관리자 권한이 필요합니다.');
   const c=check(await db.from('att_profile_changes').select('*').eq('id',args.id).eq('status','검증 대기').single());
   if(args.approve){const p=check(await db.from('att_profiles').select('data').eq('id',c.user_id).single());check(await db.from('att_profiles').update({student_number:c.student_number,data:{...p.data,studentNumber:c.student_number,updatedAt:new Date().toISOString()}}).eq('id',c.user_id));}
   check(await db.from('att_profile_changes').update({status:args.approve?'승인 완료':'반려'}).eq('id',c.id));await audit('학번 변경 검증');return reply({ok:true});
  }
  if(action==='accountDecision'){
   must(admin,'관리자 권한이 필요합니다.');const p=check(await db.from('att_profiles').select('*').eq('id',args.id).single());
   must(p.directory_id&&p.email_verified&&p.roles.some((r:string)=>['team','professor'].includes(r)),'공식 교수 명단과 이메일 인증을 확인하세요.');
   check(await db.from('att_profiles').update({account_status:args.approve?'활성':'반려'}).eq('id',p.id));await audit('교수 계정 검증');return reply({ok:true});
  }
  if(action==='courseDelete'||action==='courseDisable')return reply(check(await db.rpc('att_course_delete',{p_actor:me.id,p_id:args.id})));
  if(action==='courseSave'||action==='claimCourse'){
   must(admin||me.roles.includes('professor'),'교수 권한이 필요합니다.');
   const old=check(await db.from('att_courses').select('*').eq('id',args.id).maybeSingle());
   if(action==='claimCourse'){must(old,'개설 강의가 없습니다.');if(old.professor_id===me.id)return reply({ok:true});}
   else{must(!old||admin||old.professor_id===me.id,'본인 강의만 수정할 수 있습니다.');validateCourse(args);}
   const data:any=action==='claimCourse'?{...old.data}:Object.fromEntries(['id','year','semester','category','department','categoryName','major','code','name','englishName','credits','section','room','times','englishLecture','note'].map(k=>[k,args[k]??'']));
   data.professorId=admin?args.professorId:me.id;data.id=args.id;
   const owner=check(await db.from('att_profiles').select('*').eq('id',data.professorId).single());must(owner.roles.includes('professor')&&owner.account_status==='활성','활성 담당 교수를 선택하세요.');
   must(!check(await db.from('att_courses').select('*')).some((c:any)=>c.id!==data.id&&courseKey(c.data)===courseKey(data)),'동일 학년도·학기·코드·분반이 있습니다.');
   if(test()&&me.rc==='로뎀 RC')check(await db.from('att_courses').upsert({id:data.id,professor_id:me.id,data:{...data,isActive:true,isTest:true,registrationStatus:'교수님 직접 등록'}}));
   else check(await db.from('att_registrations').insert({professor_id:data.professorId,course_id:data.id,type:action==='claimCourse'?'담당 강의 추가':old?'강의 정보 수정':'신규 강의 등록',data}));
   await audit('강의 생성·수정 요청');return reply({ok:true});
  }
  if(action==='registrationDecision'){
   must(admin,'관리자 권한이 필요합니다.');check(await db.rpc('att_course_decision',{p_actor:me.id,p_id:args.id,p_approve:Boolean(args.approve),p_reason:String(args.reason||'')}));return reply({ok:true});
  }
  if(['submit','team','course','withdraw'].includes(action)){
   const old=args.id?check(await db.from('att_requests').select('*').eq('id',args.id).maybeSingle()):null;
   const get=async(key:string)=>check(await db.storage.from('evidence').download(key));
   const put=async(key:string,bytes:Uint8Array)=>{check(await db.storage.from('evidence').upload(key,bytes,{contentType:'application/pdf',upsert:false}));generated.push(key);};
   async function verifyFile(m:any,kind:string){
    must(m&&typeof m.key==='string'&&m.key.startsWith(`${me.id}/${kind}/`),'본인이 업로드한 파일만 제출할 수 있습니다.');
    const b=await get(m.key);must(b.size>0&&b.size<=10485760,'파일 크기를 확인하세요.');
    const a=new Uint8Array(await b.slice(0,8).arrayBuffer()),pdf=a[0]===37&&a[1]===80&&a[2]===68&&a[3]===70,png=a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71,jpg=a[0]===255&&a[1]===216&&a[2]===255;
    must(kind==='manual'?pdf:pdf||png||jpg,'파일 형식을 확인하세요.');
    return {key:m.key,name:String(m.name||'첨부파일').slice(0,240),mime:pdf?'application/pdf':png?'image/png':'image/jpeg',size:b.size,kind,hash:await digest(await b.arrayBuffer())};
   }
   let payload:any;
   if(action==='submit'){
    must(me.roles.includes('student')&&me.profileCompleted&&me.enrolledSemesters&&me.department,'학생 기본 정보를 완료하세요.');
    if(args.id)must(old&&old.student_id===me.id&&old.revision===args.revision&&editable(old.document)&&old.team_id===args.teamId,'현재 수정할 수 없는 신청입니다.');
    const source={settings,professors:(await people()).map(profile),courses:check(await db.from('att_courses').select('data')).map((v:any)=>v.data)};
    validateRequest(args,me,source);payload=buildRequest(args,me,source,old?.document);
    payload.manual=await verifyFile(args.manual,'manual');payload.evidence=[];for(const f of args.evidence)payload.evidence.push(await verifyFile(f,'evidence'));
    const p=await prepareDocument(payload,await (await get(payload.manual.key)).arrayBuffer(),runtime);
    const key=`${me.id}/original/${payload.id}-v${payload.revision}-${crypto.randomUUID()}.pdf`;await put(key,p.bytes);
    payload.signatureTarget=p.target;payload.artifacts.original={key,name:`${payload.id}_v${payload.revision}_original.pdf`,hash:p.hash,mime:'application/pdf'};
   }else{
    must(old&&old.revision===args.revision,'신청 상태가 변경되었습니다.');
    payload={id:args.id,revision:args.revision,courseId:args.courseId,decision:args.decision,feedback:String(args.feedback||'').trim()};must(payload.feedback.length<=2000,'의견은 2,000자 이하입니다.');
    if(action==='team'&&args.decision==='승인 완료'){
     must(me.roles.includes('team')&&old.team_id===me.id&&old.document.teamReview.status==='검토 중','담당 팀교수 검토 대상이 아닙니다.');
     must(typeof args.signature==='string'&&args.signature.length<1000000&&/^data:image\/png;base64,/.test(args.signature),'팀교수 직접 서명이 필요합니다.');
     const f=old.document.artifacts.original,b=await (await get(f.key)).arrayBuffer();must(await digest(b)===f.hash,'원본 PDF 무결성 검사 실패');
     const p=await signDocument(b,old.document.signatureTarget,args.signature,me.name,new Date().toISOString(),runtime);
     const key=`${me.id}/team-signed/${old.id}-v${old.revision}-${crypto.randomUUID()}.pdf`;await put(key,p.bytes);
     payload.signature=args.signature;payload.signed={key,name:`${old.id}_v${old.revision}_team_signed.pdf`,hash:p.hash,mime:'application/pdf'};
    }
   }
   return reply(check(await db.rpc('att_commit_v3',{p_actor:me.id,p_action:action,p_args:payload})));
  }
  if(action==='archive'||action==='restore'){
   let archives:any[]=[];
   if(action==='archive'){
    must(Array.isArray(args.ids)&&args.ids.length<=1000,'선택 개수를 확인하세요.');
    const rows=check(await db.from('att_requests').select('document').in('id',args.ids));must(rows.length===args.ids.length,'신청서를 확인하세요.');
    for(const q of rows)must(me.roles.some((role:string)=>visible(q.document,role,me.id))&&['최종 확인 완료','반려','신청 취소'].includes(state(q.document)),'완료·반려·취소 내역만 숨길 수 있습니다.');
    archives=[...new Set([...raw.archives,...args.ids])];
   }check(await db.from('att_profiles').update({archives}).eq('id',me.id));return reply({ok:true});
  }
  if(action==='dispatch'){must(admin||cron,'발송 권한이 필요합니다.');return reply(await dispatch(db));}
  must(admin,'관리자 권한이 필요합니다.');
  if(action==='assign'){
   const s=check(await db.from('att_profiles').select('*').eq('id',args.studentId).single());
   if(args.teamId){const p=check(await db.from('att_profiles').select('*').eq('id',args.teamId).single());must(p.roles.includes('team')&&p.account_status==='활성'&&p.data.rc===s.data.rc,'동일 RC의 활성 팀교수를 선택하세요.');}
   check(await db.from('att_profiles').update({data:{...s.data,teamId:args.teamId}}).eq('id',s.id));return reply({ok:true});
  }
  if(action==='settings'){
   must(Array.isArray(args.reasons)&&args.reasons.length===10&&new Set(args.reasons.map((r:any)=>r.code)).size===10&&args.reasons.every((r:any)=>/^\d$/.test(r.code)&&r.description?.trim()),'제0~9호 사유를 확인하세요.');
   check(await db.from('att_settings').upsert({id:true,data:{...settings,reasons:args.reasons,allowAutoPdf:false}}));await audit('사유 규정 수정');return reply({ok:true});
  }
  if(action==='import'){
   must(Array.isArray(args.rows)&&args.rows.length>0&&args.rows.length<=5000,'등록 행 수를 확인하세요.');
   if(args.kind==='professors'){
    const rows=args.rows.map((r:any)=>{
     must(r.id&&r.name&&r.rc&&r.department&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)&&r.roles?.length&&r.roles.every((v:string)=>['team','professor'].includes(v)),'교수 필수 정보·권한을 확인하세요.');
     return {id:r.id,name:r.name,email:r.email.toLowerCase(),rc:r.rc,roles:r.roles,test:Boolean(r.test),metadata:{department:r.department,extension:r.extension,office:r.office,headMaster:r.headMaster,imageSource:r.imageSource,officialSource:r.officialSource,verifiedAt:r.verifiedAt}};
    });check(await db.from('att_directory').upsert(rows));
   }else if(args.kind==='majors'){
    must(args.rows.every((r:any)=>r.id&&r.department&&r.name&&/^https:\/\//.test(r.sourceUrl)&&r.verifiedAt),'학부·전공·공식 출처·확인 날짜가 필요합니다.');
    check(await db.from('att_majors').upsert(args.rows.map((r:any)=>({id:r.id,data:r}))));
   }else if(args.kind==='rc')check(await db.from('att_rc').upsert(args.rows.map((r:any)=>({id:r.id,data:r}))));
   else if(args.kind==='courses'){
    const ps=await people();must(args.rows.every((r:any)=>r.id&&r.code&&r.name&&r.section&&r.year&&r.semester&&ps.some((p:any)=>p.id===r.professorId&&p.roles.includes('professor'))),'강의 필수 정보와 교수 UUID를 확인하세요.');
    check(await db.from('att_courses').upsert(args.rows.map((r:any)=>({id:r.id,professor_id:r.professorId,data:r}))));
   }else throw Error('등록 종류를 확인하세요.');
   await audit(`${args.kind} ${args.rows.length}건 등록`);return reply({ok:true});
  }
  throw Error('지원하지 않는 작업입니다.');
 }catch(e){if(generated.length)await db.storage.from('evidence').remove(generated).catch(()=>{});return reply({error:e instanceof Error?e.message:'요청 처리 실패'},400);}
});
async function dispatch(db:any){
 const production=env('MAIL_MODE')==='production'&&env('SCHOOL_APPROVED')==='true';must(production||env('TEST_MAIL_TO'),'테스트 수신 주소가 필요합니다.');
 const jobs=check(await db.rpc('att_claim_mail'));let sent=0,failed=0;
 for(const j of jobs){
  try{
   if(j.request_id){const r=check(await db.from('att_requests').select('revision,document').eq('id',j.request_id).single());if(r.revision!==j.revision||r.document.withdrawn){check(await db.from('att_outbox').update({status:'이전 제출본 · 종료',locked_at:null}).eq('id',j.id));continue;}}
   const p=check(await db.from('att_profiles').select('*').eq('id',j.target).single());must(p.email_verified&&p.account_status==='활성','활성 수신 계정이 필요합니다.');
   const link=env('APP_ORIGIN')+(j.request_id?'/?request='+encodeURIComponent(j.request_id):'/');
   await sendMail(production?p.email:env('TEST_MAIL_TO'),(production?'':'[테스트] ')+'공인출석계 알림',`${j.kind}\n\n로그인 후 확인하세요.\n${link}\n\nPDF와 민감한 증빙자료는 이메일에 첨부하지 않습니다.`,`attendance-notification/${j.id}`);
   check(await db.from('att_outbox').update({status:production?'발송 완료':'테스트 주소 발송 완료',locked_at:null,last_error:null}).eq('id',j.id));sent++;
  }catch(e){await db.from('att_outbox').update({status:j.attempts>=5?'재시도 한도 초과':'재시도',locked_at:null,last_error:e instanceof Error?e.message:'발송 실패',available_at:new Date(Date.now()+60000*2**j.attempts).toISOString()}).eq('id',j.id);failed++;}
 }return {sent,failed};
}
