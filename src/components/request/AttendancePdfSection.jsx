import { Trash2 } from "lucide-react";
import React from "react";

export default function AttendancePdfSection({
  f,
  add,
  setPreview,
  change,
  busy,
}) {
  return (
    <section>
      <h3 className="mb-4 font-bold">5. 공인출석계 PDF 직접 첨부</h3>
      <input
        aria-label="공인출석계 PDF"
        type="file"
        accept=".pdf"
        disabled={busy}
        className="field"
        onChange={(e) => {
          if (e.target.files.length) add(e.target.files, "manual");
          e.target.value = "";
        }}
      />
      {f.manual && (
        <div className="mt-3 flex justify-between gap-3">
          <button
            type="button"
            className="break-all text-sm text-brand"
            onClick={() => setPreview(f.manual)}
          >
            {f.manual.name}
          </button>
          <button
            type="button"
            aria-label="공인출석계 첨부 삭제"
            onClick={() => change("manual", null)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}
