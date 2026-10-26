import { BrandLogo } from './BrandLogo.tsx';
import './brandIdentity.css';

export function BrandIdentity() {
  return (
    <div className="brand-identity">
      <BrandLogo className="brand-identity-logo" />
      <span className="brand-identity-copy">
        <b>GreenHill PMS</b>
        <span>Smarter Procurement</span>
      </span>
    </div>
  );
}
