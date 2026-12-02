import React, { useState } from "react";
import { Field } from "./UI.jsx";
export default function MajorSelect({ label, id, value, onChange, majors }) {
  const selected = majors.find((m) => m.id === value);
  const [department, setDepartment] = useState(selected?.department || ""),
    [query, setQuery] = useState("");
  const rows = majors.filter(
    (m) =>
      m.isActive !== false &&
      (!department || m.department === department) &&
      `${m.department} ${m.name}`.includes(query),
  );
  return (
    <fieldset className="rounded-md border border-line p-4">
      <legend className="px-1 text-sm font-bold">{label}</legend>
      <div className="space-y-3">
        <Field id={id + "-search"} label="학부·전공 검색">
          <input
            id={id + "-search"}
            className="field"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="등록된 전공 검색"
          />
        </Field>
        <Field id={id + "-department"} label="학부 선택">
          <select
            id={id + "-department"}
            className="field"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="">전체 학부</option>
            {[...new Set(majors.map((m) => m.department))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field id={id} label="세부 전공">
          <select
            id={id}
            className="field"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">선택하세요</option>
            <option value="undecided">전공 미정</option>
            <option value="none">해당 없음</option>
            {rows.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.department}
              </option>
            ))}
            {selected && !rows.some((m) => m.id === value) && (
              <option value={value}>{selected.name}</option>
            )}
          </select>
        </Field>
      </div>
    </fieldset>
  );
}
