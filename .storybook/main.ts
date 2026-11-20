import type { StorybookConfig } from '@storybook/react-vite';

// Component catalogue. Check here before building a new component.
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  core: { disableTelemetry: true },
};

export default config;
