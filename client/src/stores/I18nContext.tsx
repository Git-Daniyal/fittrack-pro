import React, { createContext, useContext, useState } from 'react';

type Lang = 'en' | 'ur';

const DICTIONARY: Record<string, { en: string; ur: string }> = {
  overview: { en: 'Overview', ur: 'جائزہ (Overview)' },
  workouts: { en: 'Workouts', ur: 'ورزشیں (Workouts)' },
  exercises: { en: 'Exercise Library (3D)', ur: '3D ورزش لائبریری' },
  templates: { en: 'Workout Templates', ur: 'ورزش ٹیمپلیٹس' },
  nutrition: { en: 'Nutrition / Meals', ur: 'خوراک اور کیلوریز' },
  foods: { en: 'Food Database', ur: 'پاکستانی و عالمی کھانے' },
  dietPlans: { en: 'Diet Plans', ur: 'ڈائٹ پلان' },
  progress: { en: 'Progress & BMI', ur: 'ترقی اور بی ایم آئی' },
  goals: { en: 'Goals Analyzer', ur: 'اہداف (Goals)' },
  water: { en: 'Water Tracker', ur: 'پانی کا ریکارڈ' },
  sleep: { en: 'Sleep Tracker', ur: 'نیند کا ریکارڈ' },
  calendar: { en: 'Fitness Calendar', ur: 'فٹنس کیلنڈر' },
  reports: { en: 'Reports & Export', ur: 'رپورٹس اور پی ڈی ایف' },
  challenges: { en: 'Challenges', ur: 'ذاتی چیلنجز' },
  notifications: { en: 'Notifications', ur: 'اطلاعات' },
  settings: { en: 'Settings & Profile', ur: 'سیٹنگز اور پروفائل' },
  support: { en: 'Help & Support', ur: 'مدد اور فیڈبیک' },
  userGuide: { en: 'User Guide', ur: 'مکمل یوزر گائیڈ' },
  aiCoach: { en: 'AI Fitness Coach', ur: 'AI فٹنس کوچ' },
  syncNow: { en: 'Sync Now', ur: 'سنک کریں' },
  offlineMode: { en: 'Offline Mode', ur: 'آف لائن موڈ' },
  onlineMode: { en: 'Online Synced', ur: 'آن لائن محفوظ' },
};

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nCtx>({
  lang: 'en',
  setLang: () => {},
  t: (k, f) => f || k,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(
    () => (localStorage.getItem('ft_lang') as Lang) || 'en'
  );

  const setLang = (next: Lang) => {
    setLangState(next);
    localStorage.setItem('ft_lang', next);
  };

  const t = (key: string, fallback?: string) => {
    const entry = DICTIONARY[key];
    if (!entry) return fallback || key;
    return entry[lang] || entry.en;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  return useContext(I18nContext);
}
