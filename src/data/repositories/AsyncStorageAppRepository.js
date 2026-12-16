import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialState } from '../mockData';

const STORAGE_KEY = '@maskani/my-part/state-v2';

export const appRepository = {
  async load() {
    try {
      const rawState = await AsyncStorage.getItem(STORAGE_KEY);
      if (!rawState) return initialState;
      const savedState = JSON.parse(rawState);
      return {
        ...initialState,
        ...savedState,
        profile: { ...initialState.profile, ...(savedState.profile || {}) },
      };
    } catch (error) {
      return initialState;
    }
  },

  async save(state) {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // The demo remains usable in memory if local storage is unavailable.
    }
  },

  async reset() {
    await AsyncStorage.removeItem(STORAGE_KEY);
  },
};
