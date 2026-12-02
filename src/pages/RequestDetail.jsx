import React, { useState } from "react";
import { Modal, Badge, ErrorText } from "../components/UI.jsx";
import FilePreview from "../components/FilePreview.jsx";
import TeamReview from "../components/TeamReview.jsx";
import { state, editable, date } from "../lib/domain.js";
export default function RequestDetail({
  store,
  request: r,
  onClose,
  onEdit,
  view,
}) {
  const [file, setFile] = useState(null),
    [team, setTeam] = useState(false),
    [review, setReview] = useState(null),
    [decision, setDecision] = useState("확인 완료"),
    [feedback, setFeedback] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const role =
      view === "team" ? "team" : view === "class" ? "professor" : store.role,
    p = r.studentSnapshot || { name: r.studentName };
  const rows =
    role === "professor"
      ? r.reviews.filter((v) => v.professorId === store.me.id)
      : r.reviews;
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function files(title, items) {
    return (
      <section className="mt-6">
        <h3 className="mb-3 font-bold">{title}</h3>
        {items.length ? (
          <div className="space-y-3">
            {items.map((f) => (
              <button
                key={f.key}
                onClick={() => setFile(f)}
                className="block w-full rounded border border-line p-4 text-left hover:bg-paper"
              >
                <span className="break-all text-sm font-medium text-brand">
                  {f.name}
                </span>
                {f.hash && (
                  <span className="mt-2 block break-all text-[10px] text-muted">
                    SHA-256: {f.hash}
                  </span>
                )}
                <span className="mt-2 block text-xs text-muted">
                  미리보기 · 다운로드 · 인쇄
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded bg-paper p-4 text-sm text-muted">
            {title.includes("서명본")
              ? "팀교수 승인 대기 중"
              : "등록된 실제 파일이 없습니다."}
          </p>
        )}
      </section>
    );
  }
  if (team)
    return (
      <TeamReview store={store} request={r} onClose={() => setTeam(false)} />
    );
  return (
    <Modal title="공인출석계 상세" onClose={onClose} busy={busy} wide>
      <div className="flex flex-wrap justify-between gap-3">
        <p className="break-all text-xs text-muted">
          {r.id} · {r.revision}차 · {date(r.submitted)}
        </p>
        <Badge value={state(r)} />
      </div>
      <h3 className="mt-5 text-xl font-bold leading-relaxed">
        {r.note || r.reason}
      </h3>
      <section className="mt-6">
        <h3 className="mb-3 font-bold">신청 당시 학생 정보</h3>
        <dl className="grid grid-cols-2 gap-4 rounded border border-line bg-paper p-4 sm:grid-cols-4">
          {[
            ["이름", p.name],
            ["학번", p.studentNumber],
            ["학부", p.majorDepartment || p.department],
            ["학년", p.year],
            ["1전공", p.major1],
            ["2전공", p.major2],
            ["RC", p.rc],
            ["이메일", p.email || "시연 · 미인증"],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-1 break-words text-sm">{v || "미등록"}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="mt-6">
        <h3 className="mb-3 font-bold">공인출석 정보</h3>
        <p className="text-sm leading-7">
          제{r.reasonCode}호 · {r.reasonDescription}
          <br />
          {date(r.start)} ~ {date(r.end)}
          <br />
          {r.year}학년도 {r.semester}
        </p>
        <p className="mt-3 whitespace-pre-wrap break-words rounded bg-paper p-4 text-sm leading-relaxed">
          {r.note}
        </p>
      </section>
      {files(
        "공인출석계 원본 PDF",
        r.artifacts?.original ? [r.artifacts.original] : [],
      )}
      {files(
        "팀교수 서명본 PDF",
        r.artifacts?.signed ? [r.artifacts.signed] : [],
      )}
      {r.manual && files("학생이 직접 첨부한 원문", [r.manual])}
      {files("증빙자료 · 별도 파일", r.evidence || [])}
      <section className="mt-6 rounded border border-line p-4">
        <div className="flex flex-wrap justify-between gap-3">
          <h3 className="font-bold">팀교수 승인</h3>
          <Badge value={r.teamReview.status} />
        </div>
        <p className="mt-3 text-sm">
          {r.teamReview.signerName ||
            r.teamName ||
            store.db.professors.find((p) => p.id === r.teamReview.professorId)
              ?.name}{" "}
          · {r.teamReview.rc || r.rc}
        </p>
        <p className="mt-2 text-xs text-muted">
          승인 시각:{" "}
          {r.teamReview.approvedAt
            ? new Date(r.teamReview.approvedAt).toLocaleString("ko-KR")
            : "대기 중"}
        </p>
        {r.teamReview.feedback && (
          <p className="mt-3 whitespace-pre-wrap break-words bg-paper p-3 text-sm">
            {r.teamReview.feedback}
          </p>
        )}
        {role === "team" &&
          r.teamReview.professorId === store.me.id &&
          r.teamReview.status === "검토 중" &&
          !r.withdrawn && (
            <button className="btn primary mt-4" onClick={() => setTeam(true)}>
              PDF 열고 서명·검토
            </button>
          )}
      </section>
      <section className="mt-6">
        <div className="mb-3 flex justify-between gap-3">
          <h3 className="font-bold">신청 수업 {rows.length}개</h3>
          <p className="text-xs text-muted">
            {
              rows.filter((v) => ["확인 완료", "승인 완료"].includes(v.status))
                .length
            }
            /{rows.length} 확인
          </p>
        </div>
        <progress
          aria-label="수업 확인 진행률"
          max={rows.length || 1}
          value={
            rows.filter((v) => ["확인 완료", "승인 완료"].includes(v.status))
              .length
          }
          className="mb-4 h-2 w-full"
        />
        <div className="space-y-3">
          {rows.map((v) => (
            <div key={v.courseId} className="rounded border border-line p-4">
              <div className="flex flex-wrap justify-between gap-3">
                <h4
                  className={
                    "font-semibold " +
                    (["확인 완료", "승인 완료"].includes(v.status)
                      ? "text-muted line-through"
                      : "")
                  }
                >
                  {v.courseName} · {v.section}분반
                </h4>
                <Badge value={v.status} />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                {v.code} · {r.year}학년도 {r.semester}
                <br />
                담당 교수:{" "}
                {store.db.professors.find((p) => p.id === v.professorId)
                  ?.name || "등록된 교수"}
                <br />
                결석 날짜: {(v.dates || []).map(date).join(", ")}
              </p>
              {v.feedback && (
                <p className="mt-3 whitespace-pre-wrap break-words bg-paper p-3 text-sm">
                  {v.feedback}
                </p>
              )}
              {role === "professor" &&
                v.professorId === store.me.id &&
                r.teamReview.status === "승인 완료" &&
                v.status === "검토 중" &&
                !r.withdrawn && (
                  <button
                    className="btn primary mt-3"
                    onClick={() => {
                      setReview(v);
                      setDecision("확인 완료");
                      setFeedback("");
                    }}
                  >
                    이 수업 최종 확인
                  </button>
                )}
            </div>
          ))}
        </div>
      </section>
      {review && (
        <section className="mt-5 space-y-3 rounded border border-brand p-4">
          <h3 className="font-bold">{review.courseName} 검토</h3>
          <select
            aria-label="수업 검토 결과"
            className="field"
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
          >
            <option>확인 완료</option>
            <option>보완 요청</option>
            <option>반려</option>
          </select>
          <textarea
            aria-label="수업 검토 의견"
            className="field"
            rows="3"
            maxLength="2000"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="보완·반려 시 사유를 입력하세요."
          />
          <div className="flex justify-end gap-2">
            <button
              disabled={busy}
              className="btn secondary"
              onClick={() => setReview(null)}
            >
              취소
            </button>
            <button
              disabled={busy}
              className="btn primary"
              onClick={() =>
                run(async () => {
                  await store.act("course", {
                    id: r.id,
                    revision: r.revision,
                    courseId: review.courseId,
                    decision,
                    feedback,
                  });
                  setReview(null);
                })
              }
            >
              이 수업 결과 저장
            </button>
          </div>
        </section>
      )}
      {!!r.history?.length && (
        <section className="mt-6">
          <h3 className="mb-3 font-bold">이전 제출본</h3>
          {r.history.map((h, i) => (
            <details key={i} className="mb-3 rounded border border-line p-4">
              <summary className="cursor-pointer text-sm">
                {h.revision}차 · {h.note?.slice(0, 60) || "이전 제출본"}
              </summary>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                {h.note}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  h.artifacts?.original,
                  h.artifacts?.signed,
                  ...(h.evidence || []),
                ]
                  .filter(Boolean)
                  .map((f) => (
                    <button
                      key={f.key}
                      className="btn secondary"
                      onClick={() => setFile(f)}
                    >
                      {f.name}
                    </button>
                  ))}
              </div>
            </details>
          ))}
        </section>
      )}
      <section className="mt-6">
        <h3 className="mb-3 font-bold">처리 이력</h3>
        <ol className="space-y-3 border-l border-line pl-4">
          {store.db.logs
            .filter((l) => l.requestId === r.id)
            .slice(0, 15)
            .map((l) => (
              <li key={l.id} className="text-xs">
                <p>
                  {l.actor} · {l.description || l.action}
                </p>
                <p className="mt-1 text-muted">
                  {new Date(l.at).toLocaleString("ko-KR")}
                </p>
              </li>
            ))}
        </ol>
      </section>
      <ErrorText value={error} />
      <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <div className="flex flex-wrap gap-2">
          {role === "student" && editable(r) && (
            <button className="btn primary" onClick={onEdit}>
              새 버전으로 수정·재제출
            </button>
          )}
          {role === "student" &&
            !["최종 확인 완료", "반려", "신청 취소"].includes(state(r)) && (
              <button
                disabled={busy}
                className="btn secondary"
                onClick={() => {
                  if (confirm("신청을 취소할까요? 처리 이력은 보존됩니다."))
                    run(() =>
                      store.act("withdraw", { id: r.id, revision: r.revision }),
                    );
                }}
              >
                신청 취소
              </button>
            )}
        </div>
        <button disabled={busy} className="btn secondary" onClick={onClose}>
          닫기
        </button>
      </div>
      {file && (
        <FilePreview store={store} file={file} onClose={() => setFile(null)} />
      )}
    </Modal>
  );
}
