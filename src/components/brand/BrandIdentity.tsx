import { BrandLogo } from './BrandLogo.tsx';
import './brandIdentity.css';

export function BrandIdentity({ variant = 'default' }: { variant?: 'default' | 'budget-holder' }) {
  return (
    <div className={`brand-identity ${variant === 'budget-holder' ? 'brand-identity--budget-holder' : ''}`}>
      {variant === 'budget-holder' ? (
        <span className="brand-identity-wordmark" aria-label="GreenHill Procurement">
          <strong>GREENHILL</strong>
          <small>PROCUREMENT</small>
        </span>
      ) : (
        <>
          <BrandLogo className="brand-identity-logo" />
          <p className="brand-identity-statement">GreenHill Procurement</p>
        </>
      )}
    </div>
  );
}
