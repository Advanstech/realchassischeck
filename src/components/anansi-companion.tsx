// Flip this flag to remove all secondary-page companions.
const SHOW_ANANSI_COMPANIONS = true;

export function AnansiCompanion({ note }: { readonly note: string }) {
  if (!SHOW_ANANSI_COMPANIONS) return null;

  return (
    <aside className="anansi-companion" aria-label="A note from Anansi">
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative brand illustration */}
      <img
        src="/anansi-storyteller.svg"
        alt=""
        aria-hidden="true"
        width="78"
        height="93"
        loading="lazy"
      />
      <div>
        <span>ANANSI’S NOTE</span>
        <p>{note}</p>
      </div>
    </aside>
  );
}
