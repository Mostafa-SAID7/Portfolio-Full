import { useEffect, useRef, useState } from "react";
import { Menu, X, Sun, Moon, Globe } from "lucide-react";
import { GithubIcon as Github, LinkedinIcon as Linkedin } from "@/components/ui/BrandIcons";
import { Link } from "@tanstack/react-router";
import { useTheme } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { prefetchRouteLottie } from "@/lib/lottie-routes";
import { NAV_LINKS, SOCIAL_LINKS } from "@/lib/site";
import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, tr } = useI18n();

  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /**
   * Publish the live header height as `--nav-h` so sticky page toolbars can
   * park right under the bar — it shrinks on scroll, so a fixed offset would
   * leave a big gap at the top and a tight one after scrolling.
   */
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      if (height > 0) {
        document.documentElement.style.setProperty("--nav-h", `${Math.round(height)}px`);
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, [scrolled, open]);

  return (
    <header
      ref={headerRef}
      className={cn(
        "fixed inset-x-0 top-0 z-50 flex justify-center pointer-events-none transition-[padding] duration-500 ease-out",
        scrolled ? "py-1" : "py-2.5",
      )}
    >
      <nav
        className={cn(
          "pointer-events-auto flex items-center justify-between rounded-2xl border transition-all duration-500 ease-out",
          "w-[calc(100%-1.5rem)] max-w-5xl",
          scrolled
            ? "bg-background/75 backdrop-blur-xl shadow-[0_6px_24px_-6px_rgba(0,0,0,0.25)] border-border/70 py-1.5 px-3"
            : "bg-background/40 backdrop-blur-md shadow-[0_4px_20px_-8px_rgba(0,0,0,0.15)] border-border/40 py-2 px-4",
        )}
      >
        {/* Left: Logo Badge Pill */}
        <Link
          to="/"
          className="group flex items-center gap-2 rounded-2xl bg-card text-card-foreground px-2.5 py-1 shadow-sm border border-border transition-all duration-500 hover:scale-105 select-none"
          aria-label={tr("common.home")}
        >
          <BrandLogo size="sm" variant="brand" />
        </Link>

        {/* Center: Nav Links */}
        <div className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.key}
              to={l.to}
              onMouseEnter={() => prefetchRouteLottie(l.to)}
              onFocus={() => prefetchRouteLottie(l.to)}
              onTouchStart={() => prefetchRouteLottie(l.to)}
              className="nav-label relative text-foreground/60 transition-colors duration-200 hover:text-foreground"
              activeProps={{
                className:
                  "!text-accent after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:rounded-full after:bg-accent",
              }}
            >
              {tr(l.key)}
            </Link>
          ))}
        </div>

        {/* Right: Controls & Social Icons */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle Button */}
          <button
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              toggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
            aria-label={tr("common.theme")}
            className="group relative grid size-8 place-items-center overflow-hidden rounded-2xl bg-foreground/10 border border-border text-foreground transition-all duration-200 hover:bg-foreground/20 hover:scale-105 active:scale-95"
            title={tr("common.theme")}
          >
            <Sun
              className={`absolute size-3.5 text-accent transition-all duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] ${
                theme === "dark" ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"
              }`}
            />
            <Moon
              className={`absolute size-3.5 text-accent transition-all duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] ${
                theme === "dark" ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
              }`}
            />
          </button>

          {/* Language Switcher */}
          <button
            onClick={toggleLang}
            aria-label={tr("common.language")}
            className="flex h-8 items-center gap-1.5 rounded-2xl bg-foreground/10 border border-border px-2.5 type-micro text-foreground transition-all hover:bg-foreground/20 hover:scale-105"
            title={tr("common.language")}
          >
            <Globe className="size-3.5 text-accent" />
            <span className="keep-latin uppercase">{lang === "en" ? "AR" : "EN"}</span>
          </button>

          {/* Social Icons: GitHub & LinkedIn */}
          <div className="hidden items-center gap-2 sm:flex">
            <a
              href={SOCIAL_LINKS.github.url}
              target="_blank"
              rel="noopener noreferrer"
              className="grid size-8 place-items-center rounded-2xl bg-foreground/10 border border-border text-foreground transition-all hover:bg-foreground/20 hover:scale-105"
              aria-label="GitHub Profile"
              onClick={() => trackEvent(ANALYTICS_EVENTS.githubClick, { location: "navbar" })}
            >
              <Github className="size-3.5" />
            </a>
            <a
              href={SOCIAL_LINKS.linkedin.url}
              target="_blank"
              rel="noopener noreferrer"
              className="grid size-8 place-items-center rounded-2xl bg-foreground/10 border border-border text-foreground transition-all hover:bg-foreground/20 hover:scale-105"
              aria-label="LinkedIn Profile"
              onClick={() => trackEvent(ANALYTICS_EVENTS.linkedinClick, { location: "navbar" })}
            >
              <Linkedin className="size-3.5" />
            </a>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={tr("common.menu")}
            className="grid size-9 place-items-center rounded-2xl bg-foreground/10 border border-border text-foreground md:hidden"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {open && (
        <div className="pointer-events-auto absolute top-full inset-x-0 mx-auto mt-2 flex w-[calc(100%-1.5rem)] max-w-md flex-col gap-1 rounded-2xl bg-card text-card-foreground p-4 md:hidden border border-border shadow-2xl">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.key}
              to={l.to}
              onClick={() => setOpen(false)}
              onTouchStart={() => prefetchRouteLottie(l.to)}
              onFocus={() => prefetchRouteLottie(l.to)}
              className="rounded-2xl px-4 py-2.5 text-start type-label text-foreground/70 hover:bg-foreground/10 hover:text-foreground transition-all duration-200"
              activeProps={{
                className: "!text-accent bg-accent/10 border border-accent/20",
              }}
            >
              {tr(l.key)}
            </Link>
          ))}
          <div className="flex items-center gap-3 pt-3 border-t border-border mt-1 px-4">
            <a
              href={SOCIAL_LINKS.github.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 type-body-strong text-foreground hover:opacity-75"
            >
              <Github className="size-4" /> GitHub
            </a>
            <span className="opacity-30">|</span>
            <a
              href={SOCIAL_LINKS.linkedin.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 type-body-strong text-foreground hover:opacity-75"
            >
              <Linkedin className="size-4" /> LinkedIn
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
