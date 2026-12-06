"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (<main style={{ background: "#0b0708", color: "#f5f0e6", minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", fontFamily: "Georgia, serif", padding: 24 }}>
    <div><h1 style={{ color: "#c9a24b", fontWeight: 400 }}>Something went wrong</h1><p>Please try again. If it continues, contact support.</p><button onClick={reset}>Try again</button></div></main>);
}
