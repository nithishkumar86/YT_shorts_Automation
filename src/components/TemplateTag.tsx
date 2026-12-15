import { templateInfo } from "@/lib/templates";

const TONES = {
  clay: "bg-clay text-white",
  blue: "bg-tag-blue text-white",
  green: "bg-tag-green text-white",
} as const;

export function TemplateTag({ template, className = "" }: { template: string; className?: string }) {
  const { label, tone } = templateInfo(template);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide shadow-sm ${TONES[tone]} ${className}`}
    >
      {label}
    </span>
  );
}
