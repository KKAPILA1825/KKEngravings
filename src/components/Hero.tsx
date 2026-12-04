import { ArrowDown, ShoppingBag } from "lucide-react";
import { site } from "../data/site.config";
import { photos } from "../data/photos";
import { HeroTrustLine } from "../modules/reviews/components";

// Single featured collage shown beside the KK Engravings title on the home page.
const HERO_COLLAGE_SLUG = "kk-engravings-collage-resized";

export function Hero() {
  const collage = photos.find((p) => p.slug === HERO_COLLAGE_SLUG);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[var(--color-ivory-soft)] pt-24 sm:pt-28 md:pt-44 pb-16 sm:pb-24 md:pb-36"
    >
      {/* soft warm vignette */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(60% 50% at 20% 10%, rgba(201,169,97,0.12), transparent 60%), radial-gradient(50% 45% at 90% 100%, rgba(107,68,35,0.08), transparent 60%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8 grid md:grid-cols-[1.05fr_1fr] gap-10 md:gap-14 items-center">
        <div className="max-w-xl">
          <p className="reveal is-visible text-xs sm:text-sm uppercase tracking-[0.28em] text-[var(--color-walnut)] font-medium mb-5">
            Handcrafted · Personalized · Made to Order
          </p>
          <h1 className="reveal is-visible text-[clamp(2.75rem,6vw,4.5rem)] leading-[1.02] font-serif tracking-tight text-[var(--color-walnut-dark)]">
            {site.name}
          </h1>
          <p className="reveal is-visible mt-5 text-lg sm:text-xl text-[var(--color-charcoal-soft)] max-w-[32ch] italic font-serif">
            {site.tagline}
          </p>

          {/* About the Creator — the nav's "About" link scrolls here */}
          <div id="about" className="reveal is-visible mt-8 scroll-mt-6">
            <p className="text-xs uppercase tracking-[0.22em] text-[var(--color-walnut)] font-medium mb-3">
              About the Creator
            </p>
            <div className="space-y-4 text-base sm:text-[1.075rem] leading-[1.75] text-[var(--color-charcoal-soft)]">
              {site.biography.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-3 text-[var(--color-walnut)]/85">
              <span aria-hidden className="h-px w-8 bg-[var(--color-gold)]/70" />
              <span className="font-serif italic text-base">{site.creator}</span>
            </p>
          </div>

          <div className="reveal is-visible mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#gallery"
              className="group inline-flex items-center gap-2 bg-[var(--color-walnut)] hover:bg-[var(--color-walnut-dark)] text-[var(--color-ivory)] px-6 py-3 rounded-full text-sm font-medium tracking-wide transition-colors shadow-[0_8px_24px_-12px_rgba(107,68,35,0.5)]"
            >
              Explore Gallery
              <ArrowDown size={16} className="transition-transform duration-300 group-hover:translate-y-0.5" />
            </a>
            <a
              href="#/orders"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-medium tracking-wide text-[var(--color-walnut-dark)] border border-[color-mix(in_oklab,var(--color-walnut)_30%,transparent)] hover:border-[var(--color-walnut)] hover:bg-[var(--color-ivory-deep)] transition-colors"
            >
              <ShoppingBag size={16} />
              Shop
            </a>
          </div>

          <HeroTrustLine />
        </div>

        {/* Featured collage, scaled (never cropped). On desktop it's taken out of
            the row's height calculation and sized to the left column's height
            and extends a little past the top label and the bottom buttons. */}
        {/* Hidden on phones (below md) — the hero is text-only there. */}
        <div className="relative hidden md:block md:self-stretch">
          {collage && (
            <div className="flex justify-center md:absolute md:inset-x-0 md:-inset-y-20">
              <figure
                className="w-full max-w-[20rem] md:w-auto md:max-w-full md:h-full rounded-2xl overflow-hidden shadow-[var(--shadow-lift)] animate-float-slow"
                style={{ aspectRatio: `${collage.width} / ${collage.height}` }}
              >
                <img
                  src={collage.full}
                  alt={collage.alt}
                  width={collage.width}
                  height={collage.height}
                  className="block w-full h-full object-cover"
                  fetchPriority="high"
                  decoding="async"
                />
              </figure>
            </div>
          )}
          {/* Gold ribbon accent */}
          <div
            aria-hidden
            className="absolute -z-10 -top-6 -right-6 w-24 h-24 rounded-full bg-[var(--color-gold-soft)]/50 blur-2xl"
          />
        </div>
      </div>
    </section>
  );
}
