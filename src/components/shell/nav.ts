import {
  Bot, Briefcase, Fingerprint, Scale, CheckSquare, DollarSign, Camera, LayoutDashboard, Mail,
  Inbox, Megaphone, Target, Settings, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/identidad", label: "Identidad", icon: Fingerprint },
  { href: "/objetivos", label: "Objetivos", icon: Target },
  { href: "/decisiones", label: "Decisiones", icon: Scale },
  { href: "/tareas", label: "Tareas", icon: CheckSquare },
  { href: "/equipo", label: "Equipo", icon: Users },
  { href: "/crm", label: "CRM", icon: Briefcase },
  { href: "/instagram", label: "Instagram", icon: Camera },
  { href: "/finanzas", label: "Finanzas", icon: DollarSign },
  { href: "/config", label: "Configuración", icon: Settings },
];

/** Módulos que todavía no se construyeron: van aparte, al final del menú. */
export const NAV_SOON: NavItem[] = [
  { href: "/marketing", label: "Marketing", icon: Megaphone },
  { href: "/email", label: "Email", icon: Mail },
  { href: "/ia", label: "Inteligencia Artificial", icon: Bot },
];
