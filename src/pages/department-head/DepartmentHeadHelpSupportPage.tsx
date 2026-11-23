import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';

export function DepartmentHeadHelpSupportPage({
  dark,
  toggleTheme,
}: {
  dark: boolean;
  toggleTheme: () => void;
}) {
  return (
    <DepartmentHeadFrame
      layout="full-height"
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="help"
      className="help-support-page"
      mainClassName="min-h-0 min-w-0 overflow-y-auto bg-surface px-3 py-3.5 lg:px-4"
    >
      <div className="mx-auto grid max-w-[1420px] gap-3">
        <h1 className="m-0 text-[17px] font-bold text-content">Help and support</h1>
        <section className="rounded-lg border border-line bg-panel p-3 text-content">
          <h2 className="m-0 text-sm font-semibold">Support requests</h2>
          <p className="mb-0 mt-1 text-sm text-muted">Online support requests are unavailable. Contact your administrator for help.</p>
        </section>
      </div>
    </DepartmentHeadFrame>
  );
}
