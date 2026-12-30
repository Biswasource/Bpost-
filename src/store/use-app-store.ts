import { create } from "zustand";
import type { Profile } from "@/types";

interface AppState {
  profile: Profile | null;
  unreadNotifications: number;
  unreadMessages: number;
  setProfile: (profile: Profile | null) => void;
  setUnreadNotifications: (count: number) => void;
  incrementUnreadNotifications: () => void;
  setUnreadMessages: (count: number) => void;
  incrementUnreadMessages: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  profile: null,
  unreadNotifications: 0,
  unreadMessages: 0,
  setProfile: (profile) => set({ profile }),
  setUnreadNotifications: (unreadNotifications) => set({ unreadNotifications }),
  incrementUnreadNotifications: () =>
    set((s) => ({ unreadNotifications: s.unreadNotifications + 1 })),
  setUnreadMessages: (unreadMessages) => set({ unreadMessages }),
  incrementUnreadMessages: () =>
    set((s) => ({ unreadMessages: s.unreadMessages + 1 })),
}));

