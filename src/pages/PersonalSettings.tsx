import { useEffect, useState } from 'react';
import {
  LuBell,
  LuCheck,
  LuClock,
  LuFileText,
  LuLanguages,
  LuMoon,
  LuPencil,
  LuSave,
  LuShieldCheck,
  LuSun,
  LuTrash2,
  LuUserRound,
  LuX,
} from 'react-icons/lu';
import { request } from '../api/client.ts';
import { saveUserProfile, getProfileInitials, readUserProfile } from '../services/profileStore.ts';
import { prepareProfilePhoto } from '../services/profilePhoto.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

type Language = 'en' | 'lg' | 'sw';

type Profile = {
  username: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  campus: string;
  role: string;
  photoUrl?: string;
};

type Props = {
  dark: boolean;
  onToggleTheme: () => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
  currentUser?: Partial<Profile>;
  onManageAccess?: () => void;
};

type NotificationKey = 'email' | 'app' | 'approvals' | 'budget' | 'procurement' | 'security';

type Copy = {
  [key: string]: string;
};

const initialNotifications: Record<NotificationKey, boolean> = {
  email: true,
  app: true,
  approvals: true,
  budget: false,
  procurement: true,
  security: false,
};

const translations: Record<Language, Copy> = {
  en: {
    username: 'Username',
    profile: 'Personal Information',
    name: 'Full Name',
    email: 'Email Address',
    phone: 'Phone Number',
    job: 'Job Title',
    department: 'Department',
    campus: 'School/Campus',
    edit: 'Edit Profile',
    save: 'Save Changes',
    cancel: 'Cancel',
    notifications: 'Notifications & Alerts',
    notificationInfo: 'Control what kind of notifications and alerts you receive.',
    emailAlerts: 'Email notifications',
    emailDesc: 'Receive important updates via email.',
    appAlerts: 'In-app notifications',
    appDesc: 'See notifications in the application.',
    approvals: 'Approval reminders',
    approvalsDesc: 'Get reminded about pending approvals.',
    budget: 'Budget alerts',
    budgetDesc: 'Receive alerts for budget-related activities.',
    procurement: 'Procurement updates',
    procurementDesc: 'Get updates on procurement activities.',
    security: 'Security alerts',
    securityDesc: 'Receive security and account alerts.',
    administrator: 'GreenHill account',
    adminInfo: 'Your account and roles are managed in the Green Hill authentication portal.',
    assign: 'Assign role',
    warning: 'Roles are assigned by the super admin in the authentication system.',
    appearance: 'Appearance',
    appearanceInfo: 'Choose how GreenHill PMS looks on this device.',
    light: 'Light',
    dark: 'Dark',
    languages: 'Languages',
    languageInfo: 'Choose your preferred system language.',
    language: 'Display language',
    drafts: 'Draft Management',
    draftsInfo: 'Clear saved drafts.',
    draftsDesc: 'Remove unfinished saved drafts from your account.',
    clear: 'Clear drafts',
    cleared: 'Saved drafts cleared.',
    notProvided: 'Not provided',
    role: 'System role',
    saved: 'Profile changes saved.',
    english: 'English',
    luganda: 'Luganda',
    swahili: 'Kiswahili',
    photo: 'Profile photo',
    noChanges: 'No changes made.',
  },
  lg: {
    username: 'Erinnya ly’omukozesa',
    title: 'Enteekateeka z’Obuntu',
    subtitle: 'Tegeka pulofayiro yo n’enteekateeka zo.',
    profile: 'Ebikwata ku Muntu',
    name: 'Erinnya erijjuvu',
    email: 'Endagiriro ya Email',
    phone: 'Namba y’essimu',
    job: 'Ekifo ky’omulimu',
    department: 'Ekitongole',
    campus: 'Essomero',
    edit: 'Kyusa Ebikwata',
    save: 'Tereka Enkyukakyuka',
    cancel: 'Sazaamu',
    notifications: 'Obubaka n’Okulabula',
    notificationInfo: 'Fuga obubaka bw’oyagala okufuna.',
    emailAlerts: 'Obubaka bwa email',
    emailDesc: 'Funa ebipya ng’oyita mu email.',
    appAlerts: 'Obubaka mu nkola',
    appDesc: 'Laba obubaka mu nkola.',
    approvals: 'Okujjukizibwa ku kukkiriza',
    approvalsDesc: 'Jjukizibwa ku kusaba okunnindirira.',
    budget: 'Okulabula ku mbalirira',
    budgetDesc: 'Funa okulabula ku mbalirira.',
    procurement: 'Ebipya mu kugula ebintu',
    procurementDesc: 'Funa ebipya ku kugula ebintu.',
    security: 'Okulabula ku bukuumi',
    securityDesc: 'Funa obubaka obukwata ku bukuumi.',
    administrator: 'Olukusa lw’Omuddukanya',
    adminInfo: 'Ddukanya olukusa lwo mu nkola.',
    assign: 'Waayo ekifo',
    warning: 'Abaddukanya abakakasiddwa bokka be basobola okukyusa olukusa.',
    appearance: 'Endabika',
    appearanceInfo: 'Londa endabika y’enkola.',
    light: 'Eyaka',
    dark: 'Ezikiziddwa',
    languages: 'Ennimi',
    languageInfo: 'Londa olulimi lw’oyagala.',
    language: 'Olulimi',
    drafts: 'Ebipandiike',
    draftsInfo: 'Sangula ebipandiike ebiterekeddwa.',
    draftsDesc: 'Ggyawo ebipandiike ebitannamalirizibwa.',
    clear: 'Sangula ebipandiike',
    cleared: 'Ebipandiike bisanguddwa.',
    notProvided: 'Tewateekeddwa',
    role: 'Ekifo mu nkola',
    saved: 'Enkyukakyuka ziterekeddwa.',
    english: 'Lungereza',
    luganda: 'Luganda',
    swahili: 'Kiswahili',
    photo: 'Ekifaananyi',
    noChanges: 'Tewali nkyukakyuka.',
  },
  sw: {
    username: 'Jina la mtumiaji',
    title: 'Mipangilio Binafsi',
    subtitle: 'Dhibiti wasifu na mapendeleo yako.',
    profile: 'Taarifa Binafsi',
    name: 'Jina Kamili',
    email: 'Anwani ya Barua Pepe',
    phone: 'Nambari ya Simu',
    job: 'Cheo cha Kazi',
    department: 'Idara',
    campus: 'Shule/Kampasi',
    edit: 'Hariri Wasifu',
    save: 'Hifadhi Mabadiliko',
    cancel: 'Ghairi',
    notifications: 'Arifa na Taarifa',
    notificationInfo: 'Dhibiti arifa unazopokea.',
    emailAlerts: 'Arifa za barua pepe',
    emailDesc: 'Pokea taarifa muhimu kupitia barua pepe.',
    appAlerts: 'Arifa za programu',
    appDesc: 'Tazama arifa ndani ya programu.',
    approvals: 'Vikumbusho vya idhini',
    approvalsDesc: 'Kumbushwa kuhusu maombi yanayosubiri.',
    budget: 'Arifa za bajeti',
    budgetDesc: 'Pokea arifa kuhusu bajeti.',
    procurement: 'Masasisho ya manunuzi',
    procurementDesc: 'Pokea taarifa za manunuzi.',
    security: 'Arifa za usalama',
    securityDesc: 'Pokea arifa za usalama wa akaunti.',
    administrator: 'Ufikiaji wa Msimamizi',
    adminInfo: 'Dhibiti ufikiaji wako wa mfumo.',
    assign: 'Weka jukumu',
    warning: 'Wasimamizi walioidhinishwa pekee wanaweza kubadilisha majukumu.',
    appearance: 'Muonekano',
    appearanceInfo: 'Chagua muonekano wa GreenHill PMS.',
    light: 'Mwanga',
    dark: 'Giza',
    languages: 'Lugha',
    languageInfo: 'Chagua lugha unayopendelea.',
    language: 'Lugha ya kuonyesha',
    drafts: 'Rasimu',
    draftsInfo: 'Futa rasimu zilizohifadhiwa.',
    draftsDesc: 'Ondoa rasimu ambazo hazijakamilika.',
    clear: 'Futa rasimu',
    cleared: 'Rasimu zimefutwa.',
    notProvided: 'Haijatolewa',
    role: 'Jukumu la mfumo',
    saved: 'Wasifu umehifadhiwa.',
    english: 'Kiingereza',
    luganda: 'Luganda',
    swahili: 'Kiswahili',
    photo: 'Picha ya wasifu',
    noChanges: 'Hakuna mabadiliko.',
  },
};

const readStoredProfile = (currentUser?: Partial<Profile>): Profile => {
  const fallback: Profile = {
    username: currentUser?.username ?? '',
    fullName: currentUser?.fullName ?? '',
    email: currentUser?.email ?? '',
    phone: currentUser?.phone ?? '',
    jobTitle: currentUser?.jobTitle ?? '',
    department: currentUser?.department ?? '',
    campus: currentUser?.campus ?? '',
    role: currentUser?.role ?? '',
    photoUrl: currentUser?.photoUrl ?? '',
  };

  try {
    const saved = localStorage.getItem('gh-profile');
    if (saved) {
      return {
        ...fallback,
        ...(JSON.parse(saved) as Partial<Profile>),
      };
    }
  } catch {
    // Use the current user's details if saved data cannot be read.
  }

  return fallback;
};

export function PersonalSettingsPage({
  dark,
  onToggleTheme,
  language,
  onLanguageChange,
  currentUser,
  onManageAccess,
}: Props) {
  const t = translations[language];

  const [profile, setProfile] = useState<Profile>(() => readStoredProfile(currentUser));
  const [editingProfile, setEditingProfile] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editValues, setEditValues] = useState<Profile>(profile);

  const [notifications, setNotifications] = useState<Record<NotificationKey, boolean>>(() => {
    try {
      const saved = localStorage.getItem('gh-notification-preferences');
      return saved
        ? {
            ...initialNotifications,
            ...(JSON.parse(saved) as Partial<Record<NotificationKey, boolean>>),
          }
        : initialNotifications;
    } catch {
      return initialNotifications;
    }
  });

  const [savedMessage, setSavedMessage] = useState('');
  const [draftMessage, setDraftMessage] = useState('');

  useEffect(() => {
    let active = true;
    request<{
      username: string;
      email: string;
      first_name: string;
      last_name: string;
      full_name: string;
      phone: string;
      photo_url: string;
    }>('/api/users/me/')
      .then((user) => {
        if (!active) return;
        const serverProfile = {
          ...readUserProfile(),
          username: user.username,
          fullName: user.full_name || `${user.first_name} ${user.last_name}`.trim(),
          email: user.email,
          phone: user.phone || '',
          photoUrl: user.photo_url || '',
        };
        saveUserProfile(serverProfile);
        setProfile(serverProfile);
        setEditValues(serverProfile);
      })
      .catch((reason: unknown) => {
        if (active)
          setSavedMessage(
            reason instanceof Error
              ? `Could not load profile: ${reason.message}`
              : 'Could not load profile from the server.',
          );
      });
    return () => {
      active = false;
    };
    // Initial local profile is used until the server profile arrives.
  }, []);

  const pageBg = dark ? 'bg-[#171B2B] text-white' : 'bg-white text-content';

  const cardBg = 'border-line bg-panel';

  const muted = dark ? 'text-content' : 'text-content';
  const heading = dark ? 'text-white' : 'text-content';

  const fieldBg = dark
    ? 'border-[#394158] bg-[#252C40] text-white'
    : 'border-slate-300 bg-white text-content';

  const card = `min-w-0 rounded-xl border p-4 ${cardBg} transition-colors duration-200`;

  const iconBox = `flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
    dark ? 'bg-[#282E43] text-slate-300' : 'bg-white text-[#203468]'
  }`;

  const notificationItems: {
    key: NotificationKey;
    title: string;
    description: string;
    icon: typeof LuBell;
  }[] = [
    { key: 'email', title: t.emailAlerts, description: t.emailDesc, icon: LuBell },
    { key: 'app', title: t.appAlerts, description: t.appDesc, icon: LuBell },
    { key: 'approvals', title: t.approvals, description: t.approvalsDesc, icon: LuClock },
    { key: 'budget', title: t.budget, description: t.budgetDesc, icon: LuFileText },
    { key: 'procurement', title: t.procurement, description: t.procurementDesc, icon: LuFileText },
    { key: 'security', title: t.security, description: t.securityDesc, icon: LuShieldCheck },
  ];

  const profileFields: {
    key: keyof Profile;
    label: string;
  }[] = [
    { key: 'username', label: t.username },
    { key: 'fullName', label: t.name },
    { key: 'email', label: t.email },
    { key: 'phone', label: t.phone },
    { key: 'jobTitle', label: t.job },
    { key: 'department', label: t.department },
    { key: 'campus', label: t.campus },
  ];

  const updateProfileField = (key: keyof Profile, value: string) => {
    setEditValues((previous) => ({
      ...previous,
      [key]: value,
    }));
    setSavedMessage('');
  };

  const startEditing = () => {
    setEditValues(profile);
    setEditingProfile(true);
    setSavedMessage('');
  };

  const cancelEditing = () => {
    setEditValues(profile);
    setEditingProfile(false);
    setSavedMessage('');
  };

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const updatedProfile = { ...editValues };
    setSavingProfile(true);
    try {
      const nameParts = updatedProfile.fullName.trim().split(/\s+/).filter(Boolean);
      const user = await request<{
        username: string;
        email: string;
        first_name: string;
        last_name: string;
        full_name: string;
        phone: string;
        photo_url: string;
      }>('/api/users/me/', {
        method: 'PATCH',
        body: JSON.stringify({
          username: updatedProfile.username.trim(),
          email: updatedProfile.email.trim(),
          first_name: nameParts[0] ?? '',
          last_name: nameParts.slice(1).join(' '),
          phone: updatedProfile.phone.trim(),
          photo_url: updatedProfile.photoUrl || '',
        }),
      });
      const saved = {
        ...updatedProfile,
        username: user.username,
        fullName: user.full_name || `${user.first_name} ${user.last_name}`.trim(),
        email: user.email,
        phone: user.phone || '',
        photoUrl: user.photo_url || '',
      };
      saveUserProfile(saved);
      setProfile(saved);
      setEditValues(saved);
      setEditingProfile(false);
      setSavedMessage(t.saved);
    } catch (reason) {
      setSavedMessage(
        reason instanceof Error
          ? `Could not save profile: ${reason.message}`
          : 'Could not save profile to the server.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const updateNotification = (key: NotificationKey) => {
    setNotifications((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
    setSavedMessage('');
  };

  const saveChanges = () => {
    try {
      localStorage.setItem('gh-notification-preferences', JSON.stringify(notifications));
      localStorage.setItem('gh-language', language);
      localStorage.setItem('gh-profile', JSON.stringify(profile));
      setSavedMessage(t.saved);
    } catch {
      setSavedMessage('Could not save changes in browser storage.');
    }
  };

  const clearDrafts = () => {
    try {
      localStorage.removeItem('gh-drafts');
      localStorage.removeItem('gh-requisition-drafts');
      setDraftMessage(t.cleared);
    } catch {
      setDraftMessage('Unable to clear saved drafts.');
    }
  };

  return (
    <div className={`min-h-full w-full ${pageBg}`}>
      <div className="w-full space-y-5">
        {/* Page heading: only one title */}
        <header>
          <h1 className={`text-xl font-bold ${heading}`}>{t.title}</h1>
          <p className={`mt-1 text-xs ${muted}`}>{t.subtitle}</p>
        </header>

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
          {/* LEFT COLUMN */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Profile card */}
            <section className={card}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={iconBox}>
                    <LuUserRound size={20} />
                  </div>
                  <h2 className={`text-base font-bold ${heading}`}>{t.profile}</h2>
                </div>

                {!editingProfile && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                      dark
                        ? 'border-[#454D63] text-white hover:bg-[#282E43]'
                        : 'border-slate-300 bg-white text-[#203468] hover:bg-slate-50'
                    }`}
                  >
                    <LuPencil size={14} />
                    {t.edit}
                  </button>
                )}
              </div>

              {editingProfile ? (
                <form onSubmit={saveProfile} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    {editValues.photoUrl && (
                      <img
                        src={editValues.photoUrl}
                        alt="New profile photo preview"
                        className="h-20 w-20 rounded-full object-cover"
                      />
                    )}
                    <label className="flex flex-col gap-2">
                      {t.photo}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={photoBusy || savingProfile}
                        onChange={async (event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (!file) return;
                          setPhotoBusy(true);
                          try {
                            updateProfileField('photoUrl', await prepareProfilePhoto(file));
                          } catch (reason) {
                            setSavedMessage(
                              reason instanceof Error
                                ? reason.message
                                : 'Could not read this photo.',
                            );
                          } finally {
                            setPhotoBusy(false);
                          }
                        }}
                      />
                      <small>
                        JPG, PNG or WebP, up to 10 MB. Preview the photo, then save changes.
                      </small>
                    </label>
                    {editValues.photoUrl && (
                      <button
                        type="button"
                        disabled={photoBusy || savingProfile}
                        onClick={() => updateProfileField('photoUrl', '')}
                      >
                        Remove photo
                      </button>
                    )}
                    {photoBusy && <span role="status">Preparing photo…</span>}
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {profileFields.map((field) => (
                      <div key={field.key}>
                        <label
                          htmlFor={`profile-${field.key}`}
                          className={`mb-1.5 block text-xs font-medium ${muted}`}
                        >
                          {field.label}
                        </label>
                        <input
                          id={`profile-${field.key}`}
                          type={field.key === 'email' ? 'email' : 'text'}
                          value={editValues[field.key] ?? ''}
                          onChange={(event) => updateProfileField(field.key, event.target.value)}
                          required={field.key === 'fullName' || field.key === 'email'}
                          className={`w-full rounded-md border px-3 py-2.5 text-sm outline-none focus:border-slate-500 ${fieldBg}`}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#394158]">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold ${
                        dark
                          ? 'border-[#454D63] text-white hover:bg-[#282E43]'
                          : 'border-slate-300 text-content hover:bg-slate-50'
                      }`}
                    >
                      <LuX size={14} />
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={photoBusy || savingProfile}
                      className="inline-flex items-center gap-2 rounded-md bg-[#203468] px-4 py-2 text-xs font-semibold text-white hover:bg-[#182852]"
                    >
                      <LuSave size={14} />
                      {t.save}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-[105px_minmax(0,1fr)]">
                  <div className="flex flex-col items-center gap-3">
                    {profile.photoUrl ? (
                      <img
                        src={profile.photoUrl}
                        alt={profile.fullName || 'Profile'}
                        className={`h-20 w-20 rounded-full border object-cover ${
                          dark ? 'border-[#454D63]' : 'border-slate-200'
                        }`}
                      />
                    ) : (
                      <div
                        className={`flex h-20 w-20 items-center justify-center rounded-full border ${
                          dark
                            ? 'border-[#454D63] bg-[#282E43] text-slate-300'
                            : 'border-slate-200 bg-white text-content'
                        }`}
                      >
                        {getProfileInitials({
                          ...profile,
                          fullName: profile.fullName || profile.username || 'User',
                        })}
                      </div>
                    )}
                    <span className={`text-center text-[10px] ${muted}`}>{t.photo}</span>
                  </div>

                  <div className="min-w-0 space-y-3">
                    {profileFields.map((field) => (
                      <div
                        key={field.key}
                        className="grid grid-cols-1 gap-1 sm:grid-cols-[105px_minmax(0,1fr)] sm:items-center sm:gap-3"
                      >
                        <span className={`text-xs font-medium ${muted}`}>{field.label}</span>
                        <div
                          className={`min-w-0 break-words rounded-md border px-3 py-2.5 text-xs ${fieldBg}`}
                        >
                          {profile[field.key] || t.notProvided}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Notifications */}
            <section className={card}>
              <div className="mb-1 flex items-center gap-3">
                <div className={iconBox}>
                  <LuBell size={20} />
                </div>
                <h2 className={`text-base font-bold ${heading}`}>{t.notifications}</h2>
              </div>

              <p className={`mb-3 text-xs ${muted}`}>{t.notificationInfo}</p>

              <div className="divide-y divide-slate-200 dark:divide-[#394158]">
                {notificationItems.map((item) => {
                  const ItemIcon = item.icon;
                  const enabled = notifications[item.key];

                  return (
                    <div key={item.key} className="flex items-center gap-3 py-3">
                      <ItemIcon size={17} className={muted} />

                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-semibold ${heading}`}>{item.title}</p>
                        <p className={`mt-1 text-[11px] ${muted}`}>{item.description}</p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={item.title}
                        onClick={() => updateNotification(item.key)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                          enabled ? 'bg-[#203468]' : dark ? 'bg-[#51596D]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none block h-4 w-4 shrink-0 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={saveChanges}
                  className="inline-flex items-center gap-2 rounded-md bg-[#203468] px-4 py-2 text-xs font-semibold text-white hover:bg-[#182852]"
                >
                  <LuSave size={14} />
                  {t.save}
                </button>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Administrator access */}
            <section className={card}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={iconBox}>
                    <LuShieldCheck size={20} />
                  </div>
                  <h2 className={`text-base font-bold ${heading}`}>{t.administrator}</h2>
                </div>

                {profile.role.toLowerCase().includes('admin') && (
                  <span className="shrink-0 rounded-md border border-amber-300 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    Super Admin
                  </span>
                )}
              </div>

              <p className={`mb-4 text-xs leading-5 ${muted}`}>{t.adminInfo}</p>

              <div
                role="alert"
                className={`mt-4 flex items-start gap-2 rounded-md border px-3 py-3 text-xs ${
                  dark
                    ? 'border-red-800 bg-red-950/40 text-red-300'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <LuShieldCheck size={16} className="mt-0.5 shrink-0" />
                <p className="leading-5">{t.warning}</p>
              </div>
              {onManageAccess && (
                <button
                  type="button"
                  onClick={onManageAccess}
                  className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#203468] px-4 py-2 text-xs font-semibold text-white hover:bg-[#182852]"
                >
                  <LuShieldCheck size={15} />
                  Manage account in Green Hill
                </button>
              )}
            </section>

            {/* Appearance */}
            <section className={card}>
              <div className="mb-2 flex items-center gap-3">
                <div className={iconBox}>{dark ? <LuMoon size={20} /> : <LuSun size={20} />}</div>
                <h2 className={`text-base font-bold ${heading}`}>{t.appearance}</h2>
              </div>

              <p className={`mb-3 text-xs ${muted}`}>{t.appearanceInfo}</p>

              <div
                className={`grid grid-cols-2 gap-2 rounded-md border p-1 ${
                  dark ? 'border-[#394158]' : 'border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (dark) onToggleTheme();
                  }}
                  className={`flex items-center justify-center gap-2 rounded-md px-3 py-3 text-xs font-semibold ${
                    !dark
                      ? 'bg-white text-content ring-1 ring-slate-300'
                      : 'text-content hover:bg-[#282E43]'
                  }`}
                >
                  <LuSun size={15} />
                  {t.light}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!dark) onToggleTheme();
                  }}
                  className={`flex items-center justify-center gap-2 rounded-md px-3 py-3 text-xs font-semibold ${
                    dark
                      ? 'bg-[#30374D] text-white ring-1 ring-[#515D7C]'
                      : 'bg-white text-content hover:bg-slate-50'
                  }`}
                >
                  <LuMoon size={15} />
                  {t.dark}
                </button>
              </div>
            </section>

            {/* Languages */}
            <section className={card}>
              <div className="mb-2 flex items-center gap-3">
                <div className={iconBox}>
                  <LuLanguages size={20} />
                </div>
                <h2 className={`text-base font-bold ${heading}`}>{t.languages}</h2>
              </div>

              <p className={`mb-4 text-xs ${muted}`}>{t.languageInfo}</p>

              <label
                htmlFor="system-language"
                className={`mb-2 block text-xs font-semibold ${heading}`}
              >
                {t.language}
              </label>

              <SearchableSelect
                id="system-language"
                value={language}
                onChange={(event) => {
                  onLanguageChange(event.target.value as Language);
                }}
                className={`w-full min-w-0 rounded-md border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                  dark
                    ? 'border-[#394158] bg-[#252C40] text-white'
                    : 'border-slate-300 bg-white text-content'
                }`}
              >
                <option value="en">{t.english}</option>
                <option value="lg">{t.luganda}</option>
                <option value="sw">{t.swahili}</option>
              </SearchableSelect>
            </section>

            {/* Draft management */}
            <section className={card}>
              <div className="mb-3 flex items-center gap-3">
                <div className={iconBox}>
                  <LuFileText size={20} />
                </div>
                <h2 className={`text-base font-bold ${heading}`}>{t.drafts}</h2>
              </div>

              <p className={`text-xs font-semibold ${heading}`}>{t.draftsInfo}</p>
              <p className={`mt-1 text-xs ${muted}`}>{t.draftsDesc}</p>

              <button
                type="button"
                onClick={clearDrafts}
                className={`mt-4 inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                  dark
                    ? 'border-[#454D63] text-slate-200 hover:bg-[#282E43]'
                    : 'border-slate-300 text-content hover:bg-slate-50'
                }`}
              >
                <LuTrash2 size={14} />
                {t.clear}
              </button>

              {draftMessage && (
                <p aria-live="polite" className={`mt-3 text-xs ${muted}`}>
                  {draftMessage}
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Save confirmation */}
        {savedMessage && (
          <p
            aria-live="polite"
            className={`flex items-center gap-2 pb-3 text-xs ${
              dark ? 'text-slate-300' : 'text-content'
            }`}
          >
            <LuCheck size={15} />
            {savedMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export default PersonalSettingsPage;
