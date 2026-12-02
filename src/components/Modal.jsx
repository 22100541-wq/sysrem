import { X } from "lucide-react";
import React, { useEffect, useRef } from "react";

export function Modal({
  title,
  onClose,
  busy = false,
  wide = false,
  children,
}) {
  const ref = useRef(),
    cb = useRef(onClose),
    lock = useRef(busy),
    id = React.useId();
  cb.current = onClose;
  lock.current = busy;
  useEffect(() => {
    const opener = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current.focus();
    function key(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!lock.current) cb.current();
      }
      if (e.key === "Tab") {
        const a = [
          ...ref.current.querySelectorAll(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
          ),
        ].filter((v) => v.getClientRects().length);
        if (!a.length) {
          e.preventDefault();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === a[0] ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          a.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
          e.preventDefault();
          a[0].focus();
        }
      }
    }
    ref.current.addEventListener("keydown", key);
    const node = ref.current;
    return () => {
      node.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-5">
      <section
        ref={ref}
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={
          "flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-lg bg-white shadow-xl " +
          (wide ? "max-w-5xl" : "max-w-xl")
        }
      >
        <div className="flex items-center justify-between gap-4 border-b border-line p-5">
          <h2 id={id} className="text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            disabled={busy}
            aria-label="창 닫기"
            className="rounded p-1 hover:bg-paper"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}
