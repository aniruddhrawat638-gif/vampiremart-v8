"use client";
import { useState } from "react";
export default function Login() {
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), password: f.get("password") }) });
    if (r.ok) location.href = "/admin"; else setErr("Login failed");
  }
  return <form onSubmit={submit} style={{ maxWidth: 320, margin: "20vh auto", display: "grid", gap: 8 }}>
    <label>Email<input name="email" type="email" required /></label><label>Password<input name="password" type="password" required /></label>
    <button>Sign in</button>{err && <p role="alert">{err}</p>}</form>;
}
