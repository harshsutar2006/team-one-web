"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { resendOtp, verifyOtp } from "../actions";

export default function VerifyOtpPage() {
  const [state, action, busy] = useActionState(verifyOtp, {});
  const [resent, resend, resending] = useActionState(resendOtp, {});
  const [wait, setWait] = useState(60);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#0B0F19] p-4 text-slate-100">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <h1 className="text-2xl font-semibold">Enter your code</h1>
        <p className="text-sm text-slate-400">If the account exists, a 6-digit code has been emailed.</p>
        <form action={action} className="space-y-3">
          <input name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-center text-xl tracking-widest" />
          {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-linear-to-r from-violet-600 to-indigo-500 py-2 font-medium disabled:opacity-50">
            {busy ? "Checking…" : "Verify"}
          </button>
        </form>
        <form action={resend} onSubmit={() => setWait(60)}>
          <button disabled={wait > 0 || resending} className="text-sm text-violet-400 disabled:text-slate-500">
            {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
          </button>
        </form>
        {resent.message && <p className="text-sm text-slate-400">{resent.message}</p>}
        <Link href="/login" className="block text-sm text-slate-400">Back to login</Link>
      </div>
    </main>
  );
}
