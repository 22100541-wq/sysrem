import React from "react";

export default function ApplicantSection({ me }) {
  return (
    <section>
      <h3 className="mb-3 font-bold">1. 학생 기본 정보 · 자동 입력</h3>
      <dl className="grid grid-cols-2 gap-4 rounded border border-line bg-paper p-4 sm:grid-cols-4">
        {[
          ["이름", me.name],
          ["학번", me.studentNumber],
          ["학교 이메일", me.email || "시연 · 미인증"],
          ["소속 RC", me.rc],
          ["학년", me.year + "학년"],
          ["1전공", me.major1],
          ["2전공", me.major2],
          ["학부", me.majorDepartment],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-1 break-words text-sm">{v || "등록 필요"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
