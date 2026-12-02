import React from "react";
import { Field, Note } from "../UI.jsx";

export default function RequestReasonSection({
  f,
  db,
  change,
  allReasons,
  setAllReasons,
}) {
  return (
    <section>
      <h3 className="mb-4 font-bold">4. 사유·기간</h3>
      <div className="space-y-4">
        <Field id="request-reason" label="공인출석 사유 번호">
          <select
            id="request-reason"
            className="field"
            value={f.reasonCode}
            onChange={(e) => change("reasonCode", e.target.value)}
          >
            {db.settings.reasons.map((v) => (
              <option key={v.code} value={v.code}>
                제{v.code}호 · {v.description}
              </option>
            ))}
          </select>
        </Field>
        <Note>
          {
            db.settings.reasons.find((v) => v.code === f.reasonCode)
              ?.description
          }
        </Note>
        <button
          type="button"
          className="text-xs text-brand underline"
          onClick={() => setAllReasons(!allReasons)}
          aria-expanded={allReasons}
        >
          전체 사유 {allReasons ? "접기" : "보기"}
        </button>
        {allReasons && (
          <ul className="space-y-2 bg-paper p-4 text-xs leading-relaxed">
            {db.settings.reasons.map((v) => (
              <li key={v.code}>
                제{v.code}호: {v.description}
              </li>
            ))}
          </ul>
        )}
        <Field id="request-note" label="구체적 사유">
          <textarea
            id="request-note"
            required
            rows="4"
            maxLength="3000"
            className="field"
            placeholder="행사명 등 구체적 사유를 작성해 주세요."
            value={f.note}
            onChange={(e) => change("note", e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="request-start" label="시작 날짜">
            <input
              id="request-start"
              required
              type="date"
              className="field"
              value={f.start}
              onChange={(e) => change("start", e.target.value)}
            />
          </Field>
          <Field id="request-end" label="종료 날짜">
            <input
              id="request-end"
              required
              type="date"
              min={f.start}
              className="field"
              value={f.end}
              onChange={(e) => change("end", e.target.value)}
            />
          </Field>
        </div>
      </div>
    </section>
  );
}
