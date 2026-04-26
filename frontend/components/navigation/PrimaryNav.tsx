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

const SUBNAV_LINK_CLASS = "rounded-md border border-slate-800 px-2 py-1 text-slate-300 hover:text-white";

export default function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-slate-800/80 bg-slate-950/75 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl gap-2 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                active
                  ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-100"
                  : "border-slate-800 bg-slate-900/40 text-slate-300 hover:border-slate-700 hover:text-white"
              }`}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          );
        })}
      </div>

      {(pathname.startsWith("/operations/") || pathname.startsWith("/finance/") || pathname.startsWith("/admin/")) && (
        <div className="mx-auto mt-3 flex w-full max-w-7xl gap-2 overflow-x-auto text-xs">
          {pathname.startsWith("/operations/") && (
            <>
              <Link href="/operations/metadata" className={SUBNAV_LINK_CLASS}>Metadata</Link>
              <Link href="/operations/status" className={SUBNAV_LINK_CLASS}>Status</Link>
              <Link href="/operations/verify" className={SUBNAV_LINK_CLASS}>Verify</Link>
              <Link href="/operations/trace" className={SUBNAV_LINK_CLASS}>Trace</Link>
            </>
          )}
          {pathname.startsWith("/finance/") && (
            <>
              <Link href="/finance/investment" className={SUBNAV_LINK_CLASS}>Investment</Link>
              <Link href="/finance/escrow" className={SUBNAV_LINK_CLASS}>Escrow</Link>
            </>
          )}
          {pathname.startsWith("/admin/") && (
            <>
              <Link href="/admin/roles" className={SUBNAV_LINK_CLASS}>Role Console</Link>
              <Link href="/admin/system" className={SUBNAV_LINK_CLASS}>System Settings</Link>
            </>
          )}
          <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 text-slate-400">
            <ClipboardList size={12} /> Route Mode
          </span>
        </div>
      )}
    </nav>
  );
}
