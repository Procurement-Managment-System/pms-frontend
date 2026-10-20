import logo from '../../assets/logo.png';

type BrandLogoProps = {
  className?: string;
  alt?: string;
  decorative?: boolean;
};

export function BrandLogo({ className, alt = "GreenHill PMS", decorative = false }: BrandLogoProps) {
  return <img className={className} src={logo} alt={decorative ? "" : alt} />;
}

