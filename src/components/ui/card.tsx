import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ title, className, children }: { title?: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn("card", className)}>
      {title && <h2 className="mb-3 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export const EmptyState = ({ text }: { text: string }) => <p className="py-4 text-center text-sm text-slate-500">{text}</p>;
