/* Choosing the app's language, from the Language screen or by voice ("ভাষা পরিবর্তন করো"). */
import { useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../i18n/LanguageContext';
import { authAPI } from '../../services/api';

/** choose('bn' | 'en'): the screens change at once, and the choice is kept with the account of someone signed in. */
export default function useChooseLanguage() {
  const { setLanguage } = useLang();
  const { user, updateUser } = useAuth();
  const signedIn = Boolean(user);
  return useCallback((next) => {
    setLanguage(next);
    if (!signedIn) return;
    updateUser({ language: next });
    authAPI.updateProfile({ language: next }).catch(() => { /* kept on this device; saved next time */ });
  }, [setLanguage, signedIn, updateUser]);
}
