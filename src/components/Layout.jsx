import {
  Bell,
  Database,
  File,
  Home,
  Layers,
  Lock,
  Menu,
  Plus,
  User,
  X,
} from "lucide-react";
import React, { useState } from "react";

import { ROLES } from "../lib/domain.js";
import { client } from "../services/api.js";
export default function Layout({
  store,
  page,
  setPage,
  onNew,
  onExit,
  children,
}) {
  const [open, setOpen] = useState(false),
    [notifications, setNotifications] = useState(false);
  const { role, me, db } = store;
  const nav =
    role === "student"
      ? [
          ["dashboard", "신청 현황", Home],
          ["profile", "내 정보", User],
        ]
      : role === "admin"
        ? [
            ["dashboard", "전체 신청 현황", Home],
            ["courses", "강의 관리", Database],
            ["admin", "데이터·요청 검증", Layers],
          ]
        : [
            ["team", "팀", Home],
            ["class", "수업", File],
            ["courses", "강의 추가", Database],
            ["profile", "내 정보", User],
          ];
  const items = [...nav, ["guide", "이용·구축 안내", File]];
  const mails = db.mails.filter((m) => m.target === me.id);
  const navigate = (p) => {
    setPage(p);
    setOpen(false);
    setNotifications(false);
  };
  function side(mobile) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded border border-white/40 text-xl font-bold">
            한
          </span>
          <div>
            <p className="font-bold">한동대학교</p>
            <p className="mt-1 text-[10px] text-slate-300">
              온라인 공인출석계 개발판
            </p>
          </div>
          {mobile && (
            <button
              aria-label="메뉴 닫기"
              className="ml-auto"
              onClick={() => setOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <p className="mx-5 border-t border-white/20 pb-3 pt-6 text-xs text-slate-300">
          {ROLES[role]} 서비스
        </p>
        <nav aria-label="주 메뉴" className="space-y-1 px-3">
          {items.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => navigate(key)}
              aria-current={key === page ? "page" : undefined}
              className={
                "flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-sm " +
                (page === key
                  ? "bg-white font-semibold text-brand"
                  : "text-slate-200 hover:bg-white/10")
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto p-5 pt-12">
          <div className="rounded border border-white/25 p-4 text-xs leading-6 text-slate-200">
            <p className="font-semibold text-white">차례대로 진행되는 승인</p>
            학생 서류 제출
            <br />→ 팀교수 서명 승인
            <br />→ 수업별 최종 확인
          </div>
          <p className="mt-5 flex items-center gap-2 text-[10px] text-slate-300">
            <Lock className="h-3 w-3" />
            학교 공식 운영 전 개발판
          </p>
        </div>
      </div>
    );
  }
  return (
    <div>
      <aside className="fixed inset-y-0 z-30 hidden w-[232px] bg-brand text-white lg:block">
        {side(false)}
      </aside>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <aside className="h-full w-[280px] max-w-[88vw] overflow-y-auto bg-brand text-white">
            {side(true)}
          </aside>
          <button
            aria-label="메뉴 배경 닫기"
            className="absolute inset-y-0 left-[280px] right-0"
            onClick={() => setOpen(false)}
          />
        </div>
      )}
      <div className="lg:ml-[232px]">
        <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              aria-label="메뉴 열기"
              className="lg:hidden"
              onClick={() => setOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-xs text-muted">
              학사 서비스 /{" "}
              <span className="font-semibold text-ink">공인출석계</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              {store.live ? "역할" : "시연 역할"}
              <select
                aria-label="역할 선택"
                className="rounded border border-line bg-paper p-2 text-xs text-ink"
                value={role}
                onChange={(e) => {
                  store.setRole(e.target.value);
                  navigate(
                    e.target.value === "team"
                      ? "team"
                      : e.target.value === "professor"
                        ? "class"
                        : "dashboard",
                  );
                }}
              >
                {(store.live ? me.roles : Object.keys(ROLES)).map((v) => (
                  <option key={v} value={v}>
                    {ROLES[v]}
                  </option>
                ))}
              </select>
            </label>
            <div className="relative">
              <button
                aria-label="알림"
                aria-expanded={notifications}
                onClick={() => setNotifications(!notifications)}
                className="p-2"
              >
                <Bell className="h-5 w-5 text-muted" />
              </button>
              {notifications && (
                <section className="absolute right-0 top-10 max-h-96 w-72 max-w-[85vw] overflow-y-auto rounded border border-line bg-white p-4 shadow-lg">
                  <div className="flex justify-between">
                    <h2 className="font-bold">내 알림</h2>
                    <button
                      aria-label="알림 닫기"
                      onClick={() => setNotifications(false)}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {mails.length ? (
                    mails.slice(0, 15).map((m) => (
                      <button
                        key={m.id}
                        onClick={() =>
                          navigate(
                            m.requestId ? "request:" + m.requestId : "courses",
                          )
                        }
                        className="mt-3 block w-full border-t border-line pt-3 text-left text-xs leading-relaxed"
                      >
                        <span>{m.kind}</span>
                        <span className="mt-1 block text-muted">
                          {m.status}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="mt-4 text-xs text-muted">
                      도착한 알림이 없습니다.
                    </p>
                  )}
                </section>
              )}
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand">
              {me.name?.[0] || "학"}
            </span>
            <span className="text-xs">{me.name || "기본 정보 미등록"}</span>
            <button
              className="text-xs text-muted"
              onClick={() => (store.live ? client.auth.signOut() : onExit())}
            >
              로그아웃
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1550px] p-5 sm:p-8">
          <div className="mb-6 flex flex-wrap justify-between gap-4">
            <div>
              <p className="mb-2 text-xs text-muted">
                공인출석계 · 통합 개발판
              </p>
              <h1 className="text-[28px] font-bold tracking-tight">
                {items.find((v) => v[0] === page)?.[1] || "신청 현황"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                한 번 등록한 학생 정보로 신청하고, 서류와 처리 상태를 함께
                확인하세요.
              </p>
            </div>
            {role === "student" && (
              <button className="btn primary self-start" onClick={onNew}>
                <Plus className="h-4 w-4" />
                공인출석계 신청
              </button>
            )}
          </div>
          <div className="mb-6 rounded border border-line bg-brand-light p-4 text-xs leading-relaxed text-brand">
            {store.live
              ? "서버 연결 개발판입니다. 실제 운영은 학교 승인 후 활성화하세요."
              : "로컬 시연입니다. 역할 선택은 실제 인증이나 권한 검증이 아니며, 자료는 이 브라우저에만 저장됩니다."}{" "}
            공인출석계는 직접 첨부하며, 팀교수는 PDF 내부 별도 영역에
            서명합니다.
          </div>
          {!store.live && ["team", "professor"].includes(role) && (
            <div className="panel mb-6 flex flex-wrap items-center gap-3 p-4">
              <label htmlFor="demo-professor" className="text-xs font-semibold">
                시연 교수 계정
              </label>
              <select
                id="demo-professor"
                className="max-w-full rounded border border-line p-2 text-sm"
                value={store.profId}
                onChange={(e) => store.setProfId(e.target.value)}
              >
                {db.professors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.rc} · {p.name}
                    {p.test ? " · 테스트 전용" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          {children}
          <footer className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-5 text-[11px] text-muted">
            <p>한동대학교 공인출석계 · 비공식 학생 프로젝트</p>
            <button onClick={() => navigate("guide")}>
              이용 안내·운영 준비 현황
            </button>
          </footer>
        </main>
      </div>
    </div>
  );
}
