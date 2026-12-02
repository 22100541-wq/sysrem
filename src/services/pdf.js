async function getBrowserRuntime() {
  const [PDFLib, { default: fontkit }] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  return { PDFLib, fontkit };
}

let fontTask;
async function fontData() {
  if (!fontTask)
    fontTask = fetch(`${import.meta.env.BASE_URL}fonts/NanumGothic-Regular.ttf`)
      .then((r) => {
        if (!r.ok) throw Error("한글 글꼴을 불러오지 못했습니다.");
        return r.arrayBuffer();
      })
      .catch((e) => {
        fontTask = null;
        throw e;
      });
  return fontTask;
}
export async function digest(bytes) {
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}
export async function prepareDocument(request, manual, runtime) {
  const { PDFLib, fontkit } = runtime ?? (await getBrowserRuntime());
  const { PDFDocument, rgb } = PDFLib;
  const doc = await PDFDocument.load(manual);
  if (doc.getPageCount() > 20)
    throw Error("공인출석계 PDF는 20쪽 이하로 첨부하세요.");
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await fontData(), { subset: true });
  const source = request.studentSnapshot;
  let page, y;
  const text = (s, x, py, size = 10) =>
    page.drawText(String(s || ""), {
      x,
      y: py,
      size,
      font,
      color: rgb(0, 0, 0),
    });
  function newPage() {
    page = doc.addPage([595.28, 841.89]);
    y = 720;
    text("공인출석계 제출·서명 확인서", 135, 775, 19);
    text(
      "학생 프로젝트 부속 문서 · 학교 공식 발급·결재 문서 아님",
      110,
      749,
      9,
    );
  }
  function para(s, size = 10) {
    for (const line of String(s).split("\n")) {
      let row = "";
      for (const ch of line) {
        if (row && font.widthOfTextAtSize(row + ch, size) > 480) {
          if (y < 90) newPage();
          text(row, 55, y, size);
          y -= 17;
          row = "";
        }
        row += ch;
      }
      if (y < 90) newPage();
      text(row, 55, y, size);
      y -= 18;
    }
  }
  newPage();
  para(`신청번호: ${request.id} / ${request.revision}차`);
  para(
    `학생: ${source.name} / 학번: ${source.studentNumber} / 학년: ${source.year}`,
  );
  para(
    `학부: ${source.majorDepartment || source.department} / RC: ${source.rc}`,
  );
  para(`1전공: ${source.major1} / 2전공: ${source.major2 || "해당 없음"}`);
  para(`기간: ${request.start} ~ ${request.end}`);
  para(
    `공인출석 사유: 제${request.reasonCode}호 · ${request.reasonDescription}`,
  );
  para(`구체적 사유: ${request.note}`);
  para(
    "학생이 직접 첨부한 공인출석계의 원문 페이지는 앞쪽에 보존되어 있습니다.",
  );
  para(
    "본 부속 문서는 서명·전달 이력 확인용이며 공식 공인출석계 자동 발급이 아닙니다.",
  );
  para("첨부: 증빙자료 별도 보관");
  if (request.reasonCode === "9")
    para(
      "조기취업인 경우 재직증명서, 건강보험자격득실확인서(직장가입자) 첨부",
      9,
    );
  if (y < 270) newPage();
  y -= 15;
  para(`신청 날짜: ${request.submitted}`);
  text(`학생 이름: ${source.name}`, 55, y - 15, 11);
  const img = await doc.embedPng(request.studentSignature),
    fit = img.scaleToFit(120, 45);
  page.drawImage(img, {
    x: 340,
    y: y - 35,
    width: fit.width,
    height: fit.height,
  });
  y -= 92;
  const target = {
    pageIndex: doc.getPageCount() - 1,
    x: 55,
    y: y - 90,
    w: 480,
    h: 85,
  };
  page.drawRectangle({
    x: target.x,
    y: target.y,
    width: target.w,
    height: target.h,
    borderWidth: 0.8,
    borderColor: rgb(0, 0, 0),
  });
  text("팀교수 별도 서명란", 65, target.y + 64, 11);
  text(request.teamName || "담당 팀교수", 65, target.y + 38, 10);
  text("담당·팀장·처장의 결재 권한을 대체하지 않습니다.", 65, target.y + 13, 8);
  text(`${request.id} / ${request.revision}차`, 55, 28, 8);
  const bytes = await doc.save();
  return { bytes, target, hash: await digest(bytes) };
}
export async function signDocument(
  original,
  target,
  signature,
  name,
  at,
  runtime,
) {
  if (!/^data:image\/png;base64,/.test(signature || ""))
    throw Error("직접 서명이 필요합니다.");
  const { PDFLib, fontkit } = runtime ?? (await getBrowserRuntime());
  const { PDFDocument, rgb } = PDFLib;
  const doc = await PDFDocument.load(original);
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await fontData(), { subset: true });
  const page = doc.getPages()[target.pageIndex];
  if (!page) throw Error("서명 위치가 유효하지 않습니다.");
  const img = await doc.embedPng(signature),
    fit = img.scaleToFit(140, 43);
  page.drawImage(img, {
    x: target.x + 285,
    y: target.y + 27,
    width: fit.width,
    height: fit.height,
  });
  page.drawText(`${name} / ${at.slice(0, 10)}`, {
    x: target.x + 265,
    y: target.y + 10,
    size: 8,
    font,
    color: rgb(0, 0, 0),
  });
  const bytes = await doc.save();
  return { bytes, hash: await digest(bytes) };
}
