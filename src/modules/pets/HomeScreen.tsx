import { Image, Text, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import {
  Page,
  Body,
  Button,
  Eyebrow,
  Heading,
  Icon,
  Loading,
  ErrorState,
  Empty,
  styles,
} from '../../components/ui';
import { PetCard } from '../../components/PetCard';
import { colors, serif } from '../../lib/theme';
export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 800;
  const pets = useQuery({ queryKey: ['pets', 'featured'], queryFn: () => api.pets() });
  return (
    <Page>
      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          gap: wide ? 58 : 32,
          alignItems: 'center',
          paddingBottom: 30,
        }}
      >
        <View style={{ flex: 1, gap: 24, width: '100%' }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="sparkles-outline" size={16} color={colors.green} />
            <Eyebrow>SMALL SHELTER. BIG HEARTS.</Eyebrow>
          </View>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: serif,
              fontSize: wide ? 66 : 46,
              lineHeight: wide ? 74 : 53,
              letterSpacing: -2,
              color: colors.ink,
            }}
          >
            A little love.{'\n'}A whole{'\n'}new life<Text style={{ color: '#AA8051' }}>.</Text>
          </Text>
          <Body style={{ fontSize: 16, lineHeight: 27, maxWidth: 420 }}>
            Your new best friend is waiting. Give a shelter pet a place to belong — and find a
            little more joy in your everyday.
          </Body>
          <View style={styles.row}>
            <Button href="/pets" icon="paw-outline">
              Find your companion
            </Button>
            <Button href="/report" variant="ghost" icon="arrow-forward">
              Report an animal
            </Button>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 8 }}>
            <View
              style={{
                width: 36,
                height: 36,
                backgroundColor: colors.pale,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="heart-outline" size={19} color={colors.green} />
            </View>
            <Text style={{ fontSize: 12, lineHeight: 19, color: colors.muted }}>
              Thoughtful matches. Lifelong companionship.{'\n'}Our shelter team is with you at every
              step.
            </Text>
          </View>
        </View>
        <View
          style={{
            flex: wide ? 1 : undefined,
            width: wide ? undefined : '100%',
            maxWidth: 480,
            height: wide ? 470 : 350,
            position: 'relative',
            marginBottom: 20,
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: 18,
              right: -10,
              width: '95%',
              height: '96%',
              backgroundColor: '#E7EBD9',
              borderTopLeftRadius: 200,
              borderTopRightRadius: 200,
              borderBottomLeftRadius: 22,
              borderBottomRightRadius: 100,
              transform: [{ rotate: '4deg' }],
            }}
          />
          <Image
            source={require('../../../assets/hero-dog.jpg')}
            accessibilityLabel="A golden retriever enjoying a sunny day outside"
            style={{
              width: '100%',
              height: '100%',
              borderTopLeftRadius: 200,
              borderTopRightRadius: 200,
              borderBottomLeftRadius: 22,
              borderBottomRightRadius: 80,
              backgroundColor: colors.peach,
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: -15,
              left: wide ? -24 : 0,
              maxWidth: '100%',
              backgroundColor: 'white',
              padding: 18,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 13,
              borderWidth: 1,
              borderColor: colors.line,
              boxShadow: '0px 8px 30px rgba(36,61,50,0.08)',
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                backgroundColor: colors.pale,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="home-outline" color={colors.green} />
            </View>
            <View style={{ gap: 3, flexShrink: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>
                Every pet deserves a family.
              </Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>
                Maybe their next chapter is with you.
              </Text>
            </View>
          </View>
          <View
            style={{
              position: 'absolute',
              top: 28,
              right: 8,
              backgroundColor: colors.background,
              padding: 13,
              borderRadius: 36,
              transform: [{ rotate: '12deg' }],
            }}
          >
            <Icon name="heart" size={24} color="#AB7E50" />
          </View>
        </View>
      </View>
      <View
        style={{
          backgroundColor: colors.pale,
          borderRadius: 14,
          padding: 24,
          flexDirection: wide ? 'row' : 'column',
          gap: 22,
          justifyContent: 'space-between',
        }}
      >
        {[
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
        ].map((item) => (
          <View key={item.title} style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Icon name={item.icon as 'heart-outline'} size={25} color={colors.green} />
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                {item.title}
              </Text>
              <Text style={{ fontSize: 11, color: colors.muted }}>{item.body}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ gap: 24, marginTop: 30 }}>
        <View style={[styles.row, { justifyContent: 'space-between', alignItems: 'flex-end' }]}>
          <View style={{ gap: 10 }}>
            <Eyebrow>YOUR NEXT CHAPTER STARTS HERE</Eyebrow>
            <Heading level={2}>Little faces. Big possibilities.</Heading>
            <Body>Meet a few friends who are ready to meet you.</Body>
          </View>
          <Button href="/pets" variant="ghost" icon="arrow-forward">
            Meet all pets
          </Button>
        </View>
        {pets.isLoading ? (
          <Loading />
        ) : pets.error ? (
          <ErrorState error={pets.error} retry={() => pets.refetch()} />
        ) : pets.data?.length ? (
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 22 }}>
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
      <View style={{ gap: 28, paddingVertical: 35 }}>
        <View style={{ gap: 10, alignItems: 'center' }}>
          <Eyebrow>A THOUGHTFUL LITTLE PROCESS</Eyebrow>
          <Heading level={2}>From hello to home.</Heading>
          <Body>You don’t have to figure it out alone.</Body>
        </View>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 32 }}>
          {[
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
          ].map((step) => (
            <View key={step.n} style={{ flex: 1, gap: 13 }}>
              <Text style={{ fontFamily: serif, fontSize: 35, color: '#A7B39B' }}>{step.n}</Text>
              <Heading level={3}>{step.title}</Heading>
              <Body>{step.body}</Body>
            </View>
          ))}
        </View>
      </View>
      <View
        style={{
          backgroundColor: '#E8EDDF',
          borderRadius: 24,
          padding: wide ? 40 : 25,
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'flex-start',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <View style={{ gap: 12, flex: 1 }}>
          <Eyebrow>THERE’S MORE THAN ONE WAY TO HELP</Eyebrow>
          <Heading level={2}>Be someone’s kind human.</Heading>
          <Body>
            You don’t need to adopt to make a difference.{'\n'}Lend a little time, care, and
            compassion.
          </Body>
        </View>
        <Button href="/volunteer" icon="arrow-forward">
          Explore volunteering
        </Button>
      </View>
    </Page>
  );
}
