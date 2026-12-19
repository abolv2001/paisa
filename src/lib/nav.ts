import { ArrowLeftRight, BarChart3, CreditCard, LayoutDashboard, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; ready: boolean };

export const navItems: NavItem[] = [
  { label: "Home", href: "/", icon: LayoutDashboard, ready: true },
  { label: "Transactions", href: "/transactions", icon: ArrowLeftRight, ready: true },
  { label: "Loans", href: "/loans", icon: CreditCard, ready: true },
  { label: "Reports", href: "/reports", icon: BarChart3, ready: false },
  { label: "Settings", href: "/settings", icon: Settings, ready: false },
];