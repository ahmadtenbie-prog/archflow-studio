import type { SupabaseClient } from '@supabase/supabase-js';

export type CanonicalEngineSlug = 'flux-3-klein' | 'flux-3' | 'nano-banana-pro';
export type CanonicalResolution = '1K' | '2K' | '4K';

export interface DeductGenerationResult {
  ok: boolean;
  idempotent?: boolean;
  error_code?:
    | 'UNAUTHENTICATED'
    | 'INVALID_REFERENCE_ID'
    | 'INVALID_BATCH_COUNT'
    | 'ENGINE_UNAVAILABLE'
    | 'INVALID_RESOLUTION'
    | 'PROFILE_NOT_FOUND'
    | 'ACCOUNT_SUSPENDED'
    | 'INSUFFICIENT_CREDITS'
    | string;
  transaction_id?: string;
  deducted?: number;
  api_cost_usd?: number;
  balance_after?: number;
  required?: number;
  balance?: number;
}

export interface RefundGenerationResult {
  ok: boolean;
  already_refunded?: boolean;
  error_code?: string;
  transaction_id?: string;
  credits_restored?: number;
  balance_after?: number;
}

export function normalizeCanonicalEngineId(
  modelOrName?: string | null,
  explicitEngineId?: string | null
): CanonicalEngineSlug {
  const combined = `${explicitEngineId ?? ''} ${modelOrName ?? ''}`.toLowerCase();
  if (combined.includes('klein')) return 'flux-3-klein';
  if (combined.includes('nano')) return 'nano-banana-pro';
  return 'flux-3';
}

export function normalizeCanonicalResolution(
  raw?: string | null
): CanonicalResolution {
  const upper = (raw ?? '1K').trim().toUpperCase();
  if (upper === '2K' || upper === '4K') return upper;
  return '1K';
}

export async function deductForGeneration(
  supabase: SupabaseClient,
  params: {
    engineId: CanonicalEngineSlug;
    referenceId: string;
    batchCount?: number;
    resolution?: CanonicalResolution;
  }
): Promise<DeductGenerationResult> {
  const { data, error } = await supabase.rpc('deduct_credits_for_generation', {
    p_engine_id: params.engineId,
    p_reference_id: params.referenceId,
    p_batch_count: Math.max(1, Math.floor(params.batchCount ?? 1)),
    p_resolution: params.resolution ?? '1K',
  });

  if (error || !data) {
    return {
      ok: false,
      error_code: error?.message || 'DEDUCTION_RPC_FAILED',
    };
  }

  return data as DeductGenerationResult;
}

export async function linkTaskIdToTransaction(
  admin: SupabaseClient,
  params: {
    transactionId: string;
    taskId: string;
  }
): Promise<void> {
  if (!params.transactionId || !params.taskId) return;
  try {
    const { data: existing } = await admin
      .from('transactions')
      .select('metadata')
      .eq('id', params.transactionId)
      .maybeSingle();

    const prevMeta =
      existing?.metadata && typeof existing.metadata === 'object'
        ? (existing.metadata as Record<string, unknown>)
        : {};

    await admin
      .from('transactions')
      .update({
        metadata: {
          ...prevMeta,
          runninghub_task_id: params.taskId,
        },
      })
      .eq('id', params.transactionId);
  } catch {
    // Best-effort correlation metadata update
  }
}

export async function refundGenerationByReference(
  admin: SupabaseClient,
  params: {
    userId: string;
    referenceId: string;
    reason?: string;
  }
): Promise<RefundGenerationResult> {
  const { data, error } = await admin.rpc('refund_failed_generation', {
    p_user_id: params.userId,
    p_reference_id: params.referenceId,
    p_reason: params.reason ?? 'RunningHub generation failed',
  });

  if (error || !data) {
    return {
      ok: false,
      error_code: error?.message || 'REFUND_RPC_FAILED',
    };
  }

  return data as RefundGenerationResult;
}

export async function refundGenerationByTaskId(
  admin: SupabaseClient,
  params: {
    userId: string;
    taskId: string;
    reason?: string;
  }
): Promise<RefundGenerationResult> {
  const { data: tx } = await admin
    .from('transactions')
    .select('reference_id')
    .eq('user_id', params.userId)
    .eq('type', 'generation_deduction')
    .contains('metadata', { runninghub_task_id: params.taskId })
    .maybeSingle();

  if (!tx?.reference_id) {
    return { ok: false, error_code: 'TASK_REFERENCE_NOT_FOUND' };
  }

  return refundGenerationByReference(admin, {
    userId: params.userId,
    referenceId: tx.reference_id,
    reason: params.reason,
  });
}
