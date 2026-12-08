import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';
import { FREE_TRIAL_CREDITS } from '@/lib/credits/economy';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = searchParams.get('next');
  const safeNext = next && next.startsWith('/') ? next : '/studio';

  const forwardedHost = request.headers.get('x-forwarded-host');
  const isLocalEnv = process.env.NODE_ENV === 'development';
  const baseOrigin =
    !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;

  try {
    const supabase = await createClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return NextResponse.redirect(
          `${baseOrigin}/login?error=${encodeURIComponent(error.message)}`
        );
      }
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) {
        return NextResponse.redirect(
          `${baseOrigin}/login?error=${encodeURIComponent(error.message)}`
        );
      }
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      try {
        const admin = createAdminClient();
        const email = user.email ?? '';
        const fullName =
          (user.user_metadata?.full_name as string | undefined)?.trim() ||
          email.split('@')[0] ||
          'Student';
        const role = isAdminEmail(email) ? 'admin' : 'student';

        // Ensure profile exists
        const { data: existingProfile } = await admin
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        let profile = existingProfile as Record<string, unknown> | null;

        if (!profile) {
          const { data: created } = await admin
            .from('profiles')
            .upsert(
              {
                id: user.id,
                email,
                full_name: fullName,
                role,
              },
              { onConflict: 'id' }
            )
            .select('*')
            .maybeSingle();
          profile = (created as Record<string, unknown> | null) ?? null;
        } else if (!profile.full_name && fullName) {
          await admin
            .from('profiles')
            .update({ full_name: fullName })
            .eq('id', user.id);
        }

        // Activate 20 free trial credits once for new users who have no prior transactions
        const { count: txCount, error: txErr } = await admin
          .from('transactions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id);

        const currentBalance = Number(profile?.credits_balance ?? 0);

        if (!txErr && (txCount ?? 0) === 0 && currentBalance === 0) {
          await admin
            .from('profiles')
            .update({ credits_balance: FREE_TRIAL_CREDITS })
            .eq('id', user.id);

          await admin.from('transactions').insert({
            user_id: user.id,
            type: 'trial_bonus',
            credits_delta: FREE_TRIAL_CREDITS,
            api_cost_usd: 0,
            revenue_usd: 0,
            engine_slug: null,
            description_ar: 'رصيد التجربة المجاني عند التسجيل الأول (+20 كريديت)',
          });

          // Keep legacy wallets table synced if present
          try {
            await admin.from('wallets').upsert(
              {
                user_id: user.id,
                available_credits: FREE_TRIAL_CREDITS,
                reserved_credits: 0,
              },
              { onConflict: 'user_id' }
            );
          } catch {
            // ignore if wallets table does not exist
          }
        }
      } catch {
        // Don't block login redirect if profile sync hits a transient error
      }
    }

    return NextResponse.redirect(`${baseOrigin}${safeNext}`);
  } catch {
    return NextResponse.redirect(`${baseOrigin}/login`);
  }
}
