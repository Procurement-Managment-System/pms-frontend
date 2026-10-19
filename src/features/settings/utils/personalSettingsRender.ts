import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer, type ViteDevServer } from 'vite';

type Language = 'en' | 'lg' | 'sw';

type Profile = {
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  campus: string;
  role: string;
  photoUrl?: string;
};

type PersonalSettingsProps = {
  dark: boolean;
  onToggleTheme: () => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
  currentUser?: Partial<Profile>;
  onManageAccess?: () => void;
};

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let component: ComponentType<PersonalSettingsProps> | undefined;

async function getComponent() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-personal-settings-vite-cache-${process.pid}`),
      // These SSR-only tests do not need browser dependency pre-bundling. Skipping
      // it also avoids Vite trying to replace node_modules/.vite/deps while the
      // user's dev server may have that cache open.
      // The deprecated test-only flag is still the direct supported switch for
      // disabling the optimizer in Vite 8, which avoids concurrent cache renames.
      optimizeDeps: { disabled: true },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }

  if (!component) {
    const loadedModule = await viteServer.ssrLoadModule('/src/features/settings/pages/PersonalSettings.tsx');
    assert.equal(typeof loadedModule.PersonalSettingsPage, 'function');
    component = loadedModule.PersonalSettingsPage as ComponentType<PersonalSettingsProps>;
  }

  return component;
}

export async function renderPersonalSettings(props: PersonalSettingsProps) {
  const PersonalSettingsPage = await getComponent();
  return renderToStaticMarkup(createElement(PersonalSettingsPage, props));
}

export async function closePersonalSettingsRenderer() {
  if (viteServer) {
    await viteServer.close();
    viteServer = undefined;
    component = undefined;
  }
  if (rendererHttpServer) {
    rendererHttpServer.removeAllListeners();
    rendererHttpServer = undefined;
  }
}
