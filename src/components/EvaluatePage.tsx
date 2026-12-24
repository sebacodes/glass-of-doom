import { useState } from "react";
import { buildEvaluateGulpSvg } from "../game/gulp";
import { buildInkStarSvg } from "../game/ink";
import { THEME } from "../theme";

interface EvaluatePageProps {
  glassId: string;
}

function HandCheckIcon() {
  return (
    <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M9 25 L19 36 L39 12"
        fill="none"
        stroke={THEME.ink}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EvaluatePage({ glassId }: EvaluatePageProps) {
  const [selected, setSelected] = useState<number>(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRate = async (stars: number) => {
    if (submitting || submitted) return;
    setSelected(stars);
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/evaluate/${encodeURIComponent(glassId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stars }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        setErrorMsg("Could not send rating");
      }
    } catch {
      setErrorMsg("Could not send rating");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[var(--tomato)] flex flex-col items-center justify-center gap-5 p-6">
      <h1 className="font-hand text-4xl md:text-5xl leading-none text-[var(--paper)] text-center m-0">
        Glass of Doom
      </h1>

      <div className="w-full max-w-sm bg-[var(--paper)] border-[6px] border-[var(--ink)] rounded-[24px_34px_26px_32px] shadow-[8px_8px_0_#22160F] p-8 flex flex-col items-center gap-4">
        <p className="font-hand text-2xl leading-tight text-center text-[var(--ink)] m-0">
          Rate the glass of water
        </p>

        {/* Exact same Loud Ink Gulp hero */}
        <svg
          width="170"
          height="218"
          viewBox="0 0 240 310"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: buildEvaluateGulpSvg() }}
        />

        {submitted ? (
          <div
            aria-label="Submitted"
            className="w-20 h-20 rounded-full bg-[var(--kelly)] border-[6px] border-[var(--ink)] shadow-[4px_4px_0_#22160F] flex items-center justify-center"
          >
            <HandCheckIcon />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  disabled={submitting}
                  onClick={() => handleRate(star)}
                  className="w-13 h-13 flex items-center justify-center active:scale-95 transition cursor-pointer bg-transparent border-0 p-0"
                >
                  <svg
                    width="48"
                    height="48"
                    viewBox="0 0 64 64"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{
                      __html: buildInkStarSvg(
                        32,
                        32,
                        24,
                        11,
                        selected >= star ? THEME.sunflower : THEME.paper,
                        star * 7 + 3
                      ),
                    }}
                  />
                </button>
              ))}
            </div>
            {errorMsg && (
              <p className="font-hand text-xl text-[var(--tomato)] m-0">{errorMsg}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
