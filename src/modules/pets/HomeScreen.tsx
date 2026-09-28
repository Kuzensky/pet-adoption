import { Platform, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import {
  Page,
  Body,
  Button,
  Card,
  Eyebrow,
  Heading,
  Icon,
  Loading,
  ErrorState,
  Empty,
  SectionHeader,
  styles,
} from '../../components/ui';
import { PetCard } from '../../components/PetCard';
import { Hero } from '../../components/Hero';
import { useActivity } from '../activity/useActivity';
import { colors, radius, serif, space, useLayout } from '../../lib/theme';
import NativeHomeScreen from './NativeHomeScreen';

const promises = [
  {
    icon: 'shield-checkmark-outline',
    title: 'A caring shelter team',
    body: 'Real people, thoughtful support',
  },
  {
    icon: 'chatbubbles-outline',
    title: 'A match made together',
    body: 'Human-reviewed, never scored',
  },
  {
    icon: 'heart-outline',
    title: 'Care beyond adoption',
    body: 'Guidance for your new beginning',
  },
] as const;

const steps = [
  {
    n: '01',
    title: 'Find a connection',
    body: 'Browse their stories and discover a pet whose needs fit your everyday life.',
  },
  {
    n: '02',
    title: 'Let’s get to know you',
    body: 'Share a little about your home. Our team will talk through the right fit with you.',
  },
  {
    n: '03',
    title: 'Begin your life together',
    body: 'Meet your companion, prepare for their arrival, and complete the handover with our team.',
  },
] as const;

export default function HomeScreen() {
  if (Platform.OS !== 'web') return <NativeHomeScreen />;
  return <WebHomeScreen />;
}

function WebHomeScreen() {
  const { width } = useLayout();
  const wide = width >= 800;
  const pets = useQuery({ queryKey: ['pets', 'featured'], queryFn: () => api.pets() });
  const activity = useActivity();
  const activeApplications = activity.myApplications.filter(item => !['placement_completed', 'rejected', 'withdrawn', 'placement_failed'].includes(item.status));
  const unread = activity.myNotifications.filter(item => !item.read_at);
  return (
    <Page>
      <Hero />

      {activity.user && <Card style={{ gap: space.lg }}>
        <SectionHeader title={`Good to see you, ${activity.user.name}.`} subtitle="Your shelter journey at a glance" />
        {activity.applications.isLoading || activity.rescues.isLoading || activity.notifications.isLoading ? <Loading /> :
          activity.applications.error || activity.rescues.error || activity.notifications.error ?
            <Body>Activity is temporarily unavailable. Open Activity to try again.</Body> :
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.lg }}>
              {[
                { label: 'Active applications', count: activeApplications.length, icon: 'document-text-outline' as const },
                { label: 'Private reports', count: activity.myReports.length, icon: 'flag-outline' as const },
                { label: 'Unread updates', count: unread.length, icon: 'notifications-outline' as const },
              ].map(item => <View key={item.label} style={{ flex: 1, gap: space.xs, padding: space.lg,
                borderWidth: 1, borderColor: colors.line, borderRadius: radius.md }}>
                <Icon name={item.icon} color={colors.primary} />
                <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '700' }}>{item.count}</Text>
                <Body style={{ fontSize: 13 }}>{item.label}</Body>
              </View>)}
            </View>}
        <Button href="/activity" variant="secondary" icon="arrow-forward">Open Activity</Button>
      </Card>}

      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          gap: space.md,
        }}
      >
        {promises.map((item) => (
          <View
            key={item.title}
            style={{
              flex: wide ? 1 : undefined,
              flexDirection: 'row',
              gap: space.md,
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.lg,
              padding: space.lg,
            }}
          >
            <Icon name={item.icon} size={22} color={colors.primary} />
            <View style={{ gap: 2, flexShrink: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>
                {item.title}
              </Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>{item.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: space.xl, marginTop: space.md }}>
        <SectionHeader
          title="Little faces. Big possibilities."
          subtitle="Meet a few friends who are ready to meet you."
          actions={
            <Button href="/pets" variant="ghost" icon="arrow-forward">
              Meet all pets
            </Button>
          }
        />
        {pets.isLoading ? (
          <Loading />
        ) : pets.error ? (
          <ErrorState error={pets.error} retry={() => pets.refetch()} />
        ) : pets.data?.length ? (
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xl }}>
            {pets.data.slice(0, 3).map((p) => (
              <View key={p.id} style={{ flex: 1 }}>
                <PetCard pet={p} />
              </View>
            ))}
          </View>
        ) : (
          <Empty
            title="New beginnings are on the way"
            body="Our team is preparing pet profiles. Approved listings will appear here as soon as they are ready."
          />
        )}
      </View>

      <View style={{ gap: space.xl, marginTop: space.md }}>
        <SectionHeader
          title="From hello to home."
          subtitle="A thoughtful little process — you don’t have to figure it out alone."
        />
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.lg }}>
          {steps.map((step) => (
            <Card key={step.n} style={{ flex: 1, gap: space.sm }}>
              <Text style={{ fontFamily: serif, fontSize: 28, color: colors.primary }}>
                {step.n}
              </Text>
              <Heading level={3}>{step.title}</Heading>
              <Body style={{ fontSize: 14 }}>{step.body}</Body>
            </Card>
          ))}
        </View>
      </View>

      <View
        style={{
          backgroundColor: colors.primarySoft,
          borderWidth: 1,
          borderColor: colors.primaryBorder,
          borderRadius: radius.xl,
          padding: wide ? space.xxxl : space.xl,
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'flex-start',
          justifyContent: 'space-between',
          gap: space.xl,
          marginTop: space.md,
        }}
      >
        <View style={{ gap: space.sm, flex: 1 }}>
          <Eyebrow>THERE’S MORE THAN ONE WAY TO HELP</Eyebrow>
          <Heading level={2}>Be someone’s kind human.</Heading>
          <Body style={{ fontSize: 14 }}>
            You don’t need to adopt to make a difference. Lend a little time, care, and compassion.
          </Body>
        </View>
        <Button href="/volunteer" icon="arrow-forward">
          Explore volunteering
        </Button>
      </View>
    </Page>
  );
}
