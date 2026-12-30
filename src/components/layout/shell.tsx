"use client";
import {
  BarChart3, Building2, CalendarDays, Clock, Home, LogOut, Megaphone, Menu, MessageSquare,
  Network, PartyPopper, Plane, User, UserCog, Users, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logout } from "@/app/(auth)/actions";
import { cn, roleLabel } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { Alerts } from "./alerts";

const all: UserRole[] = ["super_admin", "admin", "hr", "manager", "employee"];
const staff: UserRole[] = ["super_admin", "admin", "hr"];

const links = [
  { href: "/", label: "Dashboard", icon: Home, roles: all },
  { href: "/super-admin", label: "Companies", icon: Building2, roles: ["super_admin"] },
  { href: "/admin/employees", label: "Employees", icon: Users, roles: staff },
  { href: "/admin/organization", label: "Organization", icon: Network, roles: staff },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: [...staff, "manager"] },
  { href: "/admin/holidays", label: "Holidays", icon: PartyPopper, roles: staff },
  { href: "/attendance", label: "Attendance", icon: Clock, roles: all.slice(1) },
  { href: "/leaves", label: "Leaves", icon: Plane, roles: all },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, roles: all },
  { href: "/chat", label: "Chat", icon: MessageSquare, roles: all },
  { href: "/groups", label: "Groups", icon: UserCog, roles: all },
  { href: "/announcements", label: "Announcements", icon: Megaphone, roles: all },
  { href: "/profile", label: "Profile", icon: User, roles: all },
];

export function Shell({ id, name, role, children }: { id: string; name: string; role: UserRole; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen lg:pl-64">
      {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-20 bg-black/60 lg:hidden" />}
      <aside className={cn("fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-800 bg-[#111827] transition-all lg:visible lg:translate-x-0",
        open ? "visible translate-x-0" : "invisible -translate-x-full")}>
        <div className="flex h-16 items-center justify-between px-5 text-lg font-semibold">
          Team One
          <button aria-label="Close menu" onClick={() => setOpen(false)} className="lg:hidden"><X size={20} /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {links.filter((l) => l.roles.includes(role)).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white",
                path === href && "bg-linear-to-r from-violet-600 to-indigo-500 text-white")}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
      </aside>

      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-slate-800 bg-[#0B0F19]/80 px-4 backdrop-blur">
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="lg:hidden"><Menu /></button>
        <div className="ml-auto"><Alerts userId={id} /></div>
        <div className="text-right leading-tight">
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-slate-400">{roleLabel(role)}</p>
        </div>
        <form action={logout}>
          <button aria-label="Log out" title="Log out" className="rounded-lg bg-slate-800 p-2 hover:bg-slate-700"><LogOut size={18} /></button>
        </form>
      </header>

      <main className="p-4 sm:p-6">{children}</main>
    </div>
  );
}
