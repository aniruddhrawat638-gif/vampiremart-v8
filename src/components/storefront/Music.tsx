"use client";
import { useRef, useState } from "react";
type Track = { title: string; artist: string; url: string };
export default function Music({ tracks }: { tracks: Track[] }) {
  const ref = useRef<HTMLAudioElement>(null); const [cur, setCur] = useState<number | null>(null);
  if (!tracks.length) return null;
  function play(i: number) {
    const a = ref.current; if (!a || !tracks[i].url) return;
    if (cur === i && !a.paused) { a.pause(); setCur(null); return; }
    a.src = tracks[i].url; a.play().then(() => setCur(i)).catch(() => setCur(null));
  }
  return (<section aria-label="Playlist"><h3>Playlist</h3>
    <ul style={{ listStyle: "none", padding: 0 }}>{tracks.map((t, i) => <li key={i} style={{ padding: "4px 0" }}>
      <button className="btn" style={{ padding: "4px 12px" }} onClick={() => play(i)} disabled={!t.url} aria-label={`${cur === i ? "Pause" : "Play"} ${t.title}`}>{cur === i ? "Pause" : "Play"}</button>{" "}
      {t.title}{t.artist ? ` — ${t.artist}` : ""}{!t.url && <small className="muted"> (audio not set in admin)</small>}</li>)}</ul>
    <audio ref={ref} controls preload="none" onEnded={() => setCur(null)} style={{ width: "100%" }} /></section>);
}
