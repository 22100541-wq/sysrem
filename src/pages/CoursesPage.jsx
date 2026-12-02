import { Plus, Trash2 } from "lucide-react";
import React, { useState } from "react";

import {
  Modal,
  Field,
  Note,
  Badge,
  Empty,
  ErrorText,
} from "../components/UI.jsx";
import { uid } from "../lib/domain.js";
export default function CoursesPage({ store }) {
  const [query, setQuery] = useState(""),
    [semester, setSemester] = useState("전체"),
    [edit, setEdit] = useState(null),
    [detail, setDetail] = useState(null),
    [catalog, setCatalog] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const all = store.db.courses,
    admin = store.role === "admin";
  const rows = all
    .filter((c) => admin || c.professorId === store.me.id)
    .filter(
      (c) =>
        (semester === "전체" || `${c.year} ${c.semester}` === semester) &&
        `${c.name} ${c.englishName} ${c.code}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  const search = all.filter((c) =>
    `${c.name} ${c.englishName} ${c.code}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const empty = () => ({
    id: uid(),
    year: "2026",
    semester: "2학기",
    category: "전공",
    department: "",
    categoryName: "",
    major: "",
    code: "",
    name: "",
    englishName: "",
    credits: "3",
    section: "01",
    professorId: store.me.id,
    room: "",
    englishLecture: false,
    note: "",
    times: [{ day: "월", start: "09:00", end: "10:15" }],
  });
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
  return (
    <section className="panel p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="font-bold">담당 강의 등록·관리</h2>
          <p className="mt-2 text-xs text-muted">
            담당 교수 고유 ID를 기준으로 연결합니다.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn secondary" onClick={() => setCatalog(true)}>
            개설 강의에서 추가
          </button>
          <button className="btn primary" onClick={() => setEdit(empty())}>
            <Plus className="h-4 w-4" />새 강의 등록
          </button>
        </div>
      </div>
      <Note>
        {store.live
          ? "새 강의·주요 정보 수정은 관리자 검증 후 학생 목록에 반영됩니다."
          : "로컬 테스트 강의는 즉시 반영됩니다. 실제 개설 강의로 표시하지 않습니다."}{" "}
        신청 이력이 있는 강의와 기존 정보는 물리 삭제하지 않고 비활성화합니다.
      </Note>
      <div className="my-5 flex flex-col gap-3 sm:flex-row">
        <input
          aria-label="담당 강의 검색"
          type="search"
          className="field"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="과목명, 영문명 또는 과목코드"
        />
        <select
          aria-label="학기 필터"
          className="field sm:w-48"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
        >
          <option>전체</option>
          {[...new Set(all.map((c) => `${c.year} ${c.semester}`))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="divide-y divide-line border-y border-line">
        {rows.map((c) => (
          <article key={c.id} className="py-5">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h3 className="font-semibold">
                  {c.name} · {c.section}분반
                </h3>
                <p className="mt-2 text-xs leading-6 text-muted">
                  {c.code} · {c.year}학년도 {c.semester} · {c.category} ·{" "}
                  {c.credits}학점
                  <br />
                  {(c.times || [])
                    .map((t) => `${t.day} ${t.start}~${t.end}`)
                    .join(" / ")}{" "}
                  · {c.room}
                  <br />
                  확인 대기{" "}
                  {store.db.requests.reduce(
                    (n, r) =>
                      n +
                      r.reviews.filter(
                        (v) => v.courseId === c.id && v.status === "검토 중",
                      ).length,
                    0,
                  )}
                  건
                </p>
              </div>
              <Badge value={c.registrationStatus || "공식 데이터 등록 완료"} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn secondary" onClick={() => setDetail(c)}>
                상세 보기
              </button>
              <button
                disabled={c.isActive === false}
                className="btn secondary"
                onClick={() =>
                  setEdit({
                    ...c,
                    times: c.times?.length ? c.times : empty().times,
                  })
                }
              >
                수정
              </button>
              <button
                className="btn secondary"
                disabled={busy || c.isActive === false}
                onClick={() => {
                  if (
                    confirm(
                      "강의를 비활성화할까요? 이전 신청 기록은 유지합니다.",
                    )
                  )
                    run(() => store.act("courseDisable", { id: c.id }));
                }}
              >
                비활성화
              </button>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && (
        <Empty>본인에게 배정된 강의 또는 등록 요청이 여기에 표시됩니다.</Empty>
      )}
      <section className="mt-6">
        <h3 className="mb-3 font-bold">내 등록 요청</h3>
        {store.db.registrations
          .filter((r) => admin || r.professorId === store.me.id)
          .map((r) => (
            <div key={r.id} className="mb-3 rounded border border-line p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="text-sm">
                  {r.name} · {r.type}
                </p>
                <Badge value={r.status} />
              </div>
              {r.rejectionReason && (
                <p className="mt-2 text-xs text-red-700">{r.rejectionReason}</p>
              )}
            </div>
          ))}
      </section>
      <ErrorText value={error} />
      {edit && (
        <Modal
          title={
            all.some((c) => c.id === edit.id)
              ? "강의 수정 요청"
              : "새로운 강의 직접 등록"
          }
          onClose={() => setEdit(null)}
          busy={busy}
          wide
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await store.act("courseSave", edit);
                setEdit(null);
              });
            }}
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["year", "학년도"],
                ["department", "소속 학부 또는 교양 영역"],
                ["categoryName", "카테고리"],
                ["major", "세부 전공 · 교양은 해당 없음"],
                ["code", "과목코드"],
                ["name", "한글 과목명"],
                ["englishName", "영어 과목명"],
                ["credits", "학점"],
                ["section", "분반번호"],
                ["room", "강의실"],
              ].map(([k, label]) => (
                <Field key={k} id={"course-" + k} label={label}>
                  <input
                    id={"course-" + k}
                    required={k !== "major" && k !== "categoryName"}
                    className="field"
                    value={edit[k] || ""}
                    onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                  />
                </Field>
              ))}
              <Field id="course-semester" label="학기">
                <select
                  id="course-semester"
                  className="field"
                  value={edit.semester}
                  onChange={(e) =>
                    setEdit({ ...edit, semester: e.target.value })
                  }
                >
                  {["1학기", "여름학기", "2학기", "겨울학기"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field id="course-type" label="교양 또는 전공">
                <select
                  id="course-type"
                  className="field"
                  value={edit.category}
                  onChange={(e) =>
                    setEdit({ ...edit, category: e.target.value })
                  }
                >
                  <option>교양</option>
                  <option>전공</option>
                </select>
              </Field>
              <Field id="course-owner" label="담당 교수님 · 계정 기준">
                <input
                  id="course-owner"
                  className="field"
                  readOnly
                  value={store.me.name}
                />
              </Field>
              <Field id="course-email" label="담당 교수님 이메일 · 변경 불가">
                <input
                  id="course-email"
                  className="field"
                  readOnly
                  value={store.me.email || "시연 계정 · 이메일 미확인"}
                />
              </Field>
            </div>
            <section>
              <h3 className="mb-3 font-bold">강의시간</h3>
              <div className="space-y-3">
                {edit.times.map((t, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-[60px_minmax(0,1fr)_minmax(0,1fr)_30px] gap-2"
                  >
                    <select
                      aria-label={`${i + 1}번째 수업 요일`}
                      className="field"
                      value={t.day}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          times: edit.times.map((x, j) =>
                            i === j ? { ...x, day: e.target.value } : x,
                          ),
                        })
                      }
                    >
                      {["월", "화", "수", "목", "금", "토", "일"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                    {["start", "end"].map((k) => (
                      <input
                        key={k}
                        aria-label={`${i + 1}번째 ${k === "start" ? "시작" : "종료"} 시간`}
                        required
                        type="time"
                        className="field"
                        value={t[k]}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            times: edit.times.map((x, j) =>
                              i === j ? { ...x, [k]: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    ))}
                    <button
                      type="button"
                      aria-label="강의시간 삭제"
                      onClick={() =>
                        setEdit({
                          ...edit,
                          times: edit.times.filter((_, j) => j !== i),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn secondary mt-3"
                onClick={() =>
                  setEdit({
                    ...edit,
                    times: [
                      ...edit.times,
                      { day: "월", start: "09:00", end: "10:15" },
                    ],
                  })
                }
              >
                + 강의시간 추가
              </button>
            </section>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={edit.englishLecture || false}
                onChange={(e) =>
                  setEdit({ ...edit, englishLecture: e.target.checked })
                }
              />
              영어강의
            </label>
            <Field id="course-note" label="기타 비고">
              <textarea
                id="course-note"
                className="field"
                rows="3"
                value={edit.note || ""}
                onChange={(e) => setEdit({ ...edit, note: e.target.value })}
              />
            </Field>
            <ErrorText value={error} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                className="btn secondary"
                onClick={() => setEdit(null)}
              >
                취소
              </button>
              <button disabled={busy} className="btn primary">
                {busy
                  ? "저장 중…"
                  : store.live
                    ? "관리자 검증 요청"
                    : "테스트 강의 저장"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {catalog && (
        <Modal
          title="기존 개설 강의에서 추가"
          onClose={() => setCatalog(false)}
          wide
        >
          <input
            aria-label="개설 강의 검색"
            type="search"
            className="field mb-4"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="과목명·영문명·코드"
          />
          {search.map((c) => (
            <div key={c.id} className="border-b border-line py-4">
              <h3 className="font-semibold">
                {c.name} · {c.section}분반
              </h3>
              <p className="my-2 text-xs leading-6 text-muted">
                {c.code} · {c.credits}학점 · {c.year} {c.semester}
                <br />
                {store.db.professors.find((p) => p.id === c.professorId)
                  ?.name || "담당 미정"}{" "}
                · {c.room}
              </p>
              {c.professorId === store.me.id ? (
                <Badge value="이미 담당 강의에 연결됨" />
              ) : (
                <button
                  disabled={busy}
                  className="btn secondary"
                  onClick={() =>
                    run(() => store.act("claimCourse", { id: c.id }))
                  }
                >
                  담당 교수 확인 요청
                </button>
              )}
            </div>
          ))}
          <ErrorText value={error} />
        </Modal>
      )}
      {detail && (
        <Modal title="강의 상세" onClose={() => setDetail(null)}>
          <dl className="space-y-4">
            {Object.entries({
              과목명: detail.name,
              "영어 과목명": detail.englishName,
              과목코드: detail.code,
              분반: detail.section,
              "학년도·학기": detail.year + " " + detail.semester,
              학부: detail.department,
              "세부 전공": detail.major,
              학점: detail.credits,
              강의실: detail.room,
              강의시간: (detail.times || [])
                .map((t) => `${t.day} ${t.start}~${t.end}`)
                .join(", "),
              "등록 상태": detail.registrationStatus,
              비고: detail.note || "없음",
            }).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-1 break-words text-sm">{v || "미등록"}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </section>
  );
}
