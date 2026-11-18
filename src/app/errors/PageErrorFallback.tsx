import { LuTriangleAlert } from 'react-icons/lu';
import { Button } from '../../design-system/ui/index.ts';

/** Shown in the page area when one page crashes. The sidebar and header keep working. */
export function PageErrorFallback({
  reset,
  onGoHome,
}: {
  reset: () => void;
  onGoHome?: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center gap-3 px-6 py-16 text-center"
    >
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-pill bg-danger-bg text-xl text-danger-text"
      >
        <LuTriangleAlert />
      </span>
      <h1 className="m-0 text-lg font-bold text-content">This page couldn’t load</h1>
      <div className="text-sm text-muted">
        Something went wrong while showing this page. The rest of the app still works. Try again, or
        go back to your dashboard.
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        {onGoHome && (
          <Button variant="outline" onClick={onGoHome}>
            Go to dashboard
          </Button>
        )}
      </div>
    </div>
  );
}
