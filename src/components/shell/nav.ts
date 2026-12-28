import {
  Briefcase, CheckSquare, DollarSign, Fingerprint, LayoutDashboard, Megaphone, Scale, Settings, Target, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

const HOME: NavItem = { href: "/", label: "Inicio", icon: LayoutDashboard };
const TAREAS: NavItem = { href: "/tareas", label: "Tareas", icon: CheckSquare };
const CRM: NavItem = { href: "/crm", label: "CRM", icon: Briefcase };
const MARKETING: NavItem = { href: "/marketing", label: "Marketing", icon: Megaphone };

/** Menú completo, por grupos: lo de todos los días arriba. */
export const NAV_GROUPS: { title?: string; items: NavItem[] }[] = [
  { items: [HOME, TAREAS, CRM, MARKETING, { href: "/finanzas", label: "Finanzas", icon: DollarSign }] },
  {
    title: "Rumbo",
    items: [
      { href: "/objetivos", label: "Objetivos", icon: Target },
      { href: "/decisiones", label: "Decisiones", icon: Scale },
      { href: "/identidad", label: "Identidad", icon: Fingerprint },
    ],
  },
  {
    title: "Empresa",
    items: [
      { href: "/equipo", label: "Equipo", icon: Users },
      { href: "/config", label: "Configuración", icon: Settings },
    ],
  },
];

/** Barra de abajo en el celular: dos a cada lado del botón de crear. */
export const NAV_BAR: [NavItem, NavItem, NavItem, NavItem] = [HOME, TAREAS, CRM, MARKETING];

export const isActive = (pathname: string | null, href: string) =>
  !!pathname && (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
