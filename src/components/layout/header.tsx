import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export function Header() {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md sm:px-6 md:px-8">
      <Logo className="md:hidden" />
      <div className="hidden md:block">
        <p className="text-sm font-semibold">Your workspace</p>
        <p className="mt-0.5 text-xs text-muted">A calmer way to manage money</p>
      </div>
      <div className="flex items-center gap-2">
        <form action={signOutAction}>
          <button
            type="submit"
            aria-label="Sign out"
            className="flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-surface px-3 text-sm font-medium text-foreground transition hover:bg-primary-soft"
          >
            <LogOut aria-hidden="true" size={17} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </form>
        <ThemeToggle />
      </div>
    </header>
  );
}