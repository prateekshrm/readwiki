import { create } from "zustand";

type LayoutStore = {
    tabBarHeight: number;
    setTabBarHeight: (height: number) => void;
    headerHeight: number;
    setHeaderHeight: (height: number) => void;
};

export const useLayoutStore = create<LayoutStore>((set) => ({
    tabBarHeight: 0,
    setTabBarHeight: (tabBarHeight: number) => set({ tabBarHeight }),
    headerHeight: 0,
    setHeaderHeight: (headerHeight: number) => set({ headerHeight }),
}));
