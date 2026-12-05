import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
}

export interface CreditLedgerEntry {
  id: string;
  type: string;
  amount: number;
  balance_after: number;
  created_at: string;
}

interface AuthState {
  user: AuthUserSummary | null;
  availableCredits: number;
  reservedCredits: number;
  expiresAt: string | null;
  isAdmin: boolean;
  ledger: CreditLedgerEntry[];
  isLoading: boolean;
  isInitialized: boolean;

  initializeAuth: () => Promise<void>;
  refreshWallet: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  availableCredits: 0,
  reservedCredits: 0,
  expiresAt: null,
  isAdmin: false,
  ledger: [],
  isLoading: false,
  isInitialized: false,

  initializeAuth: async () => {
    if (get().isLoading) return;
    set({ isLoading: true });
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        set({
          user: null,
          availableCredits: 0,
          reservedCredits: 0,
          expiresAt: null,
          isAdmin: false,
          ledger: [],
          isInitialized: true,
          isLoading: false,
        });
        return;
      }

      set({
        user: {
          id: user.id,
          email: user.email ?? '',
          fullName:
            (user.user_metadata?.full_name as string | undefined) ??
            user.email?.split('@')[0] ??
            'Student',
        },
      });

      await get().refreshWallet();
      set({ isInitialized: true, isLoading: false });
    } catch {
      set({ isInitialized: true, isLoading: false });
    }
  },

  refreshWallet: async () => {
    try {
      const res = await fetch('/api/wallet', { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 401) {
          set({
            user: null,
            availableCredits: 0,
            reservedCredits: 0,
            expiresAt: null,
            isAdmin: false,
            ledger: [],
          });
        }
        return;
      }
      const json = (await res.json()) as {
        ok?: boolean;
        user?: AuthUserSummary;
        available_credits?: number;
        reserved_credits?: number;
        expires_at?: string | null;
        is_admin?: boolean;
        ledger?: CreditLedgerEntry[];
      };
      if (json.ok) {
        set({
          user: json.user ?? get().user,
          availableCredits: json.available_credits ?? 0,
          reservedCredits: json.reserved_credits ?? 0,
          expiresAt: json.expires_at ?? null,
          isAdmin: Boolean(json.is_admin),
          ledger: Array.isArray(json.ledger) ? json.ledger : [],
        });
      }
    } catch {
      // ignore network error
    }
  },

  signOut: async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore signOut errors
    }
    set({
      user: null,
      availableCredits: 0,
      reservedCredits: 0,
      expiresAt: null,
      isAdmin: false,
      ledger: [],
    });
  },
}));
