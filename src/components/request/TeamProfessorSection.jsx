import React from "react";
import { Field } from "../UI.jsx";

export default function TeamProfessorSection({
  f,
  db,
  me,
  setF,
  change,
  existing,
}) {
  return (
    <section>
      <h3 className="mb-4 font-bold">2. 학년도·학기·RC·팀교수</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="request-year" label="학년도">
          <input
            id="request-year"
            required
            type="number"
            min="2000"
            max="2100"
            className="field"
            value={f.year}
            onChange={(e) => {
              change("year", e.target.value);
              change("classes", [{ courseId: "", dates: "" }]);
            }}
          />
        </Field>
        <Field id="request-semester" label="학기">
          <select
            id="request-semester"
            className="field"
            value={f.semester}
            onChange={(e) => {
              change("semester", e.target.value);
              change("classes", [{ courseId: "", dates: "" }]);
            }}
          >
            {["1학기", "여름학기", "2학기", "겨울학기"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field id="request-rc" label="RC">
          <select
            id="request-rc"
            disabled={Boolean(existing)}
            className="field"
            value={f.rc}
            onChange={(e) => {
              change("rc", e.target.value);
              change("teamId", "");
            }}
          >
            {db.settings.rcOptions.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field id="request-team" label="팀 교수님">
          <select
            id="request-team"
            required
            disabled={Boolean(existing)}
            className="field"
            value={f.teamId}
            onChange={(e) => change("teamId", e.target.value)}
          >
            <option value="">선택하세요</option>
            {db.professors
              .filter(
                (p) =>
                  p.rc === f.rc &&
                  p.roles.includes("team") &&
                  p.accountStatus === "활성",
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.test ? " · 테스트용" : ""}
                </option>
              ))}
          </select>
        </Field>
      </div>
    </section>
  );
}
