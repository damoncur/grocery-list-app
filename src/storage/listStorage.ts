import AsyncStorage from '@react-native-async-storage/async-storage';
import { GroceryList } from '../types';

const STORAGE_KEY = '@grocery_lists';

export async function loadLists(): Promise<GroceryList[]> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    if (json) {
      return JSON.parse(json) as GroceryList[];
    }
    return [];
  } catch {
    return [];
  }
}

export async function saveLists(lists: GroceryList[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lists));
  } catch {
    // silently fail
  }
}
