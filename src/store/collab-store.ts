import { create } from "zustand";

export interface OnlineUser {
  userId: string;
  name: string;
  email: string;
}

interface CollabState {
  onlineUsers: OnlineUser[];
  setOnlineUsers: (users: OnlineUser[]) => void;
}

export const useCollabStore = create<CollabState>()((set) => ({
  onlineUsers: [],
  setOnlineUsers: (onlineUsers) => set({ onlineUsers }),
}));
