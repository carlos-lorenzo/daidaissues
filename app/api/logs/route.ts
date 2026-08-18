import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createLogSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const supabase = createServiceRoleClient();
  const { searchParams } = request.nextUrl;
  const projectId = searchParams.get("project_id");
  const workflowStage = searchParams.get("workflow_stage");
  const q = searchParams.get("q");

  let query = supabase.from("logs").select("*").order("created_at", { ascending: false });

  if (projectId) query = query.eq("project_id", projectId);
  if (workflowStage) query = query.eq("workflow_stage", workflowStage);
  if (q) query = query.or(`board_name.ilike.%${q}%,symptom.ilike.%${q}%,root_cause.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ logs: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = createLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("logs")
    .insert({ ...parsed.data, status: "draft" })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ log: data }, { status: 201 });
}
