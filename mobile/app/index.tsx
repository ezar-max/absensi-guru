import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTheme } from '../src/context/ThemeContext';

export default function Index() {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}
