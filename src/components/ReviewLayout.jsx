import React from 'react';
import {Check} from 'lucide-react';

// 교수용 신청 상세·서명 화면이 함께 쓰는 틀: 위 제목 → 왼쪽 서류 / 오른쪽 확인할 내용·처리 → 아래 접힌 정보
export function ReviewHeader({chip,chipClass='bg-brand-light text-brand',subtitle}){
 return <div className="mb-5">
  {chip&&<span className={'inline-block rounded-lg px-2.5 py-1 text-[13px] font-bold '+chipClass}>{chip}</span>}
  {subtitle&&<p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
 </div>;
}
export function ReviewGrid({document,children}){
 return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
  <div className="order-2 min-w-0 lg:order-1">{document}</div>
  <div className="order-1 flex min-w-0 flex-col gap-4 lg:sticky lg:top-0 lg:order-2">{children}</div>
 </div>;
}
export function Card({title,hint,strong=false,children}){
 return <section className={'rounded-3xl bg-white p-5 sm:p-6 '+(strong?'shadow-[0_2px_12px_rgba(25,31,40,0.08)] ring-1 ring-line':'ring-1 ring-line')}>
  {title&&<h3 className="text-[17px] font-bold">{title}</h3>}
  {hint&&<p className="mt-1 text-sm text-muted">{hint}</p>}
  <div className={title||hint?'mt-4':''}>{children}</div>
 </section>;
}
export function Facts({items}){
 return <dl className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-3 gap-y-3.5 text-[15px]">
  {items.filter(Boolean).map(([label,value,sub,ok])=><React.Fragment key={label}>
   <dt className="text-muted">{label}</dt>
   <dd className="min-w-0 break-words">
    <span className="flex items-center gap-1.5">{ok&&<Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true"/>}{value||'미등록'}</span>
    {sub&&<span className="mt-0.5 block text-sm text-muted">{sub}</span>}
   </dd>
  </React.Fragment>)}
 </dl>;
}
export function Fold({title,meta,children}){
 return <details className="group rounded-2xl">
  <summary className="tap flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-[15px] [&::-webkit-details-marker]:hidden">
   <span className="flex-1">{title}</span>{meta&&<span className="text-sm text-muted">{meta}</span>}
   <span aria-hidden="true" className="text-[#B0B8C1] transition-transform group-open:rotate-90">›</span>
  </summary>
  <div className="px-4 pb-4 pt-1">{children}</div>
 </details>;
}
export function Folds({children}){return <section aria-label="추가 정보" className="mt-5 rounded-3xl bg-white p-1.5 ring-1 ring-line">{children}</section>;}
export function ActionRow({primary,onPrimary,disabled,busy,onFix,onReject}){
 return <>
  <button type="button" className="btn primary h-[54px] w-full rounded-2xl text-base" disabled={disabled||busy} onClick={onPrimary}>{busy?'처리 중…':primary}</button>
  <div className="mt-2 flex gap-2">
   <button type="button" disabled={busy} onClick={onFix} className="btn h-12 flex-1 bg-paper text-[15px] font-semibold text-[#333D4B] hover:bg-line">보완 요청</button>
   <button type="button" disabled={busy} onClick={onReject} className="btn h-12 flex-1 bg-paper text-[15px] font-semibold text-[#333D4B] hover:bg-line">반려</button>
  </div>
 </>;
}
export function ReasonForm({decision,value,onChange,busy,onCancel,onSubmit,inputRef}){
 return <form onSubmit={e=>{e.preventDefault();onSubmit();}}>
  <label htmlFor="review-reason" className="label">{decision} 사유</label>
  <textarea ref={inputRef} id="review-reason" rows={4} maxLength={2000} className="field" value={value} disabled={busy} onChange={e=>onChange(e.target.value)} placeholder="학생이 확인할 사유를 적어 주세요"/>
  <div className="mt-3 flex gap-2">
   <button type="button" className="btn secondary flex-1" disabled={busy} onClick={onCancel}>취소</button>
   <button type="submit" className="btn primary flex-1" disabled={busy||!value.trim()}>{busy?'보내는 중…':decision==='반려'?'반려하기':'보완 요청 보내기'}</button>
  </div>
 </form>;
}
