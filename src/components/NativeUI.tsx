import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View,
  type StyleProp, type ViewStyle } from 'react-native';
import { Link, type Href } from 'expo-router';
import type { Pet } from '../modules/pets/types';
import { colors, space } from '../lib/theme';
import { Icon } from './ui';
import { DisplayText, NativeText as Text } from './NativeTypography';
import { useAuth } from '../modules/auth/provider';
import { PawLinkMark } from './PawLinkMark';

export const nativeColors = {
  canvas: '#FFFFFF',
  blue: '#2E5FB6',
  red: '#B83232',
  yellow: '#FFD447',
  softBlue: '#EAF1FF',
  softYellow: '#FFF2BC',
  secondary: '#48505D',
  separator: '#E5E8EC',
};

export function NativePage({ children, contentContainerStyle }: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView style={{ flex: 1, backgroundColor: nativeColors.canvas }}
      contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : 'automatic'} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ paddingHorizontal: 22, paddingTop: 16, paddingBottom: 116, gap: 28 }, contentContainerStyle]}>
      {children}
    </ScrollView>
  </KeyboardAvoidingView>;
}

export function NativeTitle({ title, subtitle, eyebrow }: { title: string; subtitle?: string; eyebrow?: string }) {
  return <View style={{ gap: 7 }}>
    {!!eyebrow && <Text style={{ color: nativeColors.blue, fontSize: 11, fontWeight: '700', letterSpacing: 1.7 }}>{eyebrow.toUpperCase()}</Text>}
    <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 34, lineHeight: 39, letterSpacing: -0.8 }}>{title}</DisplayText>
    {!!subtitle && <Text style={{ color: nativeColors.secondary, fontSize: 15, lineHeight: 22 }}>{subtitle}</Text>}
  </View>;
}

export function NativeSectionTitle({ title, href, action = 'See all' }: { title: string; href?: Href; action?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
    <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 21, lineHeight: 26, letterSpacing: -0.4, flex: 1 }}>{title}</DisplayText>
    {href && <Link href={href} style={{ color: colors.primaryHover, fontSize: 14, fontWeight: '700' }}>{action}</Link>}
  </View>;
}

export function NativeTopBar() {
  const { user } = useAuth();
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  // On iOS the system navigation bar owns these actions and its glass material.
  if (Platform.OS === 'ios') return null;
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <Link href="/" asChild><Pressable accessibilityRole="link" accessibilityLabel="PawLink home"
      style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
      <PawLinkMark size={45} />
    </Pressable></Link>
    <Link href="/profile" asChild><Pressable accessibilityRole="link" accessibilityLabel="Account"
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: nativeColors.blue,
        alignItems: 'center', justifyContent: 'center' }}>
      {initials ? <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{initials}</Text> :
        <Icon name="person-outline" size={21} color="#FFFFFF" />}
    </Pressable></Link>
  </View>;
}

export function PetPhotoPlaceholder({ large = false }: { large?: boolean }) {
  return <View accessibilityLabel="Pet photo coming soon" style={{ flex: 1, width: '100%', height: '100%',
    backgroundColor: nativeColors.softBlue, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    <View style={{ position: 'absolute', width: large ? 116 : 67, height: large ? 116 : 67,
      borderRadius: large ? 58 : 34, backgroundColor: nativeColors.yellow, right: large ? -24 : -15, top: large ? -32 : -12 }} />
    <Icon name="paw-outline" size={large ? 58 : 32} color={nativeColors.blue} />
    {large && <Text style={{ marginTop: 12, fontSize: 12, fontWeight: '700', letterSpacing: 0.8,
      color: nativeColors.blue }}>PHOTO COMING SOON</Text>}
  </View>;
}

export function NativePetRow({ pet }: { pet: Pet }) {
  const photo = pet.media[0];
  return <Link href={{ pathname: '/pets/[id]', params: { id: pet.id } }} asChild>
    <Pressable accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`}
      style={{ minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: 14,
        borderBottomWidth: 1, borderBottomColor: nativeColors.separator, paddingVertical: 12 }}>
      <View style={{ width: 82, height: 82, borderRadius: 12, overflow: 'hidden' }}>
        {photo?.url ? <Image source={{ uri: photo.url }} accessibilityLabel={photo.alt_text}
          style={{ width: '100%', height: '100%' }} /> : <PetPhotoPlaceholder />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>{pet.name}</Text>
        <Text numberOfLines={1} style={{ color: nativeColors.secondary, fontSize: 13 }}>{pet.breed} · {pet.age_label}</Text>
        <Text style={{ color: pet.availability === 'in_care' ? colors.primaryHover : nativeColors.secondary,
          fontSize: 12, fontWeight: '700' }}>{pet.availability === 'in_care' ? 'Ready to meet' : 'Currently on hold'}</Text>
      </View>
      <Icon name="chevron-forward" size={18} color={nativeColors.secondary} />
    </Pressable>
  </Link>;
}

export function NativePetCard({ pet, wide = false }: { pet: Pet; wide?: boolean }) {
  const photo = pet.media[0];
  return <Link href={{ pathname: '/pets/[id]', params: { id: pet.id } }} asChild>
    <Pressable accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`}
      style={{ width: wide ? '100%' : '48%', minWidth: 0, gap: 9 }}>
      <View style={{ width: '100%', height: wide ? 210 : 148, borderRadius: 15, overflow: 'hidden' }}>
        {photo?.url ? <Image source={{ uri: photo.url }} accessibilityLabel={photo.alt_text}
          style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <PetPhotoPlaceholder large={wide} />}
      </View>
      <View style={{ gap: 3, paddingHorizontal: 2 }}>
        <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>{pet.name}</Text>
        <Text numberOfLines={1} style={{ color: nativeColors.secondary, fontSize: 12 }}>{pet.breed} · {pet.age_label}</Text>
        <Text style={{ color: nativeColors.blue, fontSize: 11, fontWeight: '700' }}>
          {pet.availability === 'in_care' ? 'Ready to meet' : 'Currently on hold'}
        </Text>
      </View>
    </Pressable>
  </Link>;
}

export function NativeEmpty({ icon = 'paw-outline', title, body, children }: {
  icon?: React.ComponentProps<typeof Icon>['name']; title: string; body: string; children?: ReactNode;
}) {
  return <View style={{ alignItems: 'center', paddingVertical: 44, paddingHorizontal: 18, gap: 12 }}>
    <View style={{ width: 66, height: 66, borderRadius: 22, backgroundColor: nativeColors.softBlue,
      alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} color={colors.primaryHover} /></View>
    <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
    <Text style={{ color: nativeColors.secondary, fontSize: 14, lineHeight: 21, textAlign: 'center' }}>{body}</Text>
    {children}
  </View>;
}
