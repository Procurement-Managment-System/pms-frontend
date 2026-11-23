import type { Decorator, Preview } from '@storybook/react-vite';
// Same global styles the app loads in src/main.tsx, so stories look like the app.
import '../src/styles.css';
import '../src/styles/integration.css';
import '../src/styles/typography.css';
import '../src/styles/nonApproverDashboard.css';
import '../src/styles/responsiveShell.css';
import '../src/styles/operations.css';
import '../src/styles/overview.css';
import '../src/styles/lightShell.css';
import '../src/styles/catalogueActions.css';

// The app applies its theme with a `light` or `dark` class on the `.app.app-shell` wrapper
// (see components/layout/AppShell.tsx). Stories get the same wrapper.
const withAppShellTheme: Decorator = (Story, context) => {
  const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
  return (
    <div className={`app app-shell ${theme}`} style={{ minHeight: '100vh', padding: 24 }}>
      {/* .app.app-shell is a full-height grid; keep stories at their natural height. */}
      <div style={{ alignSelf: 'start', minWidth: 0 }}>
        <Story />
      </div>
    </div>
  );
};

const preview: Preview = {
  decorators: [withAppShellTheme],
  globalTypes: {
    theme: {
      description: 'App theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    layout: 'fullscreen',
    controls: { expanded: true },
  },
};

export default preview;
