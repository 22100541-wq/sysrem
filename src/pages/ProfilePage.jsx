import React, { useState } from "react";
import { Field, Note, ErrorText } from "../components/UI.jsx";
import MajorSelect from "../components/MajorSelect.jsx";
import { api } from "../services/api.js";
export default function ProfilePage({ store, onDone }) {
  const initial = store.me;
  const [f, setF] = useState({
    ...initial,
    firstMajorId: initial.firstMajorId || "undecided",
    secondMajorId: initial.secondMajorId || "none",
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [number, setNumber] = useState("");
  const [emailId, setEmailId] = useState(""),
    [challenge, setChallenge] = useState(null),
    [code, setCode] = useState("");
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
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
    <section className="panel max-w-5xl p-5 sm:p-7">
      <h2 className="text-xl font-bold">
        {initial.profileCompleted ? "내 정보" : "학생 기본 정보 등록"}
      </h2>
      <p className="mb-6 mt-3 text-sm leading-relaxed text-muted">
        공인출석계 서비스를 이용하기 위해 기본 학생 정보를 등록해 주세요. 등록된
        정보는 공인출석계 작성 시 자동으로 입력됩니다.
      </p>
      {!store.db.majors.length && (
        <Note>
          공식 학부·세부 전공 원본이 아직 등록되지 않았습니다. 전공 미정·해당
          없음으로 저장할 수 있으며, 관리자 자료 등록 후 수정할 수 있습니다.
          예시 학부를 공식 목록으로 가장하지 않습니다.
        </Note>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await store.act("profile", f);
            onDone?.();
          });
        }}
        className="mt-6 space-y-5"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="student-name" label="학생 이름">
            <input
              id="student-name"
              required
              className="field"
              value={f.name || ""}
              onChange={(e) => set("name", e.target.value)}
            />
          </Field>
          <Field id="student-number" label="학번">
            <input
              id="student-number"
              required
              inputMode="numeric"
              readOnly={initial.profileCompleted}
              className="field"
              value={f.studentNumber || ""}
              onChange={(e) => set("studentNumber", e.target.value)}
            />
          </Field>
          <Field id="student-email" label="인증된 학교 이메일 · 직접 변경 불가">
            <input
              id="student-email"
              readOnly
              className="field"
              value={
                initial.email ||
                (store.live ? "" : "시연 계정 · 실제 인증 없음")
              }
            />
          </Field>
          <Field id="student-rc" label="소속 RC">
            <select
              id="student-rc"
              required
              className="field"
              value={f.rc || ""}
              onChange={(e) => set("rc", e.target.value)}
            >
              <option value="">선택하세요</option>
              {store.db.settings.rcOptions.map((v) => (
                <option key={v}>
                  {v}
                  {v === "로뎀 RC" ? " · 테스트 전용" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field id="student-year" label="학년">
            <select
              id="student-year"
              required
              className="field"
              value={f.year || ""}
              onChange={(e) => set("year", e.target.value)}
            >
              <option value="">선택하세요</option>
              {["1", "2", "3", "4", "5"].map((v) => (
                <option key={v} value={v}>
                  {v === "5" ? "5학년 이상" : v + "학년"}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <MajorSelect
            label="1전공"
            id="first-major"
            value={f.firstMajorId}
            onChange={(v) => set("firstMajorId", v)}
            majors={store.db.majors}
          />
          <MajorSelect
            label="2전공"
            id="second-major"
            value={f.secondMajorId}
            onChange={(v) => set("secondMajorId", v)}
            majors={store.db.majors}
          />
        </div>
        <button disabled={busy} className="btn primary">
          {busy
            ? "저장 중…"
            : initial.profileCompleted
              ? "정보 수정 저장"
              : "저장 및 시작하기"}
        </button>
      </form>
      {initial.profileCompleted && (
        <section className="mt-7 border-t border-line pt-6">
          <h3 className="mb-4 font-bold">학번 변경 요청</h3>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              aria-label="변경할 학번"
              inputMode="numeric"
              className="field sm:max-w-xs"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="변경할 학번"
            />
            <button
              disabled={busy}
              className="btn secondary"
              onClick={() =>
                run(() =>
                  store.act("studentNumberRequest", { studentNumber: number }),
                )
              }
            >
              관리자 확인 요청
            </button>
          </div>
        </section>
      )}
      {store.live && (
        <section className="mt-7 space-y-3 border-t border-line pt-6">
          <h3 className="font-bold">학교 이메일 변경 · 재인증 필요</h3>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              aria-label="새 학교 이메일 아이디"
              className="field"
              value={emailId}
              onChange={(e) => {
                setEmailId(e.target.value);
                setChallenge(null);
              }}
              placeholder="새 이메일 아이디"
            />
            <span className="self-center text-xs">@handong.ac.kr</span>
            <button
              className="btn secondary shrink-0"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const q = await api("otpSend", {
                    kind: "emailChange",
                    emailId,
                  });
                  setChallenge(q);
                  store.setNotice(
                    "새 이메일로 인증번호를 발송했습니다. 유효시간은 5분입니다.",
                  );
                })
              }
            >
              인증번호 발송
            </button>
          </div>
          {challenge && (
            <div className="flex gap-3">
              <input
                aria-label="새 이메일 인증번호"
                className="field"
                inputMode="numeric"
                maxLength="6"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
              <button
                className="btn primary shrink-0"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("otpVerify", { challengeId: challenge.id, code });
                    await api("emailChange", { challengeId: challenge.id });
                    await store.refresh();
                    setChallenge(null);
                    store.setNotice("학교 이메일을 변경했습니다.");
                  })
                }
              >
                인증 후 변경
              </button>
            </div>
          )}
        </section>
      )}
      <ErrorText value={error} />
      <p className="mt-5 text-xs leading-relaxed text-muted">
        내 정보를 수정해도 과거 신청서의 학생 정보·서명·승인 기록은 바뀌지
        않습니다.
      </p>
    </section>
  );
}
