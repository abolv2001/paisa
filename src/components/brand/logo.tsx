import { Leaf } from "lucide-react";
import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Paiസ home" className={`flex items-center gap-2.5 ${className}`}>
      <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <Leaf size={20} strokeWidth={1.8} />
      </span>
      <span className="text-xl font-semibold tracking-tight">
        Pai<span className="text-primary">സ</span>
      </span>
    </Link>
  );
}