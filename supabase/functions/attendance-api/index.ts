import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import * as PDFLib from "https://esm.sh/pdf-lib@1.17.1";
import fontkit from "https://esm.sh/@pdf-lib/fontkit@1.1.1";
import {
  SETTINGS,
  RC,
  validateProfile,
  profileData,
  validateCourse,
  validateRequest,
  buildRequest,
  visible,
  state,
  editable,
} from "../_shared/domain.js";
import { prepareDocument, signDocument, digest } from "../_shared/pdf.js";

const runtime = { PDFLib, fontkit };
const env = (key: string) => Deno.env.get(key) || "";
const test = () => env("TEST_MODE") === "true";
function must(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function check(q: any) {
  if (q.error) throw Error(q.error.message);
  return q.data;
}
function mask(email: string) {
  const [a, b] = email.split("@");
  return a.slice(0, Math.min(2, a.length)) + "***@" + b;
}
async function hash(id: string, code: string) {
  must(env("OTP_SECRET").length >= 32, "서버 인증 비밀값 설정이 필요합니다.");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env("OTP_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return [
    ...new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode(id + ":" + code),
      ),
    ),
  ]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
function randomCode() {
  const a = new Uint32Array(1),
    limit = Math.floor(4294967296 / 1000000) * 1000000;
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= limit);
  return String(a[0] % 1000000).padStart(6, "0");
}
async function sendMail(to: string, subject: string, text: string, id: string) {
  must(
    env("RESEND_API_KEY") && env("MAIL_FROM"),
    "이메일 발송 설정이 필요합니다.",
  );
  const q = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env("RESEND_API_KEY"),
      "Content-Type": "application/json",
      "Idempotency-Key": id,
    },
    body: JSON.stringify({ from: env("MAIL_FROM"), to: [to], subject, text }),
  });
  must(q.ok, "이메일 발송에 실패했습니다. 잠시 후 다시 요청하세요.");
}
function profile(p: any) {
  return {
    ...p.data,
    id: p.id,
    name: p.name,
    email: p.email,
    emailVerified: p.email_verified,
    roles: p.roles,
    accountStatus: p.account_status,
    studentNumber: p.student_number || p.data?.studentNumber || "",
  };
}
Deno.serve(async (req) => {
  const origin = env("APP_ORIGIN");
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers":
      "authorization,apikey,x-client-info,content-type,x-cron-secret",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  };
  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST")
    return reply({ error: "허용하지 않는 요청입니다." }, 405);
  if (req.headers.get("origin") && req.headers.get("origin") !== origin)
    return reply({ error: "허용되지 않은 출처입니다." }, 403);
  const db = createClient(
    env("SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
  );
  const generated: string[] = [];
  try {
    must(
      Number(req.headers.get("content-length") || 0) < 2500000,
      "요청 크기가 너무 큽니다.",
    );
    const body = await req.json(),
      action = body.action,
      args = body.args || {};
    const cron =
      action === "dispatch" &&
      env("CRON_SECRET").length >= 32 &&
      req.headers.get("x-cron-secret") === env("CRON_SECRET");
    let raw: any = null,
      me: any = null;
    const publicActions = ["catalog", "otpSend", "otpVerify", "register"];
    if (
      (!publicActions.includes(action) && !cron) ||
      (action === "otpSend" && args.kind === "emailChange")
    ) {
      const token = (req.headers.get("authorization") || "").replace(
        /^Bearer /,
        "",
      );
      const auth = await db.auth.getUser(token);
      must(!auth.error && auth.data.user, "로그인이 필요합니다.");
      raw = check(
        await db
          .from("att_profiles")
          .select("*")
          .eq("id", auth.data.user!.id)
          .single(),
      );
      me = profile(raw);
      must(me.emailVerified, "이메일 인증이 필요합니다.");
      if (action !== "state")
        must(me.accountStatus === "활성", "관리자 승인 후 이용할 수 있습니다.");
    }
    const admin = me?.roles.includes("admin");
    const settingsRow = check(
      await db.from("att_settings").select("data").eq("id", true).maybeSingle(),
    );
    const settings = {
      ...SETTINGS,
      ...settingsRow?.data,
      allowAutoPdf: false,
      rcOptions: (settingsRow?.data?.rcOptions || RC).filter(
        (v: string) => test() || v !== "로뎀 RC",
      ),
    };
    const allProfiles = async () =>
      check(await db.from("att_profiles").select("*"));
    const audit = async (description: string, requestId?: string) =>
      check(
        await db
          .from("att_events")
          .insert({
            actor_id: me?.id || null,
            action,
            description,
            request_id: requestId || null,
          }),
      );
    if (action === "catalog") {
      const rows = check(await db.from("att_directory").select("*"));
      return reply({
        rcOptions: settings.rcOptions,
        professors: rows
          .filter((p: any) => (test() || !p.test) && p.email)
          .map((p: any) => ({
            id: p.id,
            name: p.name,
            rc: p.rc,
            department: p.metadata?.department || "",
            maskedEmail: mask(p.email),
            test: p.test,
          })),
      });
    }
    if (action === "otpSend") {
      must(
        ["student", "professor", "emailChange"].includes(args.kind),
        "가입 유형을 확인하세요.",
      );
      let email = "",
        professorId = null;
      if (args.kind === "professor") {
        const p = check(
          await db
            .from("att_directory")
            .select("*")
            .eq("id", args.professorId)
            .single(),
        );
        must(
          p && (!p.test || test()) && p.email,
          "이메일이 확인된 교수님을 선택하세요.",
        );
        email = p.email.toLowerCase();
        professorId = p.id;
      } else {
        must(
          /^[A-Za-z0-9._+-]{1,64}$/.test(args.emailId || ""),
          "학교 이메일 아이디만 입력하세요.",
        );
        email = (args.emailId + "@handong.ac.kr").toLowerCase();
      }
      must(
        !check(
          await db
            .from("att_profiles")
            .select("id")
            .ilike("email", email)
            .maybeSingle(),
        ),
        "이미 가입한 이메일입니다. 로그인하거나 관리자에게 문의하세요.",
      );
      const id = crypto.randomUUID(),
        code = randomCode();
      check(
        await db.rpc("att_begin_challenge", {
          p_id: id,
          p_email: email,
          p_kind: args.kind,
          p_professor: professorId,
          p_actor: me?.id || null,
          p_hash: await hash(id, code),
        }),
      );
      try {
        await sendMail(
          email,
          "공인출석계 이메일 인증번호",
          `인증번호: ${code}\n유효시간: 5분\n요청하지 않았다면 이 메일을 무시하세요.\n학교 공식 서비스가 아닌 개발 프로젝트의 인증입니다.`,
          `attendance-otp/${id}`,
        );
      } catch (e) {
        await db
          .from("att_challenges")
          .update({ consumed_at: new Date().toISOString() })
          .eq("id", id);
        throw e;
      }
      return reply({
        id,
        expiresAt: new Date(Date.now() + 300000).toISOString(),
        resendAt: new Date(Date.now() + 60000).toISOString(),
      });
    }
    if (action === "otpVerify") {
      must(/^\d{6}$/.test(args.code || ""), "6자리 인증번호를 입력하세요.");
      const result = check(
        await db.rpc("att_check_challenge", {
          p_id: args.challengeId,
          p_hash: await hash(args.challengeId, args.code),
        }),
      );
      must(result.ok, result.message);
      return reply({ ok: true });
    }
    if (action === "register") {
      must(args.consent === true, "개인정보 처리 안내에 동의하세요.");
      must(
        typeof args.password === "string" &&
          args.password.length >= 12 &&
          args.password.length <= 128 &&
          /[A-Za-z]/.test(args.password) &&
          /\d/.test(args.password),
        "비밀번호는 영문·숫자를 포함해 12~128자로 설정하세요.",
      );
      const c = check(
        await db.rpc("att_consume_challenge", {
          p_id: args.challengeId,
          p_kind: "register",
          p_actor: null,
        }),
      );
      if (c.kind === "professor") {
        const p = check(
          await db
            .from("att_directory")
            .select("*")
            .eq("id", c.professor_id)
            .single(),
        );
        must(
          p && p.email.toLowerCase() === c.email && (!p.test || test()),
          "교수 정보가 변경되었습니다. 다시 인증하세요.",
        );
      } else
        must(c.email.endsWith("@handong.ac.kr"), "학교 이메일만 허용합니다.");
      const q = await db.auth.admin.createUser({
        email: c.email,
        password: args.password,
        email_confirm: true,
        app_metadata: {
          attendance_verified: true,
          attendance_kind: c.kind,
          directory_id: c.professor_id,
        },
        user_metadata: { consented_at: new Date().toISOString() },
      });
      if (q.error)
        throw Error(
          "계정을 생성하지 못했습니다. 중복 계정을 확인한 후 다시 인증하세요.",
        );
      return reply({ ok: true });
    }
    if (action === "emailChange") {
      must(me.roles.includes("student"), "학생 계정만 변경할 수 있습니다.");
      const c = check(
        await db.rpc("att_consume_challenge", {
          p_id: args.challengeId,
          p_kind: "emailChange",
          p_actor: me.id,
        }),
      );
      must(c.email.endsWith("@handong.ac.kr"), "학교 이메일만 허용합니다.");
      const q = await db.auth.admin.updateUserById(me.id, {
        email: c.email,
        email_confirm: true,
      });
      if (q.error) throw q.error;
      await audit("학교 이메일 재인증 변경");
      return reply({ ok: true });
    }
    if (action === "state") {
      if (me.accountStatus !== "활성")
        return reply({
          me,
          settings,
          students: [],
          professors: [],
          courses: [],
          requests: [],
          mails: [],
          logs: [],
          archives: {},
          rc: [],
          majors: [],
          registrations: [],
          profileChanges: [],
        });
      const people = await allProfiles(),
        professors = people
          .filter(
            (p: any) =>
              p.roles.some((r: string) => ["team", "professor"].includes(r)) &&
              (test() || p.data?.rc !== "로뎀 RC"),
          )
          .map(profile);
      const qs = check(
        await db
          .from("att_requests")
          .select("*")
          .order("updated_at", { ascending: false }),
      );
      const requests = qs
        .map((q: any) => q.document)
        .filter((r: any) =>
          me.roles.some((role: string) => visible(r, role, me.id)),
        )
        .map((r: any) => {
          if (
            admin ||
            r.studentId === me.id ||
            r.teamReview.professorId === me.id
          )
            return r;
          return {
            ...r,
            reviews: r.reviews.filter((v: any) => v.professorId === me.id),
            history: [],
            studentSignature: undefined,
            teamReview: { ...r.teamReview, signature: undefined },
          };
        });
      const available = check(await db.from("att_courses").select("*")).filter(
        (c: any) =>
          admin ||
          c.professor_id === me.id ||
          (c.data.isActive !== false &&
            [
              "공식 데이터 등록 완료",
              "등록 승인 완료",
              "교수님 직접 등록",
            ].includes(c.data.registrationStatus)),
      );
      const registrations = check(
        await db.from("att_registrations").select("*"),
      )
        .filter((r: any) => admin || r.professor_id === me.id)
        .map((r: any) => ({
          id: r.id,
          professorId: r.professor_id,
          courseId: r.course_id,
          name: r.data.name,
          type: r.type,
          data: r.data,
          status: r.status,
          rejectionReason: r.rejection_reason,
          at: r.at,
        }));
      const mails = check(
        await db
          .from("att_outbox")
          .select("*")
          .order("at", { ascending: false })
          .limit(1000),
      )
        .filter((m: any) => admin || m.target === me.id)
        .map((m: any) => ({
          id: m.id,
          target: m.target,
          requestId: m.request_id,
          revision: m.revision,
          kind: m.kind,
          status: m.status,
          at: m.at,
          lastError: admin ? m.last_error : undefined,
        }));
      const logs = check(
        await db
          .from("att_events")
          .select("*")
          .order("at", { ascending: false })
          .limit(2000),
      )
        .filter(
          (l: any) =>
            admin ||
            l.actor_id === me.id ||
            requests.some((r: any) => r.id === l.request_id),
        )
        .map((l: any) => ({
          id: l.id,
          at: l.at,
          requestId: l.request_id,
          actor: people.find((p: any) => p.id === l.actor_id)?.name || "시스템",
          action: l.action,
          description: l.description,
        }));
      let directory: any[] = [];
      if (admin)
        directory = check(await db.from("att_directory").select("*"))
          .filter((p: any) => !people.some((v: any) => v.directory_id === p.id))
          .map((p: any) => ({
            ...p.metadata,
            id: p.id,
            name: p.name,
            email: p.email,
            rc: p.rc,
            roles: p.roles,
            test: p.test,
            accountStatus: "미가입",
          }));
      return reply({
        me,
        settings,
        students: admin
          ? people.filter((p: any) => p.roles.includes("student")).map(profile)
          : [],
        professors: [
          ...professors.map((p: any) => ({
            ...p,
            email: admin || p.id === me.id ? p.email : "",
          })),
          ...directory,
        ],
        courses: available.map((c: any) => c.data),
        requests,
        registrations,
        mails,
        logs,
        archives: { [me.id]: raw.archives },
        rc: admin
          ? check(await db.from("att_rc").select("data")).map(
              (r: any) => r.data,
            )
          : [],
        majors: check(await db.from("att_majors").select("data")).map(
          (r: any) => r.data,
        ),
        profileChanges: admin
          ? check(await db.from("att_profile_changes").select("*")).map(
              (r: any) => ({
                id: r.id,
                userId: r.user_id,
                name: people.find((p: any) => p.id === r.user_id)?.name,
                studentNumber: r.student_number,
                status: r.status,
                at: r.at,
              }),
            )
          : [],
      });
    }
    if (action === "profile") {
      must(me.roles.includes("student"), "학생 계정만 등록할 수 있습니다.");
      const majors = check(await db.from("att_majors").select("data")).map(
        (r: any) => r.data,
      );
      validateProfile(args, majors, settings.rcOptions);
      if (me.profileCompleted)
        must(
          args.studentNumber === me.studentNumber,
          "학번 변경은 관리자 확인 요청이 필요합니다.",
        );
      const fields = [
        "name",
        "studentNumber",
        "rc",
        "year",
        "firstMajorId",
        "secondMajorId",
      ];
      const safe: any = {};
      for (const k of fields) {
        safe[k] = String(args[k] || "").trim();
        must(safe[k].length <= 120, "입력 길이를 확인하세요.");
      }
      const data = profileData(safe, majors);
      check(
        await db
          .from("att_profiles")
          .update({
            name: data.name,
            student_number: data.studentNumber,
            data: {
              ...raw.data,
              ...data,
              profileCompleted: true,
              profileCompletedAt:
                raw.data.profileCompletedAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          })
          .eq("id", me.id),
      );
      await audit("학생 기본 정보 저장");
      return reply({ ok: true });
    }
    if (action === "studentNumberRequest") {
      must(
        me.roles.includes("student") && /^\d{6,12}$/.test(args.studentNumber),
        "변경 학번을 확인하세요.",
      );
      check(
        await db
          .from("att_profile_changes")
          .insert({ user_id: me.id, student_number: args.studentNumber }),
      );
      return reply({ ok: true });
    }
    if (action === "profileDecision") {
      must(admin, "관리자 권한이 필요합니다.");
      const c = check(
        await db
          .from("att_profile_changes")
          .select("*")
          .eq("id", args.id)
          .eq("status", "검증 대기")
          .single(),
      );
      if (args.approve) {
        const p = check(
          await db
            .from("att_profiles")
            .select("data")
            .eq("id", c.user_id)
            .single(),
        );
        check(
          await db
            .from("att_profiles")
            .update({
              student_number: c.student_number,
              data: {
                ...p.data,
                studentNumber: c.student_number,
                updatedAt: new Date().toISOString(),
              },
            })
            .eq("id", c.user_id),
        );
      }
      check(
        await db
          .from("att_profile_changes")
          .update({ status: args.approve ? "승인 완료" : "반려" })
          .eq("id", c.id)
          .eq("status", "검증 대기"),
      );
      await audit("학번 변경 검증");
      return reply({ ok: true });
    }
    if (action === "accountDecision") {
      must(admin, "관리자 권한이 필요합니다.");
      const p = check(
        await db.from("att_profiles").select("*").eq("id", args.id).single(),
      );
      must(
        p.roles.some((r: string) => ["team", "professor"].includes(r)),
        "교수 계정을 선택하세요.",
      );
      must(
        p.email_verified && p.directory_id,
        "공식 명단·이메일 인증을 확인하세요.",
      );
      check(
        await db
          .from("att_profiles")
          .update({ account_status: args.approve ? "활성" : "반려" })
          .eq("id", p.id),
      );
      await audit("교수 계정 " + (args.approve ? "활성" : "반려"));
      return reply({ ok: true });
    }
    if (["courseSave", "courseDisable", "claimCourse"].includes(action)) {
      must(
        admin || me.roles.includes("professor"),
        "활성 교수 계정이 필요합니다.",
      );
      const old = check(
        await db
          .from("att_courses")
          .select("*")
          .eq("id", args.id)
          .maybeSingle(),
      );
      if (action === "courseDisable") {
        must(
          old && (admin || old.professor_id === me.id),
          "본인 강의만 비활성화할 수 있습니다.",
        );
        check(
          await db
            .from("att_courses")
            .update({
              data: {
                ...old.data,
                isActive: false,
                registrationStatus: "비활성화",
              },
            })
            .eq("id", old.id),
        );
      } else {
        if (action === "claimCourse") must(old, "등록된 개설 강의가 아닙니다.");
        else {
          must(
            !old || admin || old.professor_id === me.id,
            "본인 강의만 수정할 수 있습니다.",
          );
          validateCourse(args);
        }
        const data =
          action === "claimCourse"
            ? { ...old.data }
            : Object.fromEntries(
                [
                  "id",
                  "year",
                  "semester",
                  "category",
                  "department",
                  "categoryName",
                  "major",
                  "code",
                  "name",
                  "englishName",
                  "credits",
                  "section",
                  "room",
                  "times",
                  "englishLecture",
                  "note",
                ].map((k) => [k, args[k] ?? ""]),
              );
        data.professorId = me.id;
        data.id = args.id;
        if (action === "claimCourse" && old.professor_id === me.id)
          return reply({ ok: true });
        const existing = check(await db.from("att_courses").select("*")).find(
          (c: any) =>
            c.id !== data.id &&
            String(c.data.year) === String(data.year) &&
            c.data.semester === data.semester &&
            c.data.code.trim().toUpperCase() ===
              data.code.trim().toUpperCase() &&
            c.data.section === data.section,
        );
        must(!existing, "동일 학년도·학기·과목코드·분반이 있습니다.");
        const pending = check(
          await db
            .from("att_registrations")
            .select("id")
            .eq("course_id", data.id)
            .eq("professor_id", me.id)
            .eq("status", "검증 대기"),
        );
        must(!pending.length, "이미 관리자 검증 대기 중입니다.");
        if (test() && me.rc === "로뎀 RC") {
          check(
            await db
              .from("att_courses")
              .upsert({
                id: data.id,
                professor_id: me.id,
                data: {
                  ...data,
                  isActive: true,
                  isTest: true,
                  registrationStatus: "교수님 직접 등록",
                },
              }),
          );
        } else
          check(
            await db
              .from("att_registrations")
              .insert({
                professor_id: me.id,
                course_id: data.id,
                type:
                  action === "claimCourse"
                    ? "담당 강의 추가"
                    : old
                      ? "강의 정보 수정"
                      : "신규 강의 등록",
                data,
              }),
          );
      }
      await audit("교수 강의 등록·관리");
      return reply({ ok: true });
    }
    if (action === "registrationDecision") {
      must(admin, "관리자 권한이 필요합니다.");
      check(
        await db.rpc("att_course_decision", {
          p_actor: me.id,
          p_id: args.id,
          p_approve: Boolean(args.approve),
          p_reason: String(args.reason || ""),
        }),
      );
      return reply({ ok: true });
    }
    if (["submit", "team", "course", "withdraw"].includes(action)) {
      const old = args.id
        ? check(
            await db
              .from("att_requests")
              .select("*")
              .eq("id", args.id)
              .maybeSingle(),
          )
        : null;
      let payload: any;
      const get = async (key: string) =>
        check(await db.storage.from("evidence").download(key));
      const put = async (key: string, bytes: Uint8Array) => {
        check(
          await db.storage
            .from("evidence")
            .upload(key, bytes, {
              contentType: "application/pdf",
              upsert: false,
            }),
        );
        generated.push(key);
      };
      async function verifyFile(meta: any, kind: string) {
        must(
          meta &&
            typeof meta.key === "string" &&
            meta.key.startsWith(`${me.id}/${kind}/`),
          "본인 업로드 파일만 제출할 수 있습니다.",
        );
        const blob = await get(meta.key);
        must(blob.size > 0 && blob.size <= 10485760, "파일 크기를 확인하세요.");
        const a = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
        const pdf = a[0] === 37 && a[1] === 80 && a[2] === 68 && a[3] === 70,
          png = a[0] === 137 && a[1] === 80 && a[2] === 78 && a[3] === 71,
          jpg = a[0] === 255 && a[1] === 216 && a[2] === 255;
        must(
          kind === "manual" ? pdf : pdf || png || jpg,
          "지원하지 않는 파일 형식입니다.",
        );
        return {
          key: meta.key,
          name: String(meta.name || "첨부파일").slice(0, 240),
          mime: pdf ? "application/pdf" : png ? "image/png" : "image/jpeg",
          size: blob.size,
          kind,
          hash: await digest(await blob.arrayBuffer()),
        };
      }
      if (action === "submit") {
        must(
          me.roles.includes("student") && me.profileCompleted,
          "기본 정보를 등록한 학생만 제출할 수 있습니다.",
        );
        if (args.id)
          must(
            old &&
              old.student_id === me.id &&
              old.revision === args.revision &&
              editable(old.document),
            "현재 수정할 수 없는 신청입니다.",
          );
        if (old)
          must(
            old.team_id === args.teamId,
            "기존 담당 팀교수는 유지해야 합니다.",
          );
        const professors = (await allProfiles())
          .filter((p: any) => p.account_status === "활성")
          .map(profile);
        const courses = check(await db.from("att_courses").select("data")).map(
          (v: any) => v.data,
        );
        const source = { settings, professors, courses };
        validateRequest(args, me, source);
        must(
          args.studentSignature.length < 1000000,
          "서명 데이터가 너무 큽니다.",
        );
        payload = buildRequest(args, me, source, old?.document);
        payload.manual = await verifyFile(args.manual, "manual");
        payload.evidence = [];
        for (const f of args.evidence)
          payload.evidence.push(await verifyFile(f, "evidence"));
        const pdf = await prepareDocument(
          payload,
          await (await get(payload.manual.key)).arrayBuffer(),
          runtime,
        );
        const key = `${me.id}/original/${payload.id}-v${payload.revision}-${crypto.randomUUID()}.pdf`;
        await put(key, pdf.bytes);
        payload.signatureTarget = pdf.target;
        payload.artifacts.original = {
          key,
          name: `${payload.id}_v${payload.revision}_original.pdf`,
          hash: pdf.hash,
          mime: "application/pdf",
        };
      } else {
        must(
          old && old.revision === args.revision,
          "신청 상태가 변경되었습니다.",
        );
        payload = {
          id: args.id,
          revision: args.revision,
          courseId: args.courseId,
          decision: args.decision,
          feedback: String(args.feedback || "").trim(),
        };
        must(payload.feedback.length <= 2000, "의견은 2,000자 이하입니다.");
        if (
          ["team", "course"].includes(action) &&
          !["승인 완료", "확인 완료"].includes(args.decision)
        )
          must(payload.feedback, "검토 사유가 필요합니다.");
        if (action === "team" && args.decision === "승인 완료") {
          must(
            me.roles.includes("team") &&
              old.team_id === me.id &&
              old.document.teamReview.status === "검토 중",
            "담당 팀교수 검토 대상이 아닙니다.",
          );
          must(
            typeof args.signature === "string" &&
              args.signature.length < 1000000 &&
              /^data:image\/png;base64,/.test(args.signature),
            "직접 서명이 필요합니다.",
          );
          const original = old.document.artifacts.original,
            bytes = await (await get(original.key)).arrayBuffer();
          must(
            (await digest(bytes)) === original.hash,
            "원본 PDF 무결성 검사 실패",
          );
          const pdf = await signDocument(
            bytes,
            old.document.signatureTarget,
            args.signature,
            me.name,
            new Date().toISOString(),
            runtime,
          );
          const key = `${me.id}/team-signed/${old.id}-v${old.revision}-${crypto.randomUUID()}.pdf`;
          await put(key, pdf.bytes);
          payload.signature = args.signature;
          payload.signed = {
            key,
            name: `${old.id}_v${old.revision}_team_signed.pdf`,
            hash: pdf.hash,
            mime: "application/pdf",
          };
        }
      }
      const result = check(
        await db.rpc("att_commit_v3", {
          p_actor: me.id,
          p_action: action,
          p_args: payload,
        }),
      );
      return reply(result);
    }
    if (action === "archive" || action === "restore") {
      let archives = [];
      if (action === "archive") {
        must(
          Array.isArray(args.ids) && args.ids.length <= 1000,
          "선택 개수를 확인하세요.",
        );
        const rows = check(
          await db.from("att_requests").select("document").in("id", args.ids),
        );
        must(rows.length === args.ids.length, "신청서를 확인하세요.");
        for (const q of rows)
          must(
            me.roles.some((role: string) => visible(q.document, role, me.id)) &&
              ["최종 확인 완료", "반려", "신청 취소"].includes(
                state(q.document),
              ),
            "완료·반려·취소 내역만 숨길 수 있습니다.",
          );
        archives = [...new Set([...raw.archives, ...args.ids])];
      }
      check(await db.from("att_profiles").update({ archives }).eq("id", me.id));
      return reply({ ok: true });
    }
    if (action === "dispatch") {
      must(admin || cron, "발송 처리 권한이 없습니다.");
      return reply(await dispatch(db));
    }
    must(admin, "관리자 권한이 필요합니다.");
    if (action === "assign") {
      const s = check(
        await db
          .from("att_profiles")
          .select("*")
          .eq("id", args.studentId)
          .single(),
      );
      if (args.teamId) {
        const p = check(
          await db
            .from("att_profiles")
            .select("*")
            .eq("id", args.teamId)
            .single(),
        );
        must(
          p.roles.includes("team") && p.account_status === "활성",
          "활성 팀교수를 선택하세요.",
        );
      }
      check(
        await db
          .from("att_profiles")
          .update({ data: { ...s.data, teamId: args.teamId } })
          .eq("id", s.id),
      );
      return reply({ ok: true });
    }
    if (action === "settings") {
      must(
        Array.isArray(args.reasons) &&
          args.reasons.length === 10 &&
          new Set(args.reasons.map((r: any) => r.code)).size === 10 &&
          args.reasons.every(
            (r: any) => /^\d$/.test(r.code) && String(r.description).trim(),
          ),
        "제1~9호 및 제0호 설명을 확인하세요.",
      );
      check(
        await db
          .from("att_settings")
          .upsert({
            id: true,
            data: { ...settings, reasons: args.reasons, allowAutoPdf: false },
          }),
      );
      await audit("사유 규정 변경");
      return reply({ ok: true });
    }
    if (action === "import") {
      must(
        Array.isArray(args.rows) &&
          args.rows.length > 0 &&
          args.rows.length <= 5000,
        "등록 행 수를 확인하세요.",
      );
      if (args.kind === "professors") {
        const rows = args.rows.map((r: any) => {
          must(
            r.id &&
              r.name &&
              r.rc &&
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email) &&
              r.roles?.length &&
              r.roles.every((v: string) => ["team", "professor"].includes(v)),
            "교수 이름·RC·이메일·권한을 확인하세요.",
          );
          return {
            id: r.id,
            name: r.name,
            email: r.email.toLowerCase(),
            rc: r.rc,
            roles: r.roles,
            test: Boolean(r.test),
            metadata: {
              department: r.department,
              extension: r.extension,
              office: r.office,
              headMaster: r.headMaster,
              imageSource: r.imageSource,
              officialSource: r.officialSource,
              verifiedAt: r.verifiedAt,
            },
          };
        });
        check(await db.from("att_directory").upsert(rows));
      } else if (args.kind === "majors") {
        must(
          args.rows.every(
            (r: any) =>
              r.id &&
              r.department &&
              r.name &&
              /^https:\/\//.test(r.sourceUrl) &&
              r.verifiedAt,
          ),
          "학부·전공·공식 출처·확인 날짜를 입력하세요.",
        );
        check(
          await db
            .from("att_majors")
            .upsert(args.rows.map((r: any) => ({ id: r.id, data: r }))),
        );
      } else if (args.kind === "rc")
        check(
          await db
            .from("att_rc")
            .upsert(args.rows.map((r: any) => ({ id: r.id, data: r }))),
        );
      else if (args.kind === "courses") {
        const people = await allProfiles();
        must(
          args.rows.every(
            (r: any) =>
              r.id &&
              r.code &&
              r.name &&
              r.section &&
              r.year &&
              r.semester &&
              people.some(
                (p: any) =>
                  p.id === r.professorId && p.roles.includes("professor"),
              ),
          ),
          "강의 필수 정보와 교수 고유 ID를 확인하세요.",
        );
        check(
          await db
            .from("att_courses")
            .upsert(
              args.rows.map((r: any) => ({
                id: r.id,
                professor_id: r.professorId,
                data: r,
              })),
            ),
        );
      } else throw Error("등록 종류를 확인하세요.");
      await audit(`${args.kind} ${args.rows.length}건 등록`);
      return reply({ ok: true });
    }
    throw Error("지원하지 않는 작업입니다.");
  } catch (e) {
    if (generated.length)
      await db.storage
        .from("evidence")
        .remove(generated)
        .catch(() => {});
    return reply(
      { error: e instanceof Error ? e.message : "요청 처리에 실패했습니다." },
      400,
    );
  }
});

async function dispatch(db: any) {
  const production =
    env("MAIL_MODE") === "production" && env("SCHOOL_APPROVED") === "true";
  must(env("TEST_MAIL_TO") || production, "테스트 수신 주소가 필요합니다.");
  const jobs = check(await db.rpc("att_claim_mail"));
  let sent = 0,
    failed = 0;
  for (const job of jobs) {
    try {
      if (job.request_id) {
        const r = check(
          await db
            .from("att_requests")
            .select("revision,document")
            .eq("id", job.request_id)
            .single(),
        );
        if (r.revision !== job.revision || r.document.withdrawn) {
          check(
            await db
              .from("att_outbox")
              .update({ status: "이전 제출본 · 종료", locked_at: null })
              .eq("id", job.id),
          );
          continue;
        }
      }
      const p = check(
        await db.from("att_profiles").select("*").eq("id", job.target).single(),
      );
      must(p.email_verified, "수신 이메일 인증이 필요합니다.");
      const link =
        env("APP_ORIGIN") +
        (job.request_id
          ? "/?request=" + encodeURIComponent(job.request_id)
          : "/");
      await sendMail(
        production ? p.email : env("TEST_MAIL_TO"),
        (production ? "" : "[테스트] ") + "공인출석계 알림",
        `${job.kind}\n\n로그인 후 확인하세요.\n${link}\n\n민감한 PDF·증빙자료는 이메일에 첨부하지 않습니다.`,
        `attendance-notification/${job.id}`,
      );
      check(
        await db
          .from("att_outbox")
          .update({
            status: production ? "발송 완료" : "테스트 주소 발송 완료",
            locked_at: null,
            last_error: null,
          })
          .eq("id", job.id),
      );
      sent++;
    } catch (e) {
      await db
        .from("att_outbox")
        .update({
          status: job.attempts >= 5 ? "재시도 한도 초과" : "재시도",
          locked_at: null,
          last_error: e instanceof Error ? e.message : "발송 실패",
          available_at: new Date(
            Date.now() + 60000 * 2 ** job.attempts,
          ).toISOString(),
        })
        .eq("id", job.id);
      failed++;
    }
  }
  return { sent, failed };
}
