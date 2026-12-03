import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-admin";
import { getSql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);

// A table that does not exist yet (fresh database) yields an empty list.
async function safeRows<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch (err) {
    console.error("private-snapshot query failed", err);
    return [];
  }
}

/**
 * Private datasets for the static Firebase pages (/relatorios, /assistente,
 * /operacoes, /central-4, /central-41). The static HTML embeds none of this;
 * pages fetch it after admin sign-in. Shapes match the build script's.
 */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const sql = getSql();
  const [tasks, alerts, maintAnalyses, proposals, audit, v41Messages] =
    await Promise.all([
      safeRows(async () =>
        (await sql`SELECT * FROM project_tasks ORDER BY updated_at DESC LIMIT 50`).map((t: any) => ({
          id: String(t.id),
          projectId: t.project_id ? String(t.project_id) : null,
          projectName: String(t.project_name || "Geral"),
          recommendationId: t.recommendation_id ? String(t.recommendation_id) : null,
          title: String(t.title || ""),
          priority: String(t.priority || "medium"),
          status: String(t.status || "todo"),
          assignee: String(t.assignee || "Admin"),
          dueDate: String(t.due_date || ""),
          checklist: Array.isArray(t.checklist) ? t.checklist : [],
          notes: String(t.notes || ""),
          issueUrl: String(t.issue_url || ""),
        }))
      ),
      safeRows(async () =>
        (
          await sql`
            SELECT * FROM operational_alerts
            ORDER BY CASE WHEN state = 'active' THEN 0 ELSE 1 END,
                     CASE severity WHEN 'critical' THEN 0 ELSE 1 END,
                     last_seen_at DESC
            LIMIT 100`
        ).map((r: any) => ({
          id: String(r.id),
          projectId: r.project_id == null ? null : String(r.project_id),
          projectName: String(r.project_name),
          title: String(r.title),
          evidence: String(r.evidence),
          severity: String(r.severity),
          state: String(r.state),
          readAt: iso(r.read_at),
          firstSeenAt: iso(r.first_seen_at),
          lastSeenAt: iso(r.last_seen_at),
          recoveredAt: iso(r.recovered_at),
          occurrences: Number(r.occurrences || 1),
        }))
      ),
      safeRows(async () =>
        (await sql`SELECT * FROM maintenance_analyses ORDER BY created_at DESC LIMIT 200`).map((r: any) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          projectName: String(r.project_name),
          createdAt: iso(r.created_at),
          method: r.method === "ai" ? "ai" : "rules",
          summary: String(r.summary || ""),
          findings: Array.isArray(r.findings) ? r.findings : [],
          aiAdvice: r.ai_advice ? String(r.ai_advice) : null,
          sourceNote: String(r.source_note || ""),
        }))
      ),
      safeRows(async () =>
        (await sql`SELECT * FROM maintenance_proposals ORDER BY created_at DESC LIMIT 40`).map((r: any) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          projectName: String(r.project_name),
          title: String(r.title),
          body: String(r.body),
          head: String(r.head),
          base: String(r.base),
          state: String(r.state),
          prUrl: r.pr_url ? String(r.pr_url) : null,
          createdAt: iso(r.created_at),
          updatedAt: iso(r.updated_at),
        }))
      ),
      safeRows(async () =>
        (
          await sql`SELECT event, actor, target_id, details, created_at FROM maintenance_audit ORDER BY created_at DESC LIMIT 60`
        ).map((r: any) => ({
          event: String(r.event),
          actor: String(r.actor),
          targetId: r.target_id ? String(r.target_id) : null,
          details: String(r.details),
          createdAt: iso(r.created_at),
        }))
      ),
      safeRows(async () =>
        (
          await sql`SELECT id, project_id, role, content, created_at FROM copilot_v41_messages ORDER BY created_at ASC LIMIT 120`
        ).map((r: any) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          role: String(r.role) === "user" ? "user" : "assistant",
          content: String(r.content),
          createdAt: iso(r.created_at),
        }))
      ),
    ]);

  return NextResponse.json(
    { tasks, alerts, maintAnalyses, proposals, audit, v41Messages },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
