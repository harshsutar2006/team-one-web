import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const roleLabel = (role: string) =>
  role === "hr" ? "HR" : role.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
