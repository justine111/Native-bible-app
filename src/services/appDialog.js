import { create } from 'zustand';

export const useAppDialogStore = create((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
}));

export const AppAlert = {
  alert(title, message, buttons) {
    useAppDialogStore.getState().open({
      title: String(title || ''),
      message: String(message || ''),
      buttons: buttons?.length ? buttons : [{ text: 'OK' }],
    });
  },
  info(title, message) {
    useAppDialogStore.getState().open({
      title: String(title || ''),
      message: String(message || ''),
      buttons: [{ text: 'OK' }],
    });
  },
};
