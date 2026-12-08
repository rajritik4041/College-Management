import { create } from 'zustand';
import { authApi, academicApi } from '../services/api';
import { registerSessionExpiredHandler } from '../services/apiClient';
import { secureStorage } from '../services/secureStorage';
import type { AuthUser, PublicCatalog } from '../types';

interface AuthState {
  isHydrating: boolean;
  isAuthenticated: boolean;
  user: AuthUser | null;
  catalog: PublicCatalog | null;
  hydrate: () => Promise<void>;
  loadCatalog: () => Promise<PublicCatalog | null>;
  setSession: (accessToken: string, refreshToken: string, user: AuthUser) => Promise<void>;
  refreshAccountStatus: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  registerSessionExpiredHandler(() => {
    set({ isAuthenticated: false, user: null });
  });

  return {
    isHydrating: true,
    isAuthenticated: false,
    user: null,
    catalog: null,

    hydrate: async () => {
      try {
        const [tokens, userRaw] = await Promise.all([
          secureStorage.getTokens(),
          secureStorage.getUser(),
        ]);
        if (tokens?.accessToken && userRaw) {
          const parsedUser = JSON.parse(userRaw) as AuthUser;
          set({ isAuthenticated: true, user: parsedUser, isHydrating: false });
          return;
        }
      } catch {
        // Ignore corrupted cache
      }
      set({ isAuthenticated: false, user: null, isHydrating: false });
    },

    loadCatalog: async () => {
      try {
        const catalog = await academicApi.getCatalog();
        set({ catalog });
        return catalog;
      } catch {
        return get().catalog;
      }
    },

    setSession: async (accessToken, refreshToken, user) => {
      await Promise.all([
        secureStorage.saveTokens({ accessToken, refreshToken }),
        secureStorage.saveUser(JSON.stringify(user)),
      ]);
      set({ isAuthenticated: true, user });
    },

    refreshAccountStatus: async () => {
      try {
        const statusData = await authApi.getStatus();
        const curr = get().user;
        if (curr) {
          const updated: AuthUser = {
            ...curr,
            status: statusData.status,
            email_verified: statusData.email_verified,
            application_status: statusData.student_status || curr.application_status,
            approval_status: statusData.professor_approval_status || curr.approval_status,
          };
          await secureStorage.saveUser(JSON.stringify(updated));
          set({ user: updated });
        }
      } catch {
        // Ignore transient offline error
      }
    },

    logout: async () => {
      try {
        const tokens = await secureStorage.getTokens();
        if (tokens?.accessToken) {
          await authApi.logout(tokens.refreshToken);
        }
      } catch {
        // Proceed with local wipe
      } finally {
        await secureStorage.clearAll();
        set({ isAuthenticated: false, user: null });
      }
    },
  };
});
