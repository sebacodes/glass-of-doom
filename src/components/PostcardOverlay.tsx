import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { THEME } from "../theme";

interface PostcardOverlayProps {
  visible: boolean;
  glassId: string | null;
}

function HandOpenIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M13 4 L20 4 L20 11"
        fill="none"
        stroke={THEME.ink}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 4 L10 14"
        stroke={THEME.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M17 13 L17 19 L5 19 L5 7 L11 7"
        fill="none"
        stroke={THEME.ink}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PostcardOverlay({ visible, glassId }: PostcardOverlayProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const targetPath = glassId ? `/evaluate/${encodeURIComponent(glassId)}` : "";
  const fullUrl =
    typeof window !== "undefined" && targetPath
      ? `${window.location.origin}${targetPath}`
      : "";

  useEffect(() => {
    if (!visible || !fullUrl) return;
    let active = true;
    QRCode.toDataURL(fullUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: THEME.ink,
        light: THEME.paper,
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // Ignore QR encode error
      });
    return () => {
      active = false;
    };
  }, [visible, fullUrl]);

  if (!visible || !glassId) return null;

  return (
    <aside
      aria-label="QR Code Postcard"
      className="absolute right-8 top-1/2 -translate-y-1/2 z-30 max-w-[260px] bg-[var(--paper)] border-[6px] border-[var(--ink)] rounded-[18px_28px_20px_26px] p-4 shadow-[6px_6px_0_#22160F] flex flex-col items-center gap-3 -rotate-2"
    >
      <p className="font-hand text-2xl leading-tight text-center text-[var(--ink)] m-0">
        Scan to rate your glass!
      </p>

      <div className="w-44 h-44 md:w-52 md:h-52 border-[4px] border-[var(--ink)] rounded-[12px_16px_14px_10px] overflow-hidden bg-[var(--paper)] flex items-center justify-center">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="QR Code"
            className="w-full h-full object-contain"
          />
        ) : null}
      </div>

      <a
        href={targetPath}
        target="_blank"
        rel="noreferrer"
        aria-label="Open evaluation page"
        className="px-4 h-12 bg-[var(--sunflower)] border-[4px] border-[var(--ink)] rounded-[12px_16px_11px_15px] shadow-[3px_3px_0_#22160F] flex items-center justify-center gap-2 font-hand text-xl text-[var(--ink)] no-underline active:translate-x-[2px] active:translate-y-[2px] transition"
      >
        <span>Rate now</span>
        <HandOpenIcon />
      </a>
    </aside>
  );
}
