import { useCallback, useEffect, useRef, useState } from "react";
import type { Review } from "./types";
import { fetchPublishedReviews } from "./data";
import { StarsDisplay } from "./components";

// Walnut banner below the hero. Rotates the workshop quote plus every
// published review (fetched live from the reviews endpoint, so newly approved
// reviews join the rotation without a redeploy). Pauses on mouse hover or
// keyboard focus; dots at the bottom show and jump to slides.

// Fewer reviews → linger longer on each one.
const SLIDE_MS_FEW = 25_000; // under 5 reviews
const SLIDE_MS_MANY = 15_000; // 5 or more reviews
const MANY_REVIEWS = 5;

const QUOTE = "Every piece begins as a simple idea, and ends as something worth keeping.";

type Slide =
  | { kind: "quote"; key: string }
  | { kind: "review"; key: string; review: Review };

function reviewerName(r: Review): string {
  return r.firstName + (r.lastInitial ? " " + r.lastInitial : "");
}

function byNewest(a: Review, b: Review): number {
  return (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
}

export function ReviewsBanner() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetchPublishedReviews()
      .then((d) => {
        if (active) setReviews(d.reviews.filter((r) => r.body || r.headline).sort(byNewest));
      })
      .catch(() => {
        // Endpoint missing or offline — banner falls back to the quote alone.
      });
    return () => {
      active = false;
    };
  }, []);

  const slides: Slide[] = [
    { kind: "quote", key: "quote" },
    ...reviews.map((r) => ({ kind: "review" as const, key: r.id, review: r })),
  ];
  const count = slides.length;
  const rotating = count > 1;
  const paused = hovered || focused;
  const slideMs = reviews.length >= MANY_REVIEWS ? SLIDE_MS_MANY : SLIDE_MS_FEW;

  const goTo = useCallback((next: number) => {
    elapsedRef.current = 0;
    setIndex(next);
  }, []);

  // Slide timer. Accumulates frame deltas so pausing (or a hidden tab, where
  // rAF stops) simply freezes progress instead of skipping slides.
  useEffect(() => {
    if (!rotating || paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsedRef.current += Math.min(now - last, 100);
      last = now;
      if (elapsedRef.current >= slideMs) {
        elapsedRef.current = 0;
        setIndex((i) => (i + 1) % count);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rotating, paused, count, slideMs]);

  return (
    <section aria-label="Customer reviews" className="bg-[var(--color-ivory)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-14">
        <div
          aria-roledescription={rotating ? "carousel" : undefined}
          className="relative overflow-hidden rounded-2xl shadow-[var(--shadow-soft)]"
          style={{
            background: "linear-gradient(135deg, var(--color-walnut) 0%, var(--color-walnut-dark) 100%)",
          }}
          // Mouse only: on touch screens a tap would otherwise "hover" and stick.
          onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {/* wood-grain texture */}
          <div
            aria-hidden
            className="absolute inset-0 opacity-20 mix-blend-overlay"
            style={{
              backgroundImage:
                "repeating-linear-gradient(115deg, rgba(255,255,255,0.04) 0 2px, transparent 2px 7px), repeating-linear-gradient(90deg, rgba(0,0,0,0.05) 0 1px, transparent 1px 15px)",
            }}
          />

          <div className="relative px-6 sm:px-12 lg:px-16 pt-10 sm:pt-12 pb-6 sm:pb-7">
            {/* All slides share one grid cell, so the banner keeps the height of
                the tallest slide and never jumps while rotating. */}
            <div className="grid" aria-live={paused ? "polite" : "off"}>
              {slides.map((slide, i) => {
                const current = i === index;
                return (
                  <div
                    key={slide.key}
                    role={rotating ? "group" : undefined}
                    aria-roledescription={rotating ? "slide" : undefined}
                    aria-label={rotating ? `${i + 1} of ${count}` : undefined}
                    aria-hidden={!current}
                    inert={!current}
                    className={`[grid-area:1/1] flex flex-col items-center justify-center text-center transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      current ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none"
                    }`}
                  >
                    {slide.kind === "quote" ? (
                      <>
                        <p className="font-serif italic text-[var(--color-ivory)] text-xl sm:text-2xl lg:text-[1.75rem] leading-snug max-w-3xl text-balance">
                          “{QUOTE}”
                        </p>
                        <p className="mt-5 text-xs uppercase tracking-[0.25em] text-[var(--color-gold-soft)]">
                          The workshop promise
                        </p>
                      </>
                    ) : (
                      <>
                        <StarsDisplay
                          rating={slide.review.rating}
                          emptyClassName="text-[var(--color-ivory)]/20"
                        />
                        <blockquote className="mt-3 font-serif italic text-[var(--color-ivory)] text-lg sm:text-xl lg:text-2xl leading-snug max-w-3xl text-balance line-clamp-5 sm:line-clamp-4">
                          “{slide.review.body || slide.review.headline}”
                        </blockquote>
                        <p className="mt-5 text-xs uppercase tracking-[0.25em] text-[var(--color-gold-soft)]">
                          {reviewerName(slide.review)}
                          {slide.review.city || slide.review.state ? (
                            <span className="normal-case tracking-normal text-[var(--color-ivory)]/60">
                              {" · "}
                              {[slide.review.city, slide.review.state].filter(Boolean).join(", ")}
                            </span>
                          ) : null}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer: dots centered, "See all reviews" at the right end.
                Equal side columns keep the dots truly centered; on phones the
                link drops to its own line so many dots still fit centered. */}
            <div className="mt-8 flex flex-col items-center gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
              <span aria-hidden className="hidden sm:block" />
              {rotating ? (
                <div className="flex items-center justify-center gap-2" role="group" aria-label="Choose slide">
                  {slides.map((s, i) => {
                    const current = i === index;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        aria-label={`Show slide ${i + 1} of ${count}`}
                        aria-current={current ? "true" : undefined}
                        onClick={() => goTo(i)}
                        className="group grid place-items-center h-6 px-0.5"
                      >
                        <span
                          className={`block h-2 rounded-full transition-all duration-300 ${
                            current
                              ? "w-6 bg-[var(--color-gold)]"
                              : "w-2 bg-[var(--color-ivory)]/35 group-hover:bg-[var(--color-ivory)]/70"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span aria-hidden className="hidden sm:block" />
              )}
              <a
                href="#/reviews"
                className="self-end sm:justify-self-end text-right text-xs sm:text-sm text-[var(--color-gold-soft)] hover:text-[var(--color-ivory)] underline-offset-4 hover:underline transition-colors whitespace-nowrap"
              >
                {reviews.length > 0 ? "See all reviews" : "Leave a review"} &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
