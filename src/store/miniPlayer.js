import { create } from "zustand";

export const useMiniPlayer = create((set) => ({
  player: null,
  owner: null,
  setPlayer: (player, owner) => set({ player, owner }),
  clearPlayer: (owner) => set((state) => (
    state.owner === owner ? { player: null, owner: null } : state
  )),
}));
