import { BottomNav } from "./bottom-nav";
import { Header } from "./header";
import { Sidebar } from "./sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="md:pl-64">
        <Header />
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-9 md:pb-12">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}