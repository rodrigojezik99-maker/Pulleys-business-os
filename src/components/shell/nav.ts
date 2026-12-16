import {
  Bot, Briefcase, CheckSquare, DollarSign, Camera, LayoutDashboard, Mail,
  Megaphone, Newspaper, Settings, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/novedades", label: "Novedades", icon: Newspaper },
  { href: "/tareas", label: "Tareas", icon: CheckSquare },
  { href: "/equipo", label: "Equipo", icon: Users },
  { href: "/crm", label: "CRM", icon: Briefcase },
  { href: "/instagram", label: "Instagram", icon: Camera },
  { href: "/marketing", label: "Marketing", icon: Megaphone },
  { href: "/finanzas", label: "Finanzas", icon: DollarSign },
  { href: "/email", label: "Email", icon: Mail },
  { href: "/ia", label: "Inteligencia Artificial", icon: Bot },
  { href: "/config", label: "Configuración", icon: Settings },
];
