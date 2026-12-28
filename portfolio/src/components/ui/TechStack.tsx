/** Row of technology chips on a project page. */
export function TechStack({ techs }: { techs: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {techs.map((tech) => (
        <span key={tech} dir="ltr" className="keep-latin tech-chip-lg">
          {tech}
        </span>
      ))}
    </div>
  );
}
