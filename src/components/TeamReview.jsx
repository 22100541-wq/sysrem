import React, { useState, useEffect } from "react";
import { Modal, Field, Note, ErrorText } from "./UI.jsx";
import Signature from "./Signature.jsx";
import PdfViewer from "./PdfViewer.jsx";
import { digest, signDocument } from "../services/pdf.js";
export default function TeamReview({ store, request: r, onClose }) {
  const [original, setOriginal] = useState(null),
    [signed, setSigned] = useState(null),
    [signature, setSignature] = useState(""),
    [signing, setSigning] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [decision, setDecision] = useState("승인 완료"),
    [feedback, setFeedback] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const f = r.artifacts?.original;
        if (!f)
          throw Error(
            "이전 시연 내역에 원본 PDF가 없습니다. 새 제출본으로 확인하세요.",
          );
        const b = await store.getFile(f.key);
        if ((await digest(await b.arrayBuffer())) !== f.hash)
          throw Error("원본 PDF 무결성 검사에 실패했습니다.");
        if (active) setOriginal(b);
      } catch (e) {
        if (active) setError(e.message);
      }
    })();
    return () => {
      active = false;
    };
  }, [r.id, r.revision]);
  async function apply() {
    setBusy(true);
    setError("");
    try {
      const p = await signDocument(
        await original.arrayBuffer(),
        r.signatureTarget,
        signature,
        store.me.name,
        new Date().toISOString(),
      );
      setSigned(new Blob([p.bytes], { type: "application/pdf" }));
      setSigning(false);
      setConfirmed(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      if (decision === "승인 완료" && (!signed || !confirmed))
        throw Error("서명본을 적용하고 최종 확인하세요.");
      await store.act("team", {
        id: r.id,
        revision: r.revision,
        decision,
        feedback,
        signature,
      });
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="팀교수 PDF 서명·검토" onClose={onClose} busy={busy} wide>
      <Note>
        원본은 보존합니다. 별도 팀교수 서명란을 클릭해 서명하면 실제 PDF 내부에
        삽입합니다. 담당·팀장·처장의 서명이나 권한은 생성하지 않습니다.
      </Note>
      <div className="my-5 grid gap-4 sm:grid-cols-2">
        <Field id="team-decision" label="처리 결과">
          <select
            id="team-decision"
            className="field"
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
          >
            <option>승인 완료</option>
            <option>보완 요청</option>
            <option>반려</option>
          </select>
        </Field>
        <Field id="team-feedback" label="검토 의견 · 보완·반려 시 필수">
          <textarea
            id="team-feedback"
            rows="2"
            maxLength="2000"
            className="field"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
        </Field>
      </div>
      {original && (
        <PdfViewer
          blob={signed || original}
          target={signed ? null : r.signatureTarget}
          onSign={signed ? null : () => setSigning(true)}
        />
      )}
      {decision === "승인 완료" && signing && (
        <section className="mt-5 rounded border border-brand p-4">
          <Signature
            value={signature}
            onChange={(v) => {
              setSignature(v);
              setSigned(null);
              setConfirmed(false);
            }}
            label={store.me.name + " 팀교수 직접 서명"}
            disabled={busy}
          />
          <div className="mt-4 flex justify-end gap-2">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => {
                setSigning(false);
                setSignature("");
              }}
            >
              서명 취소
            </button>
            <button
              className="btn primary"
              disabled={busy || !signature}
              onClick={apply}
            >
              PDF에 서명 적용
            </button>
          </div>
        </section>
      )}
      {signed && decision === "승인 완료" && (
        <label className="mt-5 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          이번 제출본의 내용과 PDF 내부 서명 위치를 최종 확인했습니다.
        </label>
      )}
      <ErrorText value={error} />
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button className="btn secondary" disabled={busy} onClick={onClose}>
          취소
        </button>
        {decision === "승인 완료" && (
          <button
            className="btn secondary"
            disabled={busy || !original}
            onClick={() => {
              setSigning(true);
              setSigned(null);
              setConfirmed(false);
            }}
          >
            {signed ? "다시 서명하기" : "서명하기"}
          </button>
        )}
        <button
          className="btn primary"
          disabled={
            busy || (decision === "승인 완료" && (!signed || !confirmed))
          }
          onClick={save}
        >
          {busy
            ? "저장 중…"
            : decision === "승인 완료"
              ? "서명 및 확인"
              : decision}
        </button>
      </div>
    </Modal>
  );
}
