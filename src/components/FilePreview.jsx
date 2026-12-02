import React, { useEffect, useState } from "react";
import { Modal, ErrorText } from "./UI.jsx";
import PdfViewer from "./PdfViewer.jsx";
import { download } from "../lib/domain.js";
export default function FilePreview({ store, file, onClose }) {
  const [blob, setBlob] = useState(null),
    [url, setUrl] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      u;
    (async () => {
      try {
        const b = file.local || (await store.getFile(file.key));
        if (!active) return;
        setBlob(b);
        u = URL.createObjectURL(b);
        setUrl(u);
      } catch (e) {
        if (active) setError(e.message);
      }
    })();
    return () => {
      active = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [file.key, file.local]);
  return (
    <Modal title={file.name} onClose={onClose} wide>
      <ErrorText value={error} />
      {!blob && !error && <p role="status">파일 불러오는 중…</p>}
      {blob &&
        (/\.pdf$/i.test(file.name) || file.mime === "application/pdf" ? (
          <PdfViewer blob={blob} name={file.name} />
        ) : (
          <div>
            <img
              src={url}
              alt={file.name}
              className="max-h-[600px] w-full object-contain"
            />
            <button
              className="btn secondary mt-4"
              onClick={() => download(blob, file.name)}
            >
              이미지 다운로드
            </button>
          </div>
        ))}
    </Modal>
  );
}
