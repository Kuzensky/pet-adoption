import { ActivityIndicator, Pressable, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useActivity } from './useActivity';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativeSectionTitle, NativeTitle, NativeTopBar, nativeColors } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { Icon } from '../../components/ui';
import { colors } from '../../lib/theme';
import { useToast } from '../../components/ToastProvider';

function ActivityRow({ icon, title, detail, status, href }: {
  icon: React.ComponentProps<typeof Icon>['name']; title: string; detail: string; status?: string; href: Href;
}) {
  return <Link href={href} asChild><Pressable accessibilityRole="link"
    style={{ minHeight: 72, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: nativeColors.separator,
      flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: nativeColors.softBlue,
      alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={colors.primaryHover} /></View>
    <View style={{ flex: 1, gap: 3 }}>
      <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 15, fontWeight: '800' }}>{title}</Text>
      <Text numberOfLines={1} style={{ color: nativeColors.secondary, fontSize: 12 }}>{detail}</Text>
    </View>
    {!!status && <Text style={{ color: colors.primaryHover, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' }}>{status.replaceAll('_', ' ')}</Text>}
    <Icon name="chevron-forward" size={16} color={nativeColors.secondary} />
  </Pressable></Link>;
}

export default function NativeActivityScreen() {
  const activity = useActivity();
  const cache = useQueryClient();
  const [error, setError] = useState('');
  const { showToast } = useToast();
  const { user, applications, rescues, notifications, myApplications, myReports, myNotifications } = activity;
  const loading = applications.isLoading || rescues.isLoading || notifications.isLoading;
  const failure = applications.error || rescues.error || notifications.error;
  const unread = myNotifications.filter(item => !item.read_at);

  return <NativePage>
    <NativeTopBar />
    <NativeTitle eyebrow="YOUR PAWLINK" title="Activity" subtitle="Follow your adoption journey and shelter updates." />
    {!user ? <NativeEmpty icon="heart-outline" title="Your journey starts here"
      body="Sign in to see your applications, private reports, and messages from the shelter.">
      <Link href={{ pathname: '/auth', params: { next: '/activity' } }} asChild><Pressable accessibilityRole="link"
        style={{ marginTop: 8, minHeight: 48, borderRadius: 15, backgroundColor: colors.primary,
          paddingHorizontal: 22, justifyContent: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Sign in</Text>
      </Pressable></Link>
    </NativeEmpty> : failure ? <NativeEmpty icon="cloud-offline-outline" title="Activity is unavailable"
      body={errorMessage(failure)}>
      <Pressable accessibilityRole="button" onPress={() => {
        void applications.refetch(); void rescues.refetch(); void notifications.refetch();
      }}><Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Try again</Text></Pressable>
    </NativeEmpty> : loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 44 }} /> : <>
      <View style={{ flexDirection: 'row', borderRadius: 20, backgroundColor: '#FFFFFF',
        paddingVertical: 18, borderWidth: 1, borderColor: nativeColors.separator }}>
        {[
          { value: myApplications.length, label: 'Applications' },
          { value: myReports.length, label: 'Reports' },
          { value: unread.length, label: 'Unread' },
        ].map((item, index) => <View key={item.label} style={{ flex: 1, alignItems: 'center', gap: 3,
          borderLeftWidth: index ? 1 : 0, borderLeftColor: nativeColors.separator }}>
          <Text style={{ color: colors.ink, fontSize: 23, fontWeight: '900' }}>{item.value}</Text>
          <Text style={{ color: nativeColors.secondary, fontSize: 11, fontWeight: '600' }}>{item.label}</Text>
        </View>)}
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>}
      <View style={{ gap: 5 }}>
        <NativeSectionTitle title="Applications" />
        {myApplications.length ? myApplications.map(item => <ActivityRow key={item.id} icon="document-text-outline"
          title={item.pet_name || 'Adoption application'} detail={new Date(item.created_at).toLocaleDateString()}
          status={item.status} href={{ pathname: '/dashboard', params: { view: 'applications' } }} />) :
          <NativeEmpty icon="paw-outline" title="No applications yet"
            body="When you find a pet that feels right, you can start a conversation with our team.">
            <Link href="/pets" style={{ color: colors.primaryHover, fontWeight: '800' }}>Find a pet</Link>
          </NativeEmpty>}
      </View>
      <View style={{ gap: 5 }}>
        <NativeSectionTitle title="Private reports" />
        {myReports.length ? myReports.map(item => <ActivityRow key={item.id} icon="alert-circle-outline"
          title="Animal report" detail={new Date(item.created_at).toLocaleDateString()}
          status={item.status} href={{ pathname: '/dashboard', params: { view: 'reports' } }} />) :
          <NativeEmpty icon="alert-circle-outline" title="No reports yet" body="Reports you send to the shelter will appear here.">
            <Link href="/report" style={{ color: colors.primaryHover, fontWeight: '800' }}>Report an animal</Link>
          </NativeEmpty>}
      </View>
      <View style={{ gap: 5 }}>
        <NativeSectionTitle title="Updates" />
        {myNotifications.length ? myNotifications.map(item => <View key={item.id}
          style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: nativeColors.separator, gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {!item.read_at && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }} />}
            <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 15, flex: 1 }}>{item.title}</Text>
          </View>
          <Text style={{ color: nativeColors.secondary, fontSize: 13, lineHeight: 19 }}>{item.body}</Text>
          {!item.read_at && <Pressable accessibilityRole="button" onPress={() => void api.command('mark_notification_read', { p_id: item.id })
            .then(() => cache.invalidateQueries({ queryKey: ['notifications'] }))
            .then(() => showToast({ title: 'Marked as read', tone: 'success' }))
            .catch(e => { setError(errorMessage(e)); showToast({ title: 'Could not update', message: errorMessage(e), tone: 'error' }); })}
            style={{ alignSelf: 'flex-start', minHeight: 38, justifyContent: 'center' }}>
            <Text style={{ color: colors.primaryHover, fontWeight: '800', fontSize: 12 }}>Mark as read</Text>
          </Pressable>}
        </View>) : <NativeEmpty icon="notifications-outline" title="All caught up" body="New shelter updates will appear here." />}
      </View>
      {user.roles.some(role => role !== 'adopter') && <Link href="/dashboard" asChild><Pressable accessibilityRole="link"
        style={{ borderRadius: 18, backgroundColor: nativeColors.softBlue, padding: 17,
          flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="grid-outline" size={22} color={colors.primaryHover} />
        <Text style={{ color: colors.ink, fontWeight: '800', flex: 1 }}>Open your shelter workspace</Text>
        <Icon name="chevron-forward" size={17} color={nativeColors.secondary} />
      </Pressable></Link>}
    </>}
  </NativePage>;
}
