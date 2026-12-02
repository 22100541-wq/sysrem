import {
  CheckCircle,
  ChevronRight,
  Clock,
  Download,
  Folder,
  Search,
} from "lucide-react";
import React, { useState } from "react";

import { state, visible, date, csv } from "../lib/domain.js";
import { Badge, Empty, ErrorText } from "../components/UI.jsx";
export default function DashboardPage({ store, view, onOpen }) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("전체"),
    [selected, setSelected] = useState([]),
    [hidden, setHidden] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { db, me } = store,
    role =
      view === "team" ? "team" : view === "class" ? "professor" : store.role;
  const archives = db.archives?.[me.id] || [];
  const all = db.requests.filter((r) => visible(r, role, me.id));
  const rows = all.filter(
    (r) =>
      (hidden ? archives.includes(r.id) : !archives.includes(r.id)) &&
      (filter === "전체" || state(r) === filter) &&
      `${r.studentName} ${r.note} ${r.id}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
      setSelected([]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="mb-6 grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-white lg:grid-cols-4">
        {[
          ["전체", Folder],
          ["팀교수 검토 중", Clock],
          ["수업별 확인 중", Clock],
          ["최종 확인 완료", CheckCircle],
        ].map(([label, Icon], i) => (
          <button
            key={label}
            onClick={() => setFilter(label)}
            className={
              "p-5 text-left hover:bg-paper " +
              (i % 2 ? "border-l border-line " : "") +
              (i > 1 ? "border-t border-line lg:border-l lg:border-t-0" : "")
            }
          >
            <div className="flex justify-between gap-2 text-xs text-muted">
              {label}
              <Icon className="h-4 w-4" />
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {label === "전체"
                ? all.length
                : all.filter((r) => state(r) === label).length}
              <span className="ml-2 text-xs font-normal text-muted">건</span>
            </p>
          </button>
        ))}
      </section>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="panel min-w-0 overflow-hidden">
          <div className="flex justify-between gap-3 p-5">
            <h2 className="font-bold">신청서 목록</h2>
            <button
              className="flex items-center gap-1 text-xs text-muted"
              onClick={() =>
                csv(
                  [
                    ["신청번호", "이름", "사유", "시작", "종료", "상태"],
                    ...rows.map((r) => [
                      r.id,
                      r.studentName,
                      r.note,
                      r.start,
                      r.end,
                      state(r),
                    ]),
                  ],
                  "공인출석계_목록.csv",
                )
              }
            >
              <Download className="h-3 w-3" />
              내역 저장
            </button>
          </div>
          <div className="flex flex-col gap-3 border-y border-line p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted" />
              <input
                aria-label="신청서 검색"
                type="search"
                className="field pl-9"
                placeholder="신청자, 사유 또는 신청번호"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="신청 상태 필터"
              className="field sm:w-44"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {[
                "전체",
                "팀교수 검토 중",
                "수업별 확인 중",
                "보완 요청",
                "반려",
                "최종 확인 완료",
                "신청 취소",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4 text-xs">
            <label className="flex items-center gap-2">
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
            <span className="text-muted">{selected.length}건 선택</span>
            {role === "professor" && (
              <button
                disabled={busy || !selected.length}
                className="text-brand"
                onClick={() =>
                  run(async () => {
                    for (const r of rows.filter((r) => selected.includes(r.id)))
                      for (const v of r.reviews.filter(
                        (v) =>
                          v.professorId === me.id && v.status === "검토 중",
                      ))
                        await store.act("course", {
                          id: r.id,
                          revision: r.revision,
                          courseId: v.courseId,
                          decision: "확인 완료",
                        });
                  })
                }
              >
                일괄 확인
              </button>
            )}
            <button
              className="text-brand"
              disabled={busy || !selected.length}
              onClick={() => {
                if (
                  confirm(
                    "선택한 완료·반려·취소 내역을 내 목록에서 숨길까요? 원본 기록은 보존합니다.",
                  )
                )
                  run(() => store.act("archive", { ids: selected }));
              }}
            >
              내 목록에서 삭제
            </button>
            <label className="ml-auto flex items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={hidden}
                onChange={(e) => setHidden(e.target.checked)}
              />
              숨긴 내역
            </label>
            {hidden && (
              <button
                className="text-brand"
                onClick={() => run(() => store.act("restore"))}
              >
                복원
              </button>
            )}
          </div>
          <div className="divide-y divide-line">
            {rows.map((r) => (
              <div
                key={r.id}
                className="flex items-start gap-3 p-5 hover:bg-paper"
              >
                <input
                  aria-label={r.reason + " 선택"}
                  type="checkbox"
                  className="mt-1"
                  checked={selected.includes(r.id)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked
                        ? [...s, r.id]
                        : s.filter((v) => v !== r.id),
                    )
                  }
                />
                <button
                  onClick={() => onOpen(r.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3
                      className={
                        "break-words font-semibold " +
                        (state(r) === "최종 확인 완료"
                          ? "text-muted line-through"
                          : "")
                      }
                    >
                      {r.note?.slice(0, 75) || r.reason}
                    </h3>
                    <Badge value={state(r)} />
                  </div>
                  <p className="mt-2 truncate text-xs text-muted">
                    {r.studentName} ·{" "}
                    {r.reviews.map((v) => v.courseName).join(", ")}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted">
                    <span>
                      {date(r.start)} ~ {date(r.end)}
                    </span>
                    <span>
                      확인{" "}
                      {
                        r.reviews.filter((v) =>
                          ["확인 완료", "승인 완료"].includes(v.status),
                        ).length
                      }
                      /{r.reviews.length}
                    </span>
                  </div>
                </button>
                <button
                  aria-label="신청서 상세 보기"
                  onClick={() => onOpen(r.id)}
                >
                  <ChevronRight className="h-4 w-4 text-muted" />
                </button>
              </div>
            ))}
          </div>
          {!rows.length && (
            <Empty>
              학생이 신청서를 제출하면 표시됩니다.
              <br />
              팀교수 승인 전에는 수업 교수님에게 전달되지 않습니다.
            </Empty>
          )}
          <ErrorText value={error} />
          <p className="border-t border-line p-4 text-xs text-muted">
            총 {rows.length}건 · 원본과 승인 이력은 목록 삭제로 지워지지
            않습니다.
          </p>
        </section>
        <aside className="space-y-5">
          <section className="panel p-5">
            <h2 className="mb-5 font-bold">처리 절차</h2>
            <ol className="space-y-5">
              {[
                ["학생 제출", "공인출석계 PDF·증빙·학생 서명"],
                ["팀교수 서명 승인", "원본 보존 및 PDF 내부 서명본 생성"],
                ["수업별 확인", "동일 교수 중복 이메일 방지"],
              ].map(([a, b], i) => (
                <li key={a} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{a}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {b}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-lg border border-line bg-brand-light p-5">
            <h2 className="font-bold text-brand">가입은 간단하게</h2>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              학생은 이메일 인증과 비밀번호만으로 가입합니다. 기본 정보는 등록
              완료 여부에 따라 한 번 안내합니다.
            </p>
          </section>
          <section className="panel p-5">
            <h2 className="font-bold">자료 확인 필요</h2>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              공식 전공 {db.majors.length}건<br />
              등록 강의 {db.courses.filter((c) => !c.isTest).length}건<br />
              RC 교수진 원본 이미지 6개 필요
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
