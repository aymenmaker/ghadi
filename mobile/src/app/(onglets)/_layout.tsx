import { Tabs } from 'expo-router/js-tabs';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Plus from 'lucide-react-native/icons/plus';
import RouteIcone from 'lucide-react-native/icons/route';
import Search from 'lucide-react-native/icons/search';
import User from 'lucide-react-native/icons/user';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCompteurs, useMesTrajets } from '@/api/requetes';
import { useCouleurs } from '@/theme/Theme';

export default function Onglets() {
  const c = useCouleurs();
  const marges = useSafeAreaInsets();
  const { data: compteurs } = useCompteurs();
  const { data: mesTrajets } = useMesTrajets();
  const demandes = mesTrajets?.reduce((total, t) => total + (t.statut === 'planifie' ? t.nbDemandes : 0), 0) ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.texte,
        tabBarInactiveTintColor: c.texteDoux,
        tabBarStyle: { height: 60 + marges.bottom, paddingTop: 5, backgroundColor: c.surface, borderTopColor: c.ligne },
        tabBarLabelStyle: { fontFamily: 'Barlow_600SemiBold', fontSize: 11, lineHeight: 15 },
        tabBarBadgeStyle: { backgroundColor: c.balise, color: c.surBalise, fontFamily: 'Barlow_600SemiBold', fontSize: 11 },
        sceneStyle: { backgroundColor: c.fond },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Chercher',
          tabBarIcon: ({ color, focused }) => <Search size={24} color={color} strokeWidth={focused ? 2.6 : 2} />,
        }}
      />
      <Tabs.Screen
        name="trajets"
        options={{
          title: 'Mes trajets',
          tabBarBadge: demandes || undefined,
          tabBarIcon: ({ color, focused }) => <RouteIcone size={24} color={color} strokeWidth={focused ? 2.6 : 2} />,
        }}
      />
      <Tabs.Screen
        name="publier"
        options={{
          title: 'Publier',
          tabBarIcon: ({ color, focused }) => <Plus size={26} color={color} strokeWidth={focused ? 2.8 : 2.2} />,
        }}
      />
      <Tabs.Screen
        name="discussions"
        options={{
          title: 'Messages',
          tabBarBadge: compteurs?.messages || undefined,
          tabBarIcon: ({ color, focused }) => <MessageCircle size={24} color={color} strokeWidth={focused ? 2.6 : 2} />,
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => <User size={24} color={color} strokeWidth={focused ? 2.6 : 2} />,
        }}
      />
    </Tabs>
  );
}
