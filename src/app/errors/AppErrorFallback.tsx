import { LuTriangleAlert } from 'react-icons/lu';
import { Button } from '../../design-system/ui/index.ts';

/**
 * Shown when the whole app crashes (outside any page). It sits outside the themed app shell,
 * so it uses the fixed light palette tokens rather than theme-switching ones.
 */
export function AppErrorFallback() {
  return (
    <main className="grid min-h-screen place-items-center bg-(--gh-light-surface) p-6">
      <div
        role="alert"
        className="flex max-w-md flex-col items-center gap-3 rounded-card border border-(--gh-light-border) bg-(--color-white) p-8 text-center shadow-card"
      >
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-pill bg-danger-bg text-xl text-danger-text"
        >
          <LuTriangleAlert />
        </span>
        <h1 className="m-0 text-lg font-bold text-(color:--gh-light-content)">
          Something went wrong
        </h1>
        <div className="text-sm text-(color:--gh-light-muted)">
          GreenHill PMS hit an unexpected problem. Reloading usually fixes it. If it keeps
          happening, please contact support.
        </div>
        <Button className="mt-2" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    </main>
  );
}
