'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  User,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/authStore';

interface StudentAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StudentAuthModal({ isOpen, onClose }: StudentAuthModalProps) {
  const user = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const signOut = useAuthStore((s) => s.signOut);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        await initializeAuth();
        onClose();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || cleanEmail.split('@')[0],
            },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) {
          await initializeAuth();
          onClose();
        } else {
          setInfo(
            'تم إنشاء الحساب! يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.'
          );
          setMode('login');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر الاتصال بخدمة المصادقة'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    await signOut();
    setSubmitting(false);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--af-border)]">
          <div>
            <h2 className="text-sm font-bold text-[var(--af-text)]">
              {user
                ? 'حسابي في ArchFlow Studio'
                : mode === 'login'
                ? 'تسجيل الدخول'
                : 'إنشاء حساب جديد'}
            </h2>
            <p className="text-[11px] text-[var(--af-text-muted)]">
              {user
                ? 'بيانات جلستك الحالية ورصيد النقاط'
                : 'ادخل باستخدام بريدك الإلكتروني وكلمة المرور'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="p-5 space-y-4">
            <div className="rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[var(--af-text)]">
                  {user.fullName}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isAdmin
                      ? 'bg-[var(--af-accent)]/20 text-[var(--af-accent)]'
                      : 'bg-emerald-500/15 text-emerald-400'
                  }`}
                >
                  {isAdmin ? 'Admin / المدرب' : 'طالب'}
                </span>
              </div>
              <div dir="ltr" className="text-right text-xs text-[var(--af-text-muted)]">
                {user.email}
              </div>
              <div className="pt-2 border-t border-[var(--af-border)] flex items-center justify-between text-xs">
                <span className="text-[var(--af-text-muted)]">الرصيد المتاح:</span>
                <span className="font-bold text-[var(--af-accent)] tabular-nums">
                  {availableCredits} Credits
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-xs font-bold text-red-400 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--af-surface)] text-[var(--af-accent)] shadow'
                    : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[var(--af-surface)] text-[var(--af-accent)] shadow'
                    : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                }`}
              >
                حساب جديد
              </button>
            </div>

            <div className="space-y-2.5">
              {mode === 'signup' && (
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم الكامل"
                    className="w-full pr-9 pl-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
                />
              </div>

              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="كلمة المرور (6 أحرف على الأقل)"
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{info}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login' ? 'دخول إلى المنصة' : 'إنشاء الحساب'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
