import React, { useState } from "react";
import { Field } from "../UI.jsx";

export default function CourseRow({
  value,
  index,
  courses,
  professors,
  student,
  onChange,
  onDelete,
}) {
  const current = courses.find((c) => c.id === value.courseId);
  const [category, setCategory] = useState(current?.category || "교양"),
    [department, setDepartment] = useState(current?.department || ""),
    [group, setGroup] = useState(current?.categoryName || ""),
    [major, setMajor] = useState(current?.major || ""),
    [code, setCode] = useState(current?.code || ""),
    [query, setQuery] = useState("");
  const filter = courses.filter(
    (c) =>
      c.category === category &&
      (!department || c.department === department) &&
      (!group || c.categoryName === group) &&
      (!major || c.major === major) &&
      `${c.name} ${c.englishName} ${c.code}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const departments = [
    ...new Set(
      courses.filter((c) => c.category === category).map((c) => c.department),
    ),
  ].sort(
    (a, b) =>
      Number(b === student.majorDepartment) -
        Number(a === student.majorDepartment) || a.localeCompare(b, "ko"),
  );
  function reset() {
    setCode("");
    onChange({ ...value, courseId: "" });
  }
  return (
    <fieldset className="rounded border border-line p-4">
      <legend className="px-1 text-xs font-bold">수업 {index + 1}</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field id={"class-search-" + index} label="과목명·영문명·코드 검색">
          <input
            id={"class-search-" + index}
            type="search"
            className="field"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
        <Field id={"class-type-" + index} label="교양·전공">
          <select
            id={"class-type-" + index}
            className="field"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setDepartment("");
              setGroup("");
              setMajor("");
              reset();
            }}
          >
            <option>교양</option>
            <option>전공</option>
          </select>
        </Field>
        <Field
          id={"class-dept-" + index}
          label={category === "교양" ? "교양 영역" : "학부 · 내 전공 우선"}
        >
          <select
            id={"class-dept-" + index}
            className="field"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setGroup("");
              setMajor("");
              reset();
            }}
          >
            <option value="">전체</option>
            {departments.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field id={"class-group-" + index} label="카테고리">
          <select
            id={"class-group-" + index}
            className="field"
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              reset();
            }}
          >
            <option value="">전체</option>
            {[
              ...new Set(
                courses
                  .filter(
                    (c) =>
                      c.category === category &&
                      (!department || c.department === department),
                  )
                  .map((c) => c.categoryName)
                  .filter(Boolean),
              ),
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        {category === "전공" && (
          <Field id={"class-major-" + index} label="세부 전공">
            <select
              id={"class-major-" + index}
              className="field"
              value={major}
              onChange={(e) => {
                setMajor(e.target.value);
                reset();
              }}
            >
              <option value="">전체 전공</option>
              {[
                ...new Set(
                  courses
                    .filter(
                      (c) =>
                        c.category === category &&
                        (!department || c.department === department),
                    )
                    .map((c) => c.major)
                    .filter(Boolean),
                ),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        )}
        <Field id={"class-subject-" + index} label="과목">
          <select
            id={"class-subject-" + index}
            required
            className="field"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              onChange({ ...value, courseId: "" });
            }}
          >
            <option value="">과목 선택</option>
            {[...new Map(filter.map((c) => [c.code, c])).values()].map((c) => (
              <option key={c.code} value={c.code}>
                {c.isTest ? "시연 · " : ""}
                {c.name} · {c.code}
              </option>
            ))}
          </select>
        </Field>
        <Field id={"class-section-" + index} label="분반">
          <select
            id={"class-section-" + index}
            required
            className="field"
            value={value.courseId}
            onChange={(e) => onChange({ ...value, courseId: e.target.value })}
          >
            <option value="">분반 선택</option>
            {filter
              .filter((c) => c.code === code)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.section}분반 ·{" "}
                  {professors.find((p) => p.id === c.professorId)?.name}
                </option>
              ))}
          </select>
        </Field>
      </div>
      <div className="mt-3">
        <Field id={"class-dates-" + index} label="실제 결석 날짜 · 쉼표로 구분">
          <input
            id={"class-dates-" + index}
            required
            className="field"
            value={value.dates}
            placeholder="2026-12-02, 2026-12-04"
            onChange={(e) => onChange({ ...value, dates: e.target.value })}
          />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-3 text-xs text-muted">
        <p>
          담당 교수 자동 지정:{" "}
          {professors.find((p) => p.id === current?.professorId)?.name ||
            "분반 선택 후 표시"}
        </p>
        <button type="button" className="text-brand" onClick={onDelete}>
          이 수업 삭제
        </button>
      </div>
    </fieldset>
  );
}
