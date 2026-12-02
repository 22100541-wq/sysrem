import { describe, it, expect } from "vitest";
import {
  validateProfile,
  validateCourse,
  courseKey,
  REASONS,
  state,
  visible,
} from "../lib/domain.js";
describe("계정·강의·승인 규칙", () => {
  it("제0호를 문자열로 보존한다", () =>
    expect(REASONS.find((v) => v.code === "0")).toBeTruthy());
  it("동일 전공 중복을 차단한다", () => {
    const f = {
      name: "김민준",
      studentNumber: "22601432",
      rc: "카이퍼 RC",
      year: "2",
      firstMajorId: "m",
      secondMajorId: "m",
    };
    expect(() =>
      validateProfile(f, [{ id: "m", isActive: true }], ["카이퍼 RC"]),
    ).toThrow("중복");
  });
  it("학번으로 학년을 추정하지 않고 선택 값을 검사한다", () => {
    const f = {
      name: "김민준",
      studentNumber: "22601432",
      rc: "카이퍼 RC",
      year: "",
      firstMajorId: "undecided",
      secondMajorId: "none",
    };
    expect(() => validateProfile(f, [], ["카이퍼 RC"])).toThrow();
  });
  it("강의 중복 키는 학년도·학기·코드·분반이다", () => {
    expect(
      courseKey({
        year: "2026",
        semester: "2학기",
        code: " cs101 ",
        section: "01",
      }),
    ).toBe("2026|2학기|CS101|01");
  });
  it("강의 종료 시간이 빠르면 거절한다", () => {
    const f = {
      year: "2026",
      semester: "2학기",
      category: "전공",
      department: "공학",
      code: "CS101",
      name: "프로그래밍",
      englishName: "Programming",
      credits: "3",
      section: "01",
      room: "강의실",
      times: [{ day: "월", start: "11:00", end: "10:00" }],
    };
    expect(() => validateCourse(f)).toThrow("시간");
  });
  it("팀교수 승인 전 수업 교수에게 숨긴다", () => {
    expect(
      visible(
        {
          teamReview: { status: "검토 중", professorId: "t" },
          reviews: [{ professorId: "p" }],
        },
        "professor",
        "p",
      ),
    ).toBe(false);
  });
  it("모든 수업이 확인되어야 최종 완료된다", () => {
    const r = {
      teamReview: { status: "승인 완료" },
      reviews: [{ status: "확인 완료" }, { status: "검토 중" }],
    };
    expect(state(r)).toBe("수업별 확인 중");
    r.reviews[1].status = "확인 완료";
    expect(state(r)).toBe("최종 확인 완료");
  });
});
