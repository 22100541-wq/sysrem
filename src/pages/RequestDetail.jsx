import React,{useState} from 'react';
import {Modal,Badge,ErrorText} from '../components/UI.jsx';
import FilePreview from '../components/FilePreview.jsx';
import TeamReview from '../components/TeamReview.jsx';
import {state,editable,fmt} from '../lib/domain.js';
import {generatedAttendanceName} from '../services/attendance-form.js';
const confirmed = ({status}) => ['확인 완료', '승인 완료'].includes(status);

const progressTone={
 done:{card:'border-emerald-200 bg-emerald-50 text-emerald-800',bar:'bg-emerald-600'},
 active:{card:'border-amber-200 bg-amber-50 text-amber-900',bar:'bg-amber-600'},
 attention:{card:'border-rose-200 bg-rose-50 text-rose-800',bar:'bg-rose-600'},
 waiting:{card:'border-slate-200 bg-slate-50 text-slate-700',bar:'bg-slate-500'},
};

function RequestProgress({request, status, rows, role, canEdit, canReviewTeam, canReviewCourse, onEdit}){
 const {teamReview} = request;
 const teamApproved = teamReview.status === '승인 완료';
 const count = rows.filter(confirmed).length;
 const complete = status === '최종 확인 완료';
 const stopped = ['반려', '신청 취소'].includes(status);
 const revisionRequested = status === '보완 요청';
 const scoped=role==='professor';
 const scopedComplete=scoped&&rows.length>0&&count===rows.length;
 const done=teamApproved ? count+1 : 0;
 const total=rows.length+1;
 const percent=Math.min(complete||scopedComplete?100:99,Math.floor(done/total*100));
 const teamStatus=teamApproved ? {label:'팀교수 서명 완료',tone:'done'}
  : request.withdrawn ? {label:'서명 절차 종료',tone:'waiting'}
  : teamReview.status==='반려' ? {label:'팀교수 반려',tone:'attention'}
  : teamReview.status==='보완 요청' ? {label:'팀교수 보완 요청',tone:'attention'}
  : {label:'팀교수 서명 대기',tone:'active'};
 const courseStatus=!teamApproved ? {label:stopped?'수업 전달 종료':'팀교수 서명 후 전달',tone:'waiting'}
  : request.withdrawn ? {label:'수업 확인 종료',tone:'waiting'}
  : status==='반려' ? {label:'수업 확인 반려',tone:'attention'}
  : revisionRequested ? {label:'수업 확인 보완 요청',tone:'attention'}
  : complete||scopedComplete ? {label:scoped?'담당 수업 확인 완료':'수업별 확인 완료',tone:'done'}
  : {label:count?'남은 수업 확인 대기':'강의 담당 교수 확인 대기',tone:'active'};
 const current=request.withdrawn ? {label:'신청 취소',tone:'waiting'}
  : revisionRequested ? {label:'학생 재제출 대기',tone:'attention'}
  : complete ? {label:'최종 확인 완료',tone:'done'}
  : teamApproved ? courseStatus : teamStatus;
 const steps=[
  {title:'신청 제출',label:'신청서 접수 완료',tone:'done'},
  {title:'팀교수 서명',...teamStatus},
  {title:'수업별 확인',...courseStatus},
 ];

 const feedback = revisionRequested ? [
  ...(teamReview.status === '보완 요청' ? [{label:'팀교수', text:teamReview.feedback}] : []),
  ...rows.filter(row => row.status === '보완 요청').map(row => ({
   label: [row.courseName, row.section && row.section + '분반'].filter(Boolean).join(' · '),
   text: row.feedback,
  })),
 ] : [];

 let next;
 switch(status){
  case '팀교수 검토 중':
   next = canReviewTeam ? '아래 팀교수 승인에서 PDF 서명·검토를 진행하세요.' : '담당 팀교수의 검토를 기다리고 있습니다.';
   break;
  case '수업별 확인 중':
   next = rows.some(canReviewCourse) ? '아래 신청 수업에서 담당 수업의 확인 결과를 등록하세요.' : '강의 담당 교수의 확인을 기다리고 있습니다.';
   break;
  case '보완 요청':
   next = canEdit ? '아래 보완 사유를 확인하고 수정한 신청서를 다시 제출하세요.' : '학생의 수정본 제출을 기다리고 있습니다.';
   if(canEdit && !feedback.length) next = '요청 내용을 반영해 수정한 신청서를 다시 제출하세요.';
   break;
  case '최종 확인 완료':
   next = '모든 신청 수업이 확인되어 처리가 완료됐습니다.';
   break;
  case '반려':
   next = '아래 검토 내역에서 반려 사유를 확인할 수 있습니다.';
   break;
  case '신청 취소':
   next = '신청이 취소되어 처리가 종료됐습니다.';
   break;
 }

 return <section className="mt-6 rounded border border-line p-4" aria-label="신청 진행 단계">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div>
    <h3 className="text-xs font-semibold text-muted">현재 상태</h3>
    <p className={'mt-1 inline-block rounded-full border px-3 py-1 text-sm font-bold '+progressTone[current.tone].card}>{current.label}</p>
   </div>
   <div className="text-right">
    <p className="text-xs text-muted">{scoped?'담당 확인 진행률':'확인 진행률'}</p>
    <p className="text-2xl font-bold tabular-nums">{percent}%</p>
   </div>
  </div>
  <div role="progressbar" aria-label={scoped?'담당 확인 진행률':'확인 진행률'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
   aria-valuetext={percent+'%, 확인 '+done+'건 / '+total+'건'} className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
   <div className={'h-full rounded-full '+progressTone[current.tone].bar} style={{width:percent+'%'}}/>
  </div>
  <p className="mt-2 text-xs text-muted">팀교수 서명 {teamApproved?'1':'0'}/1 · {scoped?'담당 수업':'수업 확인'} {count}/{rows.length}</p>
  <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
   {steps.map(({title,label,tone},index)=><li key={title}
    aria-current={index===(teamApproved?2:1)&&!complete&&!stopped&&!scopedComplete?'step':undefined}
    className={'rounded border px-3 py-2 text-sm '+progressTone[tone].card}>
    <span className="block text-xs">{title}</span>
    <span className="mt-1 block font-semibold">{label}</span>
   </li>)}
  </ol>
  <h4 className="mt-4 text-sm font-bold">{complete || stopped ? '처리 결과' : '다음 조치'}</h4>
  <p className="mt-1 text-sm leading-6">{next}</p>
  {!!feedback.length && <ul className="mt-2 space-y-2">
   {feedback.map(({label,text}, index) => <li key={index} className="rounded bg-white p-3 text-sm">
    <p className="font-semibold">{label} 보완 사유</p>
    <p className="mt-1 whitespace-pre-wrap break-words">{text || '등록된 보완 사유가 없습니다.'}</p>
   </li>)}
  </ul>}
  {revisionRequested && canEdit && <button type="button" className="btn primary mt-3" onClick={onEdit}>수정·새 버전 제출</button>}
 </section>;
}


export default function RequestDetail({store,request:r,scope,onClose,onEdit}){
 const [file,setFile]=useState(null),[team,setTeam]=useState(false),[review,setReview]=useState(null),[decision,setDecision]=useState('확인 완료'),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const role=scope||store.role,s=r.studentSnapshot||{name:r.studentName},rows=role==='professor'?r.reviews.filter(v=>v.professorId===store.me.id):r.reviews;
 const status=state(r),canEdit=role==='student'&&editable(r);
 const canReviewTeam=role==='team'&&store.me.roles.includes('team')&&r.teamReview.professorId===store.me.id&&r.teamReview.status==='검토 중'&&!r.withdrawn;
 const canReviewCourse=v=>role==='professor'&&store.me.roles.includes('professor')&&v.professorId===store.me.id&&v.status==='검토 중'&&r.teamReview.status==='승인 완료'&&!r.withdrawn;
 async function run(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 function files(title,items){return <section className="mt-6"><h3 className="mb-3 font-bold">{title}</h3>{items.length?items.map(f=><button type="button" key={f.key} onClick={()=>setFile(f)} className="mb-2 block w-full rounded border border-line p-4 text-left hover:bg-paper"><span className="break-all text-sm text-brand">{f.name}</span>{f.hash&&<span className="mt-2 block break-all text-[10px] text-muted">SHA-256: {f.hash}</span>}<span className="mt-2 block text-xs text-muted">미리보기 · 다운로드 · 인쇄</span></button>):<p className="rounded bg-paper p-4 text-xs text-muted">{title.includes('서명본')?'팀교수 승인 대기 중':'파일 미등록'}</p>}</section>;}
 if(team)return <TeamReview store={store} request={r} onClose={()=>setTeam(false)}/>;
 return <Modal title="공인출석계 상세" wide busy={busy} onClose={onClose}><div className="flex flex-wrap justify-between gap-3"><p className="break-all text-xs text-muted">{r.id} · {r.revision}차 · {fmt(r.submitted)}</p></div><h3 className="mt-5 text-xl font-bold leading-8">{r.note||r.reason}</h3><RequestProgress request={r} status={status} rows={rows} role={role} canEdit={canEdit} canReviewTeam={canReviewTeam} canReviewCourse={canReviewCourse} onEdit={onEdit}/><section className="mt-6"><h3 className="mb-3 font-bold">신청 당시 학생 정보</h3><dl className="grid grid-cols-2 gap-4 rounded border border-line bg-paper p-4 sm:grid-cols-4">{[['이름',s.name],['학번',s.studentNumber],['학부',s.department||s.majorDepartment],['등록 학기',s.enrolledSemesters?s.enrolledSemesters+'학기째':'이전 내역 · 미등록'],['RC',s.rc],['이메일',s.email||'시연 · 미인증'],['1전공',s.major1],['2전공',s.major2]].map(([k,v])=><div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 break-words text-sm">{v||'미등록'}</dd></div>)}</dl></section><section className="mt-6"><h3 className="mb-3 font-bold">신청 사유·기간</h3><p className="text-sm leading-7">제{r.reasonCode}호 · {r.reasonDescription}<br/>{fmt(r.start)} ~ {fmt(r.end)}<br/>{r.year}학년도 {r.semester}</p><p className="mt-3 whitespace-pre-wrap break-words rounded bg-paper p-4 text-sm leading-7">{r.note}</p></section>
 {files('공인출석계 원본 PDF',r.artifacts?.original?[r.artifacts.original]:[])}{files('팀교수 서명본 PDF',r.artifacts?.signed?[r.artifacts.signed]:[])}{r.manual&&files(r.manual.name===generatedAttendanceName?'자동 작성한 공인출석계':'학생이 직접 첨부한 원문',[r.manual])}{files('증빙자료 · 별도 파일',r.evidence||[])}
 <section className="mt-6 rounded border border-line p-4"><div className="flex justify-between gap-3"><h3 className="font-bold">팀교수 승인</h3><Badge value={r.teamReview.status}/></div><p className="mt-3 text-sm">{r.teamReview.signerName||r.teamName||store.db.professors.find(p=>p.id===r.teamReview.professorId)?.name} · {r.teamReview.rc||r.rc}</p><p className="mt-2 text-xs text-muted">승인 시각: {r.teamReview.approvedAt?new Date(r.teamReview.approvedAt).toLocaleString('ko-KR'):'대기 중'}</p>{r.teamReview.feedback&&<p className="mt-3 whitespace-pre-wrap break-words bg-paper p-3 text-sm">{r.teamReview.feedback}</p>}{canReviewTeam&&<button type="button" className="btn primary mt-4" onClick={()=>setTeam(true)}>PDF 서명·검토</button>}</section>
 <section className="mt-6"><div className="mb-3 flex justify-between"><h3 className="font-bold">신청 수업 {rows.length}개</h3><span className="text-xs text-muted">{rows.filter(confirmed).length}/{rows.length} 확인</span></div>{rows.map(v=><article key={v.courseId} className="mb-3 rounded border border-line p-4"><div className="flex flex-wrap justify-between gap-3"><h4 className={'font-semibold '+(confirmed(v)?'text-muted line-through':'')}>{v.courseName} · {v.section}분반</h4><Badge value={v.status}/></div><p className="mt-3 text-xs leading-6 text-muted">{v.code} · {r.year} {r.semester}<br/>담당 교수: {store.db.professors.find(p=>p.id===v.professorId)?.name||'등록된 교수'}<br/>결석 날짜: {(v.dates||[]).map(fmt).join(', ')}</p>{v.feedback&&<p className="mt-3 whitespace-pre-wrap break-words bg-paper p-3 text-sm">{v.feedback}</p>}{canReviewCourse(v)&&<button type="button" className="btn primary mt-3" onClick={()=>{setReview(v);setDecision('확인 완료');setFeedback('');}}>이 수업 확인</button>}</article>)}</section>
 {review&&<section className="mt-4 space-y-3 rounded border border-brand p-4"><h3 className="font-bold">{review.courseName} 검토</h3><select aria-label="수업 검토 결과" className="field" value={decision} onChange={e=>setDecision(e.target.value)}><option>확인 완료</option><option>보완 요청</option><option>반려</option></select><textarea aria-label="수업 검토 의견" rows="3" maxLength="2000" className="field" value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="보완·반려 시 사유를 입력하세요."/><div className="flex justify-end gap-2"><button type="button" disabled={busy} className="btn secondary" onClick={()=>setReview(null)}>취소</button><button type="button" disabled={busy} className="btn primary" onClick={()=>run(async()=>{await store.act('course',{id:r.id,revision:r.revision,courseId:review.courseId,decision,feedback});setReview(null);})}>수업 결과 저장</button></div></section>}
 {!!r.history?.length&&<section className="mt-6"><h3 className="mb-3 font-bold">이전 제출본 · 기존 서명·기록 보존</h3>{r.history.map((h,i)=><details key={i} className="mb-3 rounded border border-line p-4"><summary className="cursor-pointer text-sm">{h.revision}차 · {h.note?.slice(0,60)}</summary><p className="mt-3 whitespace-pre-wrap break-words text-sm">{h.note}</p><div className="mt-3 flex flex-wrap gap-2">{[h.artifacts?.original,h.artifacts?.signed,...(h.evidence||[])].filter(Boolean).map(f=><button type="button" className="btn secondary" key={f.key} onClick={()=>setFile(f)}>{f.name}</button>)}</div></details>)}</section>}
 <section className="mt-6"><h3 className="mb-3 font-bold">처리 이력</h3><ol className="space-y-3 border-l border-line pl-4">{store.db.logs.filter(l=>l.requestId===r.id).slice(0,20).map(l=><li key={l.id} className="text-xs leading-6">{l.actor} · {l.description||l.action}<span className="block text-muted">{new Date(l.at).toLocaleString('ko-KR')}</span></li>)}</ol></section><ErrorText value={error}/><div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-5"><div className="flex flex-wrap gap-2">{canEdit&&status!=='보완 요청'&&<button type="button" className="btn primary" onClick={onEdit}>수정·새 버전 제출</button>}{role==='student'&&!['최종 확인 완료','반려','신청 취소'].includes(status)&&<button type="button" disabled={busy} className="btn secondary" onClick={()=>{if(confirm('신청을 취소할까요? 기록은 보존됩니다.'))run(()=>store.act('withdraw',{id:r.id,revision:r.revision}));}}>신청 취소</button>}</div><button type="button" disabled={busy} className="btn secondary" onClick={onClose}>닫기</button></div>{file&&<FilePreview store={store} file={file} onClose={()=>setFile(null)}/>}</Modal>;
}
