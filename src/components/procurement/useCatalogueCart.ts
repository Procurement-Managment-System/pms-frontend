import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import type { CatalogueBrowserItem } from './CatalogueBrowser.tsx';

export type CartEntry = { item: CatalogueBrowserItem; quantity: number };

export type CartContextValue = {
  basket: CartEntry[];
  setBasket: Dispatch<SetStateAction<CartEntry[]>>;
  open: boolean;
  setOpen: (open: boolean) => void;
  checkoutVersion: number;
  checkout: () => void;
};

export const CartContext = createContext<CartContextValue | null>(null);

export function useCatalogueCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('Catalogue cart must be inside its provider.');
  return cart;
}
