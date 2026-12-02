import { ArrowRight } from "lucide-react";
import React, { useEffect, useState } from "react";

import { api, client } from "../services/api.js";
import { Field, Note, ErrorText } from "../components/UI.jsx";
export default function AuthPage({ onDemo, live }) {
  const [mode, setMode] = useState("login"),
    [kind, setKind] = useState("student"),
    [catalog, setCatalog] = useState({ professors: [], rcOptions: [] });
  const [email, setEmail] = useState(""),
    [rc, setRc] = useState(""),
    [profId, setProfId] = useState("");
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [consent, setConsent] = useState(false);
  const [challenge, setChallenge] = useState(null),
    [code, setCode] = useState(""),
    [verified, setVerified] = useState(false),
    [clock, setClock] = useState(Date.now());
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (live)
      api("catalog")
        .then(setCatalog)
        .catch((e) => setError(e.message));
  }, [live]);
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const professors = catalog.professors.filter((p) =>
    rc === "RC 미소속"
      ? p.rc === "RC 미소속" || p.department === rc
      : p.rc === rc,
  );
  const selected = catalog.professors.find((p) => p.id === profId);
  const remaining = Math.max(
    0,
    Math.ceil(((challenge?.expiresAt || 0) - clock) / 1000),
  );
  const cooldown = Math.max(
    0,
    Math.ceil(((challenge?.resendAt || 0) - clock) / 1000),
  );
  function invalidate() {
    setChallenge(null);
    setVerified(false);
    setCode("");
    setMessage("");
  }
  async function run(fn) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    await run(async () => {
      if (kind === "student" && !/^[A-Za-z0-9._+-]+$/.test(email))
        throw Error("학교 이메일 아이디만 입력하세요.");
      if (kind === "professor" && !profId) throw Error("교수님을 선택하세요.");
      const data = await api("otpSend", {
        kind,
        emailId: email,
        professorId: profId,
      });
      setChallenge({
        ...data,
        expiresAt: Date.parse(data.expiresAt),
        resendAt: Date.parse(data.resendAt),
      });
      setVerified(false);
      setCode("");
      setMessage("인증번호를 발송했습니다. 이메일을 확인하세요.");
    });
  }
  async function verify() {
    await run(async () => {
      await api("otpVerify", { challengeId: challenge.id, code });
      setVerified(true);
      setMessage("이메일 인증을 완료했습니다. 비밀번호를 설정하세요.");
    });
  }
  async function submit(e) {
    e.preventDefault();
    await run(async () => {
      if (mode === "login") {
        if (!live)
          throw Error(
            "로컬에서는 실제 로그인을 수행하지 않습니다. 아래 로컬 시연을 선택하세요.",
          );
        const q = await client.auth.signInWithPassword({
          email: email.includes("@") ? email : email + "@handong.ac.kr",
          password,
        });
        if (q.error) throw q.error;
      } else {
        if (!verified || !challenge) throw Error("이메일 인증을 완료하세요.");
        if (
          password.length < 12 ||
          !/[A-Za-z]/.test(password) ||
          !/\d/.test(password)
        )
          throw Error(
            "비밀번호는 영문·숫자를 포함한 12자 이상으로 설정하세요.",
          );
        if (password !== confirm)
          throw Error("비밀번호 확인이 일치하지 않습니다.");
        if (!consent) throw Error("개인정보 처리 안내에 동의하세요.");
        await api("register", {
          challengeId: challenge.id,
          password,
          consent: true,
        });
        setMessage(
          kind === "professor"
            ? "가입을 완료했습니다. 관리자 승인 후 교수 기능을 이용할 수 있습니다."
            : "가입을 완료했습니다. 로그인 후 학생 기본 정보를 등록하세요.",
        );
        setMode("login");
        setPassword("");
        setConfirm("");
        invalidate();
      }
    });
  }
  return (
    <main className="mx-auto max-w-5xl px-5 py-12 md:py-20">
      <div className="grid gap-10 md:grid-cols-[1fr_440px] md:gap-16">
        <section className="pt-3">
          <div className="mb-10 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded bg-brand text-xl font-bold text-white">
              한
            </span>
            <div>
              <p className="font-bold">한동대학교</p>
              <p className="mt-1 text-xs text-muted">
                온라인 공인출석계 · 비공식 개발판
              </p>
            </div>
          </div>
          <p className="mb-4 text-sm font-semibold text-brand">
            서류 제출부터 수업별 확인까지
          </p>
          <h1 className="text-3xl font-bold leading-snug tracking-tight md:text-4xl">
            하나의 신청으로,
            <br />
            차례대로 정확하게.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-muted">
            학교 이메일로 가입하고 기본 정보를 한 번만 등록하세요. 학생이 제출한
            서류는 팀교수의 서명을 거쳐 각 수업 교수님께 전달됩니다.
          </p>
          <ol className="mt-9 space-y-5">
            {[
              "학생 신청서·증빙자료 제출",
              "팀교수 검토 및 PDF 내부 서명",
              "담당 수업별 최종 확인",
            ].map((v, i) => (
              <li key={v} className="flex items-center gap-3 text-sm">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white text-xs font-bold text-brand">
                  {i + 1}
                </span>
                {v}
              </li>
            ))}
          </ol>
          <div className="mt-9">
            <Note>
              학교 공식 시스템 또는 HISNet 연동 서비스가 아닙니다. 운영 전 학교
              승인·공식 데이터·개인정보 정책 확인이 필요합니다.
            </Note>
          </div>
        </section>
        <section className="panel p-6 sm:p-8">
          <div className="mb-7 flex gap-6 border-b border-line">
            {[
              ["login", "로그인"],
              ["signup", "회원가입"],
            ].map(([k, v]) => (
              <button
                key={k}
                onClick={() => {
                  setMode(k);
                  invalidate();
                  setError("");
                }}
                className={
                  "border-b-2 pb-4 text-sm " +
                  (mode === k
                    ? "border-brand font-bold text-brand"
                    : "border-transparent text-muted")
                }
              >
                {v}
              </button>
            ))}
          </div>
          <h2 className="text-xl font-bold">
            {mode === "login" ? "서비스 로그인" : "이메일 인증 회원가입"}
          </h2>
          <p className="mb-6 mt-2 text-xs leading-relaxed text-muted">
            {mode === "signup"
              ? "학생 기본 정보는 가입 후 최초 로그인에서 등록합니다."
              : "기본 정보 등록 여부를 서버에서 확인합니다."}
          </p>
          <form className="space-y-5" onSubmit={submit}>
            {mode === "signup" && (
              <Field id="signup-kind" label="사용자 유형">
                <select
                  id="signup-kind"
                  className="field"
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value);
                    invalidate();
                  }}
                >
                  <option value="student">학생</option>
                  <option value="professor">교수님</option>
                </select>
              </Field>
            )}
            {mode === "signup" && kind === "professor" ? (
              <>
                <Field id="signup-rc" label="소속 RC 또는 RC 미소속">
                  <select
                    id="signup-rc"
                    className="field"
                    value={rc}
                    onChange={(e) => {
                      setRc(e.target.value);
                      setProfId("");
                      invalidate();
                    }}
                  >
                    <option value="">선택하세요</option>
                    {[
                      ...new Set([
                        ...catalog.rcOptions,
                        ...catalog.professors.map((p) => p.rc),
                      ]),
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </Field>
                <Field id="signup-prof" label="등록된 교수님">
                  <select
                    id="signup-prof"
                    className="field"
                    value={profId}
                    onChange={(e) => {
                      setProfId(e.target.value);
                      invalidate();
                    }}
                  >
                    <option value="">본인을 선택하세요</option>
                    {professors.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.department || p.rc}
                        {p.test ? " · 테스트 전용" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="rounded border border-line bg-paper p-3 text-sm">
                  {selected?.maskedEmail ||
                    "등록된 공식 이메일을 자동으로 지정합니다."}
                </div>
              </>
            ) : (
              <Field
                id="auth-email"
                label={
                  mode === "signup"
                    ? "한동대학교 이메일"
                    : "이메일 또는 학교 이메일 아이디"
                }
              >
                <div className="flex overflow-hidden rounded-md border border-slate-300 bg-white">
                  <input
                    id="auth-email"
                    required
                    autoComplete="username"
                    className="min-w-0 flex-1 border-0 bg-transparent p-3 text-sm outline-none"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      invalidate();
                    }}
                    placeholder="학교 이메일 아이디"
                  />
                  {mode === "signup" && (
                    <span className="flex items-center border-l border-line bg-paper px-3 text-xs text-muted">
                      @handong.ac.kr
                    </span>
                  )}
                </div>
              </Field>
            )}
            {mode === "signup" && (
              <>
                <button
                  type="button"
                  className="btn secondary w-full"
                  disabled={busy || cooldown > 0 || verified}
                  onClick={send}
                >
                  {cooldown
                    ? `${cooldown}초 후 재발송`
                    : challenge
                      ? "인증번호 재발송"
                      : "인증번호 발송"}
                </button>
                {challenge && (
                  <>
                    <Field id="otp-code" label="6자리 인증번호">
                      <div className="flex gap-2">
                        <input
                          id="otp-code"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength="6"
                          className="field"
                          disabled={verified}
                          value={code}
                          onChange={(e) =>
                            setCode(e.target.value.replace(/\D/g, ""))
                          }
                        />
                        <button
                          type="button"
                          className="btn secondary shrink-0"
                          disabled={
                            busy ||
                            verified ||
                            remaining === 0 ||
                            code.length !== 6
                          }
                          onClick={verify}
                        >
                          {verified ? "인증 완료" : "확인"}
                        </button>
                      </div>
                    </Field>
                    <p className="text-xs text-muted">
                      {verified
                        ? "이메일 소유 확인 완료"
                        : remaining
                          ? `남은 시간 ${Math.floor(remaining / 60)}분 ${remaining % 60}초 · 최대 5회 입력`
                          : "인증번호가 만료되었습니다. 재발송하세요."}
                    </p>
                  </>
                )}
              </>
            )}
            {(mode === "login" || verified) && (
              <>
                <Field
                  id="auth-password"
                  label={
                    mode === "signup"
                      ? "비밀번호 · 영문·숫자 12자 이상"
                      : "비밀번호"
                  }
                >
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={mode === "login" ? 1 : 12}
                    className="field"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                {mode === "signup" && (
                  <>
                    <Field id="auth-password-confirm" label="비밀번호 확인">
                      <input
                        id="auth-password-confirm"
                        type="password"
                        autoComplete="new-password"
                        required
                        className="field"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                      />
                    </Field>
                    <label className="flex items-start gap-2 text-xs leading-relaxed">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />
                      <span>
                        계정 생성에 필요한 이메일·인증·접속 기록 처리에
                        동의합니다. 민감한 증빙은 신청 시 제출 대상에게
                        제공됩니다. 운영용 처리방침은 학교 검토 후 확정해야
                        합니다.
                      </span>
                    </label>
                  </>
                )}
                <button className="btn primary w-full" disabled={busy}>
                  {busy ? "처리 중…" : mode === "login" ? "로그인" : "회원가입"}
                </button>
              </>
            )}
          </form>
          <ErrorText value={error} />
          {message && (
            <p
              role="status"
              className="mt-4 text-sm leading-relaxed text-brand"
            >
              {message}
            </p>
          )}
          {!live && (
            <div className="mt-6 border-t border-line pt-5">
              <button className="btn secondary w-full" onClick={onDemo}>
                인증 없는 로컬 시연 열기 <ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                실제 인증을 성공 처리하지 않습니다. 가상 역할로 화면 흐름만
                확인합니다.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
