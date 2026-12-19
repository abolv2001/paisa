"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/lib/nav";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-border bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      {navItems.map(({ label, href, icon: Icon, ready }) => {
        const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
        const cls = "flex w-[4.5rem] shrink-0 flex-col items-center gap-1 py-2.5 text-[10px] font-medium leading-tight";

        if (!ready) {
          return (
            <div key={href} aria-disabled="true" className={`${cls} text-muted opacity-50`}>
              <Icon aria-hidden="true" size={20} />
              <span className="text-center">{label}</span>
            </div>
          );
        }
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${cls} ${active ? "text-primary" : "text-muted"}`}
          >
            <Icon aria-hidden="true" size={20} />
            <span className="text-center">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}