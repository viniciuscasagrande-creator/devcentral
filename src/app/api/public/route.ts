import { NextResponse } from "next/server";
import { ensureSchema, getSql, listSyncLogs } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSchema();
    const sql = getSql();
    const [rows, logs] = await Promise.all([
      sql`
        SELECT
          id, name, description, tech, source, repo_url, deploy_url,
          state, visibility, is_pinned, tags, vercel_accounts, deployments,
          last_deploy_status, last_commit_at, updated_at
        FROM projects
        WHERE is_hidden = false AND visibility = 'public'
        ORDER BY is_pinned DESC, COALESCE(last_commit_at, updated_at) DESC, name ASC
      `,
      listSyncLogs(15),
    ]);

    const projects = rows.map((p: any) => ({
      id: String(p.id),
      name: String(p.name || ""),
      description: String(p.description || ""),
      tech: String(p.tech || "TypeScript"),
      source: String(p.source || "GitHub"),
      repo_url: String(p.repo_url || ""),
      deploy_url: String(p.deploy_url || ""),
      state: String(p.state || "dev"),
      visibility: "public",
      is_pinned: Boolean(p.is_pinned),
      tags: Array.isArray(p.tags) ? p.tags : [],
      vercel_accounts: Array.isArray(p.vercel_accounts)
        ? p.vercel_accounts
        : [],
      // Public URL, account and status only: no Vercel project IDs.
      deployments: Array.isArray(p.deployments)
        ? p.deployments
            .filter((d: any) => d && typeof d.url === "string" && d.url)
            .map((d: any) => ({
              account: String(d.account || ""),
              sourceKey: String(d.sourceKey || ""),
              url: String(d.url),
              vercelProjectId: "",
              status: d.status ? String(d.status) : undefined,
            }))
        : [],
      last_deploy_status: String(p.last_deploy_status || ""),
      last_commit_at: p.last_commit_at
        ? new Date(p.last_commit_at).toISOString()
        : null,
      updated_at: p.updated_at ? new Date(p.updated_at).toISOString() : null,
      custom_notes: "",
      local_path: "",
    }));

    // Logs without the raw error text, which may echo external API errors.
    const publicLogs = logs.map((l) => ({ ...l, details: "" }));

    return NextResponse.json(
      {
        projects,
        logs: publicLogs,
        lastSync: publicLogs[0] || null,
        integrationStatus: null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    console.error("GET /api/public error:", err);
    return NextResponse.json(
      { error: "Erro ao consultar catálogo público." },
      { status: 500 }
    );
  }
}
