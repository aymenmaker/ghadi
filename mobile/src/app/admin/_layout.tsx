import { Tabs } from 'expo-router/js-tabs';
import CircleUser from 'lucide-react-native/icons/circle-user';
import FlagTriangleRight from 'lucide-react-native/icons/flag-triangle-right';
import Gauge from 'lucide-react-native/icons/gauge';
import RouteIcone from 'lucide-react-native/icons/route';
import Users from 'lucide-react-native/icons/users';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePoste } from '@/api/requetes';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { useGrandEcran } from '@/utiles/ecran';

const PAGES: { name: string; title: string; Icone: LucideIcon }[] = [
  { name: 'index', title: 'Contrôle', Icone: Gauge },
  { name: 'trajets', title: 'Trajets', Icone: RouteIcone },
  { name: 'etudiants', title: 'Étudiants', Icone: Users },
  { name: 'signalements', title: 'Signalements', Icone: FlagTriangleRight },
  { name: 'compte', title: 'Compte', Icone: CircleUser },
];

/** La barre noire de l'administrateur : en bas sur un téléphone, à gauche sur un ordinateur. */
export default function EspaceAdministrateur() {
  const c = useCouleurs();
  const marges = useSafeAreaInsets();
  const grandEcran = useGrandEcran();
  const { data: poste } = usePoste();
  const fond = c.sombre ? '#121417' : '#24272E';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.fond },
        tabBarPosition: grandEcran ? 'left' : 'bottom',
        tabBarActiveTintColor: grandEcran ? c.surBalise : c.balise,
        tabBarInactiveTintColor: '#C3C9D4',
        tabBarActiveBackgroundColor: grandEcran ? c.balise : undefined,
        tabBarBadgeStyle: { backgroundColor: c.balise, color: c.surBalise, fontFamily: 'Barlow_600SemiBold', fontSize: 11 },
        tabBarLabelStyle: grandEcran
          ? { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 22 }
          : { fontFamily: 'Barlow_600SemiBold', fontSize: 11, lineHeight: 15 },
        tabBarStyle: grandEcran
          ? { width: 232, minWidth: 232, paddingTop: 96, paddingHorizontal: E.m, backgroundColor: fond, borderRightWidth: 0 }
          : { height: 60 + marges.bottom, paddingTop: 5, backgroundColor: fond, borderTopWidth: 0 },
        tabBarBackground: () => (
          <View style={{ flex: 1, backgroundColor: fond }}>
            {grandEcran && (
              <View style={{ padding: E.xl }}>
                <Texte v="grand" c="#FFFFFF">
                  Ghadi
                </Texte>
                <Texte v="note" c="#C3C9D4" style={{ marginTop: -4 }}>
                  Administration
                </Texte>
              </View>
            )}
          </View>
        ),
      }}
    >
      {PAGES.map(({ name, title, Icone }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarBadge: (name === 'signalements' && poste?.signalementsOuverts) || undefined,
            // Sur un petit téléphone, le mot le plus long a besoin d'un peu plus de place que les autres.
            tabBarItemStyle: grandEcran ? { borderRadius: 8, marginBottom: 4 } : { flex: name === 'signalements' ? 1.3 : 1 },
            tabBarIcon: ({ color, focused }) => <Icone size={23} color={color} strokeWidth={focused ? 2.6 : 2} />,
          }}
        />
      ))}
    </Tabs>
  );
}
