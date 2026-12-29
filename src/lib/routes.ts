export const PUBLIC_ROUTES = ["/login", "/verify-otp", "/auth/callback"];
export const isPublic = (path: string) => PUBLIC_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));

export const isOtpSession = (amr: unknown) =>
  Array.isArray(amr) && amr.some((a) => a?.method === "otp" || a?.method === "magiclink");
