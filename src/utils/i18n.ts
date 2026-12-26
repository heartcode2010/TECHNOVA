import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

export type LocaleCode = 'en' | 'pcm' | 'ibb' | 'yo' | 'ig' | 'ha';

export interface LocaleOption {
  code: LocaleCode;
  label: string;
  shortLabel: string;
  nativeName: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: 'en', label: 'English', shortLabel: 'EN', nativeName: 'English' },
  { code: 'pcm', label: 'Pidgin', shortLabel: 'PCM', nativeName: 'Naija Pidgin' },
  { code: 'ibb', label: 'Ibibio', shortLabel: 'IBB', nativeName: 'Ibibio' },
  { code: 'yo', label: 'Yoruba', shortLabel: 'YO', nativeName: 'Yorùbá' },
  { code: 'ig', label: 'Igbo', shortLabel: 'IG', nativeName: 'Igbo' },
  { code: 'ha', label: 'Hausa', shortLabel: 'HA', nativeName: 'Hausa' },
];

const STORAGE_KEY = 'technova_locale_v1';
const EVENT_NAME = 'technova:locale-changed';

export type TranslationKey =
  | 'welcomeGuest'
  | 'welcomeUser'
  | 'heroSubtitle'
  | 'searchPlaceholder'
  | 'scanCta'
  | 'scamCta'
  | 'pinnedTitle'
  | 'pinnedHint'
  | 'explorePillars'
  | 'recentActivity'
  | 'viewAll'
  | 'quickPipelines'
  | 'pillarSecurityTitle'
  | 'pillarSecurityDesc'
  | 'pillarBuildTitle'
  | 'pillarBuildDesc'
  | 'pillarLearnTitle'
  | 'pillarLearnDesc'
  | 'pillarWorkTitle'
  | 'pillarWorkDesc'
  | 'navOverview'
  | 'navSecurity'
  | 'navBuild'
  | 'navLearn'
  | 'navWork'
  | 'openTool';

const DICTIONARY: Record<LocaleCode, Record<TranslationKey, string>> = {
  en: {
    welcomeGuest: 'Build, learn, and stay safe online',
    welcomeUser: 'Welcome back',
    heroSubtitle: 'Your calm home for cybersecurity, WAEC/JAMB exam mastery, live code sandboxes, and everyday business tools.',
    searchPlaceholder: 'Search any tool, exam subject, or quick action...',
    scanCta: 'Run Scam Check',
    scamCta: 'Open Scanner',
    pinnedTitle: 'Pinned Shortcuts',
    pinnedHint: 'Star any tool below to keep it right here.',
    explorePillars: 'Choose your workspace',
    recentActivity: 'Recent Activity',
    viewAll: 'Open Timeline',
    quickPipelines: 'Smart Workflows',
    pillarSecurityTitle: 'Stay Protected',
    pillarSecurityDesc: 'Website uptime watches, scam link checks, emergency SOS, and live domain scanning.',
    pillarBuildTitle: 'Create & Ship',
    pillarBuildDesc: 'Plan products, test HTML/CSS/JS safely, join timed challenges, and lock private notes.',
    pillarLearnTitle: 'Study & Grow',
    pillarLearnDesc: '25 JAMB & 44 WAEC subjects with video lessons, flashcards, mocks, and live study rooms.',
    pillarWorkTitle: 'Earn & Manage',
    pillarWorkDesc: 'Freelance briefs, micro-tasks, Naira invoices, marketplace kits, and verified grants.',
    navOverview: 'Home',
    navSecurity: 'Security',
    navBuild: 'Build',
    navLearn: 'Learn',
    navWork: 'Work',
    openTool: 'Open',
  },
  pcm: {
    welcomeGuest: 'Build, learn, and shine safe online',
    welcomeUser: 'Welcome back',
    heroSubtitle: 'One sweet place for cyber safety, WAEC/JAMB prep, live coding lab, and sharp business tools for everyday hustle.',
    searchPlaceholder: 'Find any tool, subject, or quick action...',
    scanCta: 'Check Scam Now',
    scamCta: 'Open Scanner',
    pinnedTitle: 'Your Pinned Tools',
    pinnedHint: 'Tap the pin icon on any tool make e stay here.',
    explorePillars: 'Pick where you wan start',
    recentActivity: 'Wetin Just Happen',
    viewAll: 'See Everything',
    quickPipelines: 'Sharp Shortcuts',
    pillarSecurityTitle: 'Secure Yourself',
    pillarSecurityDesc: 'Monitor your site uptime, catch fake alerts, run SOS steps, and scan links.',
    pillarBuildTitle: 'Build & Launch',
    pillarBuildDesc: 'Draft product plans, run HTML/CSS/JS safely, and win timed Arena challenges.',
    pillarLearnTitle: 'Read & Pass',
    pillarLearnDesc: '25 JAMB & 44 WAEC subjects with videos, flashcards, mock exams & group battles.',
    pillarWorkTitle: 'Work & Cash Out',
    pillarWorkDesc: 'Freelance gigs, quick tasks, Naira invoices, digital kits, and real grants.',
    navOverview: 'Home',
    navSecurity: 'Safety',
    navBuild: 'Build',
    navLearn: 'Learn',
    navWork: 'Work',
    openTool: 'Enter',
  },
  ibb: {
    welcomeGuest: 'Kọp, kpep, nyụn̄ bọp ifụre ke intanet',
    welcomeUser: 'Mesiere',
    heroSubtitle: 'Ufọk mme n̄kpọ utom emi esịnede ifụre intanet, ukpep WAEC/JAMB, kọd, ye mme n̄kpọ mbubehe.',
    searchPlaceholder: 'Yom n̄kpọ utom m̀mê ukpep...',
    scanCta: 'Se ScamShield',
    scamCta: 'Berede Scanner',
    pinnedTitle: 'Mme N̄kpọ Utom Fo',
    pinnedHint: 'Sịn idiọn̄ọ ke n̄kpọ utom man odu mi.',
    explorePillars: 'Mek itie utom fo',
    recentActivity: 'Mme Utom Emi Ẹbede',
    viewAll: 'Kụt Kpukpru',
    quickPipelines: 'Mme Usụn̄ Isọp',
    pillarSecurityTitle: 'Kama Ifụre',
    pillarSecurityDesc: 'Kpeme website, se link m̀mê edi abian̄a, nyụn̄ n̄wam ke ini afanikọn̄ SOS.',
    pillarBuildTitle: 'Bọp Nyụn̄ Nam',
    pillarBuildDesc: 'Wek n̄kpọ, domo HTML/CSS/JS, nyụn̄ dụk mme mbuba Arena.',
    pillarLearnTitle: 'Kpep Nyụn̄ Kọri',
    pillarLearnDesc: 'Mme ikpehe WAEC & JAMB ye vidio, flashcard, ye ufọk ukpep otu.',
    pillarWorkTitle: 'Nam Utom & Mbubehe',
    pillarWorkDesc: 'Utom freelance, n̄wed okụk Naira, ufọk urua, ye mme un̄wam.',
    navOverview: 'Ufọk',
    navSecurity: 'Ifụre',
    navBuild: 'Bọp',
    navLearn: 'Kpep',
    navWork: 'Utom',
    openTool: 'Berede',
  },
  yo: {
    welcomeGuest: 'Kọ́, kẹ́kọ̀ọ́, kí o sì wà láìléwu lórí íńtánẹ́ẹ̀tì',
    welcomeUser: 'Káàbọ̀ padà',
    heroSubtitle: 'Ibùdó kan ṣoṣo fún ààbò íńtánẹ́ẹ̀tì, ìmúrasílẹ̀ WAEC/JAMB, kóòdù, àti irinṣẹ́ òwò ojoojúmọ́.',
    searchPlaceholder: 'Wá irinṣẹ́ tàbí ẹ̀kọ́ kankan...',
    scanCta: 'Ṣàyẹ̀wò Jìbìtì',
    scamCta: 'Ṣí Scanner',
    pinnedTitle: 'Àwọn Tí O Yàn',
    pinnedHint: 'Tẹ àmì pin láti fi irinṣẹ́ pamọ́ síbí.',
    explorePillars: 'Yan agbègbè iṣẹ́ rẹ',
    recentActivity: 'Ìṣẹ̀lẹ̀ Àìpẹ́',
    viewAll: 'Wo Gbogbo Rẹ̀',
    quickPipelines: 'Àwọn Ọ̀nà Kíákíá',
    pillarSecurityTitle: 'Ààbò & Ìṣọ́',
    pillarSecurityDesc: 'Ṣọ́ ojú-ewé rẹ, ṣàyẹ̀wò àwọn ìránṣẹ́ èké, àti ìgbésẹ̀ pàjáwìrì SOS.',
    pillarBuildTitle: 'Ṣẹ̀dá & Gbé Jáde',
    pillarBuildDesc: 'Ṣe ètò iṣẹ́, dán HTML/CSS/JS wò, kí o sì kópa nínú ìdíje Arena.',
    pillarLearnTitle: 'Kẹ́kọ̀ọ́ & Dàgbà',
    pillarLearnDesc: 'Ẹ̀kọ́ JAMB 25 & WAEC 44 pẹ̀lú fídíò, káàdì ìkẹ́kọ̀ọ́, àti yàrá ìdánwò.',
    pillarWorkTitle: 'Iṣẹ́ & Òwò',
    pillarWorkDesc: 'Iṣẹ́ freelance, ìwé owó Naira, ọjà dígítà, àti àwọn àǹfààní owó ìrànwọ́.',
    navOverview: 'Ilé',
    navSecurity: 'Ààbò',
    navBuild: 'Ṣẹ̀dá',
    navLearn: 'Ẹ̀kọ́',
    navWork: 'Iṣẹ́',
    openTool: 'Ṣí',
  },
  ig: {
    welcomeGuest: 'Wuo, mụta, ma nọrọ na nchekwa n’ịntanetị',
    welcomeUser: 'Nnọọ ọzọ',
    heroSubtitle: 'Otu ebe maka nchekwa ịntanetị, nkwadebe WAEC/JAMB, ebe koodu, na ngwa azụmahịa.',
    searchPlaceholder: 'Chọọ ngwa ọrụ ma ọ bụ isiokwu ọ bụla...',
    scanCta: 'Lelee Aghụghọ',
    scamCta: 'Mepee Scanner',
    pinnedTitle: 'Ndị I Chekwara',
    pinnedHint: 'Pịa pin na ngwa ọ bụla iji debe ya ebe a.',
    explorePillars: 'Họrọ ebe ọrụ gị',
    recentActivity: 'Ihe Mere Nso A',
    viewAll: 'Hụ Niile',
    quickPipelines: 'Ụzọ Ngwa Ngwa',
    pillarSecurityTitle: 'Nchekwa & Nnyocha',
    pillarSecurityDesc: 'Nyochaa weebụsaịtị gị, chọpụta ozi aghụghọ, ma jiri SOS mee ihe ngwa ngwa.',
    pillarBuildTitle: 'Wuo & Malite',
    pillarBuildDesc: 'Hazie ngwaahịa, nwalee HTML/CSS/JS na nchekwa, ma sonye na Arena.',
    pillarLearnTitle: 'Mụọ & Too',
    pillarLearnDesc: 'Isiokwu JAMB 25 & WAEC 44 nwere vidiyo, kaadị ọmụmụ, na ule ọnụ.',
    pillarWorkTitle: 'Ọrụ & Ego',
    pillarWorkDesc: 'Ọrụ freelance, akwụkwọ ọnụahịa Naira, ahịa dijitalụ, na onyinye ego.',
    navOverview: 'Ụlọ',
    navSecurity: 'Nchekwa',
    navBuild: 'Wuo',
    navLearn: 'Mụọ',
    navWork: 'Ọrụ',
    openTool: 'Mepee',
  },
  ha: {
    welcomeGuest: 'Gina, koya, kuma zauna lafiya a yanar gizo',
    welcomeUser: 'Barka da dawowa',
    heroSubtitle: 'Wuri guda don tsaron yanar gizo, shirin WAEC/JAMB, dakin lambar kodi, da kayan kasuwanci.',
    searchPlaceholder: 'Nemo kowane kayan aiki ko darasi...',
    scanCta: 'Bincika Zamba',
    scamCta: 'Bude Scanner',
    pinnedTitle: 'Kayan da Ka Ajiye',
    pinnedHint: 'Danna alamar pin don ajiye kayan aiki a nan.',
    explorePillars: 'Zabi bangaren aikinka',
    recentActivity: 'Ayyukan Kwanan Nan',
    viewAll: 'Duba Duka',
    quickPipelines: 'Hanyoyi Masu Sauri',
    pillarSecurityTitle: 'Tsaro & Kariya',
    pillarSecurityDesc: 'Kula da shafin yanar gizo, gano sakonnin karya, da matakan gaggawa na SOS.',
    pillarBuildTitle: 'Gina & Fitarwa',
    pillarBuildDesc: 'Tsara manhaja, gwada HTML/CSS/JS lafiya, kuma shiga gasar Arena.',
    pillarLearnTitle: 'Karatu & Ci Gaba',
    pillarLearnDesc: 'Darussan JAMB 25 & WAEC 44 tare da bidiyo, katunan karatu, da dakin jarrabawa.',
    pillarWorkTitle: 'Aiki & Kasuwanci',
    pillarWorkDesc: 'Ayyukan freelance, takardun kudi na Naira, kasuwar dijital, da tallafin kudi.',
    navOverview: 'Gida',
    navSecurity: 'Tsaro',
    navBuild: 'Gina',
    navLearn: 'Karatu',
    navWork: 'Aiki',
    openTool: 'Bude',
  },
};

export function getSavedLocale(): LocaleCode {
  try {
    const val = localStorage.getItem(STORAGE_KEY) as LocaleCode | null;
    if (val && DICTIONARY[val]) return val;
  } catch {
    // ignore
  }
  return 'en';
}

export function setSavedLocale(next: LocaleCode): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
  }
}

export function useLocale() {
  const [locale, setLocaleState] = useState<LocaleCode>(() => getSavedLocale());

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<LocaleCode>).detail;
      if (detail && DICTIONARY[detail]) setLocaleState(detail);
      else setLocaleState(getSavedLocale());
    };
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    setSavedLocale(next);
  };

  const t = (key: TranslationKey): string => DICTIONARY[locale]?.[key] ?? DICTIONARY.en[key];

  return { locale, setLocale, t, options: LOCALE_OPTIONS };
}

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { locale, setLocale, options } = useLocale();
  return React.createElement(
    'label',
    {
      className: `inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] text-[#475569] dark:text-[#CBD5E1] ${
        compact ? 'h-8 px-2 text-[11px]' : 'min-h-[42px] px-3 text-xs'
      }`,
    },
    React.createElement(Globe, {
      size: compact ? 12 : 14,
      className: 'shrink-0 text-[#059669] dark:text-[#10B981]',
    }),
    React.createElement(
      'select',
      {
        'aria-label': 'Site language',
        value: locale,
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setLocale(e.target.value as LocaleCode),
        className: 'bg-transparent font-medium outline-none cursor-pointer pr-1',
      },
      options.map((opt) =>
        React.createElement(
          'option',
          {
            key: opt.code,
            value: opt.code,
            className: 'bg-[#FFFFFF] dark:bg-[#11151B] text-[#0F172A] dark:text-[#F8FAFC]',
          },
          compact ? opt.shortLabel : opt.nativeName
        )
      )
    )
  );
};
