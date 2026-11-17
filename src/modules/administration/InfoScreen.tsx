import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { contactEmail, radius, shelterName } from '../../lib/theme';
import { useTheme } from '../../lib/appearance';
import { NativePage, PillButton, type FeatherName } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, NumberText, typeScale } from '../../components/NativeTypography';
import { PressScale, reflow, rise, springs } from '../../components/motion';

const faqs: [string, string][] = [
  [
    'Is applying a commitment to adopt?',
    'No. An application starts a conversation. Our team reviews your answers, arranges an interview, and discusses the pet’s care needs before you decide together.',
  ],
  [
    'When is a pet reserved for me?',
    'Approval places the pet on hold. Adoption becomes final after the shelter records the completed handover. If placement cannot proceed, the reservation is released.',
  ],
  [
    'Can I apply as a first-time adopter?',
    'Yes. Tell us about your plans and the support you need. Applications are reviewed by people using a transparent checklist, with no automated scores.',
  ],
  [
    'Can I visit the shelter?',
    'Contact our team to arrange a visit. Meeting details are shared privately after an interview is arranged.',
  ],
  [
    'What happens to an animal report?',
    'It goes to a private staff queue for manual triage. Reports are not published. Capacity and circumstances affect the response; this is not an emergency service.',
  ],
];

const journey: [string, string][] = [
  ['01 · Discover', 'Find a pet and read about their temperament and care requirements.'],
  [
    '02 · Introduce yourself',
    'Submit a private application. A staff member reviews your home, care plan, consent, and interview together.',
  ],
  [
    '03 · Meet and prepare',
    'Discuss questions with our team. An approved application reserves the pet while you prepare for handover.',
  ],
  [
    '04 · Welcome them home',
    'The shelter completes the placement after the actual handover. Your dashboard keeps a record of the journey.',
  ],
];

/** Rounded card in the theme's lifted style. */
function Card({ children, padded = true }: { children: React.ReactNode; padded?: boolean }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.xxl, padding: padded ? 18 : 0, gap: 14,
    overflow: 'hidden', ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
    {children}
  </View>;
}

/** Eyebrow, condensed headline and lead paragraph at the top of an info page. */
function Hero({ eyebrow, title, subtitle, icon }: { eyebrow: string; title: string; subtitle: string; icon: FeatherName }) {
  const { c } = useTheme();
  return <Animated.View entering={rise(0)} style={{ gap: 10 }}>
    {/* A dithered tile with a glowing glyph, the page's one piece of texture. */}
    <View style={{ width: 64, height: 64, borderRadius: 20, overflow: 'hidden', backgroundColor: c.surface,
      alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.accent, alignItems: 'center',
        justifyContent: 'center', boxShadow: `0px 0px 18px ${c.glow}` }}>
        <Feather name={icon} size={17} color={c.accentInk} />
      </View>
    </View>
    <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 1.6 }}>{eyebrow}</Text>
    <DisplayText accessibilityRole="header" style={typeScale.title}>{title}</DisplayText>
    <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{subtitle}</Text>
  </Animated.View>;
}

/** One step of the adoption journey on a vertical, segmented timeline. */
function JourneyStep({ index, title, body, last }: { index: number; title: string; body: string; last: boolean }) {
  const { c } = useTheme();
  // Titles carry their own "01 · " prefix; the node shows the number instead.
  const name = title.includes(' · ') ? title.split(' · ')[1] : title;
  return <View style={{ flexDirection: 'row', gap: 14 }}>
    <View style={{ alignItems: 'center', width: 40 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: index === 0 ? c.accent : c.surface2,
        alignItems: 'center', justifyContent: 'center', boxShadow: index === 0 ? `0px 0px 18px ${c.glow}` : undefined }}>
        <NumberText style={{ color: index === 0 ? c.accentInk : c.ink, fontSize: 13 }}>{`0${index + 1}`}</NumberText>
      </View>
      {!last && <View style={{ flex: 1, gap: 4, paddingVertical: 6, alignItems: 'center' }}>
        {[0, 1, 2, 3].map(i => <View key={i} style={{ width: 3, flex: 1, minHeight: 4, borderRadius: 2, backgroundColor: c.lineStrong }} />)}
      </View>}
    </View>
    <View style={{ flex: 1, gap: 4, paddingTop: 8, paddingBottom: last ? 0 : 18 }}>
      <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700' }}>{name}</Text>
      <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 21 }}>{body}</Text>
    </View>
  </View>;
}

function FaqRow({ question, answer, first, open, onToggle }: {
  question: string; answer: string; first: boolean; open: boolean; onToggle: () => void;
}) {
  const { c } = useTheme();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.value = withSpring(open ? 1 : 0, springs.settle); }, [open, turn]);
  // The plus turns into a cross as the answer opens.
  const icon = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 45}deg` }] }));
  return <Animated.View layout={reflow}
    style={{ borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.lineStrong }}>
    <PressScale accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onToggle}
      scaleTo={0.99} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 58,
        alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12 }}>
      <Text style={{ fontSize: 15, fontWeight: '700', flex: 1 }}>{question}</Text>
      <Animated.View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
        backgroundColor: open ? c.inverse : c.surface2 }, icon]}>
        <Feather name="plus" size={16} color={open ? c.onInverse : c.ink} />
      </Animated.View>
    </PressScale>
    {open && <Animated.View entering={FadeInDown.duration(240)} exiting={FadeOut.duration(120)}
      style={{ paddingHorizontal: 18, paddingBottom: 18 }}>
      <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 21 }}>{answer}</Text>
    </Animated.View>}
  </Animated.View>;
}

export function AboutScreen() {
  const { c } = useTheme();
  const [open, setOpen] = useState<number | null>(0);
  return <NativePage header contentContainerStyle={{ gap: 22 }}>
    <Hero icon="compass" eyebrow="GET TO KNOW PAWLINK" title="Good homes begin with good conversations."
      subtitle={`${shelterName} brings pet care, adoption, and private rescue triage together in one place.`} />

    <Animated.View entering={rise(1)}>
      <Card>
        <Text accessibilityRole="header" style={typeScale.headline}>How adoption works</Text>
        <View>
          {journey.map(([title, body], index) => <JourneyStep key={title} index={index} title={title} body={body}
            last={index === journey.length - 1} />)}
        </View>
      </Card>
    </Animated.View>

    <Animated.View entering={rise(2)} style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[typeScale.headline, { paddingHorizontal: 2 }]}>
        A few things you might be wondering.
      </Text>
      <Card padded={false}>
        <View>
          {faqs.map(([question, answer], i) => <FaqRow key={question} question={question} answer={answer} first={i === 0}
            open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
        </View>
      </Card>
    </Animated.View>

    <Animated.View entering={rise(3)} layout={reflow}
      style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: radius.xl, backgroundColor: c.accentSoft }}>
      <Feather name="info" size={18} color={c.accentText} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 21 }}>
        Confirm the shelter’s identity, contact details, and adoption arrangements with its team
        before a visit or handover. Only administrator-approved listings appear publicly.
      </Text>
    </Animated.View>
    <Animated.View entering={rise(4)} layout={reflow} style={{ gap: 10 }}>
      <PillButton tone="primary" icon="mail" label="Contact the shelter" href={`mailto:${contactEmail}`} />
      <PillButton tone="secondary" icon="search" label="Meet the pets" href="/pets" />
    </Animated.View>
  </NativePage>;
}

const privacySections: [string, string][] = [
  [
    'What is public',
    'Only approved pet profiles, temperament, care requirements, and sanitized photos are public. Public profiles do not include internal notes, exact rescue locations, adopter answers, or medical documents.',
  ],
  [
    'What stays private',
    'Your application answers, interview information, and contact details are visible to you and authorized shelter staff. Rescue contacts and exact locations stay with authorized staff. An approved volunteer sees an assigned location only after accepting that assignment; reporter contact details are not shared with volunteers.',
  ],
  [
    'Accounts and sessions',
    'Registration creates an adopter account. Staff, administrator, and volunteer access must be approved. Mobile sessions are stored in your device’s secure storage. The web version keeps session tokens in memory, so you may need to sign in after a page reload. Sign out on shared devices.',
  ],
  [
    'Photos and communications',
    'Uploaded pet photos are validated and re-encoded to remove EXIF and geolocation metadata. Important changes create in-app notifications and queued email. Emails contain brief updates rather than private application answers or rescue locations.',
  ],
  [
    'Retention and requests',
    'The shelter must confirm its retention periods before automatic deletion is enabled. Contact the team to confirm how long a record will be kept. Completed placement records remain for shelter accountability and are reviewed on request. Status history may include notes; staff must avoid entering unnecessary personal information in those notes. Contact the shelter to request access, correction, or deletion.',
  ],
  [
    'Fair, human review',
    'Applications are reviewed using a checklist covering the home discussion, care plan, consent, and interview. There is no automated adopter score. You can ask the shelter to explain its decision.',
  ],
];

const privacyIcons: FeatherName[] = ['globe', 'lock', 'user', 'image', 'archive', 'check-circle'];

export function PrivacyScreen() {
  const { c } = useTheme();
  return <NativePage header contentContainerStyle={{ gap: 16 }}>
    <Hero icon="shield" eyebrow="YOUR TRUST MATTERS" title="Care includes your privacy."
      subtitle="A plain-language guide to how this shelter application uses your information." />
    {privacySections.map(([title, body], i) => <Animated.View key={title} entering={rise(i + 1)}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={privacyIcons[i] ?? 'lock'} size={16} color={c.ink} />
          </View>
          <Text accessibilityRole="header" style={[typeScale.headline, { flex: 1, fontSize: 15, lineHeight: 20 }]}>{title}</Text>
        </View>
        <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 21 }}>{body}</Text>
      </Card>
    </Animated.View>)}
    <Animated.View entering={rise(privacySections.length + 1)} style={{ marginTop: 6 }}>
      <PillButton tone="primary" icon="mail" label="Contact the shelter about privacy" href={`mailto:${contactEmail}`} />
    </Animated.View>
  </NativePage>;
}
