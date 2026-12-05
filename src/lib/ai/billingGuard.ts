import { createAdminClient } from '@/lib/supabase/admin';

export const IMAGE_GENERATE_CREDITS = 7;

export function getCreditCostForAction(
  action: 'image_generate' | 'image_upscale' | 'prompt_enhance',
  model?: string
): number {
  if (action === 'image_generate') return IMAGE_GENERATE_CREDITS;
  if (action === 'image_upscale') return 3;
  const m = (model ?? '').toLowerCase();
  if (m.includes('gpt-4o') && !m.includes('mini')) return 2;
  if (m.includes('claude')) return 2;
  return 1;
}

export interface ReserveCreditsParams {
  userId: string;
  credits: number;
  provider: string;
  model: string;
  idempotencyKey: string;
}

export async function reserve_credits(
  params: ReserveCreditsParams
): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('reserve_credits_atomic', {
    p_user_id: params.userId,
    p_credits: params.credits,
    p_provider: params.provider,
    p_model: params.model,
    p_idempotency_key: params.idempotencyKey,
  });

  if (error || !data) {
    const msg = error?.message || 'Could not reserve credits';
    if (msg.includes('INSUFFICIENT_CREDITS')) {
      throw new Error('INSUFFICIENT_CREDITS');
    }
    throw new Error(msg);
  }

  return String(data);
}

export async function commit_credits(params: {
  jobId: string;
  outputUrl?: string;
}): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.rpc('finalize_job_credits', {
    p_job_id: params.jobId,
    p_output_url: params.outputUrl ?? '',
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function refund_credits(params: {
  jobId: string;
  error: string;
}): Promise<void> {
  const admin = createAdminClient();
  await admin.rpc('refund_job_credits', {
    p_job_id: params.jobId,
    p_error: params.error.slice(0, 500),
  });
}
