import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!isAdminEmail(user.email)) {
      return NextResponse.json(
        { ok: false, error: 'Forbidden: Admin access only' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();

    const [
      { data: profiles, error: profilesError },
      { data: wallets, error: walletsError },
      { data: jobs, error: jobsError },
      { data: workspaces, error: workspacesError },
    ] = await Promise.all([
      admin
        .from('profiles')
        .select('id, email, full_name, role, created_at')
        .order('created_at', { ascending: false }),
      admin
        .from('wallets')
        .select('user_id, available_credits, reserved_credits, expires_at'),
      admin.from('generation_jobs').select('user_id'),
      admin
        .from('workspaces')
        .select('user_id, title, updated_at')
        .order('updated_at', { ascending: false }),
    ]);

    if (profilesError) {
      return NextResponse.json(
        { ok: false, error: profilesError.message },
        { status: 500 }
      );
    }
    if (walletsError) {
      return NextResponse.json(
        { ok: false, error: walletsError.message },
        { status: 500 }
      );
    }
    if (jobsError) {
      return NextResponse.json(
        { ok: false, error: jobsError.message },
        { status: 500 }
      );
    }
    if (workspacesError) {
      return NextResponse.json(
        { ok: false, error: workspacesError.message },
        { status: 500 }
      );
    }

    const walletMap = new Map<
      string,
      {
        available_credits: number;
        reserved_credits: number;
        expires_at: string | null;
      }
    >();
    for (const w of wallets ?? []) {
      walletMap.set(w.user_id, {
        available_credits: w.available_credits ?? 0,
        reserved_credits: w.reserved_credits ?? 0,
        expires_at: w.expires_at ?? null,
      });
    }

    const jobsCountMap = new Map<string, number>();
    for (const j of jobs ?? []) {
      jobsCountMap.set(j.user_id, (jobsCountMap.get(j.user_id) ?? 0) + 1);
    }

    const workspaceStatsMap = new Map<
      string,
      { count: number; latestTitle: string | null }
    >();
    for (const ws of workspaces ?? []) {
      const existing = workspaceStatsMap.get(ws.user_id);
      if (!existing) {
        workspaceStatsMap.set(ws.user_id, {
          count: 1,
          latestTitle: ws.title ?? null,
        });
      } else {
        existing.count += 1;
      }
    }

    const students = (profiles ?? []).map((p) => {
      const wallet = walletMap.get(p.id);
      const wsStats = workspaceStatsMap.get(p.id);
      const runsCount = jobsCountMap.get(p.id) ?? 0;

      return {
        id: p.id,
        email: p.email,
        full_name: p.full_name || p.email.split('@')[0] || 'Student',
        role: p.role,
        created_at: p.created_at,
        available_credits: wallet?.available_credits ?? 0,
        reserved_credits: wallet?.reserved_credits ?? 0,
        expires_at: wallet?.expires_at ?? null,
        runs_count: runsCount,
        workspaces_count: wsStats?.count ?? 0,
        latest_workspace: wsStats?.latestTitle ?? null,
      };
    });

    const totalStudents = students.length;
    const totalRuns = students.reduce((sum, s) => sum + s.runs_count, 0);
    const totalCreditsLeft = students.reduce(
      (sum, s) => sum + s.available_credits,
      0
    );

    return NextResponse.json({
      ok: true,
      stats: {
        totalStudents,
        totalRuns,
        totalCreditsLeft,
      },
      students,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}
