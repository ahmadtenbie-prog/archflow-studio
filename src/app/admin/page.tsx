import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AdminDashboardMvp } from '@/components/admin/AdminDashboardMvp';

async function AdminGate() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_suspended')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.is_suspended) {
    redirect('/login?error=suspended');
  }

  if (profile?.role !== 'admin') {
    redirect('/studio');
  }

  return <AdminDashboardMvp />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="h-screen bg-[#0F0F11] text-[#A1A1AA] flex items-center justify-center text-xs"
        >
          جاري التحقق من صلاحيات الإدارة...
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
