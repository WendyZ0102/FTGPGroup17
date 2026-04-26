import Link from "next/link";
import { ArrowRight, Boxes, Building2, Search, ShieldCheck, Wrench } from "lucide-react";

const ENTRY_CARDS = [
  {
    href: "/product/lookup",
    title: "Product Lookup",
    description: "View on-chain data, event history, and the off-chain timeline.",
    icon: Search
  },
  {
    href: "/product/register",
    title: "Product Registration",
    description: "Register a product and prepare metadata.",
    icon: Boxes
  },
  {
    href: "/operations/metadata",
    title: "Lifecycle Operations",
    description: "Manage metadata, status, verification, and trace records.",
    icon: Wrench
  },
  {
    href: "/finance/investment",
    title: "Finance",
    description: "Handle investment and escrow in dedicated pages.",
    icon: Building2
  },
  {
    href: "/admin/roles",
    title: "Admin",
    description: "Manage roles, system status, and settings.",
    icon: ShieldCheck
  }
] as const;

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="glass-panel p-6 sm:p-8">
        <h1 className="mb-3 bg-gradient-to-r from-indigo-300 to-cyan-300 bg-clip-text text-3xl font-extrabold text-transparent sm:text-4xl">
          Digital Product Passport Workspace
        </h1>
        <p className="max-w-3xl text-sm text-slate-300 sm:text-base">
          This UI is route-based, with focused pages, lighter header controls, and cleaner navigation.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ENTRY_CARDS.map((entry) => {
          const Icon = entry.icon;
          return (
            <Link
              key={entry.href}
              href={entry.href}
              className="group glass-panel flex min-h-[170px] flex-col justify-between p-5 transition-colors hover:border-indigo-500/40"
            >
              <div>
                <span className="mb-3 inline-flex rounded-lg border border-slate-700 bg-slate-900/60 p-2 text-indigo-200">
                  <Icon size={18} />
                </span>
                <h2 className="text-lg font-semibold text-white">{entry.title}</h2>
                <p className="mt-2 text-sm text-slate-400">{entry.description}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-200">
                Open page <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
