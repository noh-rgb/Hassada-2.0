import { Redirect } from 'expo-router';
import { useApp } from '../store/AppContext';

/** Entry gate: routes the farmer to the right place on launch. */
export default function Index() {
  const { hasChosenLang, user, profile } = useApp();
  if (!hasChosenLang) return <Redirect href="/language" />;
  if (!user) return <Redirect href="/welcome" />;
  if (!profile.onboarded) return <Redirect href="/setup/location" />;
  return <Redirect href="/(tabs)" />;
}
