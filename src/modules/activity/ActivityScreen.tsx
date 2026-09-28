import { Platform, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useActivity } from './useActivity';
import { api, errorMessage } from '../pets/api';
import { Badge, Body, Button, Card, CardHeader, Empty, ErrorState, Heading, Loading, Notice, Page, SectionHeader } from '../../components/ui';
import { space } from '../../lib/theme';
import NativeActivityScreen from './NativeActivityScreen';

export default function ActivityScreen() {
  if (Platform.OS !== 'web') return <NativeActivityScreen />;
  return <WebActivityScreen />;
}

function WebActivityScreen() {
  const activity = useActivity();
  const cache = useQueryClient();
  const [error, setError] = useState('');
  const { user, applications, rescues, notifications, myApplications, myReports, myNotifications } = activity;
  if (!user) return <Page narrow><Empty title="Your journey, in one place" body="Sign in to see your applications, private reports, and updates from the shelter.">
    <Button href={{ pathname: '/auth', params: { next: '/activity' } }}>Sign in to see activity</Button>
  </Empty></Page>;
  const failure = applications.error || rescues.error || notifications.error;
  return <Page>
    <View style={{ gap: space.sm }}><Heading>Activity</Heading><Body>Follow your adoption journey and private shelter updates.</Body></View>
    {!!error && <Notice tone="error">{error}</Notice>}
    {failure ? <ErrorState error={failure} retry={() => { void applications.refetch(); void rescues.refetch(); void notifications.refetch(); }} /> :
    (applications.isLoading || rescues.isLoading || notifications.isLoading) ? <Loading /> : <>
      <View style={{ gap: space.lg }}>
        <SectionHeader title="My applications" count={myApplications.length} />
        {myApplications.length ? myApplications.map(item => <Card key={item.id}>
          <CardHeader title={item.pet_name || 'Adoption application'} meta={new Date(item.created_at).toLocaleDateString()} badges={<Badge value={item.status} />} />
          <Body style={{ fontSize: 14 }}>The shelter reviews applications personally. Open your workspace for the latest status and next step.</Body>
          <Button href={{ pathname: '/dashboard', params: { view: 'applications' } }} variant="ghost" small>View application details</Button>
        </Card>) : <Empty title="No applications yet" body="Meet our available pets and start a conversation when you find a good fit."><Button href="/pets">Find a pet</Button></Empty>}
        {!!myApplications.length && <Button href={{ pathname: '/dashboard', params: { view: 'applications' } }} variant="secondary">Open applications</Button>}
      </View>
      <View style={{ gap: space.lg }}>
        <SectionHeader title="My reports" count={myReports.length} />
        {myReports.length ? myReports.map(item => <Card key={item.id}>
          <CardHeader title="Private animal report" meta={new Date(item.created_at).toLocaleDateString()} badges={<Badge value={item.status} />} />
          <Body style={{ fontSize: 14 }}>Received by the shelter. This is not an emergency dispatch service.</Body>
          <Button href={{ pathname: '/dashboard', params: { view: 'reports' } }} variant="ghost" small>View report details</Button>
        </Card>) : <Empty title="No reports yet" body="If you find an animal that needs help, you can send a private report to our shelter team."><Button href="/report" variant="secondary">Report an animal</Button></Empty>}
        {!!myReports.length && <Button href={{ pathname: '/dashboard', params: { view: 'reports' } }} variant="secondary">Open reports</Button>}
      </View>
      <View style={{ gap: space.lg }}>
        <SectionHeader title="Notifications" count={myNotifications.filter(n => !n.read_at).length} countLabel="unread" />
        {myNotifications.length ? myNotifications.map(item => <Card key={item.id} tone={item.read_at ? undefined : 'info'}>
          <CardHeader title={item.title} meta={new Date(item.created_at).toLocaleString()} badges={item.read_at ? undefined : <Badge value="new" />} />
          <Body style={{ fontSize: 14 }}>{item.body}</Body>
          {!item.read_at && <Button variant="ghost" small icon="checkmark-outline" onPress={() => void api.command('mark_notification_read', { p_id: item.id })
            .then(() => cache.invalidateQueries({ queryKey: ['notifications'] })).catch(e => setError(errorMessage(e)))}>Mark as read</Button>}
        </Card>) : <Empty title="No updates yet" body="Application decisions, report updates, and access changes will appear here." />}
      </View>
      {user.roles.some(role => role !== 'adopter') && <Card><CardHeader title="Your approved workspace" />
        <Body>Open the tools available to your shelter-approved role.</Body><Button href="/dashboard">Open workspace</Button></Card>}
    </>}
  </Page>;
}
