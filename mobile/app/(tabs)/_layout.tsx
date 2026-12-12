import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { color, font, Icon } from '../../src/ui';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: color.forest,
      tabBarInactiveTintColor: color.muted,
      tabBarStyle: {
        backgroundColor: color.surface,
        borderTopColor: color.line,
        ...Platform.select({ web: { height: 58, paddingBottom: 4 } }),
      },
      tabBarLabelStyle: { fontFamily: font.bold, fontSize: 12, lineHeight: 16 },
    }}>
      <Tabs.Screen name="index" options={{
        title: 'Jelajah',
        tabBarIcon: ({ focused }) => <Icon name="compass" tint={focused ? color.forest : color.muted} />,
      }} />
      <Tabs.Screen name="account" options={{
        title: 'Profil',
        tabBarIcon: ({ focused }) => <Icon name="user" tint={focused ? color.forest : color.muted} />,
      }} />
    </Tabs>
  );
}
