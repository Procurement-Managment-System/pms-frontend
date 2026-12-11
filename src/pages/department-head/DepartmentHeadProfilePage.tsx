import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  LuBell,
  LuCheck,
  LuLaptop,
  LuLockKeyhole,
  LuPencil,
  LuSave,
  LuShieldCheck,
  LuUserRound,
  LuX,
} from 'react-icons/lu';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { useAccess } from '../../access/useAccess.ts';
import { ApiError, request } from '../../api/client.ts';
import { SearchInput } from '../../design-system/ui/index.ts';
import { email, phone, validate } from '../../lib/forms/index.ts';

type ProfileDetails = {
  username: string;
  fullName: string;
  email: string;
  mobile: string;
};

type NotificationPreferences = {
  approvalRequests: boolean;
  budgetAlerts: boolean;
  weeklyDigest: boolean;
  systemUpdates: boolean;
};

type ProfileSettings = { profile: ProfileDetails; notifications: NotificationPreferences };
type ApiUserProfile = {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone: string;
};

const NOTIFICATION_STORAGE_KEY = 'greenhill.department-head.notification-preferences.v1';
const defaultSettings: ProfileSettings = {
  profile: {
    username: '', fullName: '', email: '', mobile: '',
  },
  notifications: {
    approvalRequests: true,
    budgetAlerts: true,
    weeklyDigest: true,
    systemUpdates: false,
  },
};

const preferenceRows: { key: keyof NotificationPreferences; title: string; detail: string }[] = [
  { key: 'approvalRequests', title: 'Approval Requests', detail: 'Email and in-app alerts for new approvals' },
  { key: 'budgetAlerts', title: 'Budget Alerts', detail: 'Budget alerts' },
  { key: 'weeklyDigest', title: 'Weekly Digest', detail: 'Summary of approvals and budget activity' },
  { key: 'systemUpdates', title: 'System Updates', detail: 'Release notes and maintenance notices' },
];

const settingsCard = 'min-w-0 rounded-lg border border-line bg-panel p-3.5 text-content';
const fieldClass = 'h-8 min-w-0 rounded-md border border-line bg-surface px-2.5 text-[12px] text-content outline-none placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-[#203468]/25';
const labelClass = 'mb-1 block text-[10px] font-semibold text-muted';

function loadSettings(): ProfileSettings {
  let notifications = defaultSettings.notifications;
  try {
    const storedNotifications: unknown = JSON.parse(window.localStorage.getItem(NOTIFICATION_STORAGE_KEY) ?? 'null');
    if (storedNotifications && typeof storedNotifications === 'object') {
      notifications = { ...defaultSettings.notifications, ...(storedNotifications as Partial<NotificationPreferences>) };
    }
  } catch {
    // Keep the default notification choices when saved preferences cannot be read.
  }
  return { profile: defaultSettings.profile, notifications };
}

export function DepartmentHeadProfilePage({
  dark,
  toggleTheme,
}: {
  dark: boolean;
  toggleTheme: () => void;
}) {
  const { profile: accessProfile } = useAccess();
  const reviewer = accessProfile.label === 'Reviewer';
  const visiblePreferenceRows = reviewer
    ? preferenceRows.filter((item) => item.key !== 'budgetAlerts')
    : preferenceRows;
  const initial = useMemo(() => loadSettings(), []);
  const [profile, setProfile] = useState(initial.profile);
  const [savedProfile, setSavedProfile] = useState(initial.profile);
  const [notifications, setNotifications] = useState(initial.notifications);
  const [savedNotifications, setSavedNotifications] = useState(initial.notifications);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'success' | 'error' | 'info'>('info');
  const [errors, setErrors] = useState<{ username?: string; fullName?: string; email?: string; mobile?: string }>({});
  const [search, setSearch] = useState('');
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    request<ApiUserProfile>('/api/users/me/')
      .then((user) => {
        if (!active) return;
        const loaded = {
          username: user.username ?? '', fullName: user.full_name ?? '',
          email: user.email ?? '', mobile: user.phone ?? '',
        };
        setProfile(loaded);
        setSavedProfile(loaded);
        setProfileLoaded(true);
      })
      .catch((reason: unknown) => {
        if (active) { setMessage(reason instanceof Error ? `Could not load profile from the server: ${reason.message}` : 'Could not load profile from the server.'); setMessageKind('error'); }
      });
    return () => { active = false; };
  }, []);

  const hasChanges = JSON.stringify(profile) !== JSON.stringify(savedProfile) || JSON.stringify(notifications) !== JSON.stringify(savedNotifications);
  const normalizedSearch = search.trim().toLowerCase();
  const matches = (text: string) => !normalizedSearch || text.toLowerCase().includes(normalizedSearch);
  const showPersonal = matches('Personal Details Edit Profile Full Name Email Address Mobile Number');
  const showAuthorization = !reviewer && matches('Role Authorization Reviewer Approval Limit');
  const showNotifications = matches(reviewer
    ? 'Notification Preferences Approval Requests Weekly Digest System Updates'
    : 'Notification Preferences Approval Requests Budget Alerts Weekly Digest System Updates');
  const showSecurity = matches('Security Password Two-Factor Authentication Last Login Trusted Devices');
  const showDelegation = matches('Delegation Context Primary Delegate Backup Delegate Approval Scope');

  function updateProfile(key: keyof ProfileDetails, value: string) {
    setProfile((current) => ({ ...current, [key]: value }));
    setMessage('');
    setMessageKind('info');
    if (key === 'fullName' || key === 'email' || key === 'mobile') {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  }

  function updatePreference(key: keyof NotificationPreferences) {
    setNotifications((current) => ({ ...current, [key]: !current[key] }));
    setMessage('');
    setMessageKind('info');
  }

  function validateProfile() {
    const next: typeof errors = validate(profile, { email: [email()], mobile: [phone()] });
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function saveChanges(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (saving || !profileLoaded || !validateProfile()) return;
    setSaving(true);
    try {
      const next: ProfileSettings = { profile: { ...profile, fullName: profile.fullName.trim(), email: profile.email.trim(), mobile: profile.mobile.trim() }, notifications };
      const nameParts = next.profile.fullName.split(/\s+/).filter(Boolean);
      const user = await request<ApiUserProfile>('/api/users/me/', {
        method: 'PATCH',
        body: JSON.stringify({
          username: next.profile.username.trim(),
          email: next.profile.email,
          phone: next.profile.mobile,
          first_name: nameParts[0] ?? '',
          last_name: nameParts.slice(1).join(' '),
        }),
      });
      const savedDetails = {
        username: user.username ?? '', fullName: user.full_name ?? '', email: user.email ?? '', mobile: user.phone ?? '',
      };
      window.localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(next.notifications));
      setProfile(savedDetails);
      setSavedProfile(savedDetails);
      setNotifications(next.notifications);
      setSavedNotifications(next.notifications);
      setEditing(false);
      setMessage('Profile saved. Notification preferences are saved in this browser.');
      setMessageKind('success');
    } catch (reason) {
      if (reason instanceof ApiError) {
        setErrors({
          email: reason.fieldErrors.email?.[0],
          mobile: reason.fieldErrors.phone?.[0],
          fullName: reason.fieldErrors.first_name?.[0] ?? reason.fieldErrors.last_name?.[0],
          username: reason.fieldErrors.username?.[0],
        });
      }
      setMessage(reason instanceof Error ? `Could not save profile: ${reason.message}` : 'Could not save profile to the server.');
      setMessageKind('error');
    } finally {
      setSaving(false);
    }
  }

  function cancelProfileEdit() {
    setProfile(savedProfile);
    setErrors({});
    setEditing(false);
  }

  const profileFields: { key: keyof ProfileDetails; title: string; type: string; readOnly?: boolean }[] = [
    { key: 'username', title: 'Username', type: 'text' },
    { key: 'fullName', title: 'Full Name', type: 'text' },
    { key: 'email', title: 'Email Address', type: 'email' },
    { key: 'mobile', title: 'Mobile Number', type: 'tel' },
  ];

  return (
    <DepartmentHeadFrame
      layout="full-height"
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="profile"
      mainClassName="min-h-0 overflow-y-auto overscroll-contain bg-surface px-3 py-3.5 lg:px-5"
    >
          <div className="mx-auto grid max-w-[1420px] gap-3">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="mb-1 text-[11px] text-muted">Reviewer / Profile</p><h1 className="m-0 text-[19px] font-bold leading-tight text-content">Profile &amp; Account Settings</h1><p className="mt-1 text-[11px] text-muted">Manage your contact details and notification preferences.</p></div>
              <div className="flex items-center gap-2">
                {hasChanges && <span className="text-[10px] text-muted">Unsaved changes</span>}
                <button className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#187553] px-2.5 text-[11px] font-semibold text-white hover:bg-[#126347] disabled:opacity-60" type="button" disabled={!profileLoaded || !hasChanges || saving} onClick={() => saveChanges()}><LuSave size={12} />{saving ? 'Saving…' : 'Save Changes'}</button>
              </div>
            </header>

            <SearchInput className="max-w-[420px]" aria-label="Search profile settings" placeholder="Search settings" value={search} onValueChange={setSearch} />

            {message && <div className={`flex items-start justify-between gap-3 rounded-md border border-line bg-panel px-2.5 py-2 text-[11px] ${messageKind === 'success' ? 'is-success' : messageKind === 'error' ? 'is-error' : 'text-muted'}`} role={messageKind === 'error' ? 'alert' : 'status'}><span>{message}</span><button className="rounded p-0.5 hover:bg-table" type="button" onClick={() => setMessage('')} aria-label="Dismiss message"><LuX size={12} /></button></div>}
            {normalizedSearch && !showPersonal && !showAuthorization && !showNotifications && !showSecurity && !showDelegation && <div className={`${settingsCard} text-[11px] text-muted`}>No profile settings match “{search}”.</div>}

            <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(290px,1fr)]">
              <div className="grid min-w-0 content-start gap-2.5">
                {showPersonal && <section className={settingsCard} aria-labelledby="profile-details-title">
                  <div className="mb-2 flex items-start justify-between gap-2"><div><div className="flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-md bg-[#edf3fa] text-[#203468] dark:bg-[#243c58] dark:text-blue-200"><LuUserRound size={13} /></span><h2 id="profile-details-title" className="m-0 text-[13px] font-semibold">Personal Details</h2></div><p className="mt-1 text-[10px] text-muted">Edit the information users across approvals, notifications and procurement records see.</p></div>
                    {!editing ? <button className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-line px-2 text-[10px] font-semibold text-content hover:bg-table" type="button" disabled={!profileLoaded} onClick={() => { setEditing(true); setProfile(savedProfile); }}><LuPencil size={10} />Edit Profile</button> : <button className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-line px-2 text-[10px] font-semibold text-content hover:bg-table" type="button" onClick={cancelProfileEdit}><LuX size={10} />Cancel</button>}
                  </div>
                  <form className="grid gap-1.5" onSubmit={saveChanges}>
                    {profileFields.map((field) => <label className="grid gap-1" key={field.key}><span className={labelClass}>{field.title}</span><input className={`${fieldClass} ${field.readOnly ? 'cursor-not-allowed opacity-80' : ''}`} type={field.type} value={profile[field.key]} readOnly={!editing || field.readOnly} onChange={(event) => updateProfile(field.key, event.target.value)} aria-invalid={Boolean(errors[field.key as keyof typeof errors])} />{errors[field.key as keyof typeof errors] && <span className="text-[10px] text-red-600" role="alert">{errors[field.key as keyof typeof errors]}</span>}</label>)}
                    {editing && <div className="flex justify-end gap-1.5 border-t border-line pt-2"><button className="h-7 rounded-md border border-line px-2.5 text-[10px] font-medium text-content hover:bg-table" type="button" onClick={cancelProfileEdit}>Cancel</button><button className="inline-flex h-7 items-center gap-1 rounded-md bg-[#187553] px-2.5 text-[10px] font-semibold text-white hover:bg-[#126347]" type="submit"><LuCheck size={10} />Save Profile</button></div>}
                  </form>
                </section>}

                {showAuthorization && <section className={settingsCard} aria-labelledby="profile-authority-title">
                  <div className="mb-2 flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-md bg-[#edf3fa] text-[#203468] dark:bg-[#243c58] dark:text-blue-200"><LuShieldCheck size={13} /></span><div><h2 id="profile-authority-title" className="m-0 text-[13px] font-semibold">Role &amp; Authorization</h2><p className="mt-0.5 text-[10px] text-muted">Review your current role, approval limits and delegation scope.</p></div></div>
                  <div className="grid gap-1.5">
                    <p className="m-0 text-sm">Reviewer. Approval limits are unavailable here.</p>
                  </div>
                </section>}
              </div>

              <div className="grid min-w-0 content-start gap-2.5">
                {showNotifications && <section className={settingsCard} aria-labelledby="profile-notifications-title">
                  <div className="mb-1 flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-md bg-[#edf3fa] text-[#203468] dark:bg-[#243c58] dark:text-blue-200"><LuBell size={13} /></span><div><h2 id="profile-notifications-title" className="m-0 text-[13px] font-semibold">Notification Preferences</h2><p className="mt-0.5 text-[10px] text-muted">Choose which updates should reach your inbox and mobile.</p></div></div>
                  <div className="divide-y divide-line">{visiblePreferenceRows.map((item) => <div className="flex items-center gap-2 py-2" key={item.key}><div className="min-w-0 flex-1"><p className="m-0 text-[11px] font-semibold">{item.title}</p><p className="mt-0.5 text-[9px] text-muted">{reviewer && item.key === 'weeklyDigest' ? 'Summary of assigned review activity' : item.detail}</p></div><button type="button" role="switch" aria-checked={notifications[item.key]} aria-label={item.title} onClick={() => updatePreference(item.key)} className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${notifications[item.key] ? 'justify-end bg-[#187553]' : 'justify-start bg-slate-300 dark:bg-slate-600'}`}><span className="size-3 rounded-full bg-white shadow-sm" /></button><span className={`w-5 text-right text-[9px] ${notifications[item.key] ? 'text-[#187553]' : 'text-muted'}`}>{notifications[item.key] ? 'On' : 'Off'}</span></div>)}</div>
                </section>}

                {showSecurity && <section className={settingsCard} aria-labelledby="profile-security-title">
                  <div className="mb-2 flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-md bg-[#edf3fa] text-[#203468] dark:bg-[#243c58] dark:text-blue-200"><LuLockKeyhole size={13} /></span><div><h2 id="profile-security-title" className="m-0 text-[13px] font-semibold">Security</h2><p className="mt-0.5 text-[10px] text-muted">Password, session and access controls for this account.</p></div></div>
                  <p className="m-0 text-sm">Sign-in and device settings are unavailable here.</p>
                </section>}

                {showDelegation && <section className={settingsCard} aria-labelledby="profile-delegation-title">
                  <div className="mb-2 flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-md bg-[#edf3fa] text-[#203468] dark:bg-[#243c58] dark:text-blue-200"><LuLaptop size={13} /></span><div><h2 id="profile-delegation-title" className="m-0 text-[13px] font-semibold">Delegation Context</h2><p className="mt-0.5 text-[10px] text-muted">Review who can approve requests for this budget holder.</p></div></div>
                  <p className="m-0 text-sm">Delegation details are unavailable here.</p>
                </section>}
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[10px] text-subtle"><span>GreenHill PMS · Profile &amp; Account Settings</span><span>Role and authorization changes require an administrator.</span></footer>
          </div>
    </DepartmentHeadFrame>
  );
}
