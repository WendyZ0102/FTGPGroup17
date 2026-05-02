"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Building2, ClipboardList, GanttChartSquare, Search, ShieldCheck, Wrench } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: GanttChartSquare },
  { href: "/product/lookup", label: "Lookup", icon: Search },
  { href: "/product/register", label: "Register", icon: Boxes },
  { href: "/operations", label: "Operations", icon: Wrench },
  { href: "/finance/investment", label: "Finance", icon: Building2 },
  { href: "/admin/roles", label: "Admin", icon: ShieldCheck }
] as const;

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

const SUBNAV_LINK_CLASS = "subnav-link rounded-xl px-3 py-1.5";
const SUBNAV_LINK_ACTIVE_CLASS = "subnav-link-active rounded-xl px-3 py-1.5";

export default function PrimaryNav() {
  const pathname = usePathname();
  const subnavClassName = (href: string) => (isActivePath(pathname, href) ? SUBNAV_LINK_ACTIVE_CLASS : SUBNAV_LINK_CLASS);

  return (
    <nav className="nav-shell px-4 py-3.5 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl gap-2.5 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm transition-colors ${active ? "nav-link-active" : "nav-link"}`}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          );
        })}
      </div>

      {(pathname.startsWith("/operations/") || pathname.startsWith("/finance/")) && (
        <div className="mx-auto mt-3.5 flex w-full max-w-7xl gap-2.5 overflow-x-auto text-xs">
          {pathname.startsWith("/operations/") && (
            <>
              <Link href="/operations/metadata" className={subnavClassName("/operations/metadata")}>Metadata</Link>
              <Link href="/operations/status" className={subnavClassName("/operations/status")}>Status</Link>
              <Link href="/operations/verify" className={subnavClassName("/operations/verify")}>Verify</Link>
              <Link href="/operations/trace" className={subnavClassName("/operations/trace")}>Trace</Link>
            </>
          )}
          {pathname.startsWith("/finance/") && (
            <>
              <Link href="/finance/investment" className={subnavClassName("/finance/investment")}>Investment</Link>
              <Link href="/finance/escrow" className={subnavClassName("/finance/escrow")}>Escrow</Link>
            </>
          )}
          <span className="route-badge ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5">
            <ClipboardList size={12} /> Route Mode
          </span>
        </div>
      )}
    </nav>
  );
}
