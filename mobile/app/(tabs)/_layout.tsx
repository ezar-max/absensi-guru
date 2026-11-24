import React from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Tabs } from 'expo-router';
import { CalendarDays, ClipboardCheck, History, User } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Typography } from '../../src/constants/theme';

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
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          borderWidth: 0,
          borderRadius: 30,
          height: Platform.OS === 'ios' ? 82 : 76,
          marginHorizontal: 12,
          marginBottom: Platform.OS === 'ios' ? 8 : 6,
          paddingBottom: Platform.OS === 'ios' ? 14 : 10,
          paddingTop: 9,
          paddingHorizontal: 4,
          position: 'absolute',
          elevation: 16,
          shadowColor: '#0f172a',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.16,
          shadowRadius: 18,
        },
        tabBarLabelStyle: {
          fontFamily: Typography.fontFamily.semiBold,
          fontSize: 12,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hari Ini',
          tabBarIcon: ({ color, focused }) => (
            <View style={{
              width: 42, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: focused ? colors.primarySoft : 'transparent',
            }}>
              <CalendarDays size={focused ? 22 : 20} color={color} strokeWidth={focused ? 2.3 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Riwayat',
          tabBarIcon: ({ color, focused }) => (
            <View style={{
              width: 42, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: focused ? colors.primarySoft : 'transparent',
            }}>
              <History size={focused ? 22 : 20} color={color} strokeWidth={focused ? 2.3 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="rating"
        options={{
          title: 'Nilai Guru',
          tabBarIcon: ({ color, focused }) => (
            <View style={{
              width: 42, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: focused ? colors.primarySoft : 'transparent',
            }}>
              <ClipboardCheck size={focused ? 22 : 20} color={color} strokeWidth={focused ? 2.3 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => (
            <View style={{
              width: 42, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: focused ? colors.primarySoft : 'transparent',
            }}>
              <User size={focused ? 22 : 20} color={color} strokeWidth={focused ? 2.3 : 1.8} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
