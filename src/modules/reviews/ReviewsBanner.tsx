import { useCallback, useEffect, useRef, useState } from "react";
import type { Review } from "./types";
import { fetchPublishedReviews } from "./data";
import { StarsDisplay } from "./components";
import { reviewLink } from "./router";

// Walnut banner below the hero. Rotates the workshop quote plus every
// published review (fetched live from the reviews endpoint, so newly approved
// reviews join the rotation without a redeploy). Pauses on mouse hover or
// keyboard focus; dots at the bottom show and jump to slides.

// Fewer reviews → linger longer on each one.
const SLIDE_MS_FEW = 25_000; // under 5 reviews
const SLIDE_MS_MANY = 10_000; // 5 or more reviews
const MANY_REVIEWS = 5;
const MAX_REVIEWS = 10; // only the newest 10 published reviews rotate here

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

  // ---- swipe state (touch only) ----
  // dragX: how far the finger has moved sideways, in px (0 when not dragging).
  // tieSide: with only 2 slides the "other" slide is both next and previous;
  // this says which side it should sit on (+1 right, -1 left).
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tieSide, setTieSide] = useState<1 | -1>(1);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    mode: "pending" | "drag" | "scroll";
  } | null>(null);
  const prevRel = useRef<Record<string, number>>({});
  const settleTimer = useRef<number | undefined>(undefined);

  // After a slide leaves to the left, move the "other" slide back to its
  // resting place on the right (it's off-screen, so the hop isn't visible).
  const settleTieRight = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => setTieSide(1), 550);
  }, []);
  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  useEffect(() => {
    let active = true;
    fetchPublishedReviews()
      .then((d) => {
        if (active) {
          setReviews(
            d.reviews
              .filter((r) => r.body || r.headline)
              .sort(byNewest)
              .slice(0, MAX_REVIEWS),
          );
        }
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
  const paused = hovered || focused || dragging;
  const slideMs = reviews.length >= MANY_REVIEWS ? SLIDE_MS_MANY : SLIDE_MS_FEW;

  const goTo = useCallback(
    (next: number, side: 1 | -1 = -1) => {
      elapsedRef.current = 0;
      setTieSide(side);
      if (side < 0) settleTieRight();
      setIndex(((next % count) + count) % count);
    },
    [count, settleTieRight],
  );

  // Slide position relative to the current one: 0 = on screen, +1 = waiting
  // on the right, -1 = waiting on the left. Wraps around so it's a loop.
  const relOf = (i: number) => {
    let rel = (((i - index) % count) + count) % count;
    if (rel > count / 2 || (rel === count / 2 && tieSide < 0)) rel -= count;
    return rel;
  };

  // Remember where each slide was after every commit, so the next render can
  // tell which slides jumped sides (done in an effect, not during render).
  useEffect(() => {
    const map: Record<string, number> = {};
    slides.forEach((sl, i) => {
      map[sl.key] = relOf(i);
    });
    prevRel.current = map;
  });

  // ---- swipe handlers ----
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rotating || e.pointerType === "mouse") return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), mode: "pending" };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.mode === "scroll") return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.mode === "pending") {
      // Decide once: sideways → swipe, up/down → leave it to page scrolling.
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        g.mode = "scroll";
        return;
      }
      g.mode = "drag";
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    window.clearTimeout(settleTimer.current);
    setTieSide(dx < 0 ? 1 : -1);
    setDragX(dx);
  };
  const endGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.mode !== "drag") return;
    const dx = e.clientX - g.x;
    const width = trackRef.current?.offsetWidth || 1;
    const velocity = Math.abs(dx) / Math.max(performance.now() - g.t, 1); // px per ms
    const committed = e.type === "pointerup" && (Math.abs(dx) > width * 0.2 || (velocity > 0.5 && Math.abs(dx) > 30));
    setDragging(false);
    setDragX(0);
    if (committed) {
      if (dx < 0) goTo(index + 1, -1); // swipe left → next
      else goTo(index - 1, 1); // swipe right → previous
    } else {
      settleTieRight(); // snapped back: let the other slide return to the right
    }
  };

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
        setTieSide(-1);
        settleTieRight();
        setIndex((i) => (i + 1) % count);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rotating, paused, count, slideMs, settleTieRight]);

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

          <div className="relative pt-10 sm:pt-12 pb-6 sm:pb-7">
            {/* All slides share one grid cell, so the banner keeps the height of
                the tallest slide and never jumps while rotating. Each slide is
                shifted sideways by whole widths; on touch screens a sideways
                swipe drags them with the finger (touch-action keeps vertical
                page scrolling native). */}
            <div
              ref={trackRef}
              className="grid select-none"
              style={{ touchAction: "pan-y" }}
              aria-live={paused ? "polite" : "off"}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endGesture}
              onPointerCancel={endGesture}
            >
              {slides.map((slide, i) => {
                const current = i === index;
                const rel = relOf(i);
                // A slide that wraps from one side to the other (or is far away)
                // must jump without animating, or it would fly across the screen.
                const before = prevRel.current[slide.key];
                const jumped = before !== undefined && Math.abs(before - rel) > 1;
                const near = Math.abs(rel) <= 1;
                return (
                  <div
                    key={slide.key}
                    role={rotating ? "group" : undefined}
                    aria-roledescription={rotating ? "slide" : undefined}
                    aria-label={rotating ? `${i + 1} of ${count}` : undefined}
                    aria-hidden={!current}
                    inert={!current}
                    className={`[grid-area:1/1] flex flex-col items-center justify-center text-center px-6 sm:px-12 lg:px-16 ${
                      dragging || jumped || !near
                        ? ""
                        : "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    } ${near ? "" : "invisible"} ${current ? "" : "pointer-events-none"}`}
                    style={{ transform: `translateX(calc(${rel * 100}% + ${dragX}px))` }}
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
                        <ClampedReview
                          id={slide.review.id}
                          text={slide.review.body || slide.review.headline}
                        />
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
            <div className="mt-8 px-6 sm:px-12 lg:px-16 flex flex-col items-center gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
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
                        onClick={() => goTo(i, i < index && count > 2 ? 1 : -1)}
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

// Review text limited to 4–5 lines. If it's cut off, a "Read more" link opens
// the Reviews page scrolled to this exact review. Detected by measuring
// overflow, so it adapts to screen width and font.
function ClampedReview({ id, text }: { id: string; text: string }) {
  const ref = useRef<HTMLQuoteElement | null>(null);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return (
    <>
      <blockquote
        ref={ref}
        className="mt-3 font-serif italic text-[var(--color-ivory)] text-lg sm:text-xl lg:text-2xl leading-snug max-w-3xl text-balance line-clamp-5 sm:line-clamp-4"
      >
        “{text}”
      </blockquote>
      {clipped && (
        <a
          href={reviewLink(id)}
          className="mt-2 text-sm text-[var(--color-gold-soft)] hover:text-[var(--color-ivory)] underline underline-offset-4 decoration-[var(--color-gold-soft)]/50"
        >
          Read more
        </a>
      )}
    </>
  );
}
