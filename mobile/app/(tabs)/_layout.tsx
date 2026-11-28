import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Tabs } from 'expo-router';
import { FloatingGlassTabBar } from '../../src/components/FloatingGlassTabBar';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';

export default function TabsLayout() {
  const { user } = useAuth();
  const { colors } = useTheme();

  if (user?.must_change_password) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Tabs
      tabBar={(props) => <FloatingGlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hari Ini',
          tabBarAccessibilityLabel: 'Hari Ini',
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Riwayat',
          tabBarAccessibilityLabel: 'Riwayat',
        }}
      />
      <Tabs.Screen
        name="rating"
        options={{
          title: 'Nilai Guru',
          tabBarAccessibilityLabel: 'Nilai Guru',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarAccessibilityLabel: 'Profil',
        }}
      />
    </Tabs>
  );
}
