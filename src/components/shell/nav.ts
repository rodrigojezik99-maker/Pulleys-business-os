import {
  Bot, Briefcase, Fingerprint, Scale, CheckSquare, DollarSign, Camera, LayoutDashboard, Mail,
  Inbox, Megaphone, Sparkles, Target, Settings, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/identidad", label: "Identidad", icon: Fingerprint },
  { href: "/objetivos", label: "Objetivos", icon: Target },
  { href: "/decisiones", label: "Decisiones", icon: Scale },
  { href: "/prompts", label: "Prompts", icon: Sparkles },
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
