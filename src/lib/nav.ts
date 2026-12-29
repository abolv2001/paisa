import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  Coins,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; ready: boolean };

export const navItems: NavItem[] = [
  { label: "Home", href: "/", icon: LayoutDashboard, ready: true },
  { label: "Transactions", href: "/transactions", icon: ArrowLeftRight, ready: true },
  { label: "Upcoming", href: "/upcoming", icon: CalendarClock, ready: true },
  { label: "Loans", href: "/loans", icon: CreditCard, ready: true },
  { label: "Money Lent", href: "/lending", icon: HandCoins, ready: true },
  { label: "Money Credit", href: "/credit", icon: WalletCards, ready: true },
  { label: "Insurance", href: "/insurance", icon: ShieldCheck, ready: true },
  { label: "Chitty", href: "/chitties", icon: Coins, ready: true },
  { label: "Reports", href: "/reports", icon: BarChart3, ready: true },
  { label: "Settings", href: "/settings", icon: Settings, ready: true },
];