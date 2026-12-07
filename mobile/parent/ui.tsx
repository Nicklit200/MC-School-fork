import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { Tone } from './format';

// Matches the website's dark parent dashboard.
export const colors = {
  bg: '#151719', card: '#1e2125', raised: '#272b30', border: '#2f343a',
  text: '#f0f3f2', muted: '#9aa3ab', orange: '#ff6a13', orangeSoft: '#3a2619',
};

export const tones: Record<Tone, { fg: string; bg: string }> = {
  good: { fg: '#93d6bd', bg: '#253e34' },
  warn: { fg: '#f2d878', bg: '#403921' },
  bad: { fg: '#f5a5a5', bg: '#432b30' },
  info: { fg: '#9fc4ff', bg: '#253348' },
  neutral: { fg: colors.muted, bg: colors.raised },
};

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[ui.card, style]}>{children}</View>;
}

export function Pill({ label, tone }: { label: string; tone: Tone }) {
  return <View style={[ui.pill, { backgroundColor: tones[tone].bg }]}>
    <Text style={[ui.pillText, { color: tones[tone].fg }]} numberOfLines={1}>{label}</Text>
  </View>;
}

export function Bar({ value, color = colors.orange }: { value: number | null; color?: string }) {
  const width = Math.max(0, Math.min(100, value ?? 0));
  return <View style={ui.barTrack} accessibilityRole="progressbar"
    accessibilityValue={{ min: 0, max: 100, now: value == null ? undefined : Math.round(width) }}>
    <View style={[ui.barFill, { width: `${width}%`, backgroundColor: color }]} />
  </View>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={ui.sectionTitle}>{children}</Text>;
}

export function Chips<T extends string>({ items, value, onChange }: {
  items: { id: T; label: string }[]; value: T; onChange: (id: T) => void;
}) {
  if (items.length < 2) return null;
  return <View style={ui.chips}>
    {items.map(item => {
      const active = item.id === value;
      return <Pressable key={item.id} onPress={() => onChange(item.id)} accessibilityRole="button"
        accessibilityState={{ selected: active }} style={[ui.chip, active && ui.chipActive]}>
        <Text style={[ui.chipText, active && ui.chipTextActive]}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export type TabId = 'home' | 'skills' | 'homework' | 'chat' | 'more';

// Simple vector-free icons drawn with views, so no native icon font is needed.
export function TabIcon({ id, active }: { id: TabId; active: boolean }) {
  const c = active ? colors.orange : colors.muted;
  switch (id) {
    case 'home':
      return <View style={ui.icon}>
        <View style={{ width: 0, height: 0, borderLeftWidth: 11, borderRightWidth: 11, borderBottomWidth: 8,
          borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: c }} />
        <View style={{ width: 16, height: 10, borderWidth: 2, borderTopWidth: 0, borderColor: c,
          borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }} />
      </View>;
    case 'skills':
      return <View style={[ui.icon, { flexDirection: 'row', alignItems: 'flex-end', gap: 3 }]}>
        {[8, 14, 20].map(h => <View key={h} style={{ width: 5, height: h, borderRadius: 2, backgroundColor: c }} />)}
      </View>;
    case 'homework':
      return <View style={ui.icon}>
        <View style={{ width: 17, height: 21, borderWidth: 2, borderColor: c, borderRadius: 4,
          paddingTop: 4, paddingHorizontal: 3, gap: 3 }}>
          {[1, 2, 3].map(i => <View key={i} style={{ height: 2, borderRadius: 1, backgroundColor: c }} />)}
        </View>
      </View>;
    case 'chat':
      return <View style={ui.icon}>
        <View style={{ width: 21, height: 16, borderWidth: 2, borderColor: c, borderRadius: 7 }} />
        <View style={{ width: 6, height: 6, marginTop: -4, marginLeft: -8, backgroundColor: c,
          transform: [{ rotate: '45deg' }] }} />
      </View>;
    default:
      return <View style={[ui.icon, { flexDirection: 'row', gap: 4 }]}>
        {[1, 2, 3].map(i => <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c }} />)}
      </View>;
  }
}

export function TabBar({ tabs, value, onChange, bottomInset }: {
  tabs: { id: TabId; label: string; badge?: number }[]; value: TabId;
  onChange: (id: TabId) => void; bottomInset: number;
}) {
  return <View style={[ui.tabBar, { paddingBottom: Math.max(bottomInset, 8) }]} accessibilityRole="tablist">
    {tabs.map(tab => {
      const active = tab.id === value;
      return <Pressable key={tab.id} style={ui.tab} onPress={() => onChange(tab.id)}
        accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={tab.label}>
        <View>
          <TabIcon id={tab.id} active={active} />
          {!!tab.badge && <View style={ui.badge}><Text style={ui.badgeText}>{tab.badge > 9 ? '9+' : tab.badge}</Text></View>}
        </View>
        <Text style={[ui.tabText, active && { color: colors.orange }]} numberOfLines={1}>{tab.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export const ui = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: colors.border },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, maxWidth: 220 },
  pillText: { fontSize: 13, fontWeight: '600' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.raised, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  sectionTitle: { color: colors.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase',
    letterSpacing: 0.6, marginTop: 8, marginBottom: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.raised },
  chipActive: { backgroundColor: colors.orangeSoft },
  chipText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  chipTextActive: { color: colors.orange },
  icon: { width: 26, height: 24, alignItems: 'center', justifyContent: 'center' },
  tabBar: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
  tabText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  badge: { position: 'absolute', top: -4, right: -8, minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
