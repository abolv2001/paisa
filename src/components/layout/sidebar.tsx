"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { navItems } from "@/lib/nav";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-surface p-5 md:flex">
      <Logo className="px-2 py-3" />
      <p className="mt-9 px-3 text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">Workspace</p>
      <nav aria-label="Main navigation" className="mt-3 flex flex-col gap-1">
        {navItems.map(({ label, href, icon: Icon, ready }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
          const base = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium";

          if (!ready) {
            return (
              <div key={href} aria-disabled="true" className={`${base} cursor-not-allowed text-muted opacity-60`}>
                <Icon aria-hidden="true" size={18} />
                {label}
                <span className="ml-auto rounded-full bg-primary-soft px-2 py-0.5 text-[10px]">Soon</span>
              </div>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`${base} transition ${active ? "bg-primary-soft text-primary" : "hover:bg-primary-soft"}`}
            >
              <Icon aria-hidden="true" size={18} />
              {label}
            </Link>
          );
        })}
      </nav>
      <p className="mt-auto border-t border-border px-2 pt-5 text-xs leading-5 text-muted">
        A little more clarity, every day.
      </p>
    </aside>
  );
}