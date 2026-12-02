import { Trash2, Upload } from "lucide-react";
import React from "react";
import { Note } from "../UI.jsx";

export default function EvidenceSection({ f, add, setPreview, change, busy }) {
  return (
    <section>
      <h3 className="mb-4 font-bold">6. 증빙자료 · 별도 보관</h3>
      {f.reasonCode === "9" && (
        <div className="mb-3">
          <Note>
            조기취업인 경우 재직증명서, 건강보험자격득실확인서(직장가입자) 첨부
          </Note>
        </div>
      )}
      <div
        className="rounded border border-dashed border-slate-400 bg-paper p-6 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!busy) add(e.dataTransfer.files, "evidence");
        }}
      >
        <Upload className="mx-auto mb-3 h-6 w-6 text-muted" />
        <p className="text-sm">파일을 놓거나 다른 파일을 추가하세요.</p>
        <p className="my-2 text-xs text-muted">
          PDF, JPG, JPEG, PNG · 각 10MB 이하 · 최대 10개
        </p>
        <label className="btn secondary cursor-pointer">
          다른 파일 추가
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              add(e.target.files, "evidence");
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <ul className="divide-y divide-line">
        {f.evidence.map((file, i) => (
          <li key={file.key || i} className="flex justify-between gap-3 py-3">
            <button
              type="button"
              className="min-w-0 truncate text-sm text-brand"
              onClick={() => setPreview(file)}
            >
              {file.name}
            </button>
            <button
              type="button"
              aria-label={file.name + " 삭제"}
              onClick={() =>
                change(
                  "evidence",
                  f.evidence.filter((_, j) => j !== i),
                )
              }
            >
              <Trash2 className="h-4 w-4 text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
