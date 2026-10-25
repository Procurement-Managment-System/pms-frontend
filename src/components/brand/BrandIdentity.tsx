import { BrandLogo } from './BrandLogo.tsx';
import './brandIdentity.css';

export function BrandIdentity() {
  return (
    <div className="brand-identity">
      <BrandLogo className="brand-identity-logo" />
      <p className="brand-identity-statement">Procurement made simple.</p>
    </div>
  );
}
