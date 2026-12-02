import { RefreshCw } from "lucide-react";
import React, { useRef, useEffect } from "react";

export default function Signature({
  value,
  onChange,
  label = "직접 서명",
  disabled = false,
}) {
  const ref = useRef(),
    draw = useRef(false),
    ink = useRef(false),
    latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const c = ref.current;
    let active = true;
    const resize = () => {
      const r = c.getBoundingClientRect(),
        ratio = window.devicePixelRatio || 1;
      c.width = Math.round(r.width * ratio);
      c.height = Math.round(r.height * ratio);
      const ctx = c.getContext("2d");
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (latest.current) {
        const src = latest.current,
          img = new Image();
        img.onload = () => {
          if (active && latest.current === src)
            ctx.drawImage(img, 0, 0, r.width, r.height);
        };
        img.src = src;
      }
    };
    const o = new ResizeObserver(resize);
    o.observe(c);
    return () => {
      active = false;
      o.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!value) {
      const c = ref.current;
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
    }
  }, [value]);
  const point = (e) => {
    const r = ref.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  function end(e) {
    if (!draw.current) return;
    draw.current = false;
    if (ink.current) onChange(ref.current.toDataURL("image/png"));
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return (
    <div>
      <div className="mb-2 flex justify-between gap-2">
        <p className="text-sm font-semibold">{label}</p>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange("")}
          className="flex items-center gap-1 text-xs text-brand"
        >
          <RefreshCw className="h-3 w-3" />
          지우고 다시 서명
        </button>
      </div>
      <canvas
        ref={ref}
        aria-label={label + " 마우스·터치 입력"}
        className="signature rounded border border-slate-300"
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          draw.current = true;
          ink.current = false;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = ref.current.getContext("2d");
          ctx.beginPath();
          ctx.moveTo(...point(e));
        }}
        onPointerMove={(e) => {
          if (!draw.current) return;
          e.preventDefault();
          ink.current = true;
          const ctx = ref.current.getContext("2d");
          ctx.lineTo(...point(e));
          ctx.stroke();
        }}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <p className="mt-2 text-xs leading-relaxed text-muted">
        마우스 또는 터치로 직접 서명하세요. 다른 신청서에 자동 재사용하지
        않습니다. 인증서 기반 디지털 서명과는 다릅니다.
      </p>
    </div>
  );
}
