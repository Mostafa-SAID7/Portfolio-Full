import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
const portraitWebp = "/images/portrait-cutout.webp";
const portraitAvif = "/images/portrait-cutout.avif";
import { PenTyping } from "@/components/ui/PenTyping";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useI18n } from "@/lib/i18n";

export function AboutPreview() {
  const { tr } = useI18n();

  return (
    <section className="section-shell section-y select-none">
      <div className="container-page">
        <div className="relative surface-card overflow-hidden pad-panel">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            {/* Copy */}
            <div className="flex flex-col justify-center items-start">
              {/* Logo Prefix */}
              <div className="mb-6">
                <BrandLogo size="md" variant="foreground" />
              </div>

              {/* Headline */}
              <PenTyping
                lines={[tr("about.preview.title1"), tr("about.preview.title2")]}
                className="type-script text-card-foreground mb-4"
              />

              {/* Description */}
              <p className="type-lead text-card-foreground/85 mb-8 max-w-md">
                {tr("about.preview.desc")}
              </p>

              {/* CTA Buttons */}
              <div className="btn-row sm:justify-start">
                <Link to="/about" className="group btn-accent">
                  {tr("about.preview.cta")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                </Link>
                <Link to="/projects" className="group btn-surface">
                  {tr("skills.page.projectsCta")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                </Link>
              </div>
            </div>

            {/* Portrait */}
            <div>
              <div className="relative mx-auto flex w-full max-w-sm sm:max-w-md items-end justify-center overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-primary/20 via-background to-background shadow-lift">
                <div className="pointer-events-none absolute inset-x-6 bottom-0 h-1/2 bg-gradient-to-t from-background to-transparent" />
                <picture>
                  <source type="image/avif" srcSet={portraitAvif} />
                  <img
                    src={portraitWebp}
                    alt="Portrait of Mostafa Samir"
                    width={861}
                    height={768}
                    loading="lazy"
                    className="relative z-10 w-full object-contain"
                  />
                </picture>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
