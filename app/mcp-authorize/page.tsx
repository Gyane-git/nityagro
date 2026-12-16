"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type AuthorizationState = {
  authenticated: boolean;
  authorized: boolean;
  clientName: string;
  scopes: string[];
  user: { name: string; email: string } | null;
};

export default function McpAuthorizePage() {
  const [state, setState] = useState<AuthorizationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const loadAuthorization = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/mcp/oauth/authorize${window.location.search}`, { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "This authorization request is invalid.");
      setState(payload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load the authorization request.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load external OAuth request state when the consent page opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAuthorization();
  }, [loadAuthorization]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Sign-in failed.");
      setPassword("");
      await loadAuthorization();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Sign-in failed.");
    } finally {
      setWorking(false);
    }
  };

  const signOut = async () => {
    setWorking(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      await loadAuthorization();
    } finally {
      setWorking(false);
    }
  };

  const decide = async (approved: boolean) => {
    setWorking(true);
    setError("");
    try {
      const params = Object.fromEntries(new URLSearchParams(window.location.search).entries());
      const response = await fetch("/api/mcp/oauth/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ...params, approved }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Could not complete this request.");
      window.location.assign(payload.redirectUrl);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not complete this request.");
      setWorking(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">Nityagro Admin</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Connect SEO tools</h1>
        {loading ? <p className="mt-5 text-sm text-slate-600">Checking your admin session…</p> : null}
        {error ? <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p> : null}

        {!loading && state && !state.authenticated ? (
          <form onSubmit={signIn} className="mt-6 space-y-4">
            <p className="text-sm leading-6 text-slate-600">Sign in with an active Nityagro admin account to review the access request from <strong>{state.clientName}</strong>.</p>
            <label className="block text-sm font-medium text-slate-700">Admin email
              <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-emerald-600" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Password
              <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-emerald-600" />
            </label>
            <button disabled={working} className="w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{working ? "Signing in…" : "Sign in"}</button>
          </form>
        ) : null}

        {!loading && state?.authenticated && !state.authorized ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">This account is not active or does not have the SEO Manager permission. Ask a Nityagro super admin to grant that permission, then sign in with the authorized account.</p>
            <button type="button" disabled={working} onClick={() => void signOut()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60">Sign out</button>
          </div>
        ) : null}

        {!loading && state?.authorized ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Signed in as</p>
              <p className="font-semibold text-slate-900">{state.user?.name} <span className="font-normal text-slate-600">({state.user?.email})</span></p>
            </div>
            <div>
              <p className="text-sm leading-6 text-slate-700"><strong>{state.clientName}</strong> requests access to Nityagro SEO tools:</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {state.scopes.includes("seo:read") ? <li>• Read SEO settings and published page metadata.</li> : null}
                {state.scopes.includes("seo:write") ? <li>• Create and update SEO metadata, including publishing changes to live pages.</li> : null}
                {state.scopes.includes("offline_access") ? <li>• Keep this connection active with refresh tokens.</li> : null}
              </ul>
            </div>
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">Only approve this request if you trust the MCP app. ChatGPT may ask you to confirm individual write actions too.</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" disabled={working} onClick={() => void decide(false)} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-60">Decline</button>
              <button type="button" disabled={working} onClick={() => void decide(true)} className="rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{working ? "Connecting…" : "Approve access"}</button>
            </div>
          </div>
        ) : null}
      </section>
    </main>
  );
}
