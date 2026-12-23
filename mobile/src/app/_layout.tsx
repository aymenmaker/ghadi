import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErreurApi } from '@/api/client';
import { FournisseurMessages } from '@/composants/Messages';
import { FournisseurSession, useEstAdmin, useSession } from '@/session/Session';
import { FournisseurTempsReel } from '@/session/TempsReel';
import { POLICES } from '@/theme/Texte';
import { FournisseurTheme, useCouleurs } from '@/theme/Theme';

void SplashScreen.preventAutoHideAsync();

/**
 * Un écran qui monte du bas, pour une tâche que l'on finit ou que l'on abandonne.
 * Ce n'est pas un vrai « modal » : sur iPhone, un modal passerait devant les messages et les confirmations.
 */
const FENETRE = { animation: 'slide_from_bottom' } as const;

// Quand l'application revient au premier plan, React Query recharge les données trop vieilles.
AppState.addEventListener('change', (etat) => {
  if (Platform.OS !== 'web') focusManager.setFocused(etat === 'active');
});

export default function Racine() {
  const [cache] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            // Une erreur 403 ou 404 ne changera pas en réessayant ; une coupure de réseau, peut-être.
            retry: (echecs, erreur) => echecs < 1 && !(erreur instanceof ErreurApi && erreur.statut > 0),
          },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={cache}>
        <FournisseurTheme>
          <FournisseurSession>
            <FournisseurMessages>
              <FournisseurTempsReel>
                <Navigation />
              </FournisseurTempsReel>
            </FournisseurMessages>
          </FournisseurSession>
        </FournisseurTheme>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const c = useCouleurs();
  const { etat, profil } = useSession();
  const estAdmin = useEstAdmin();
  const [policesPretes, erreurPolices] = useFonts(POLICES);
  const pret = etat !== 'chargement' && (policesPretes || erreurPolices !== null);

  useEffect(() => {
    if (pret) void SplashScreen.hideAsync();
  }, [pret]);

  useEffect(() => {
    // La couleur derrière l'application, visible pendant les transitions.
    void SystemUI.setBackgroundColorAsync(c.fond);
  }, [c.fond]);

  if (!pret) return <View style={{ flex: 1, backgroundColor: c.fond }} />;

  const base = c.sombre ? DarkTheme : DefaultTheme;
  // Le premier écran : la panne, la connexion, le poste de contrôle ou l'application des étudiants.
  // Si une page est interdite, on arrive ici.
  const depart = etat === 'hors-ligne' ? 'hors-ligne' : !profil ? '(accueil)' : estAdmin ? 'admin' : '(onglets)';

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.fond, card: c.surface, text: c.texte } }}>
      {/* L'en-tête jaune de l'administrateur demande une heure et une batterie foncées. */}
      <StatusBar style={c.sombre && !estAdmin ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: c.sombre ? '#121417' : '#DDE1E7' }}>
        {/* Sur un ordinateur, les étudiants gardent la largeur d'un téléphone. L'administrateur prend tout l'écran. */}
        <View style={{ flex: 1, width: '100%', maxWidth: estAdmin ? undefined : 520, alignSelf: 'center', backgroundColor: c.fond }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fond } }}>
            {/* Chaque groupe n'est accessible que si sa condition est vraie. */}
            <Stack.Protected guard={depart === 'hors-ligne'} redirectTo={depart}>
              <Stack.Screen name="hors-ligne" />
            </Stack.Protected>

            <Stack.Protected guard={depart === '(accueil)'} redirectTo={depart}>
              <Stack.Screen name="(accueil)" />
            </Stack.Protected>

            <Stack.Protected guard={depart === '(onglets)'} redirectTo={depart}>
              <Stack.Screen name="(onglets)" />
              <Stack.Screen name="resultats" />
              <Stack.Screen name="trajet/modifier/[id]" options={FENETRE} />
              <Stack.Screen name="billet/[id]" />
              <Stack.Screen name="scanner/[id]" />
              <Stack.Screen name="discussion/[id]" />
              <Stack.Screen name="avis" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="alertes" />
              <Stack.Screen name="impact" />
              <Stack.Screen name="voitures" />
              <Stack.Screen name="reglages/profil" />
              <Stack.Screen name="signaler/[id]" options={FENETRE} />
            </Stack.Protected>

            <Stack.Protected guard={depart === 'admin'} redirectTo={depart}>
              <Stack.Screen name="admin" />
            </Stack.Protected>

            {/* Pour toutes les personnes connectées. */}
            <Stack.Protected guard={depart === '(onglets)' || depart === 'admin'} redirectTo={depart}>
              <Stack.Screen name="trajet/[id]" />
              <Stack.Screen name="utilisateur/[id]" />
              <Stack.Screen name="reglages/mot-de-passe" />
            </Stack.Protected>

            {/* Toujours accessible : c'est ici que l'on répare la connexion. */}
            <Stack.Screen name="serveur" options={FENETRE} />
          </Stack>
        </View>
      </View>
    </ThemeProvider>
  );
}

/**
 * Si un écran plante, Expo Router affiche ceci à la place d'une page blanche.
 * Le thème n'est peut-être pas disponible : les couleurs sont écrites directement.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: '#FFFFFF' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: '#24272E' }}>Cet écran a un problème</Text>
      <Text style={{ fontSize: 16, color: '#5E6573' }}>{error.message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={{ padding: 16, borderRadius: 10, alignItems: 'center', backgroundColor: '#24272E' }}
      >
        <Text style={{ fontSize: 16, fontWeight: '600', color: '#FFFFFF' }}>Réessayer</Text>
      </Pressable>
    </View>
  );
}
