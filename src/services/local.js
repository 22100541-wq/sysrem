import { initial, demoCourses } from "../data/demo.js";
import {
  SETTINGS,
  uid,
  now,
  profileData,
  validateProfile,
  validateCourse,
  courseKey,
  validateRequest,
  buildRequest,
  state,
  visible,
  editable,
} from "../lib/domain.js";
import { fileStore } from "./files.js";
import { prepareDocument, signDocument, digest } from "./pdf.js";
export const KEY = "handong-attendance-local-v4";
export function load() {
  const text = localStorage.getItem(KEY);
  if (!text) return initial();
  const d = JSON.parse(text),
    seed = initial();
  d.settings = { ...SETTINGS, ...d.settings, allowAutoPdf: false };
  for (const k of [
    "students",
    "professors",
    "courses",
    "requests",
    "mails",
    "logs",
    "rc",
    "majors",
    "registrations",
    "profileChanges",
  ])
    d[k] = d[k] || seed[k];
  d.archives = d.archives || {};
  d.students = d.students.map((s) => ({
    ...s,
    firstMajorId: s.firstMajorId || "undecided",
    secondMajorId: s.secondMajorId || "none",
    profileCompleted: s.profileCompleted ?? Boolean(s.studentNumber),
    accountStatus: "활성",
  }));
  d.professors = d.professors.map((p) => ({
    ...p,
    accountStatus: p.accountStatus || "활성",
  }));
  const test = d.professors.find(
    (p) => p.id === "TEST-PROF-001" || p.id === "demo-prof-test",
  );
  if (test) {
    test.email = "22100541@handong.ac.kr";
    test.test = true;
  } else d.professors.push(seed.professors[3]);
  return d;
}
export const courses = (d) =>
  [...demoCourses, ...d.courses].filter(
    (c, i, a) => a.findIndex((v) => v.id === c.id) === i,
  );
function alert(d, r, target, kind) {
  if (
    d.mails.some(
      (m) =>
        m.requestId === r.id &&
        m.revision === r.revision &&
        m.target === target &&
        m.kind === kind,
    )
  )
    return;
  d.mails.unshift({
    id: uid(),
    at: now(),
    requestId: r.id,
    revision: r.revision,
    target,
    kind,
    status: "내부 알림 · 이메일 미발송",
  });
}
export async function action(name, args, actor) {
  const d = load(),
    admin = actor.role === "admin",
    r = d.requests.find((v) => v.id === args.id);
  const requireRole = (role) => {
    if (actor.role !== role && !admin)
      throw Error("현재 역할로 처리할 수 없습니다.");
  };
  if (name === "profile") {
    requireRole("student");
    validateProfile(args, d.majors, d.settings.rcOptions);
    if (
      d.students.some(
        (s) => s.id !== actor.id && s.studentNumber === args.studentNumber,
      )
    )
      throw Error("이미 등록된 학번입니다.");
    const old = d.students.find((s) => s.id === actor.id);
    if (old.profileCompleted && old.studentNumber !== args.studentNumber)
      throw Error("학번 변경은 관리자 확인 요청으로 진행하세요.");
    const next = profileData(args, d.majors);
    Object.assign(old, next, {
      id: actor.id,
      email: old.email,
      roles: old.roles,
      profileCompleted: true,
      profileCompletedAt: old.profileCompletedAt || now(),
      updatedAt: now(),
    });
  } else if (name === "studentNumberRequest") {
    requireRole("student");
    if (!/^\d{6,12}$/.test(args.studentNumber))
      throw Error("변경할 학번을 확인하세요.");
    d.profileChanges.unshift({
      id: uid(),
      userId: actor.id,
      name: actor.name,
      studentNumber: args.studentNumber,
      status: "검증 대기",
      at: now(),
    });
  } else if (name === "profileDecision") {
    requireRole("admin");
    const change = d.profileChanges.find((v) => v.id === args.id);
    if (!change || change.status !== "검증 대기")
      throw Error("대기 중인 변경 요청이 아닙니다.");
    if (args.approve) {
      if (
        d.students.some(
          (s) =>
            s.id !== change.userId && s.studentNumber === change.studentNumber,
        )
      )
        throw Error("중복 학번입니다.");
      d.students.find((s) => s.id === change.userId).studentNumber =
        change.studentNumber;
    }
    change.status = args.approve ? "승인 완료" : "반려";
  } else if (name === "courseSave") {
    requireRole("professor");
    validateCourse(args);
    const old = d.courses.find((c) => c.id === args.id);
    if (old && !admin && old.professorId !== actor.id)
      throw Error("본인 강의만 수정할 수 있습니다.");
    const c = {
      ...args,
      id: args.id || uid(),
      professorId: admin ? args.professorId : actor.id,
      isActive: true,
      isTest: true,
      registrationStatus: "교수님 직접 등록",
    };
    if (courses(d).some((v) => v.id !== c.id && courseKey(v) === courseKey(c)))
      throw Error("동일 학년도·학기·과목코드·분반이 이미 등록되어 있습니다.");
    d.courses = old
      ? d.courses.map((v) => (v.id === c.id ? c : v))
      : [c, ...d.courses];
  } else if (name === "courseDisable") {
    requireRole("professor");
    const c = d.courses.find((c) => c.id === args.id);
    if (!c || (!admin && c.professorId !== actor.id))
      throw Error("본인 강의만 관리할 수 있습니다.");
    c.isActive = false;
    c.registrationStatus = "비활성화";
  } else if (name === "claimCourse") {
    requireRole("professor");
    const c = courses(d).find((c) => c.id === args.id);
    if (!c) throw Error("수업이 없습니다.");
    if (
      d.registrations.some(
        (v) =>
          v.courseId === c.id &&
          v.professorId === actor.id &&
          v.status === "검증 대기",
      )
    )
      throw Error("이미 요청한 강의입니다.");
    d.registrations.unshift({
      id: uid(),
      type: "담당 강의 추가",
      courseId: c.id,
      professorId: actor.id,
      name: c.name,
      data: c,
      status: "검증 대기",
      at: now(),
    });
  } else if (name === "registrationDecision") {
    requireRole("admin");
    const reg = d.registrations.find((v) => v.id === args.id);
    if (!reg || reg.status !== "검증 대기")
      throw Error("검증 대기 요청이 아닙니다.");
    if (!args.approve && !args.reason?.trim())
      throw Error("반려 사유를 입력하세요.");
    reg.status = args.approve ? "승인 완료" : "반려";
    reg.rejectionReason = args.reason || "";
    if (args.approve) {
      const c = {
        ...reg.data,
        professorId: reg.professorId,
        registrationStatus: "등록 승인 완료",
        isActive: true,
      };
      const old = d.courses.find((v) => v.id === c.id);
      d.courses = old
        ? d.courses.map((v) => (v.id === c.id ? c : v))
        : [...d.courses, c];
    }
  } else if (name === "accountDecision") {
    requireRole("admin");
    const p = d.professors.find((p) => p.id === args.id);
    if (!p) throw Error("계정을 찾을 수 없습니다.");
    p.accountStatus = args.approve ? "활성" : "반려";
  } else if (name === "submit") {
    requireRole("student");
    if (
      r &&
      (r.studentId !== actor.id || !editable(r) || args.revision !== r.revision)
    )
      throw Error("현재 수정할 수 없는 신청입니다.");
    const s = d.students.find((s) => s.id === actor.id),
      catalog = { ...d, courses: courses(d) };
    validateRequest(args, s, catalog);
    const next = buildRequest(args, s, catalog, r);
    const manual = await fileStore("get", args.manual.key);
    if (!manual) throw Error("공인출석계 파일이 없습니다.");
    const prepared = await prepareDocument(next, await manual.arrayBuffer());
    const key = `${actor.id}/original/${next.id}-v${next.revision}.pdf`;
    await fileStore(
      "put",
      key,
      new Blob([prepared.bytes], { type: "application/pdf" }),
    );
    next.signatureTarget = prepared.target;
    next.artifacts.original = {
      key,
      name: `${next.id}_v${next.revision}_original.pdf`,
      hash: prepared.hash,
      mime: "application/pdf",
    };
    d.requests = r
      ? d.requests.map((v) => (v.id === r.id ? next : v))
      : [next, ...d.requests];
    alert(d, next, args.teamId, "팀교수 서명 승인 요청");
  } else if (["team", "course", "withdraw"].includes(name)) {
    if (!r || r.withdrawn || args.revision !== r.revision)
      throw Error("신청 상태 또는 제출 차수가 변경되었습니다.");
    if (name === "team") {
      requireRole("team");
      if (
        r.teamReview.professorId !== actor.id ||
        r.teamReview.status !== "검토 중"
      )
        throw Error("담당 팀교수의 검토 대기 신청이 아닙니다.");
      if (!["승인 완료", "보완 요청", "반려"].includes(args.decision))
        throw Error("처리 결과를 확인하세요.");
      if (args.decision === "승인 완료") {
        const f = r.artifacts.original,
          b = await fileStore("get", f.key);
        const bytes = await b.arrayBuffer();
        if ((await digest(bytes)) !== f.hash)
          throw Error("원본 PDF 무결성 검사 실패");
        const at = now(),
          signed = await signDocument(
            bytes,
            r.signatureTarget,
            args.signature,
            actor.name,
            at,
          );
        const key = `${actor.id}/team-signed/${r.id}-v${r.revision}.pdf`;
        await fileStore(
          "put",
          key,
          new Blob([signed.bytes], { type: "application/pdf" }),
        );
        r.artifacts.signed = {
          key,
          name: `${r.id}_v${r.revision}_team_signed.pdf`,
          hash: signed.hash,
          mime: "application/pdf",
        };
        Object.assign(r.teamReview, {
          signature: args.signature,
          signerName: actor.name,
          approvedAt: at,
          rc: actor.rc,
        });
        [...new Set(r.reviews.map((v) => v.professorId))].forEach((id) =>
          alert(d, r, id, "서명본 수업별 확인 요청"),
        );
      } else if (!args.feedback?.trim())
        throw Error("보완·반려 사유를 입력하세요.");
      Object.assign(r.teamReview, {
        status: args.decision,
        feedback: args.feedback || "",
      });
      r.reviews.forEach(
        (v) =>
          (v.status = args.decision === "승인 완료" ? "검토 중" : "전달 대기"),
      );
      alert(d, r, r.studentId, "팀교수 " + args.decision);
    } else if (name === "course") {
      requireRole("professor");
      const c = r.reviews.find(
        (v) => v.courseId === args.courseId && v.professorId === actor.id,
      );
      if (!c || r.teamReview.status !== "승인 완료" || c.status !== "검토 중")
        throw Error("처리 가능한 담당 수업이 아닙니다.");
      if (!["확인 완료", "보완 요청", "반려"].includes(args.decision))
        throw Error("처리 결과를 확인하세요.");
      if (args.decision !== "확인 완료" && !args.feedback?.trim())
        throw Error("검토 사유를 입력하세요.");
      Object.assign(c, {
        status: args.decision,
        feedback: args.feedback || "",
        updatedAt: now(),
      });
      alert(d, r, r.studentId, c.courseName + " · " + args.decision);
    } else {
      requireRole("student");
      if (
        r.studentId !== actor.id ||
        ["최종 확인 완료", "반려"].includes(state(r))
      )
        throw Error("취소할 수 없는 신청입니다.");
      r.withdrawn = true;
      alert(d, r, r.teamReview.professorId, "학생 신청 취소");
    }
  } else if (name === "archive") {
    if (
      args.ids.some((id) => {
        const r = d.requests.find((r) => r.id === id);
        return (
          !r ||
          !visible(r, actor.role, actor.id) ||
          !["최종 확인 완료", "반려", "신청 취소"].includes(state(r))
        );
      })
    )
      throw Error("완료·반려·취소 항목만 내 목록에서 삭제할 수 있습니다.");
    d.archives[actor.id] = [
      ...new Set([...(d.archives[actor.id] || []), ...args.ids]),
    ];
  } else if (name === "restore") {
    d.archives[actor.id] = [];
  } else if (name === "settings") {
    requireRole("admin");
    d.settings = { ...d.settings, ...args, allowAutoPdf: false };
  } else if (name === "import") {
    requireRole("admin");
    if (!["courses", "professors", "majors", "rc"].includes(args.kind))
      throw Error("등록 종류를 확인하세요.");
    const map = new Map(d[args.kind].map((v) => [v.id, v]));
    args.rows.forEach((v) => map.set(v.id, { ...map.get(v.id), ...v }));
    d[args.kind] = [...map.values()];
  } else if (name === "assign") {
    requireRole("admin");
    const s = d.students.find((s) => s.id === args.studentId);
    if (!s) throw Error("학생이 없습니다.");
    s.teamId = args.teamId;
  } else throw Error("지원하지 않는 작업입니다.");
  d.logs.unshift({
    id: uid(),
    at: now(),
    actor: actor.name,
    action: name,
    requestId: r?.id || "",
    description: args.decision || args.kind || "자료 변경",
  });
  localStorage.setItem(KEY, JSON.stringify(d));
  return d;
}
