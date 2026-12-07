import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';
import {
  DEFAULT_DAILY_PROMPT_LIMIT,
  DEFAULT_ECONOMY_ENGINES,
  DEFAULT_ECONOMY_PACKAGES,
  DEFAULT_RESOLUTION_MULTIPLIERS,
  type EconomyEngine,
  type EconomyPackage,
  type ResolutionMultipliers,
  type TransactionRecord,
} from '@/lib/credits/economy';

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  whatsapp?: string;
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
  transactions: TransactionRecord[];
  economyEngines: EconomyEngine[];
  packages: EconomyPackage[];
  multipliers: ResolutionMultipliers;
  dailyPromptUses: number;
  dailyPromptLimit: number;
  remainingPromptUses: number;
  isLoading: boolean;
  isInitialized: boolean;

  initializeAuth: () => Promise<void>;
  refreshWallet: () => Promise<void>;
  setRemainingPromptUses: (remaining: number, limit?: number) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  availableCredits: 0,
  reservedCredits: 0,
  expiresAt: null,
  isAdmin: false,
  ledger: [],
  transactions: [],
  economyEngines: DEFAULT_ECONOMY_ENGINES,
  packages: DEFAULT_ECONOMY_PACKAGES,
  multipliers: DEFAULT_RESOLUTION_MULTIPLIERS,
  dailyPromptUses: 0,
  dailyPromptLimit: DEFAULT_DAILY_PROMPT_LIMIT,
  remainingPromptUses: DEFAULT_DAILY_PROMPT_LIMIT,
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
          transactions: [],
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
          whatsapp: (user.user_metadata?.whatsapp as string | undefined) ?? '',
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
            transactions: [],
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
        transactions?: TransactionRecord[];
        engines?: EconomyEngine[];
        packages?: EconomyPackage[];
        multipliers?: ResolutionMultipliers;
        daily_prompt_uses?: number;
        daily_prompt_limit?: number;
        remaining_prompt_uses?: number;
      };
      if (json.ok) {
        const limit = json.daily_prompt_limit ?? DEFAULT_DAILY_PROMPT_LIMIT;
        const used = json.daily_prompt_uses ?? 0;
        set({
          user: json.user ?? get().user,
          availableCredits: json.available_credits ?? 0,
          reservedCredits: json.reserved_credits ?? 0,
          expiresAt: json.expires_at ?? null,
          isAdmin: Boolean(json.is_admin),
          ledger: Array.isArray(json.ledger) ? json.ledger : [],
          transactions: Array.isArray(json.transactions) ? json.transactions : [],
          economyEngines:
            Array.isArray(json.engines) && json.engines.length > 0
              ? json.engines
              : get().economyEngines,
          packages:
            Array.isArray(json.packages) && json.packages.length > 0
              ? json.packages
              : get().packages,
          multipliers: json.multipliers ?? get().multipliers,
          dailyPromptUses: used,
          dailyPromptLimit: limit,
          remainingPromptUses:
            typeof json.remaining_prompt_uses === 'number'
              ? json.remaining_prompt_uses
              : Math.max(0, limit - used),
        });
      }
    } catch {
      // ignore network error
    }
  },

  setRemainingPromptUses: (remaining, limit) => {
    set((state) => {
      const effectiveLimit = limit ?? state.dailyPromptLimit;
      const safeRemaining = Math.max(0, Math.min(effectiveLimit, remaining));
      return {
        dailyPromptLimit: effectiveLimit,
        remainingPromptUses: safeRemaining,
        dailyPromptUses: Math.max(0, effectiveLimit - safeRemaining),
      };
    });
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
      transactions: [],
      dailyPromptUses: 0,
      remainingPromptUses: DEFAULT_DAILY_PROMPT_LIMIT,
    });
  },
}));
