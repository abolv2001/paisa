import Image from "next/image";
import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Paiസ home"
      className={`flex items-center gap-2.5 ${className}`}
    >
      <Image
        src="/app-icon.png"
        alt="Paiസ"
        width={36}
        height={36}
        priority
        className="h-9 w-9 shrink-0 rounded-xl object-cover"
      />
      <span className="text-xl font-semibold tracking-tight">
        Pai<span className="text-primary">സ</span>
      </span>
    </Link>
  );
}
