import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ChoiceProvider } from './src/ui/components';
import { NavProvider, useNav } from './src/ui/nav';
import { Overlays } from './src/ui/overlays';
import { AdOverlay } from './src/ui/adOverlay';
import { MiniGameProvider } from './src/ui/minigames';
import { AssetsScreen, ShopScreen } from './src/ui/screens/assets';
import { ActivitiesScreen, CrimeScreen, HobbiesScreen, PetsScreen, SocialScreen } from './src/ui/screens/activities';
import { DeathScreen } from './src/ui/screens/death';
import { HomeScreen } from './src/ui/screens/home';
import { EducationScreen, JobsScreen, LuxuryScreen, OccupationScreen } from './src/ui/screens/occupation';
import { MilitaryScreen, PoliticsScreen, RoyalScreen } from './src/ui/screens/civic';
import { GodModeScreen, StoreScreen, TrophiesScreen } from './src/ui/screens/extras';
import { InvestmentsScreen, WillScreen } from './src/ui/screens/finance';
import { FertilityScreen, IdentityScreen, SubstancesScreen } from './src/ui/screens/self';
import { WorldScreen } from './src/ui/screens/world';
import { ProfileScreen } from './src/ui/screens/profile';
import { AppearanceScreen } from './src/ui/screens/appearance';
import { FamilyTreeScreen, PersonScreen, RelationshipsScreen } from './src/ui/screens/relationships';
import { StartScreen } from './src/ui/screens/start';
import { useStore } from './src/ui/store';
import { useTheme } from './src/ui/theme';

function Router() {
  const { route } = useNav();
  switch (route.name) {
    case 'home': return <HomeScreen />;
    case 'occupation': return <OccupationScreen />;
    case 'education': return <EducationScreen />;
    case 'jobs': return <JobsScreen />;
    case 'luxury': return <LuxuryScreen />;
    case 'premium': return <StoreScreen />;
    case 'assets': return <AssetsScreen />;
    case 'shop': return <ShopScreen kind={route.kind} />;
    case 'relationships': return <RelationshipsScreen />;
    case 'person': return <PersonScreen id={route.id} />;
    case 'familyTree': return <FamilyTreeScreen />;
    case 'activities': return <ActivitiesScreen />;
    case 'crime': return <CrimeScreen />;
    case 'social': return <SocialScreen />;
    case 'pets': return <PetsScreen />;
    case 'hobbies': return <HobbiesScreen />;
    case 'profile': return <ProfileScreen />;
    case 'world': return <WorldScreen />;
    case 'politics': return <PoliticsScreen />;
    case 'military': return <MilitaryScreen />;
    case 'royal': return <RoyalScreen />;
    case 'investments': return <InvestmentsScreen />;
    case 'will': return <WillScreen />;
    case 'substances': return <SubstancesScreen />;
    case 'identity': return <IdentityScreen />;
    case 'fertility': return <FertilityScreen />;
    case 'godMode': return <GodModeScreen />;
    case 'trophies': return <TrophiesScreen />;
    case 'appearance': return <AppearanceScreen />;
  }
}

function Root() {
  const s = useStore();
  const t = useTheme();
  useEffect(() => {
    s.load();
  }, [s]);
  if (!s.loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }
  if (!s.g) return <StartScreen />;
  if (!s.g.alive) return <DeathScreen />;
  return (
    <NavProvider key={s.g.playerId}>
      <Router />
      <Overlays />
    </NavProvider>
  );
}

export default function App() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <ChoiceProvider>
          <MiniGameProvider>
            <Root />
            <AdOverlay />
          </MiniGameProvider>
        </ChoiceProvider>
      </View>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
