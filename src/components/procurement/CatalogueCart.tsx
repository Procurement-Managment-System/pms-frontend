import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { LuMinus, LuPlus, LuShoppingCart, LuTrash2, LuX } from 'react-icons/lu';
import type { CatalogueBrowserItem } from './CatalogueBrowser.tsx';
import './catalogueCart.css';

export type CartEntry = { item: CatalogueBrowserItem; quantity: number };
type CartContextValue = {
  basket: CartEntry[];
  setBasket: Dispatch<SetStateAction<CartEntry[]>>;
  open: boolean;
  setOpen: (open: boolean) => void;
  checkoutVersion: number;
  checkout: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);
export function CatalogueCartProvider({ owner, children }: { owner: string; children: ReactNode }) {
  const storageKey = `greenhill.catalogue-cart.${owner}`;
  const [basket, setBasket] = useState<CartEntry[]>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      return Array.isArray(saved)
        ? saved.filter(
            (line): line is CartEntry =>
              line &&
              typeof line.item?.id === 'number' &&
              typeof line.item.name === 'string' &&
              Array.isArray(line.item.categories ?? []) &&
              Number.isInteger(line.quantity) &&
              line.quantity > 0 &&
              ['Goods', 'Service'].includes(line.item.type),
          )
        : [];
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);
  const [checkoutVersion, setCheckoutVersion] = useState(0);
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(basket));
    } catch {
      /* Cart remains available in memory. */
    }
  }, [basket, storageKey]);
  const value = useMemo(
    () => ({
      basket,
      setBasket,
      open,
      setOpen,
      checkoutVersion,
      checkout: () => {
        setOpen(false);
        setCheckoutVersion((version) => version + 1);
      },
    }),
    [basket, open, checkoutVersion],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCatalogueCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('Catalogue cart must be inside its provider.');
  return cart;
}

export function CatalogueCartButton({ onCheckout }: { onCheckout: () => void }) {
  const cart = useCatalogueCart();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const total = cart.basket.reduce((sum, entry) => sum + entry.quantity, 0);
  useEffect(() => {
    if (!cart.open) return;
    const previousOverflow = document.body.style.overflow;
    const triggerElement = trigger.current;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      triggerElement?.focus();
    };
  }, [cart.open]);
  const changeQuantity = (id: number, quantity: number) =>
    cart.setBasket((current) =>
      quantity < 1
        ? current.filter((line) => line.item.id !== id)
        : current.map((line) =>
            line.item.id === id ? { ...line, quantity: Math.min(99999, quantity) } : line,
          ),
    );
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-button catalogue-cart-trigger"
        aria-label={`Requisition cart, ${total} items`}
        aria-expanded={cart.open}
        onClick={() => cart.setOpen(!cart.open)}
      >
        <LuShoppingCart size={21} aria-hidden="true" />
        {total > 0 && <span>{total > 99 ? '99+' : total}</span>}
      </button>
      {cart.open && (
        <div className="catalogue-cart-overlay">
          <button
            className="catalogue-cart-backdrop"
            type="button"
            tabIndex={-1}
            aria-label="Close cart"
            onClick={() => cart.setOpen(false)}
          />
          <section
            className="catalogue-cart-panel"
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalogue-cart-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                cart.setOpen(false);
              }
              if (event.key === 'Tab') {
                const controls = panel.current?.querySelectorAll<HTMLElement>(
                  'button:not(:disabled), input:not(:disabled), a[href]',
                );
                if (!controls?.length) return;
                const first = controls[0],
                  last = controls[controls.length - 1];
                if (
                  event.shiftKey &&
                  (document.activeElement === first || document.activeElement === panel.current)
                ) {
                  event.preventDefault();
                  last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first.focus();
                }
              }
            }}
          >
            <header>
              <div>
                <h2 id="catalogue-cart-title">Requisition cart</h2>
                <p>
                  {cart.basket.length} different items · {total} selected
                </p>
              </div>
              <button
                type="button"
                aria-label="Close requisition cart"
                onClick={() => cart.setOpen(false)}
              >
                <LuX size={20} />
              </button>
            </header>
            <div className="catalogue-cart-items">
              {!cart.basket.length && (
                <div className="catalogue-cart-empty">
                  <LuShoppingCart size={34} />
                  <h3>Your cart is empty</h3>
                  <p>Add items from Item Categorization to start a request.</p>
                </div>
              )}
              {cart.basket.map(({ item, quantity }) => (
                <article key={item.id}>
                  <span className="catalogue-cart-code">
                    {item.code} · {item.type}
                  </span>
                  <h3>{item.name}</h3>
                  <div className="catalogue-cart-line-actions">
                    <div className="catalogue-cart-quantity">
                      <button
                        type="button"
                        aria-label={`Reduce ${item.name}`}
                        onClick={() => changeQuantity(item.id, quantity - 1)}
                      >
                        <LuMinus size={15} />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={99999}
                        step={1}
                        aria-label={`Cart quantity for ${item.name}`}
                        value={quantity}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          if (Number.isInteger(value) && value > 0) changeQuantity(item.id, value);
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${item.name}`}
                        onClick={() => changeQuantity(item.id, quantity + 1)}
                      >
                        <LuPlus size={15} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="catalogue-cart-remove"
                      aria-label={`Remove ${item.name} from cart`}
                      onClick={() => changeQuantity(item.id, 0)}
                    >
                      <LuTrash2 size={15} />
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
            <footer>
              <p>
                Items and quantities will be preselected. Complete the request details on the next
                page.
              </p>
              <button
                type="button"
                className="catalogue-cart-continue"
                disabled={!cart.basket.length}
                onClick={() => {
                  cart.checkout();
                  onCheckout();
                }}
              >
                Continue to purchase request
              </button>
              <button type="button" onClick={() => cart.setOpen(false)}>
                Continue browsing
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
