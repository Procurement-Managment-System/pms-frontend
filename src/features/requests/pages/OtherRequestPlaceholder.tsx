interface OtherRequestPlaceholderProps {
  onBack: () => void;
}

export function OtherRequestPlaceholder({ onBack }: OtherRequestPlaceholderProps) {
  return (
    <section className="card p-6" aria-labelledby="other-request-heading">
      <h1 id="other-request-heading" className="text-xl font-semibold">
        Other request
      </h1>
      <p className="mt-3 text-sm text-muted">
        This page is being prepared. It will let you describe goods or services that are not listed
        in the catalogue.
      </p>
      <button type="button" className="primary-button mt-5" onClick={onBack}>
        Back to Item Categorization
      </button>
    </section>
  );
}
