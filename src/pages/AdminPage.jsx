import { headers, readSpreadsheet } from "../services/spreadsheet.js";
import React, { useState } from "react";
import {
  Note,
  Field,
  Badge,
  Modal,
  ErrorText,
  Empty,
} from "../components/UI.jsx";
import { csv, download } from "../lib/domain.js";
import { api } from "../services/api.js";
export default function AdminPage({ store }) {
  const [tab, setTab] = useState("registrations"),
    [selected, setSelected] = useState([]),
    [query, setQuery] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [importKind, setImportKind] = useState(null),
    [preview, setPreview] = useState([]),
    [reason, setReason] = useState("");
  const [settings, setSettings] = useState(structuredClone(store.db.settings));
  const [detail, setDetail] = useState(null);
  const db = store.db;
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
  const rows = (db[tab] || []).filter((v) =>
    JSON.stringify(v).toLowerCase().includes(query.toLowerCase()),
  );
  async function read(file) {
    if (!file) return;
    await run(async () => {
      setPreview(await readSpreadsheet(file, importKind));
    });
  }
  async function decide(approve) {
    if (!approve && !reason.trim()) {
      setError("반려 사유를 입력하세요.");
      return;
    }
    await run(async () => {
      for (const id of selected) {
        if (tab === "registrations")
          await store.act("registrationDecision", { id, approve, reason });
        else if (tab === "profileChanges")
          await store.act("profileDecision", { id, approve, reason });
        else if (tab === "professors")
          await store.act("accountDecision", { id, approve, reason });
      }
      setSelected([]);
    });
  }
  return (
    <div className="space-y-6">
      <Note>
        RC 교수진 이미지 6개가 현재 코드에 포함되어 있지 않습니다. 원본 이미지를
        다시 제공해야 이메일·내선·연구실·출처를 대조할 수 있습니다. 공식 이메일
        확인과 실제 이메일 소유 인증은 별도로 관리합니다.
      </Note>
      <section className="panel overflow-hidden">
        <div className="p-5">
          <h2 className="font-bold">데이터·가입·강의 검증</h2>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
            {[
              ["registrations", "강의 검증 요청"],
              ["professors", "교수·계정"],
              ["profileChanges", "학번 변경"],
              ["courses", "강의 데이터"],
              ["majors", "학부·전공"],
              ["rc", "RC 명단"],
              ["mails", "발송함"],
              ["logs", "처리 이력"],
            ].map(([k, label]) => (
              <button
                key={k}
                onClick={() => {
                  setTab(k);
                  setSelected([]);
                }}
                className={
                  "border-b-2 pb-2 text-xs " +
                  (tab === k
                    ? "border-brand font-bold text-brand"
                    : "border-transparent text-muted")
                }
              >
                {label} {db[k]?.length || 0}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 border-y border-line p-4">
          <input
            aria-label="관리 자료 검색"
            type="search"
            className="field sm:max-w-sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="현재 목록 검색"
          />
          {headers[tab] && (
            <button
              className="btn primary"
              onClick={() => {
                setImportKind(tab);
                setPreview([]);
              }}
            >
              자료 가져오기
            </button>
          )}
          <button
            className="btn secondary"
            onClick={() =>
              csv(
                [["자료"], ...rows.map((r) => [JSON.stringify(r)])],
                tab + "_내역.csv",
              )
            }
          >
            목록 저장
          </button>
          {tab === "mails" && (
            <button
              disabled={busy || !store.live}
              className="btn secondary"
              onClick={() =>
                run(async () => {
                  const result = await api("dispatch");
                  store.setNotice(
                    `발송 성공 ${result.sent}건 · 실패 ${result.failed}건`,
                  );
                  await store.refresh();
                })
              }
            >
              발송 대기 처리
            </button>
          )}
        </div>
        {["registrations", "profileChanges", "professors"].includes(tab) && (
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={
                  Boolean(rows.length) &&
                  rows.every((r) => selected.includes(r.id))
                }
                onChange={(e) =>
                  setSelected(e.target.checked ? rows.map((r) => r.id) : [])
                }
              />
              전체 선택
            </label>
            <input
              aria-label="관리자 반려 사유"
              className="field sm:max-w-xs"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="반려 사유"
            />
            <button
              disabled={busy || !selected.length}
              className="btn primary"
              onClick={() => decide(true)}
            >
              선택 승인
            </button>
            <button
              disabled={busy || !selected.length}
              className="btn secondary"
              onClick={() => decide(false)}
            >
              선택 반려
            </button>
          </div>
        )}
        <div className="max-h-[550px] divide-y divide-line overflow-y-auto">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3 p-4">
              {["registrations", "profileChanges", "professors"].includes(
                tab,
              ) && (
                <input
                  aria-label={(r.name || r.id) + " 선택"}
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked
                        ? [...s, r.id]
                        : s.filter((v) => v !== r.id),
                    )
                  }
                  className="mt-1"
                />
              )}
              <button
                className="min-w-0 flex-1 text-left"
                onClick={() => setDetail(r)}
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <h3 className="font-semibold">
                    {r.name || r.kind || r.action}
                  </h3>
                  {(r.status || r.accountStatus || r.registrationStatus) && (
                    <Badge
                      value={
                        r.status || r.accountStatus || r.registrationStatus
                      }
                    />
                  )}
                </div>
                <p className="mt-2 break-all text-xs leading-relaxed text-muted">
                  {tab === "professors"
                    ? `${r.rc} · ${r.department || "학부 미확인"} · ${r.email || "이메일 미확인"}`
                    : tab === "registrations"
                      ? `${r.type} · ${r.professorId} · ${r.data?.code || ""} ${r.data?.section || ""}분반`
                      : tab === "profileChanges"
                        ? `변경 요청 학번 ${r.studentNumber}`
                        : tab === "majors"
                          ? `${r.department} · ${r.sourceUrl || "출처 미확인"}`
                          : tab === "courses"
                            ? `${r.code} · ${r.section}분반 · ${r.professorId}`
                            : r.description || r.rc || r.status || ""}
                </p>
                {r.rejectionReason && (
                  <p className="mt-2 text-xs text-red-700">
                    {r.rejectionReason}
                  </p>
                )}
              </button>
            </div>
          ))}
        </div>
        {!rows.length && (
          <Empty>자료를 등록하거나 검증 요청을 기다리세요.</Empty>
        )}
      </section>
      <section className="panel p-5">
        <h2 className="mb-4 font-bold">학생 팀교수 기본 배정</h2>
        {db.students.map((s) => (
          <div
            key={s.id}
            className="mb-3 grid items-center gap-3 sm:grid-cols-[200px_minmax(0,1fr)]"
          >
            <label htmlFor={"assign-" + s.id} className="text-sm">
              {s.name || "정보 미등록"} · {s.studentNumber || "학번 미등록"}
            </label>
            <select
              id={"assign-" + s.id}
              className="field"
              value={s.teamId || ""}
              disabled={busy}
              onChange={(e) =>
                run(() =>
                  store.act("assign", {
                    studentId: s.id,
                    teamId: e.target.value,
                  }),
                )
              }
            >
              <option value="">미배정</option>
              {db.professors
                .filter(
                  (p) => p.roles.includes("team") && p.accountStatus === "활성",
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.rc} · {p.name}
                  </option>
                ))}
            </select>
          </div>
        ))}
      </section>
      <section className="panel p-5">
        <h2 className="mb-4 font-bold">공인출석 규정 · 새 제출본에 적용</h2>
        <div className="space-y-3">
          {settings.reasons.map((r, i) => (
            <Field
              key={r.code}
              id={"reason-setting-" + r.code}
              label={"제" + r.code + "호"}
            >
              <textarea
                id={"reason-setting-" + r.code}
                rows="2"
                className="field"
                value={r.description}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    reasons: s.reasons.map((v, j) =>
                      i === j ? { ...v, description: e.target.value } : v,
                    ),
                  }))
                }
              />
            </Field>
          ))}
        </div>
        <button
          disabled={busy}
          className="btn primary mt-4"
          onClick={() => run(() => store.act("settings", settings))}
        >
          규정 저장
        </button>
      </section>
      {!store.live && (
        <section className="panel p-5">
          <h2 className="mb-3 font-bold">로컬 자료 백업·초기화</h2>
          <p className="mb-4 text-xs text-muted">
            JSON 백업에는 IndexedDB 파일 원본이 포함되지 않습니다.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn secondary"
              onClick={() =>
                download(
                  new Blob([JSON.stringify(db, null, 2)], {
                    type: "application/json",
                  }),
                  "공인출석계_로컬자료.json",
                )
              }
            >
              JSON 내보내기
            </button>
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => {
                if (
                  confirm("이 브라우저의 시연 자료와 파일을 모두 삭제할까요?")
                )
                  run(store.reset);
              }}
            >
              전체 초기화
            </button>
          </div>
        </section>
      )}
      <ErrorText value={error} />
      {detail && (
        <Modal title="자료 상세·검증" onClose={() => setDetail(null)} wide>
          <pre className="rounded bg-paper p-4 text-xs leading-6">
            {JSON.stringify(detail, null, 2)}
          </pre>
          <p className="mt-4 text-xs text-muted">
            공식 출처와 비교해 확인하세요. 화면에 표시된 데이터만으로 공식
            진위를 보증하지 않습니다.
          </p>
        </Modal>
      )}
      {importKind && (
        <Modal
          title="CSV·Excel 자료 가져오기"
          onClose={() => setImportKind(null)}
          busy={busy}
          wide
        >
          <Note>
            교수 권한은 team,professor 중 필요한 값을 사용하세요. 등록된
            이메일은 소유 인증 완료로 처리하지 않습니다. 출처가 없는 자료를 공식
            확인 완료로 표시하지 마세요.
          </Note>
          <button
            className="btn secondary my-4"
            onClick={() =>
              csv([headers[importKind]], importKind + "_등록양식.csv")
            }
          >
            빈 양식 다운로드
          </button>
          <input
            aria-label="자료 파일 선택"
            type="file"
            accept=".csv,.xlsx,.xls"
            className="field"
            onChange={(e) => read(e.target.files?.[0])}
          />
          <p className="mt-4 text-xs leading-6 text-muted">
            {headers[importKind].join(" · ")}
          </p>
          <p className="my-4 text-sm">미리보기 {preview.length}건</p>
          <pre className="max-h-64 overflow-y-auto rounded bg-paper p-4 text-xs">
            {JSON.stringify(preview.slice(0, 20), null, 2)}
          </pre>
          <ErrorText value={error} />
          <div className="mt-4 flex justify-end gap-2">
            <button
              className="btn secondary"
              onClick={() => setImportKind(null)}
            >
              취소
            </button>
            <button
              className="btn primary"
              disabled={busy || !preview.length}
              onClick={() =>
                run(async () => {
                  await store.act("import", {
                    kind: importKind,
                    rows: preview,
                  });
                  setImportKind(null);
                })
              }
            >
              검증 후 등록
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
