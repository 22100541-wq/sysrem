import { CheckCircle, Clock, Folder, Info } from "lucide-react";
import React from "react";
export { Modal } from "./Modal.jsx";

export function Note({ children }) {
  return (
    <div className="flex gap-2 rounded-md border border-line bg-brand-light p-4 text-xs leading-relaxed text-brand">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
export function Field({ id, label, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
    </div>
  );
}
export function Badge({ value }) {
  const done = [
      "확인 완료",
      "최종 확인 완료",
      "승인 완료",
      "등록 승인 완료",
      "활성",
    ].includes(value),
    Icon = done ? CheckCircle : Clock;
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] " +
        (done ? "bg-brand-light text-brand" : "bg-paper text-muted")
      }
    >
      <Icon className="h-3 w-3" />
      {value}
    </span>
  );
}
export function Empty({ children }) {
  return (
    <div className="p-10 text-center">
      <Folder className="mx-auto mb-3 h-7 w-7 text-muted" />
      <p className="font-semibold">표시할 자료가 없습니다</p>
      <p className="mt-3 text-xs leading-relaxed text-muted">{children}</p>
    </div>
  );
}
export function ErrorText({ value }) {
  return value ? (
    <p
      role="alert"
      className="my-4 rounded border border-red-200 bg-red-50 p-3 text-sm leading-relaxed text-red-700"
    >
      {value}
    </p>
  ) : null;
}
