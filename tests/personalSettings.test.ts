import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import {
  closePersonalSettingsRenderer,
  renderPersonalSettings,
} from '../src/utils/personalSettingsRender.ts';

after(closePersonalSettingsRenderer);

const render = (overrides: Partial<Parameters<typeof renderPersonalSettings>[0]> = {}) =>
  renderPersonalSettings({
    dark: false,
    onToggleTheme: () => {},
    language: 'en',
    onLanguageChange: () => {},
    ...overrides,
  });

test('renders the signed-in user profile and handles missing optional details', async () => {
  const markup = await render({
    currentUser: {
      fullName: 'Grace Akello',
      email: 'grace@example.com',
      role: 'System Administrator',
    },
  });

  assert.match(markup, /Grace Akello/);
  assert.match(markup, /grace@example\.com/);
  assert.match(markup, /Not provided/);
  assert.match(markup, /Super Admin/);
  assert.match(markup, /Edit Profile/);
});

test('renders accessible notification switches with the configured default states', async () => {
  const markup = await render();
  const switches = [...markup.matchAll(/role="switch" aria-checked="(true|false)"/g)];

  assert.equal(switches.length, 6);
  assert.deepEqual(
    switches.map((match) => match[1]),
    ['true', 'true', 'true', 'false', 'true', 'false'],
  );
  assert.match(markup, /aria-label="Email notifications"/);
  assert.match(markup, /aria-label="Security alerts"/);
  assert.match(markup, /Save Changes/);
});

test('renders translated profile, notification, language, and draft settings', async () => {
  const markup = await render({ language: 'sw' });

  assert.match(markup, /Mipangilio Binafsi/);
  assert.match(markup, /Taarifa Binafsi/);
  assert.match(markup, /Arifa na Taarifa/);
  assert.match(markup, /Jina Kamili/);
  assert.match(markup, /Rasimu/);
  assert.match(markup, /<option value="en">Kiingereza<\/option>/);
  assert.match(markup, /<option value="lg">Luganda<\/option>/);
  assert.match(markup, /<option value="sw" selected="">Kiswahili<\/option>/);
});

test('renders dark appearance controls and administrator access warning', async () => {
  const markup = await render({ dark: true, onManageAccess: () => {} });

  assert.match(markup, /bg-\[#171B2B\] text-white/);
  assert.match(markup, /bg-\[#30374D\] text-white ring-1 ring-\[#515D7C\]/);
  assert.match(markup, /role="alert"/);
  assert.match(markup, /Manage account in Green Hill/);
});

test('hides the Green Hill account link when there is nowhere to manage access', async () => {
  const markup = await render({ dark: true });

  assert.match(markup, /role="alert"/);
  assert.doesNotMatch(markup, /Manage account in Green Hill/);
});
