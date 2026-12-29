"use client";
import { useActionState, useState } from "react";
import { passwordLogin, requestOtp } from "../actions";

const input = "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none focus:border-violet-500";

export default function LoginPage() {
  const [usePassword, setUsePassword] = useState(false);
  const [otp, otpAction, otpBusy] = useActionState(requestOtp, {});
  const [pw, pwAction, pwBusy] = useActionState(passwordLogin, {});
  const error = usePassword ? pw.error : otp.error;
  const busy = otpBusy || pwBusy;

  return (
    <main className="grid min-h-screen place-items-center bg-[#0B0F19] p-4 text-slate-100">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <h1 className="text-2xl font-semibold">Team One</h1>
        <div className="flex gap-2 text-sm">
          {["Email OTP", "Password + OTP"].map((label, i) => (
            <button key={label} type="button" onClick={() => setUsePassword(i === 1)}
              className={`flex-1 rounded-lg py-2 ${usePassword === (i === 1) ? "bg-violet-600" : "bg-slate-800"}`}>
              {label}
            </button>
          ))}
        </div>
        <form action={usePassword ? pwAction : otpAction} className="space-y-3">
          <input className={input} name="email" type="email" placeholder="Email" autoComplete="email" required />
          {usePassword && (
            <input className={input} name="password" type="password" placeholder="Password" autoComplete="current-password" required />
          )}
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-linear-to-r from-violet-600 to-indigo-500 py-2 font-medium disabled:opacity-50">
            {busy ? "Please wait…" : "Send code"}
          </button>
        </form>
      </div>
    </main>
  );
}
