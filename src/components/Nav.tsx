import { useEffect, useState, type ReactNode } from "react";
import { Menu, X, ShoppingBag, Star } from "lucide-react";
import { useScrollSpy } from "../hooks/useScrollSpy";
import { site } from "../data/site.config";

// Nav order: Home · About · Shop · Reviews · Gallery · Contact.
// "section" links scroll to an id on the home page; "route" links open a
// hash-routed page (#/orders, #/reviews).
type NavLink =
  | { kind: "section"; id: string; label: string }
  | { kind: "route"; href: string; label: string; icon: ReactNode };

const LINKS: readonly NavLink[] = [
  { kind: "section", id: "home", label: "Home" },
  { kind: "section", id: "about", label: "About" },
  { kind: "route", href: "#/orders", label: "Shop", icon: <ShoppingBag size={15} aria-hidden /> },
  { kind: "route", href: "#/reviews", label: "Reviews", icon: <Star size={15} aria-hidden /> },
  { kind: "section", id: "gallery", label: "Gallery" },
  { kind: "section", id: "contact", label: "Contact" },
];

const SECTION_IDS = LINKS.flatMap((l) => (l.kind === "section" ? [l.id] : []));

function useHash() {
  const [hash, setHash] = useState<string>(
    typeof window !== "undefined" ? window.location.hash : "",
  );
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = useScrollSpy(SECTION_IDS, 120);
  const hash = useHash();
  const onRoute = hash.startsWith("#/");
  const isActive = (l: NavLink) =>
    l.kind === "route" ? hash.startsWith(l.href) : !onRoute && active === l.id;
  const hrefOf = (l: NavLink) => (l.kind === "route" ? l.href : `#${l.id}`);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    // Close mobile menu on resize to desktop
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-[background,backdrop-filter,box-shadow] duration-300 ${
        scrolled || open
          ? "bg-[color-mix(in_oklab,var(--color-ivory)_88%,transparent)] backdrop-blur-md shadow-[0_1px_0_rgba(107,68,35,0.08)]"
          : "bg-transparent"
      }`}
    >
      <nav aria-label="Primary" className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          <a
            href="#home"
            className="inline-flex items-center gap-2.5 font-serif text-[1.15rem] sm:text-xl tracking-tight text-[var(--color-walnut-dark)]"
            aria-label={`${site.name} — home`}
          >
            <img
              src="/kk-logo.svg"
              alt={site.name}
              className="h-10 w-auto sm:h-12"
              decoding="async"
            />
            {/* <span>{site.name}</span> */}
          </a>

          <ul className="hidden md:flex items-center gap-1">
            {LINKS.map((l) => {
              const on = isActive(l);
              return (
                <li key={l.label}>
                  <a
                    href={hrefOf(l)}
                    aria-current={on ? "page" : undefined}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-md transition-colors ${
                      on
                        ? "text-[var(--color-walnut-dark)]"
                        : "text-[var(--color-charcoal-soft)] hover:text-[var(--color-walnut-dark)]"
                    }`}
                  >
                    {l.kind === "route" && l.icon}
                    {l.label}
                    <span
                      aria-hidden
                      className={`absolute left-3 right-3 -bottom-0.5 h-px bg-[var(--color-gold)] transition-opacity duration-300 ${
                        on ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  </a>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center size-10 -mr-2 rounded-md text-[var(--color-walnut-dark)]"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {open && (
          <ul
            id="mobile-menu"
            className="md:hidden pb-4 pt-1 flex flex-col gap-1 border-t border-[color-mix(in_oklab,var(--color-walnut)_18%,transparent)]"
          >
            {LINKS.map((l) => {
              const on = isActive(l);
              return (
                <li key={l.label}>
                  <a
                    href={hrefOf(l)}
                    onClick={() => setOpen(false)}
                    aria-current={on ? "page" : undefined}
                    className={`flex items-center gap-2 px-3 py-3 text-base rounded-md ${
                      on
                        ? "text-[var(--color-walnut-dark)] bg-[var(--color-ivory-deep)]"
                        : "text-[var(--color-charcoal-soft)]"
                    }`}
                  >
                    {l.kind === "route" && l.icon}
                    {l.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </header>
  );
}
