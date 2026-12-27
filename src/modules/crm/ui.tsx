export { field, Field } from "@/components/form";
import { SectionTabs } from "@/components/tabs";

const TABS = [
  { href: "/crm", label: "Etapas" },
  { href: "/crm/gimnasios", label: "Gimnasios" },
  { href: "/crm/metricas", label: "Métricas" },
];

export function CrmNav({ active }: { active: string }) {
  return <SectionTabs tabs={TABS} active={active} />;
}

export function TagChips({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {tags.map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-fg-soft">{t}</span>)}
    </span>
  );
}
