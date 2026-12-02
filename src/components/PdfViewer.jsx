import { Download, Minus, Plus } from "lucide-react";
import PdfPage from "./PdfPage.jsx";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import React, { useEffect, useRef, useState } from "react";

import { download } from "../lib/domain.js";
GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export default function PdfViewer({
  blob,
  name = "공인출석계.pdf",
  target,
  onSign,
}) {
  const [doc, setDoc] = useState(null),
    [scale, setScale] = useState(0.85),
    [error, setError] = useState(""),
    [url, setUrl] = useState("");
  const frame = useRef();
  useEffect(() => {
    let active = true,
      task;
    setDoc(null);
    setError("");
    const u = URL.createObjectURL(blob);
    setUrl(u);
    blob
      .arrayBuffer()
      .then((bytes) => {
        if (!active) return;
        task = getDocument({ data: new Uint8Array(bytes) });
        return task.promise;
      })
      .then((v) => {
        if (active) setDoc(v);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      task?.destroy();
      URL.revokeObjectURL(u);
    };
  }, [blob]);
  return (
    <section className="overflow-hidden rounded border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="PDF 축소"
            onClick={() => setScale((v) => Math.max(0.4, v - 0.15))}
            className="p-1"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="text-xs">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            aria-label="PDF 확대"
            className="p-1"
            onClick={() => setScale((v) => Math.min(1.8, v + 0.15))}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn secondary"
            onClick={() => download(blob, name)}
          >
            <Download className="h-3.5 w-3.5" />
            다운로드
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              try {
                frame.current.contentWindow.focus();
                frame.current.contentWindow.print();
              } catch {
                window.open(url, "_blank", "noopener");
              }
            }}
          >
            인쇄
          </button>
        </div>
      </div>
      <div className="max-h-[650px] overflow-y-auto bg-slate-200 p-2 sm:p-5">
        {error ? (
          <p role="alert">{error}</p>
        ) : !doc ? (
          <p role="status" className="p-6 text-center text-sm">
            PDF 불러오는 중…
          </p>
        ) : (
          Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage
              key={i}
              doc={doc}
              index={i}
              scale={scale}
              target={target}
              onSign={onSign}
            />
          ))
        )}
      </div>
      <iframe ref={frame} title="PDF 인쇄 문서" src={url} className="hidden" />
      <p className="bg-white p-3 text-[11px] text-muted">
        서명은 PDF 좌표로 삽입됩니다. 인쇄가 차단되면 다운로드 후 PDF 뷰어에서
        인쇄하세요.
      </p>
    </section>
  );
}
