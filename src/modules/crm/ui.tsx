import Link from "next/link";

export { field, Field } from "@/components/form";
import { SectionTabs } from "@/components/tabs";

const TABS = [
  { href: "/crm", label: "Pipeline" },
  { href: "/crm/gimnasios", label: "Gimnasios" },
  { href: "/crm/metricas", label: "Métricas" },
];

export function CrmNav({ active, action }: { active: string; action?: React.ReactNode }) {
  return <SectionTabs tabs={TABS} active={active} action={action} />;
}

export function NewProspectButton() {
  return (
    <Link href="/crm/gimnasios/nuevo" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">
      + Nuevo prospecto
    </Link>
  );
}
