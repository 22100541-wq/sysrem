import React, { useState, useEffect, useRef } from "react";
import { live, client, api } from "../services/api.js";
import { load, action, courses, KEY } from "../services/local.js";
import { fileStore, inspect } from "../services/files.js";
import { initial } from "../data/demo.js";
import { uid } from "../lib/domain.js";
export function useAttendance() {
  const [db, setDb] = useState(null),
    [role, setRole] = useState("student"),
    [profId, setProfId] = useState("demo-prof-3");
  const [session, setSession] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const busy = useRef(false);
  async function refresh() {
    try {
      const d = live ? await api("state") : load();
      if (!live) d.courses = courses(d);
      setDb(d);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (!live) {
      refresh();
      return;
    }
    let mounted = true;
    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session) refresh();
      else setLoading(false);
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, s) => {
      if (!mounted) return;
      setSession(s);
      if (s) setTimeout(refresh, 0);
      else {
        setDb(null);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden && !busy.current && (!live || session)) refresh();
    }, 12000);
    const f = (e) => {
      if (!live && e.key === KEY) refresh();
    };
    window.addEventListener("storage", f);
    return () => {
      clearInterval(t);
      window.removeEventListener("storage", f);
    };
  }, [session]);
  useEffect(() => {
    if (live && db?.me && !db.me.roles.includes(role)) setRole(db.me.roles[0]);
  }, [db?.me?.id, role]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 6000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const me = live
    ? db?.me
    : role === "student"
      ? db?.students[0]
      : role === "admin"
        ? {
            id: "demo-admin",
            name: "관리자",
            roles: ["admin"],
            accountStatus: "활성",
          }
        : db?.professors.find((p) => p.id === profId);
  async function act(name, args = {}) {
    if (busy.current) throw Error("이전 요청을 처리 중입니다.");
    busy.current = true;
    try {
      if (live) await api(name, args);
      else await action(name, args, { ...me, role });
      await refresh();
      setNotice(
        live
          ? "서버에 반영했습니다."
          : "브라우저 시연에 반영했습니다. 실제 이메일은 발송하지 않았습니다.",
      );
    } finally {
      busy.current = false;
    }
  }
  async function upload(file, kind) {
    const mime = await inspect(file, kind === "manual"),
      key = `${me.id}/${kind}/${uid()}.${mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg"}`;
    if (live) {
      const { error } = await client.storage
        .from("evidence")
        .upload(key, file, { contentType: mime, upsert: false });
      if (error) throw error;
    } else await fileStore("put", key, file);
    return { key, name: file.name, mime, size: file.size, kind };
  }
  async function getFile(key) {
    if (live) {
      const q = await client.storage.from("evidence").download(key);
      if (q.error) throw q.error;
      return q.data;
    }
    const b = await fileStore("get", key);
    if (!b) throw Error("실제 파일을 찾을 수 없습니다.");
    return b;
  }
  async function discard(key) {
    if (live) await client.storage.from("evidence").remove([key]);
    else await fileStore("delete", key);
  }
  async function reset() {
    if (live) throw Error("운영 자료는 초기화할 수 없습니다.");
    await fileStore("clear");
    localStorage.setItem(KEY, JSON.stringify(initial()));
    await refresh();
  }
  return {
    db,
    me,
    role,
    setRole,
    profId,
    setProfId,
    session,
    live,
    loading,
    error,
    notice,
    setNotice,
    refresh,
    act,
    upload,
    getFile,
    discard,
    reset,
  };
}
