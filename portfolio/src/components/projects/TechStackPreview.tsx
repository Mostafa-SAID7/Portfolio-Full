interface TechStackPreviewProps {
  techs: string[];
  limit?: number;
}

/** Compact tech chips with an overflow counter. */
export function TechStackPreview({ techs, limit = 3 }: TechStackPreviewProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {techs.slice(0, limit).map((tech) => (
        <span key={tech} dir="ltr" className="keep-latin tech-chip">
          {tech}
        </span>
      ))}
      {techs.length > limit && (
        <span dir="ltr" className="tech-chip text-primary">
          +{techs.length - limit}
        </span>
      )}
    </div>
  );
}
