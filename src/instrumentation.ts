// Runs once when the Next.js server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Prefer IPv4 for outbound fetches (Google certs, GitHub, Vercel APIs):
    // some hosts resolve IPv6 first and the request then hangs.
    const dns = await import("node:dns");
    dns.setDefaultResultOrder("ipv4first");
  }
}
