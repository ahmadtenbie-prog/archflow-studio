'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RedeemCodeModal } from '@/components/RedeemCodeModal';
import { useWorkflowStore } from '@/store/workflowStore';

function StudioInner() {
  const searchParams = useSearchParams();
  const setView = useWorkflowStore((s) => s.setView);
  const [trialBannerOpen, setTrialBannerOpen] = useState(false);
  const [autoTopUpOpen, setAutoTopUpOpen] = useState(false);

  useEffect(() => {
    setView('canvas');
  }, [setView]);

  useEffect(() => {
    if (searchParams.get('trial_claimed') === '1') {
      setTrialBannerOpen(true);
      setAutoTopUpOpen(true);
    }
  }, [searchParams]);

  return (
    <div className="relative h-full w-full">
      {trialBannerOpen && (
        <div
          dir="rtl"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-xl rounded-2xl bg-amber-500/15 border border-amber-500/40 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-200 shadow-2xl"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              تم الاستفادة من رصيد التجربة المجاني (20 كريديت) مسبقاً على رقم الواتساب هذا. يمكنك شحن رصيدك فوراً باختيار إحدى الباقات الدائمة.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTrialBannerOpen(false)}
            aria-label="إغلاق"
            className="p-1 rounded-md hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <AppShell />

      {autoTopUpOpen && (
        <RedeemCodeModal
          isOpen={autoTopUpOpen}
          onClose={() => setAutoTopUpOpen(false)}
        />
      )}
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={null}>
      <StudioInner />
    </Suspense>
  );
}
