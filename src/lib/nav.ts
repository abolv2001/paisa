import {
  ArrowLeftRight,
  BarChart3,
  Coins,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; ready: boolean };

export const navItems: NavItem[] = [
  { label: "Home", href: "/", icon: LayoutDashboard, ready: true },
  { label: "Transactions", href: "/transactions", icon: ArrowLeftRight, ready: true },
  { label: "Loans", href: "/loans", icon: CreditCard, ready: true },
  { label: "Money Lent", href: "/lending", icon: HandCoins, ready: true },
  { label: "Insurance", href: "/insurance", icon: ShieldCheck, ready: true },
  { label: "Chitty", href: "/chitties", icon: Coins, ready: true },
  { label: "Reports", href: "/reports", icon: BarChart3, ready: true },
  { label: "Settings", href: "/settings", icon: Settings, ready: false },
];