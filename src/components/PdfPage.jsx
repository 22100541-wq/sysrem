import React, { useEffect, useRef, useState } from "react";

export default function PdfPage({ doc, index, scale, target, onSign }) {
  const ref = useRef(),
    [dimensions, setDimensions] = useState(null);
  useEffect(() => {
    let active = true,
      task;
    doc.getPage(index + 1).then(async (p) => {
      if (!active) return;
      const view = p.getViewport({ scale }),
        base = p.getViewport({ scale: 1 }),
        ratio = Math.min(window.devicePixelRatio || 1, 2);
      const c = ref.current;
      c.width = view.width * ratio;
      c.height = view.height * ratio;
      setDimensions({
        width: view.width,
        baseWidth: base.width,
        baseHeight: base.height,
      });
      task = p.render({
        canvasContext: c.getContext("2d"),
        viewport: view,
        transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      });
      try {
        await task.promise;
      } catch (e) {
        if (e.name !== "RenderingCancelledException") console.error(e);
      }
    });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [doc, index, scale]);
  return (
    <div
      className="pdf relative mx-auto mb-4 max-w-full bg-white"
      style={{ width: dimensions?.width }}
    >
      <canvas ref={ref} aria-label={`${index + 1}쪽 PDF`} />
      {target?.pageIndex === index && onSign && dimensions && (
        <button
          type="button"
          onClick={onSign}
          className="absolute border-2 border-dashed border-brand bg-brand-light/90 text-xs font-bold text-brand"
          style={{
            left: (target.x / dimensions.baseWidth) * 100 + "%",
            top:
              ((dimensions.baseHeight - target.y - target.h) /
                dimensions.baseHeight) *
                100 +
              "%",
            width: (target.w / dimensions.baseWidth) * 100 + "%",
            height: (target.h / dimensions.baseHeight) * 100 + "%",
          }}
        >
          지정된 팀교수 서명란 · 눌러서 서명
        </button>
      )}
    </div>
  );
}
