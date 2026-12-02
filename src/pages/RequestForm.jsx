import { Eye } from "lucide-react";
import ApplicantSection from "../components/request/ApplicantSection.jsx";
import TeamProfessorSection from "../components/request/TeamProfessorSection.jsx";
import RequestCoursesSection from "../components/request/RequestCoursesSection.jsx";
import RequestReasonSection from "../components/request/RequestReasonSection.jsx";
import AttendancePdfSection from "../components/request/AttendancePdfSection.jsx";
import EvidenceSection from "../components/request/EvidenceSection.jsx";
import React, { useState, useEffect } from "react";

import { Modal, Note, ErrorText } from "../components/UI.jsx";
import Signature from "../components/Signature.jsx";
import PdfViewer from "../components/PdfViewer.jsx";
import FilePreview from "../components/FilePreview.jsx";
import { inspect } from "../services/files.js";
import { validateRequest, buildRequest } from "../lib/domain.js";
import { prepareDocument } from "../services/pdf.js";
export default function RequestForm({ store, existing, onClose }) {
  const { me, db } = store;
  const [f, setF] = useState({
    id: existing?.id,
    revision: existing?.revision,
    year: existing?.year || "2026",
    semester: existing?.semester || "2학기",
    rc: existing?.rc || me.rc,
    teamId: existing?.teamReview.professorId || me.teamId || "",
    reasonCode: existing?.reasonCode || "2",
    note: existing?.note || "",
    start: existing?.start || "",
    end: existing?.end || "",
    classes: existing?.reviews.map((v) => ({
      courseId: v.courseId,
      dates: (v.dates || []).join(", "),
    })) || [{ courseId: "", dates: "" }],
    manual: existing?.manual || null,
    evidence: existing?.evidence || [],
    studentSignature: "",
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [preview, setPreview] = useState(null),
    [blob, setBlob] = useState(null),
    [consent, setConsent] = useState(false),
    [allReasons, setAllReasons] = useState(false);
  const change = (k, v) => setF((s) => ({ ...s, [k]: v }));
  useEffect(() => {
    setBlob(null);
    setConsent(false);
  }, [f]);
  const offered = db.courses.filter(
    (c) =>
      c.isActive !== false &&
      ["공식 데이터 등록 완료", "등록 승인 완료", "교수님 직접 등록"].includes(
        c.registrationStatus,
      ) &&
      String(c.year) === String(f.year) &&
      c.semester === f.semester,
  );
  async function add(files, kind) {
    try {
      const list = [...files];
      for (const file of list) await inspect(file, kind === "manual");
      if (kind === "manual")
        change("manual", {
          name: list[0].name,
          mime: "application/pdf",
          local: list[0],
        });
      else {
        if (f.evidence.length + list.length > 10)
          throw Error("최대 10개까지 첨부할 수 있습니다.");
        change("evidence", [
          ...f.evidence,
          ...list.map((local) => ({
            name: local.name,
            mime: local.type,
            local,
          })),
        ]);
      }
    } catch (e) {
      setError(e.message);
    }
  }
  async function generate() {
    setBusy(true);
    setError("");
    try {
      validateRequest(f, me, db);
      const r = buildRequest(f, me, db, existing);
      const file = f.manual.local || (await store.getFile(f.manual.key));
      const pdf = await prepareDocument(r, await file.arrayBuffer());
      setBlob(new Blob([pdf.bytes], { type: "application/pdf" }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const uploaded = [];
    try {
      validateRequest(f, me, db);
      if (!blob || !consent) throw Error("최신 PDF와 제출 대상을 확인하세요.");
      const convert = async (file, kind) => {
        if (!file.local) return file;
        const meta = await store.upload(file.local, kind);
        uploaded.push(meta.key);
        return meta;
      };
      const manual = await convert(f.manual, "manual"),
        evidence = [];
      for (const file of f.evidence)
        evidence.push(await convert(file, "evidence"));
      await store.act("submit", { ...f, manual, evidence });
      onClose();
    } catch (e) {
      for (const k of uploaded) await store.discard(k).catch(() => {});
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={existing ? "신청서 수정·새 버전 제출" : "공인출석계 신청"}
      onClose={onClose}
      busy={busy}
      wide
    >
      <form className="space-y-7" onSubmit={submit}>
        <Note>
          최근 요구사항에 따라 공인출석계 자동 발급은 사용하지 않습니다. 직접
          첨부한 PDF에 프로젝트 서명 부속 페이지를 추가하고 원문은 보존합니다.
          동일한 사유·기간의 여러 수업은 하나의 신청으로 제출하세요.
        </Note>
        <ApplicantSection me={me} />
        <TeamProfessorSection
          f={f}
          db={db}
          me={me}
          setF={setF}
          change={change}
          existing={existing}
        />
        <RequestCoursesSection
          f={f}
          db={db}
          me={me}
          offered={offered}
          change={change}
        />
        <RequestReasonSection
          f={f}
          db={db}
          change={change}
          allReasons={allReasons}
          setAllReasons={setAllReasons}
        />
        <AttendancePdfSection
          f={f}
          add={add}
          setPreview={setPreview}
          busy={busy}
          change={change}
        />
        <EvidenceSection
          f={f}
          add={add}
          setPreview={setPreview}
          busy={busy}
          change={change}
        />
        <section>
          <h3 className="mb-4 font-bold">7. 학생 본인 서명</h3>
          <Signature
            label={me.name + " 학생 직접 서명"}
            value={f.studentSignature}
            onChange={(v) => change("studentSignature", v)}
            disabled={busy}
          />
        </section>
        <section>
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <h3 className="font-bold">8. 제출 PDF 미리보기</h3>
            <button
              type="button"
              disabled={busy}
              className="btn secondary"
              onClick={generate}
            >
              <Eye className="h-4 w-4" />
              {busy ? "처리 중…" : "제출 문서 미리보기"}
            </button>
          </div>
          {blob ? (
            <PdfViewer blob={blob} />
          ) : (
            <p className="rounded border border-line bg-paper p-5 text-sm text-muted">
              첨부 PDF·학생 정보·서명을 확인하세요. 입력 수정 시 미리보기를 다시
              생성해야 합니다.
            </p>
          )}
          <label className="mt-5 flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              최신 문서·제출 대상·증빙자료를 확인했으며, 신청 내용과 자료를 담당
              팀교수 및 해당 수업 교수님에게 제공합니다.
            </span>
          </label>
        </section>
        <ErrorText value={error} />
        <div className="flex justify-end gap-3 border-t border-line pt-5">
          <button
            type="button"
            disabled={busy}
            className="btn secondary"
            onClick={onClose}
          >
            취소
          </button>
          <button disabled={busy || !blob || !consent} className="btn primary">
            {busy ? "제출 중…" : "팀교수에게 최종 제출"}
          </button>
        </div>
      </form>
      {preview && (
        <FilePreview
          store={store}
          file={preview}
          onClose={() => setPreview(null)}
        />
      )}
    </Modal>
  );
}
