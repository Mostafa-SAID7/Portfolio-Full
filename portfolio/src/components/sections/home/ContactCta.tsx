import { Link } from "@tanstack/react-router";
import { ArrowRight, Mail } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { useI18n } from "@/lib/i18n";

export function ContactCta() {
  const { tr } = useI18n();

  return (
    <section id="contact" className="section-shell section-y scroll-mt-24">
      <div className="container-page">
        <Reveal>
          <div className="surface-card pad-panel text-center">
            <span className="inline-block eyebrow-wide text-primary">
              {tr("contact.page.eyebrow")}
            </span>
            <h2 className="mx-auto mt-4 max-w-2xl type-h2-lg text-card-foreground">
              {tr("contact.cta.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl type-lead text-card-foreground/70">
              {tr("contact.cta.desc")}
            </p>
            <div className="mt-8 btn-row">
              <Link to="/contact" className="group btn-accent">
                {tr("contact.cta.start")}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
              <a href="mailto:m.ssaid356@gmail.com" className="btn-surface">
                <Mail className="size-4" />
                {tr("contact.cta.email")}
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
