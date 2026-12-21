"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Boxes,
  Server,
  Layers,
  Route,
  History,
  type LucideIcon,
} from "lucide-react";

type NavItem = { name: string; href: string; icon: LucideIcon };

// Grouping the links into sections is what makes a sidebar read like a
// real product: "Monitor" is where you watch traffic, "Configure" is where
// you set things up.
const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: "Monitor",
    items: [
      { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { name: "Executions", href: "/dashboard/executions", icon: History },
    ],
  },
  {
    label: "Configure",
    items: [
      { name: "Organizations", href: "/organizations", icon: Building2 },
      { name: "Applications", href: "/applications", icon: Boxes },
      { name: "GraphQL Services", href: "/services", icon: Server },
      { name: "Operations", href: "/operations", icon: Layers },
      { name: "Routing Policies", href: "/routing-policies", icon: Route },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[var(--sidebar)] text-slate-300 flex flex-col flex-shrink-0 h-screen border-r border-black/20">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm">
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 17l5-5 4 4 8-9" />
            <path d="M15 7h5v5" />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold text-white tracking-tight">SpikeFlow</div>
          <div className="text-[11px] text-slate-400">GraphQL execution layer</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {section.label}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-white/10 text-white"
                        : "text-slate-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {/* Blue bar on the left marks the page you are on */}
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-500" />
                    )}
                    <Icon className={`w-4 h-4 flex-shrink-0 ${active ? "text-blue-400" : "text-slate-500"}`} />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* System status */}
      <div className="m-3 p-3 rounded-lg bg-white/5 border border-white/10">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium">Gateway</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Operational
          </span>
        </div>
        <div className="mt-1 text-[11px] text-slate-500">Local · port 4000</div>
      </div>
    </aside>
  );
}
