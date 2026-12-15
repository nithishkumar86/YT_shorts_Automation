import type { Template } from "./types";

type Tone = "clay" | "blue" | "green";

const TEMPLATE_INFO: Record<Template, { label: string; tone: Tone }> = {
  flow: { label: "Flow", tone: "blue" },
  quiz: { label: "Quiz", tone: "clay" },
  myth_fact: { label: "Myth vs Fact", tone: "green" },
  split: { label: "Old vs New", tone: "blue" },
  checklist: { label: "Checklist", tone: "green" },
  keycaps: { label: "Shortcuts", tone: "clay" },
  spotlight: { label: "Spotlight", tone: "blue" },
};

export function templateInfo(template: string): { label: string; tone: Tone } {
  return (
    TEMPLATE_INFO[template as Template] ?? {
      label: template.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
      tone: "blue",
    }
  );
}
