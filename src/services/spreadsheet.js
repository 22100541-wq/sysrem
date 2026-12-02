export const headers = {
  professors: [
    "교수번호",
    "성명",
    "RC",
    "학부",
    "이메일",
    "내선번호",
    "연구실",
    "HeadMaster",
    "원본출처",
    "공식출처",
    "확인날짜",
    "권한",
  ],
  majors: ["전공번호", "학부", "전공명", "학부코드", "출처", "확인날짜"],
  courses: [
    "강의번호",
    "과목코드",
    "과목명",
    "영어과목명",
    "교수번호",
    "구분",
    "학부",
    "카테고리",
    "세부전공",
    "분반",
    "학년도",
    "학기",
    "학점",
    "강의실",
  ],
  rc: ["학번", "성명", "RC"],
};

export async function readSpreadsheet(file, importKind) {
  if (file.size > 5242880) throw Error("5MB 이하의 CSV·Excel을 사용하세요.");
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" }),
    matrix = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1,
      defval: "",
      raw: false,
    });
  const h = matrix[0]?.map((v) => String(v).trim());
  if (!h || headers[importKind].some((v) => !h.includes(v)))
    throw Error("다운로드한 양식의 열 이름을 사용하세요.");
  if (matrix.length > 5001) throw Error("최대 5,000행입니다.");
  const list = matrix
    .slice(1)
    .filter((row) => row.some((v) => String(v).trim()))
    .map((row) => {
      const get = (k) => String(row[h.indexOf(k)] || "").trim(),
        id = get(headers[importKind][0]);
      if (!id) throw Error("식별번호가 없는 행이 있습니다.");
      if (importKind === "professors")
        return {
          id,
          name: get("성명"),
          rc: get("RC"),
          department: get("학부"),
          email: get("이메일").toLowerCase(),
          extension: get("내선번호"),
          office: get("연구실"),
          headMaster: ["예", "true", "1"].includes(get("HeadMaster")),
          imageSource: get("원본출처"),
          officialSource: get("공식출처"),
          verifiedAt: get("확인날짜"),
          roles: get("권한")
            .split(",")
            .map((v) => v.trim()),
          accountStatus: "미가입",
          emailVerified: false,
        };
      if (importKind === "majors")
        return {
          id,
          department: get("학부"),
          name: get("전공명"),
          departmentCode: get("학부코드"),
          sourceUrl: get("출처"),
          verifiedAt: get("확인날짜"),
          isActive: true,
        };
      if (importKind === "rc") return { id, name: get("성명"), rc: get("RC") };
      return {
        id,
        code: get("과목코드"),
        name: get("과목명"),
        englishName: get("영어과목명"),
        professorId: get("교수번호"),
        category: get("구분"),
        department: get("학부"),
        categoryName: get("카테고리"),
        major: get("세부전공"),
        section: get("분반"),
        year: get("학년도"),
        semester: get("학기"),
        credits: get("학점"),
        room: get("강의실"),
        times: [],
        registrationStatus: "공식 데이터 등록 완료",
        isActive: true,
      };
    });
  if (new Set(list.map((v) => v.id)).size !== list.length)
    throw Error("파일 내 식별번호 중복을 정리하세요.");
  return list;
}
