import { Globe2 } from 'lucide-react';

const countryFlags: Readonly<Record<string, string>> = {
  ghana: '/ghana-flag.svg',
  'united states': '/united-states-flag.svg',
  'united states of america': '/united-states-flag.svg',
  usa: '/united-states-flag.svg',
};

export function CountryFlag({ country }: { readonly country: string }) {
  const src = countryFlags[country.trim().toLowerCase()];

  if (!src) {
    return <Globe2 className="country-flag country-flag-fallback" aria-hidden="true" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- static brand flag drawn at its intrinsic ratio
    <img
      className="country-flag"
      src={src}
      alt=""
      aria-hidden="true"
      width="36"
      height="24"
      loading="lazy"
    />
  );
}

export function CountryName({ country }: { readonly country: string }) {
  return (
    <span className="country-name">
      <CountryFlag country={country} />
      <span>{country}</span>
    </span>
  );
}
