import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Dimensions,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { Typography } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const BAR_HEIGHT = 60;
const BAR_RADIUS = BAR_HEIGHT / 2;
const INNER_PADDING = 5;
const INDICATOR_HEIGHT = BAR_HEIGHT - INNER_PADDING * 2;
const HORIZONTAL_MARGIN = 16;

interface TabBadges {
  hasUnreadReminders: boolean;
  hasPendingSlot: boolean;
}

/**
 * Custom crisp SVG tab icons supporting adaptive light/dark solid-active and outlined-inactive states.
 */
function TabIcon({
  routeName,
  focused,
  initials,
  activeColor,
  inactiveColor,
  isDark,
}: {
  routeName: string;
  focused: boolean;
  initials: string;
  activeColor: string;
  inactiveColor: string;
  isDark: boolean;
}) {
  const strokeColor = focused ? activeColor : inactiveColor;

  if (routeName === 'index') {
    const homePath =
      'M10.55 2.65C11.39 1.98 12.61 1.98 13.45 2.65L19.85 7.77C20.58 8.35 21 9.23 21 10.16V18.35C21 19.98 19.68 21.3 18.05 21.3H15.25C14.7 21.3 14.25 20.85 14.25 20.3V15.35C14.25 14.11 13.24 13.1 12 13.1C10.76 13.1 9.75 14.11 9.75 15.35V20.3C9.75 20.85 9.3 21.3 8.75 21.3H5.95C4.32 21.3 3 19.98 3 18.35V10.16C3 9.23 3.42 8.35 4.15 7.77L10.55 2.65Z';

    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path
          d={homePath}
          fill={focused ? activeColor : 'none'}
          stroke={focused ? 'none' : strokeColor}
          strokeWidth={focused ? 0 : 2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (routeName === 'history') {
    if (focused) {
      const clockSolidPath =
        'M12 2.8A9.2 9.2 0 1 0 12 21.2A9.2 9.2 0 1 0 12 2.8ZM11.1 7.2C11.1 6.7 11.5 6.3 12 6.3C12.5 6.3 12.9 6.7 12.9 7.2V11.5L15.8 13.3C16.2 13.6 16.35 14.15 16.05 14.55C15.75 14.95 15.2 15.1 14.8 14.8L11.5 12.7C11.25 12.55 11.1 12.28 11.1 12V7.2Z';
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d={clockSolidPath} fill={activeColor} fillRule="evenodd" />
        </Svg>
      );
    }

    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path
          d="M3.35 12A8.65 8.65 0 1 0 5.65 6.1L4.1 7.65"
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M3.8 4.4V7.8H7.2"
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M12 7.5V12.1L15.1 13.9"
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (routeName === 'rating') {
    if (focused) {
      const clipboardSolidPath =
        'M9.2 2.3H14.8C15.46 2.3 16 2.84 16 3.5V4.5H17.4C18.95 4.5 20.2 5.75 20.2 7.3V18.6C20.2 20.15 18.95 21.4 17.4 21.4H6.6C5.05 21.4 3.8 20.15 3.8 18.6V7.3C3.8 5.75 5.05 4.5 6.6 4.5H8V3.5C8 2.84 8.54 2.3 9.2 2.3ZM9.4 4.1C9.4 3.82 9.62 3.6 9.9 3.6H14.1C14.38 3.6 14.6 3.82 14.6 4.1V5.3C14.6 5.58 14.38 5.8 14.1 5.8H9.9C9.62 5.8 9.4 5.58 9.4 5.3V4.1ZM15.15 10.35C15.51 9.99 16.09 9.99 16.45 10.35C16.81 10.71 16.81 11.29 16.45 11.65L11.55 16.55C11.19 16.91 10.61 16.91 10.25 16.55L7.85 14.15C7.49 13.79 7.49 13.21 7.85 12.85C8.21 12.49 8.79 12.49 9.15 12.85L10.9 14.6L15.15 10.35Z';
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d={clipboardSolidPath} fill={activeColor} fillRule="evenodd" />
        </Svg>
      );
    }

    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect
          x={8.75}
          y={2.7}
          width={6.5}
          height={3.2}
          rx={1.4}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Path
          d="M8.6 4.6H6.6C5.16 4.6 4 5.76 4 7.2V18.6C4 20.04 5.16 21.2 6.6 21.2H17.4C18.84 21.2 20 20.04 20 18.6V7.2C20 5.76 18.84 4.6 17.4 4.6H15.4"
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M8.7 13.3L11 15.6L15.7 10.9"
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <View
      style={[
        styles.avatarBadge,
        {
          backgroundColor: isDark ? '#1e56b3' : '#0056b3',
          borderWidth: focused ? 2 : 1.25,
          borderColor: focused
            ? isDark
              ? '#FFFFFF'
              : '#0056b3'
            : isDark
              ? 'rgba(255, 255, 255, 0.35)'
              : 'rgba(15, 23, 42, 0.22)',
        },
      ]}
    >
      <Text style={styles.avatarInitials} numberOfLines={1}>
        {initials}
      </Text>
    </View>
  );
}

/**
 * Floating adaptive liquid-glass pill footer navigation bar following light/dark theme.
 */
export function FloatingGlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets: tabBarInsets,
}: TabBarProps) {
  const safeAreaInsets = useSafeAreaInsets();
  const insets = tabBarInsets ?? safeAreaInsets;
  const { user, token } = useAuth();
  const { isDark } = useTheme();

  const initialWidth = useMemo(
    () => Math.max(240, Dimensions.get('window').width - HORIZONTAL_MARGIN * 2),
    []
  );
  const [barWidth, setBarWidth] = useState(initialWidth);
  const slotCount = Math.max(1, state.routes.length);
  const slotWidth = Math.max(44, (barWidth - INNER_PADDING * 2) / slotCount);

  const slideAnim = useRef(new Animated.Value(state.index * slotWidth)).current;
  const previousWidthRef = useRef(barWidth);

  useEffect(() => {
    const targetX = state.index * slotWidth;
    if (previousWidthRef.current !== barWidth) {
      previousWidthRef.current = barWidth;
      slideAnim.setValue(targetX);
      return;
    }

    Animated.spring(slideAnim, {
      toValue: targetX,
      useNativeDriver: true,
      damping: 22,
      stiffness: 260,
      mass: 0.78,
    }).start();
  }, [barWidth, slideAnim, slotWidth, state.index]);

  const { data: badges, refetch } = useQuery<TabBadges>({
    queryKey: ['tab-badges'],
    enabled: Boolean(user && token && !user.must_change_password),
    refetchInterval: 60000,
    queryFn: async () => {
      const [notifRes, todayRes] = await Promise.allSettled([
        api.get('/notifications'),
        api.get('/teacher-ratings/today'),
      ]);

      const reminders: Array<{ read?: boolean }> =
        notifRes.status === 'fulfilled' ? (notifRes.value.data?.data ?? []) : [];
      const schedules: Array<{ can_rate?: boolean; evaluation_id?: number | null }> =
        todayRes.status === 'fulfilled' ? (todayRes.value.data?.data ?? []) : [];

      return {
        hasUnreadReminders: reminders.some((item) => !item.read),
        hasPendingSlot: schedules.some((item) => Boolean(item.can_rate) && !item.evaluation_id),
      };
    },
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && user && token && !user.must_change_password) {
        void refetch();
      }
    });
    return () => subscription.remove();
  }, [refetch, token, user]);

  const initials = useMemo(() => {
    const parts = (user?.name || 'S').trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'S';
  }, [user?.name]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.width);
    if (measured > 0 && Math.abs(measured - barWidth) > 1) {
      setBarWidth(measured);
    }
  };

  const bottomOffset = Math.max(insets.bottom, 10) + (Platform.OS === 'ios' ? 2 : 4);
  const activeIconColor = isDark ? '#FFFFFF' : '#0056b3';
  const inactiveIconColor = isDark ? '#F1F5F9' : '#1E293B';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrapper,
        {
          bottom: bottomOffset,
          shadowColor: isDark ? '#000000' : '#0f172a',
          shadowOpacity: isDark ? 0.36 : 0.14,
        },
      ]}
    >
      <View
        onLayout={handleLayout}
        style={[
          styles.glassPill,
          {
            backgroundColor: isDark ? 'rgba(13, 22, 38, 0.74)' : 'rgba(255, 255, 255, 0.72)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)',
          },
        ]}
      >
        {/* Adaptive frosted liquid-glass gradient + specular bevel rim */}
        <Svg
          pointerEvents="none"
          width={barWidth}
          height={BAR_HEIGHT}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            {isDark ? (
              <>
                <LinearGradient id="glassBody" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.20} />
                  <Stop offset="26%" stopColor="#55C8FF" stopOpacity={0.05} />
                  <Stop offset="74%" stopColor="#020612" stopOpacity={0.24} />
                  <Stop offset="100%" stopColor="#55C8FF" stopOpacity={0.08} />
                </LinearGradient>
                <LinearGradient id="glassRim" x1="0.15" y1="0" x2="0.85" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.44} />
                  <Stop offset="45%" stopColor="#55C8FF" stopOpacity={0.18} />
                  <Stop offset="82%" stopColor="#FFFFFF" stopOpacity={0.10} />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.28} />
                </LinearGradient>
              </>
            ) : (
              <>
                <LinearGradient id="glassBody" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.68} />
                  <Stop offset="32%" stopColor="#FFFFFF" stopOpacity={0.18} />
                  <Stop offset="74%" stopColor="#DCE8F6" stopOpacity={0.22} />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.44} />
                </LinearGradient>
                <LinearGradient id="glassRim" x1="0.15" y1="0" x2="0.85" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.96} />
                  <Stop offset="48%" stopColor="#94A3B8" stopOpacity={0.28} />
                  <Stop offset="82%" stopColor="#CBD5E1" stopOpacity={0.22} />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.86} />
                </LinearGradient>
              </>
            )}
          </Defs>
          <Rect
            x={0}
            y={0}
            width={barWidth}
            height={BAR_HEIGHT}
            rx={BAR_RADIUS}
            ry={BAR_RADIUS}
            fill="url(#glassBody)"
          />
          <Rect
            x={0.75}
            y={0.75}
            width={Math.max(0, barWidth - 1.5)}
            height={BAR_HEIGHT - 1.5}
            rx={BAR_RADIUS - 0.75}
            ry={BAR_RADIUS - 0.75}
            fill="none"
            stroke="url(#glassRim)"
            strokeWidth={1.4}
          />
        </Svg>

        {/* Top subtle liquid-glass specular sheen line */}
        <View
          pointerEvents="none"
          style={[
            styles.topGlare,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.90)',
            },
          ]}
        />

        {/* Sliding active frosted lens capsule */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeCapsule,
            {
              width: slotWidth,
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.19)' : 'rgba(0, 86, 179, 0.13)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.88)',
              transform: [{ translateX: slideAnim }],
            },
          ]}
        />

        {/* Tab buttons row */}
        <View style={styles.itemsRow}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const showDot =
              (route.name === 'rating' && Boolean(badges?.hasUnreadReminders || badges?.hasPendingSlot)) ||
              (route.name === 'profile' && Boolean(user?.must_change_password));

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!focused && !event.defaultPrevented) {
                if (Platform.OS !== 'web') {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.tabButton}
              >
                <View style={styles.iconContainer}>
                  <TabIcon
                    routeName={route.name}
                    focused={focused}
                    initials={initials}
                    activeColor={activeIconColor}
                    inactiveColor={inactiveIconColor}
                    isDark={isDark}
                  />
                  {showDot && (
                    <View
                      style={[
                        styles.redDot,
                        {
                          borderColor: isDark ? 'rgba(13, 22, 38, 0.92)' : 'rgba(255, 255, 255, 0.96)',
                        },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: HORIZONTAL_MARGIN,
    right: HORIZONTAL_MARGIN,
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
  },
  glassPill: {
    flex: 1,
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    overflow: 'hidden',
    padding: INNER_PADDING,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 10,
  },
  topGlare: {
    position: 'absolute',
    top: 2,
    left: 26,
    right: 26,
    height: 1,
    borderRadius: 1,
    opacity: 0.55,
  },
  activeCapsule: {
    position: 'absolute',
    top: INNER_PADDING,
    left: INNER_PADDING,
    height: INDICATOR_HEIGHT,
    borderRadius: INDICATOR_HEIGHT / 2,
    borderWidth: 1,
  },
  itemsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabButton: {
    flex: 1,
    height: INDICATOR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: Typography.fontFamily.bold,
    letterSpacing: 0.3,
  },
  redDot: {
    position: 'absolute',
    bottom: -1,
    right: -2.5,
    width: 8.5,
    height: 8.5,
    borderRadius: 4.25,
    backgroundColor: '#FF002E',
    borderWidth: 1.4,
  },
});
