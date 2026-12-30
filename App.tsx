import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, fonts } from './src/theme';
import { Column, DEVICE_NAME } from './src/components';
import { AppProvider, ONBOARDED_KEY, useApp } from './src/state';
import TodayScreen from './src/screens/Today';
import RoomsScreen from './src/screens/Rooms';
import ChartScreen from './src/screens/Chart';
import SettingsScreen, { PRIVACY_URL } from './src/screens/Settings';
import TaskEditor, { EditorTarget } from './src/screens/TaskEditor';
import PaywallModal from './src/screens/Paywall';
import Setup from './src/screens/Setup';
import Onboarding from './src/screens/Onboarding';
import { maybeRequestReview, noteInstallDay } from './src/reviews';
import { countCompletions } from './src/db';

type Tab = 'today' | 'rooms' | 'chart' | 'settings';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '✅' },
  { key: 'rooms', label: 'Areas', icon: '🏠' },
  { key: 'chart', label: 'Chart', icon: '📊' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

function Shell() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, isPro, showPaywall, paywallVisible, promoGrant, promoJustGranted, clearPromoJustGranted } = useApp();
  const [tab, setTab] = useState<Tab>('today');
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  // Bumped by "Pick chores" on an empty Today tab: opens "Add an area".
  const [addAreaSignal, setAddAreaSignal] = useState(0);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  // Onboarding order: paywall first, then area and chore setup, then the attribution question.
  const [paywallShown, setPaywallShown] = useState(false);
  const [setupDone, setSetupDone] = useState(false);
  const paywallOpened = useRef(false);
  const launchReviewChecked = useRef(false);
  const paywallVisibleRef = useRef(paywallVisible);
  paywallVisibleRef.current = paywallVisible;

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY)
      .then((v) => setOnboarded(v === '1'))
      .catch(() => setOnboarded(true)); // fail open: never trap the user
  }, []);

  // Paywall in onboarding, before anything else (Young, Gate 3).
  useEffect(() => {
    if (!ready || onboarded !== false || paywallOpened.current) return;
    paywallOpened.current = true;
    if (isPro) {
      setPaywallShown(true);
      return;
    }
    showPaywall();
  }, [ready, onboarded, isPro, showPaywall]);

  // Once per cold launch: record the install day, then the laterDay rating moment.
  // Waits a few seconds so the ask never lands on top of launch, and skips if the paywall is up.
  useEffect(() => {
    if (!ready || onboarded === null || launchReviewChecked.current) return;
    launchReviewChecked.current = true;
    const onboardedAtLaunch = onboarded;
    let timer: ReturnType<typeof setTimeout> | undefined;
    noteInstallDay().then(() => {
      if (!onboardedAtLaunch) return;
      timer = setTimeout(() => {
        if (paywallVisibleRef.current) return;
        maybeRequestReview(['laterDay'], async () => ({ totalCompleted: await countCompletions() }));
      }, 4000);
    });
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [ready, onboarded]);

  // When the first paywall closes (purchase or ✕), move on to room setup.
  useEffect(() => {
    if (paywallOpened.current && !paywallVisible) setPaywallShown(true);
  }, [paywallVisible]);

  // A launch offer just unlocked Pro: say so once.
  useEffect(() => {
    if (!promoJustGranted || !promoGrant) return;
    clearPromoJustGranted();
    Alert.alert(
      `${promoGrant.label}: Chores Pro is free`,
      `Every room, the whole household, taking turns and the printable chart are unlocked on this ${DEVICE_NAME}, and they stay unlocked.`
    );
  }, [promoJustGranted, promoGrant, clearPromoJustGranted]);

  const finishOnboarding = () => {
    setOnboarded(true);
    setTab('today');
    AsyncStorage.setItem(ONBOARDED_KEY, '1').catch(() => {});
  };

  if (!ready || onboarded === null) {
    return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  }

  if (!onboarded) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
        <Column fill>
          {paywallShown ? (
            setupDone ? (
              <Onboarding onDone={finishOnboarding} />
            ) : (
              <Setup onDone={() => setSetupDone(true)} />
            )
          ) : null}
        </Column>
        <PaywallModal privacyUrl={PRIVACY_URL} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
      <Column fill>
        {tab === 'today' && (
          <TodayScreen
            onEdit={setEditor}
            onPickChores={() => {
              setAddAreaSignal((n) => n + 1);
              setTab('rooms');
            }}
          />
        )}
        {tab === 'rooms' && <RoomsScreen addSignal={addAreaSignal} onAddHandled={() => setAddAreaSignal(0)} />}
        {tab === 'chart' && <ChartScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </Column>
      <View
        style={[
          styles.tabBar,
          { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        <Column style={styles.tabRow}>
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabIcon, { opacity: active ? 1 : 0.45 }]}>{t.icon}</Text>
                <Text style={[styles.tabLabel, { color: active ? theme.accent : theme.textFaint }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </Column>
      </View>
      <TaskEditor target={editor} onClose={() => setEditor(null)} />
      <PaywallModal privacyUrl={PRIVACY_URL} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="auto" />
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  // The bar runs edge to edge; its four tabs sit in the column.
  tabBar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  tabRow: { flexDirection: 'row' },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 11, fontWeight: fonts.weight.medium },
});
