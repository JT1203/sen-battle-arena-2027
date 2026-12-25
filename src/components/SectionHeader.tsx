import React from "react";

interface SectionHeaderProps {
  index: string;
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "between";
  rightSlot?: React.ReactNode;
}

export function SectionHeader({
  index,
  eyebrow,
  title,
  description,
  align = "between",
  rightSlot,
}: SectionHeaderProps) {
  return (
    <div
      className={`border-b border-white/10 pb-6 mb-10 ${
        align === "between"
          ? "flex flex-col md:flex-row md:items-end md:justify-between gap-6"
          : "flex flex-col gap-4 max-w-3xl"
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-medium text-arena-orange tabular">
            {index}
          </span>
          <span className="h-px w-8 bg-arena-orange/60" aria-hidden="true" />
          <span className="font-mono text-xs tracking-[0.18em] text-ink-secondary uppercase">
            {eyebrow}
          </span>
        </div>
        <h2 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold uppercase tracking-[0.01em] leading-[0.94] text-ink-primary">
          {title}
        </h2>
        {description && (
          <p className="text-[15px] leading-relaxed text-ink-secondary max-w-2xl">
            {description}
          </p>
        )}
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
