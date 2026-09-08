import { useState } from 'react';
import { View, Pressable, Text } from 'react-native';
import { Page, TitleBlock, Card, Heading, Body, Button, Notice, Icon } from '../../components/ui';
import { colors, contactEmail, shelterName } from '../../lib/theme';
export function AboutScreen() {
  const [open, setOpen] = useState<number | null>(0);
  const faqs = [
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
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="GET TO KNOW KINDRED"
        title="Good homes begin with good conversations."
        subtitle={`${shelterName} brings pet care, adoption, and private rescue triage together in one place.`}
      />
      <Card>
        <Heading level={2}>How adoption works</Heading>
        {[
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
        ].map(([title, body]) => (
          <View key={title} style={{ gap: 8 }}>
            <Heading level={3}>{title}</Heading>
            <Body>{body}</Body>
          </View>
        ))}
      </Card>
      <Heading level={2}>A few things you might be wondering.</Heading>
      {faqs.map(([question, answer], i) => (
        <Card key={question}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open === i }}
            aria-expanded={open === i}
            onPress={() => setOpen(open === i ? null : i)}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: 10,
              minHeight: 44,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 }}>
              {question}
            </Text>
            <Icon name={open === i ? 'remove' : 'add'} size={20} />
          </Pressable>
          {open === i && <Body>{answer}</Body>}
        </Card>
      ))}
      <Notice>
        Confirm the shelter’s identity, contact details, and adoption arrangements with its team
        before a visit or handover. Only administrator-approved listings appear publicly.
      </Notice>
      <Button href={`mailto:${contactEmail}`}>Contact the shelter</Button>
      <Button href="/pets" variant="secondary">
        Meet the pets
      </Button>
    </Page>
  );
}
export function PrivacyScreen() {
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="YOUR TRUST MATTERS"
        title="Care includes your privacy."
        subtitle="A plain-language guide to how this shelter application uses your information."
      />
      {[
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
      ].map(([title, body]) => (
        <Card key={title}>
          <Heading level={3}>{title}</Heading>
          <Body>{body}</Body>
        </Card>
      ))}
      <Button href={`mailto:${contactEmail}`}>Contact the shelter about privacy</Button>
    </Page>
  );
}
