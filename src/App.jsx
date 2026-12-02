import { RefreshCw, X } from "lucide-react";
import React, { useState, useEffect } from "react";

import { useAttendance } from "./hooks/useAttendance.js";
import { client } from "./services/api.js";
import Layout from "./components/Layout.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import RequestForm from "./pages/RequestForm.jsx";
import RequestDetail from "./pages/RequestDetail.jsx";
import CoursesPage from "./pages/CoursesPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import GuidePage from "./pages/GuidePage.jsx";
import { Note, ErrorText } from "./components/UI.jsx";
import { visible } from "./lib/domain.js";
export default function App() {
  const store = useAttendance(),
    [demo, setDemo] = useState(false),
    [page, setPage] = useState("dashboard"),
    [modal, setModal] = useState(null);
  useEffect(() => {
    setModal(null);
    setPage(
      store.role === "team"
        ? "team"
        : store.role === "professor"
          ? "class"
          : "dashboard",
    );
  }, [store.role, store.me?.id]);
  useEffect(() => {
    if (page.startsWith("request:")) {
      setModal({ type: "detail", id: page.slice(8) });
      setPage("dashboard");
    }
  }, [page]);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("request");
    if (
      id &&
      store.db &&
      store.me &&
      store.db.requests.some(
        (r) =>
          r.id === id &&
          store.me.roles.some((role) => visible(r, role, store.me.id)),
      )
    )
      setModal({ type: "detail", id });
  }, [store.me?.id, Boolean(store.db)]);
  if (
    (store.live && !store.session && !store.loading) ||
    (!store.live && !demo)
  )
    return <AuthPage live={store.live} onDemo={() => setDemo(true)} />;
  if (store.loading)
    return (
      <div role="status" className="p-16 text-center">
        <RefreshCw className="mx-auto mb-4 h-6 w-6 animate-spin text-brand" />
        서비스를 불러오는 중…
      </div>
    );
  if (!store.db || !store.me)
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-bold">자료를 불러오지 못했습니다</h1>
        <ErrorText value={store.error} />
        <button className="btn primary" onClick={store.refresh}>
          다시 시도
        </button>
        {store.live && (
          <button
            className="btn secondary ml-3"
            onClick={() => client.auth.signOut()}
          >
            로그아웃
          </button>
        )}
      </main>
    );
  if (store.live && store.me.accountStatus !== "활성")
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="mb-5 text-2xl font-bold">교수 계정 승인 대기</h1>
        <Note>
          공식 이메일 인증을 완료했습니다. 관리자에게 명단·소속·역할 확인 및
          계정 활성화를 요청하세요. 이름 선택이나 이메일 인증만으로 승인 권한을
          얻지 않습니다.
        </Note>
        <p className="my-5 text-sm">현재 상태: {store.me.accountStatus}</p>
        <button className="btn primary" onClick={store.refresh}>
          승인 상태 새로고침
        </button>
        <button
          className="btn secondary ml-3"
          onClick={() => client.auth.signOut()}
        >
          로그아웃
        </button>
      </main>
    );
  const needsProfile = store.role === "student" && !store.me.profileCompleted;
  const detail = modal?.id
    ? store.db.requests.find(
        (r) =>
          r.id === modal.id &&
          store.me.roles.some((role) => visible(r, role, store.me.id)),
      )
    : null;
  const professorProfile = store.role !== "student" && page === "profile";
  function newRequest() {
    if (needsProfile) {
      setPage("profile");
      store.setNotice("학생 기본 정보를 먼저 등록하세요.");
    } else setModal({ type: "form" });
  }
  return (
    <>
      <Layout
        store={store}
        page={needsProfile ? "profile" : page}
        setPage={setPage}
        onNew={newRequest}
        onExit={() => setDemo(false)}
      >
        <ErrorText value={store.error} />
        {needsProfile || (page === "profile" && store.role === "student") ? (
          <ProfilePage
            key={store.me.id}
            store={store}
            onDone={() => setPage("dashboard")}
          />
        ) : (
          <>
            {["dashboard", "team", "class"].includes(page) && (
              <DashboardPage
                key={page + store.me.id}
                store={store}
                view={page}
                onOpen={(id) => setModal({ type: "detail", id })}
              />
            )}{" "}
            {page === "courses" &&
              ["professor", "admin"].includes(store.role) && (
                <CoursesPage store={store} />
              )}{" "}
            {page === "admin" && store.role === "admin" && (
              <AdminPage store={store} />
            )}{" "}
            {page === "guide" && <GuidePage />}
            {professorProfile && (
              <section className="panel max-w-2xl p-6">
                <h2 className="text-lg font-bold">교수 계정 정보</h2>
                <dl className="mt-5 space-y-4">
                  {Object.entries({
                    성명: store.me.name,
                    "소속 RC": store.me.rc,
                    "공식 이메일": store.me.email || "미확인",
                    학부: store.me.department || "자료 필요",
                    "계정 상태": store.me.accountStatus,
                    "교수 고유 ID": store.me.id,
                  }).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-muted">{k}</dt>
                      <dd className="mt-1 break-all text-sm">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 text-xs leading-relaxed text-muted">
                  공식 이메일·소속·역할 변경은 관리자 명단 검증을 거칩니다.
                </p>
              </section>
            )}
          </>
        )}
      </Layout>
      {modal?.type === "form" && store.role === "student" && !needsProfile && (
        <RequestForm
          store={store}
          existing={detail}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "detail" && detail && (
        <RequestDetail
          store={store}
          request={detail}
          view={page}
          onClose={() => setModal(null)}
          onEdit={() => setModal({ type: "form", id: detail.id })}
        />
      )}
      {store.notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-[80] flex w-[calc(100%-32px)] max-w-xl -translate-x-1/2 items-start gap-3 rounded-lg border border-line bg-white p-4 text-sm shadow-lg"
        >
          <p className="flex-1 leading-relaxed">{store.notice}</p>
          <button aria-label="알림 닫기" onClick={() => store.setNotice("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
