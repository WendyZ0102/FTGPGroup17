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
      <section className="glass-panel overflow-hidden p-6 sm:p-9">
        <span className="hero-kicker mb-4 inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em]">
          Circular Electronics Infrastructure
        </span>
        <h1 className="hero-headline max-w-5xl text-4xl font-extrabold leading-[1.04] sm:text-6xl">
          Build premium electronics for every next life.
        </h1>
        <p className="hero-subline mt-4 max-w-3xl text-sm leading-relaxed sm:text-base">
          A unified command layer for product intelligence, lifecycle trust, and high-value recovery.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ENTRY_CARDS.map((entry) => {
          const Icon = entry.icon;
          return (
            <Link
              key={entry.href}
              href={entry.href}
              className="entry-card group glass-panel flex min-h-[190px] flex-col justify-between p-5 transition-all duration-300 hover:-translate-y-0.5"
            >
              <div>
                <span className="entry-icon mb-3 inline-flex rounded-xl p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                  <Icon size={18} />
                </span>
                <h2 className="entry-title text-xl font-semibold">{entry.title}</h2>
                <p className="entry-copy mt-2 text-sm leading-relaxed">{entry.description}</p>
              </div>
              <span className="entry-link mt-5 inline-flex items-center gap-2 text-sm font-medium">
                Open page <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
