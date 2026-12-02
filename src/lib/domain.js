export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(
    new Date(),
  );
export const RC = [
  "장기려 RC",
  "토레이 RC",
  "카이퍼 RC",
  "손양원 RC",
  "열송학사 RC",
  "카마이클 RC",
  "로뎀 RC",
  "RC 미소속",
];
export const ROLES = {
  student: "학생",
  team: "팀교수",
  professor: "수업 교수님",
  admin: "관리자",
};
export const REASONS = [
  ["1", "직계가족의 사망 및 이와 동등한 사고"],
  ["2", "학생의 질병 또는 부상으로 인한 입원 및 통원치료"],
  ["3", "병역판정검사, 예비군 훈련 등 병역의무"],
  ["4", "군제대 복학 시 개강 후 4주이내 복학자"],
  ["5", "교육실습, 현장실습, 국내외 학술대회 또는 회의참가 등의 교육활동"],
  ["6", "정부, 지방자치단체, 공공기관 및 산하 기관 공식 요청 및 행사 참가"],
  ["7", "국제회합 및 이에 준하는 학생활동"],
  [
    "8",
    "졸업예정자로서 국가, 기업체의 채용 또는 대학원 진학 시험에 응시하는 사유",
  ],
  ["9", "졸업예정자(7학기 이상 등록자)의 조기취업 등으로 인한 사유"],
  ["0", "기타 총장이 허가하는 경우"],
].map(([code, description]) => ({ code, description }));
export const SETTINGS = {
  reasons: REASONS,
  rcOptions: RC,
  templateVersion: "학생프로젝트-3.0",
  departmentRule: "majorDepartment",
  departmentOverride: "",
  mailMode: "test",
  allowAutoPdf: false,
};
export function date(v) {
  return v
    ? new Date(v.length === 10 ? v + "T12:00:00" : v).toLocaleDateString(
        "ko-KR",
      )
    : "미등록";
}
export function state(r) {
  if (r.withdrawn) return "신청 취소";
  if (
    r.teamReview.status === "반려" ||
    r.reviews.some((v) => v.status === "반려")
  )
    return "반려";
  if (
    r.teamReview.status === "보완 요청" ||
    r.reviews.some((v) => v.status === "보완 요청")
  )
    return "보완 요청";
  if (r.teamReview.status !== "승인 완료") return "팀교수 검토 중";
  return r.reviews.length &&
    r.reviews.every((v) => ["확인 완료", "승인 완료"].includes(v.status))
    ? "최종 확인 완료"
    : "수업별 확인 중";
}
export const editable = (r) =>
  !r.withdrawn &&
  (r.teamReview.status === "검토 중" || state(r) === "보완 요청");
export const visible = (r, role, id) =>
  role === "admin" ||
  (role === "student" && r.studentId === id) ||
  (role === "team" && r.teamReview.professorId === id) ||
  (role === "professor" &&
    r.teamReview.status === "승인 완료" &&
    r.reviews.some((v) => v.professorId === id));
export function validateProfile(f, majors, rcs) {
  for (const k of [
    "name",
    "studentNumber",
    "rc",
    "year",
    "firstMajorId",
    "secondMajorId",
  ])
    if (!String(f[k] || "").trim())
      throw Error("필수 학생 정보를 모두 입력하세요.");
  if (!/^\d{6,12}$/.test(f.studentNumber))
    throw Error("학번은 숫자 6~12자리로 입력하세요.");
  if (!["1", "2", "3", "4", "5"].includes(String(f.year)))
    throw Error("학년을 선택하세요.");
  if (!rcs.includes(f.rc)) throw Error("RC를 확인하세요.");
  const specials = ["undecided", "none"];
  for (const id of [f.firstMajorId, f.secondMajorId])
    if (
      !specials.includes(id) &&
      !majors.some((m) => m.id === id && m.isActive !== false)
    )
      throw Error("등록된 전공을 선택하세요.");
  if (!specials.includes(f.firstMajorId) && f.firstMajorId === f.secondMajorId)
    throw Error("1전공과 2전공은 중복될 수 없습니다.");
}
export function profileData(f, majors) {
  const find = (id) => majors.find((m) => m.id === id);
  const name = (id) =>
    id === "undecided"
      ? "전공 미정"
      : id === "none"
        ? "해당 없음"
        : find(id)?.name || "";
  return {
    ...f,
    major1: name(f.firstMajorId),
    major2: name(f.secondMajorId),
    majorDepartment: find(f.firstMajorId)?.department || "전공 미정",
    department: find(f.firstMajorId)?.department || "전공 미정",
  };
}
export function validateCourse(f) {
  for (const k of [
    "year",
    "semester",
    "category",
    "department",
    "code",
    "name",
    "englishName",
    "credits",
    "section",
    "room",
  ])
    if (!String(f[k] ?? "").trim())
      throw Error("강의 필수 항목을 모두 입력하세요.");
  if (
    !/^\d{4}$/.test(String(f.year)) ||
    Number(f.year) < 2000 ||
    Number(f.year) > 2100
  )
    throw Error("학년도를 확인하세요.");
  if (!["교양", "전공"].includes(f.category))
    throw Error("교양 또는 전공을 선택하세요.");
  if (!["1학기", "여름학기", "2학기", "겨울학기"].includes(f.semester))
    throw Error("학기를 확인하세요.");
  if (
    !Number.isFinite(Number(f.credits)) ||
    Number(f.credits) < 0 ||
    Number(f.credits) > 30
  )
    throw Error("학점을 확인하세요.");
  if (
    !Array.isArray(f.times) ||
    !f.times.length ||
    f.times.some(
      (t) =>
        !["월", "화", "수", "목", "금", "토", "일"].includes(t.day) ||
        !/^\d{2}:\d{2}$/.test(t.start) ||
        !/^\d{2}:\d{2}$/.test(t.end) ||
        t.start >= t.end,
    )
  )
    throw Error("수업 요일과 시작·종료 시간을 확인하세요.");
}
export const courseKey = (c) =>
  [c.year, c.semester, c.code.trim().toUpperCase(), c.section.trim()].join("|");
export function validateRequest(f, student, db) {
  if (!student.profileCompleted)
    throw Error("학생 기본 정보 등록을 먼저 완료하세요.");
  if (!db.settings.reasons.some((r) => r.code === f.reasonCode))
    throw Error("사유를 선택하세요.");
  if (!f.note?.trim() || f.note.length > 3000)
    throw Error("구체적 사유는 1~3,000자입니다.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(f.start) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(f.end) ||
    f.start > f.end
  )
    throw Error("공인출석 기간을 확인하세요.");
  if (
    !db.professors.some(
      (p) =>
        p.id === f.teamId &&
        p.roles.includes("team") &&
        p.rc === f.rc &&
        p.accountStatus === "활성",
    )
  )
    throw Error("선택한 RC의 활성 팀교수를 선택하세요.");
  if (!f.classes?.length || f.classes.length > 30)
    throw Error("수업은 1~30개 선택하세요.");
  const seen = new Set();
  for (const row of f.classes) {
    const c = db.courses.find(
      (c) =>
        c.id === row.courseId &&
        c.isActive !== false &&
        [
          "공식 데이터 등록 완료",
          "등록 승인 완료",
          "교수님 직접 등록",
        ].includes(c.registrationStatus),
    );
    if (!c || String(c.year) !== String(f.year) || c.semester !== f.semester)
      throw Error("해당 학기의 검증된 수업과 분반을 선택하세요.");
    if (seen.has(c.id)) throw Error("동일 분반을 중복 신청할 수 없습니다.");
    seen.add(c.id);
    const dates = String(row.dates)
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    if (
      !dates.length ||
      dates.some(
        (d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || d < f.start || d > f.end,
      )
    )
      throw Error("실제 결석 날짜는 신청 기간 안이어야 합니다.");
  }
  if (!f.manual) throw Error("공인출석계 PDF를 첨부하세요.");
  if (!f.evidence?.length || f.evidence.length > 10)
    throw Error("증빙자료는 1~10개 첨부하세요.");
  if (!/^data:image\/png;base64,/.test(f.studentSignature || ""))
    throw Error("이번 제출본에 학생이 직접 서명하세요.");
}
export function buildRequest(f, student, db, old) {
  const reason = db.settings.reasons.find((r) => r.code === f.reasonCode);
  const prior = old ? (({ history, ...rest }) => rest)(old) : null;
  return {
    id: old?.id || uid(),
    revision: (old?.revision || 0) + 1,
    studentId: student.id,
    studentName: student.name,
    studentSnapshot: JSON.parse(JSON.stringify(student)),
    year: String(f.year),
    semester: f.semester,
    rc: f.rc,
    reasonCode: reason.code,
    reasonDescription: reason.description,
    reasonSnapshot: structuredClone(db.settings.reasons),
    note: f.note.trim(),
    reason: f.note.trim().slice(0, 100),
    start: f.start,
    end: f.end,
    submitted: today(),
    updatedAt: now(),
    manual: f.manual,
    evidence: f.evidence,
    studentSignature: f.studentSignature,
    templateVersion: db.settings.templateVersion,
    teamName: db.professors.find((p) => p.id === f.teamId)?.name,
    teamReview: { professorId: f.teamId, status: "검토 중", feedback: "" },
    artifacts: {},
    withdrawn: false,
    reviews: f.classes.map((row) => {
      const c = db.courses.find((c) => c.id === row.courseId);
      return {
        ...c,
        courseId: c.id,
        courseName: c.name,
        dates: row.dates
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        status: "전달 대기",
        feedback: "",
      };
    }),
    history: old ? [prior, ...(old.history || [])] : [],
  };
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function csv(rows, name) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  download(
    new Blob(
      ["\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
    name,
  );
}
