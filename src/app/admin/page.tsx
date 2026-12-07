import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isUserAdmin } from '@/lib/server/creditEconomy';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';

async function AdminGate() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const allowed = await isUserAdmin(user);
  if (!allowed) {
    redirect('/studio');
  }

  return <AdminDashboardClient adminEmail={user.email ?? ''} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="min-h-screen bg-[#141416] text-[#A1A1AA] flex items-center justify-center text-xs"
        >
          جاري التحقق من صلاحيات الإدارة...
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
