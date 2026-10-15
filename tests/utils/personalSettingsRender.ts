import assert from 'node:assert/strict';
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
let component: ComponentType<PersonalSettingsProps> | undefined;

async function getComponent() {
  if (!viteServer) {
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      server: { middlewareMode: true },
      appType: 'custom',
    });
  }

  if (!component) {
    const loadedModule = await viteServer.ssrLoadModule('/src/pages/PersonalSettings.tsx');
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
}
