"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard/sources", label: "Websites" },
  { href: "/dashboard/sources/documents", label: "Brand documents" },
  { href: "/dashboard/sources/google", label: "Google" },
  { href: "/dashboard/sources/wordpress", label: "WordPress" },
] as const;

export function SourcesTabs() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b">
      {TABS.map(({ href, label }) => {
        const active = href === "/dashboard/sources" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
              active
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
