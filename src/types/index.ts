export interface GroceryItem {
  id: string;
  name: string;
  completed: boolean;
}

export interface GroceryList {
  id: string;
  name: string;
  createdAt: string;
  items: GroceryItem[];
}
