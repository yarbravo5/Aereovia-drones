import {
  Activity,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Package,
  Plane,
  Radar,
  Settings,
  Waypoints,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  /** Compact label for the horizontal top navigation. */
  shortLabel: string;
  icon: LucideIcon;
  description: string;
}

/** Main navigation of the platform (top section buttons). */
export const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    shortLabel: "Dashboard",
    icon: LayoutDashboard,
    description: "Resumen general de la operación logística",
  },
  {
    to: "/inventory",
    label: "Inventario",
    shortLabel: "Inventario",
    icon: Package,
    description: "Medicamentos y niveles de stock",
  },
  {
    to: "/requests",
    label: "Solicitudes",
    shortLabel: "Solicitudes",
    icon: ClipboardList,
    description: "Necesidades de abastecimiento",
  },
  {
    to: "/aircraft",
    label: "Aeronaves",
    shortLabel: "Aeronaves",
    icon: Plane,
    description: "Flota simulada y capacidades",
  },
  {
    to: "/routes",
    label: "Planificación de rutas",
    shortLabel: "Rutas",
    icon: Waypoints,
    description: "Origen, destino y estimaciones",
  },
  {
    to: "/missions",
    label: "Misiones",
    shortLabel: "Misiones",
    icon: Radar,
    description: "Misiones simuladas registradas",
  },
  {
    to: "/simulation",
    label: "Simulación",
    shortLabel: "Simulación",
    icon: Activity,
    description: "Monitoreo de misión en tiempo simulado",
  },
  {
    to: "/reports",
    label: "Reportes",
    shortLabel: "Reportes",
    icon: BarChart3,
    description: "Indicadores e historial",
  },
  {
    to: "/settings",
    label: "Configuración",
    shortLabel: "Configuración",
    icon: Settings,
    description: "Usuarios, roles y parámetros",
  },
];

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => pathname.startsWith(item.to));
}