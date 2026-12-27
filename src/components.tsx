import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView as NativeScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { Theme, fonts, freshnessColor } from './theme';
import { column } from './layout';

/**
 * Which way up a sheet may be shown. An iPhone stays portrait, as the app does.
 * An iPad turns freely, and a sheet that could not turn with it would lock the
 * screen while it is open.
 */
export const SCREEN_ORIENTATIONS: ('portrait' | 'portrait-upside-down' | 'landscape' | 'landscape-left' | 'landscape-right')[] =
  Platform.OS === 'ios' && Platform.isPad
    ? ['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right']
    : ['portrait'];

/** What the app calls the thing it runs on, for lines such as "stay on this iPhone". */
export const DEVICE_NAME = Platform.OS === 'ios' && Platform.isPad ? 'iPad' : 'iPhone';

/**
 * Spread onto a KeyboardAvoidingView. That view assumes it starts at the top of
 * the screen. A sheet, or a screen below the status bar, starts lower, so its
 * padding came up short by that much. The window's height less the view's own
 * height is never less than that gap.
 */
export function useKeyboardOffset() {
  const window = useWindowDimensions();
  const [viewHeight, setViewHeight] = useState(window.height);
  return {
    keyboardVerticalOffset: Math.max(0, window.height - viewHeight),
    onLayout: (e: LayoutChangeEvent) => setViewHeight(e.nativeEvent.layout.height),
  };
}

/**
 * A ScrollView for screens with text boxes. It scrolls the whole box being typed
 * in into view once the keyboard is up, and again when that box grows.
 */
export function ScrollView(props: ScrollViewProps) {
  const scroller = useRef<NativeScrollView>(null);
  const content = useRef<View>(null!);
  const height = useRef(0);
  const offset = useRef(0);

  const showFocusedBox = (animated = true) => {
    const box = TextInput.State.currentlyFocusedInput();
    if (!box || !content.current) return;
    box.measureLayout(
      content.current,
      (_x, top, _width, boxHeight) => {
        const bottom = top + boxHeight + 12;
        if (bottom > offset.current + height.current) scroller.current?.scrollTo({ y: bottom - height.current, animated });
      },
      // The box is on another screen.
      () => {},
    );
  };

  // As well as on layout: the view may still be shrinking then, which cuts the scroll short.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => showFocusedBox());
    return () => shown.remove();
  }, []);

  return (
    <NativeScrollView
      {...props}
      ref={scroller}
      innerViewRef={content}
      scrollEventThrottle={16}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.y;
      }}
      onLayout={(e) => {
        height.current = e.nativeEvent.layout.height;
        showFocusedBox();
      }}
      // At once, so quick typing never outruns it.
      onContentSizeChange={() => showFocusedBox(false)}
      onFocus={() => showFocusedBox()}
    />
  );
}

/**
 * Holds its children to the app's column (src/layout.ts): full width on an
 * iPhone, at most CONTENT_MAX_WIDTH and centered on an iPad. `fill` is for the
 * part of a screen that takes the space left over (a tab's screen, a list).
 */
export function Column({
  children,
  fill = false,
  style,
}: {
  children: React.ReactNode;
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[column, fill && styles.fill, style]}>{children}</View>;
}

export function Card({
  theme,
  children,
  style,
}: {
  theme: Theme;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, style]}>
      {children}
    </View>
  );
}

export function PillButton({
  theme,
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  maxFontSizeMultiplier,
}: {
  theme: Theme;
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  /** Caps Dynamic Type growth of the label; unset means the normal system behavior. */
  maxFontSizeMultiplier?: number;
}) {
  const bg = kind === 'primary' ? theme.accent : 'transparent';
  const fg = kind === 'primary' ? theme.onAccent : kind === 'danger' ? theme.danger : theme.accent;
  const border = kind === 'danger' ? theme.danger : theme.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: kind === 'primary' ? 0 : 1,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({
  theme,
  children,
  right,
}: {
  theme: Theme;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>{children}</Text>
      {right}
    </View>
  );
}

export function ProBadge({ theme }: { theme: Theme }) {
  return (
    <View style={[styles.proBadge, { backgroundColor: theme.accentSoft }]}>
      <Text style={[styles.proBadgeText, { color: theme.accent }]}>PRO</Text>
    </View>
  );
}

export function Chip({
  theme,
  label,
  active,
  onPress,
  color,
  locked,
}: {
  theme: Theme;
  label: string;
  active: boolean;
  onPress: () => void;
  color?: string;
  locked?: boolean;
}) {
  const tint = color ?? theme.accent;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? tint : theme.card,
          borderColor: active ? tint : theme.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[
          styles.chipText,
          { color: active ? (color ? '#FFFFFF' : theme.onAccent) : theme.text },
        ]}
      >
        {label}
      </Text>
      {locked ? <Text style={[styles.chipLock, { color: theme.textFaint }]}>PRO</Text> : null}
    </Pressable>
  );
}

/** The round checkbox on every chore row. */
export function CheckCircle({
  theme,
  done,
  color,
  onPress,
  size = 28,
}: {
  theme: Theme;
  done: boolean;
  color?: string;
  onPress: () => void;
  size?: number;
}) {
  const c = color ?? theme.accent;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: done ? c : theme.textFaint,
          backgroundColor: done ? c : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.9 : 1 }],
        },
      ]}
    >
      {done ? <Text style={{ color: '#FFFFFF', fontSize: size * 0.55, fontWeight: fonts.weight.bold }}>✓</Text> : null}
    </Pressable>
  );
}

/** Thin bar that drains from green to red as a chore comes due. */
export function FreshnessBar({ theme, value, height = 4 }: { theme: Theme; value: number; height?: number }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={[styles.barTrack, { height, backgroundColor: theme.cardAlt }]}>
      <View
        style={{
          width: `${Math.max(v, 0.04) * 100}%`,
          height,
          borderRadius: height,
          backgroundColor: freshnessColor(theme, v),
        }}
      />
    </View>
  );
}

export function ProgressBar({
  theme,
  value,
  height = 10,
  color,
}: {
  theme: Theme;
  value: number;
  height?: number;
  color?: string;
}) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={[styles.barTrack, { height, backgroundColor: theme.cardAlt }]}>
      <View style={{ width: `${v * 100}%`, height, borderRadius: height, backgroundColor: color ?? theme.accent }} />
    </View>
  );
}

export function MemberDot({ name, color, size = 22 }: { name: string; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: size * 0.5, fontWeight: fonts.weight.bold }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

export function EmptyState({
  theme,
  emoji,
  title,
  body,
  children,
}: {
  theme: Theme;
  emoji: string;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyEmoji}>{emoji}</Text>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>{body}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  pill: {
    borderRadius: 24,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  pillLabel: {
    fontSize: 16,
    fontWeight: fonts.weight.semibold,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: fonts.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  proBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: fonts.weight.bold,
    letterSpacing: 0.5,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 13,
  },
  chipText: { fontSize: 14, fontWeight: fonts.weight.medium },
  chipLock: { fontSize: 9, fontWeight: fonts.weight.bold, letterSpacing: 0.5 },
  barTrack: { borderRadius: 10, overflow: 'hidden', width: '100%' },
  empty: { alignItems: 'center', paddingHorizontal: 28, paddingVertical: 40 },
  emptyEmoji: { fontSize: 44, marginBottom: 10 },
  emptyTitle: { fontSize: 19, fontWeight: fonts.weight.bold, textAlign: 'center' },
  emptyBody: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6, marginBottom: 16 },
});
