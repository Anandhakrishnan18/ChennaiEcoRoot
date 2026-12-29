/**
 * Consistent section header with optional eyebrow badge and right-aligned action.
 */
export default function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`}
    >
      <div className="max-w-2xl">
        {eyebrow && (
          <span className="mb-2 inline-flex items-center rounded-full bg-[#E7F5EC] px-3 py-1 text-xs font-semibold text-[#116638]">
            {eyebrow}
          </span>
        )}
        <h2 className="text-xl font-bold tracking-tight text-[#1C2922] sm:text-2xl">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#718078]">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
