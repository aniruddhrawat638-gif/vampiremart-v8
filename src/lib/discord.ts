/** Transactional DM only (no codes in message). Needs a numeric Discord user ID; failure never affects the order. UNTESTED against live Discord. */
export async function notifyDiscord(userId: string, content: string): Promise<boolean> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token || !/^\d{15,25}$/.test(userId)) return false;
  const headers = { Authorization: `Bot ${token}`, "Content-Type": "application/json" };
  try {
    const ch = await fetch("https://discord.com/api/v10/users/@me/channels", { method: "POST", headers, body: JSON.stringify({ recipient_id: userId }) });
    if (!ch.ok) return false;
    const { id } = (await ch.json()) as { id: string };
    return (await fetch(`https://discord.com/api/v10/channels/${id}/messages`, { method: "POST", headers, body: JSON.stringify({ content }) })).ok;
  } catch { return false; }
}
