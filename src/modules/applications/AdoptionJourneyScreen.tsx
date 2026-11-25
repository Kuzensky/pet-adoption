import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useAuth } from '../auth/provider';
import { useAdoptionJourney } from './useAdoptionJourney';
import {
  NativePage,
  NativeTitle,
  NativeEmpty,
  PillButton,
  Surface,
  TextAction,
  StatusPill,
} from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { ApplyField as GlowField, ConsentCheck } from './components/ApplyControls';
import { useTheme } from '../../lib/appearance';
import { withAlpha } from '../../lib/theme';
import { errorMessage } from '../pets/api';
import { chatApi } from '../chat/api';
import type { Appointment, FollowUp } from './journey-types';

const label = (value: string) => value.replaceAll('_', ' ');
const capital = (value: string) => { const text = label(value); return text[0].toUpperCase() + text.slice(1); };
const shortDate = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const shortTime = (value: string) => new Date(value).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** The five stops of an adoption, and which stop each status sits at. */
const stops = ['Applied', 'Review', 'Meet', 'Approved', 'Home'];
const stopOf: Record<string, number> = { submitted: 0, under_review: 1, interview: 2, approved: 3, placement_completed: 4 };
/** One short line per status, for the next-step card. */
const nextStep: Record<string, string> = {
  submitted: 'The shelter will review it soon.',
  under_review: 'Chat with the shelter and watch for a meeting.',
  interview: 'Confirm a meeting time below.',
  approved: 'Reserved. Arrange pick-up and confirm the handover.',
  placement_completed: 'Adopted! Check in after 7 and 30 days.',
};
/** Suggested appointment times as local `YYYY-MM-DDTHH:mm` values. */
function quickTimes() {
  const at = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  };
  return [
    { label: 'Tomorrow 10:00', value: at(1, 10) },
    { label: 'In 3 days 14:00', value: at(3, 14) },
    { label: 'Next week 10:00', value: at(7, 10) },
  ];
}
/** Headings for the staff and adopter decision panel. */
const actionTitles: Record<string, string> = {
  start_application_review: 'Start review', approve_application: 'Approve application',
  reject_application: 'Decline application', withdraw_application: 'Withdraw application',
  fail_placement: 'Release reservation', complete_placement: 'Complete adoption',
};
const approvalChecks = [
  ['home_reviewed', 'Home and household discussed'],
  ['care_discussed', 'Daily and veterinary care discussed'],
  ['consent_confirmed', 'Adopter consent confirmed'],
  ['interview_completed', 'Interview completed'],
];
const staffHandoverChecks = [
  ['identity_checked', 'Adopter identity checked'],
  ['care_discussed', 'Care and support discussed'],
  ['records_shared', 'Care and medical records shared'],
  ['adopter_acknowledged', 'Adopter acknowledgment checked'],
];
const adopterChecks = [
  ['care_received', 'I have received and discussed the care information.'],
  ['support_understood', 'I know how to contact the shelter for support.'],
  ['ready_for_handover', 'I am ready to receive this pet and provide their care.'],
];
type Run = (task: () => Promise<unknown>) => Promise<boolean>;

export default function AdoptionJourneyScreen() {
  const { id, appointment } = useLocalSearchParams<{ id: string; appointment?: string }>();
  const journey = useAdoptionJourney(id);
  const { user } = useAuth();
  const router = useRouter();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [action, setAction] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [ownerChecks, setOwnerChecks] = useState<Record<string, boolean>>({});
  const [kind, setKind] = useState<Appointment['kind']>('interview');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  const proposalKey = useRef(Crypto.randomUUID());
  const run: Run = async (task) => {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await task();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (journey.isPending)
    return (
      <NativePage header>
        <Text>Loading your adoption journey…</Text>
      </NativePage>
    );
  if (journey.error || !journey.data)
    return (
      <NativePage header>
        <NativeEmpty title="Couldn’t load this journey" body={errorMessage(journey.error)}>
          <TextAction label="Try again" onPress={() => void journey.refetch()} />
        </NativeEmpty>
      </NativePage>
    );
  const data = journey.data,
    app = data.application;
  const staff = journey.scope.demo
    ? journey.scope.staff
    : app.adopter_id !== user?.id &&
      !!user?.memberships.some(
        (m) => m.organization_id === app.shelter_id && ['staff', 'admin'].includes(m.role),
      );
  const owner = !staff && app.adopter_id === user?.id;
  const open = ['submitted', 'under_review', 'interview', 'approved'].includes(app.status);
  function selectAction(command: string) {
    setAction(command);
    setNote('');
    setChecks({});
    setError('');
  }
  async function messageShelter() {
    if (staff) {
      await run(async () => {
        const thread = await chatApi.find(journey.scope, app.shelter_id, app.adopter_id);
        router.push({
          pathname: thread ? '/messages/[id]' : '/messages/new',
          params: { ...(thread?{id:thread.id}:{}), shelter:app.shelter_id, customer:app.adopter_id, staff: '1', application: id },
        });
      });
    } else
      router.push({
        pathname: '/messages/new',
        params: { shelter: app.shelter_id, application: id },
      });
  }
  async function commitAction() {
    if (note.trim().length < 5) {
      setError('Please add a note of at least five characters.');
      return;
    }
    const args: Record<string, unknown> = { p_id: id, p_reason: note.trim() };
    if (action === 'approve_application') args.p_checklist = checks;
    if (action === 'complete_placement') args.p_acknowledgments = checks;
    if (await run(() => journey.command(action!, args))) setAction(null);
  }
  if (appointment) {
    const selected = data.appointments.find(item => item.id === appointment);
    return <NativePage header contentContainerStyle={{ gap: 18 }}>
      <NativeTitle title={app.pet_name ?? 'Appointment'} eyebrow="Adoption appointment" />
      {selected ? <AppointmentCard appointment={selected} owner={owner} staff={staff}
        busy={busy} run={run} command={journey.command} /> : <Text>This appointment is no longer available.</Text>}
      {!!error && <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text>}
      <TextAction label="View adoption journey" onPress={() => router.replace({pathname:'/applications/[id]',params:{id}})} />
    </NativePage>;
  }
  return (
    <NativePage header contentContainerStyle={{ gap: 18 }}>
      <NativeTitle title={app.pet_name ?? 'Adoption'} eyebrow={app.shelter_name} />
      <Surface style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <StatusPill label={capital(app.status)} tone={app.status === 'placement_completed' ? 'accent' : 'accentSoft'} />
          <Text style={{ color: c.ink3, fontSize: 13 }}>Applied {shortDate(app.created_at)}</Text>
        </View>
        <Progress at={stopOf[app.status] ?? -1} />
        <PillButton compact tone="secondary" icon="message-circle"
          label={staff ? 'Message adopter' : 'Message shelter'} onPress={() => void messageShelter()} />
      </Surface>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      <Surface style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>Next step</Text>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 21 }}>{nextStep[app.status] ?? 'This application has ended.'}</Text>
        {owner && open && (
          <TextAction
            label="Withdraw application"
            onPress={() => selectAction('withdraw_application')}
          />
        )}
        {staff && app.status === 'submitted' && (
          <PillButton
            compact
            label="Start review"
            onPress={() => selectAction('start_application_review')}
          />
        )}
        {staff && app.status === 'interview' && (
          <PillButton
            compact
            label="Approve"
            onPress={() => selectAction('approve_application')}
          />
        )}
        {staff && ['submitted', 'under_review', 'interview'].includes(app.status) && (
          <TextAction
            label="Decline"
            onPress={() => selectAction('reject_application')}
          />
        )}
        {staff && app.status === 'approved' && (
          <TextAction
            label="Release reservation"
            onPress={() => selectAction('fail_placement')}
          />
        )}
      </Surface>
      {action && (
        <Surface style={{ gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>{actionTitles[action] ?? label(action)}</Text>
          <GlowField
            label="Note for the adopter"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={2000}
          />
          {(action === 'approve_application'
            ? approvalChecks
            : action === 'complete_placement'
              ? staffHandoverChecks
              : []
          ).map(([key, title]) => (
            <ConsentCheck
              key={key}
              label={title}
              checked={!!checks[key]}
              onChange={(value) => setChecks((current) => ({ ...current, [key]: value }))}
            />
          ))}
          <PillButton
            label={action === 'complete_placement' ? 'Complete adoption' : 'Save'}
            loading={busy}
            onPress={() => void commitAction()}
          />
          <TextAction label="Cancel" onPress={() => setAction(null)} />
        </Surface>
      )}
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>Meetings</Text>
        {!data.appointments.length && <Text style={{ color: c.ink3 }}>None yet.</Text>}
        {data.appointments.map((appointment) => (
          <AppointmentCard
            key={appointment.id}
            appointment={appointment}
            owner={owner}
            staff={staff}
            busy={busy}
            run={run}
            command={journey.command}
          />
        ))}
      </View>
      {staff && ['under_review', 'interview', 'approved'].includes(app.status) && (
        <Surface style={{ gap: 12 }}>
          <Text style={{ fontSize: 17, fontWeight: '600' }}>Propose a meeting</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(app.status === 'approved' ? ['handover'] : ['interview', 'meet_pet']).map((value) => (
              <PillButton
                key={value}
                compact
                // After approval only a handover can be proposed, so it is the selected kind.
                tone={(app.status === 'approved' ? 'handover' : kind === 'handover' ? 'interview' : kind) === value ? 'primary' : 'secondary'}
                label={label(value)}
                onPress={() => {
                  setKind(value as Appointment['kind']);
                  proposalKey.current = Crypto.randomUUID();
                }}
              />
            ))}
          </View>
          {/* Quick picks fill a valid local time; staff can still type any time below. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {quickTimes().map((option) => (
              <PillButton
                key={option.label}
                compact
                tone={date === option.value ? 'primary' : 'secondary'}
                label={option.label}
                onPress={() => {
                  setDate(option.value);
                  proposalKey.current = Crypto.randomUUID();
                }}
              />
            ))}
          </View>
          <GlowField
            label="Date and time"
            placeholder="YYYY-MM-DDTHH:mm"
            value={date}
            onChangeText={(value) => {
              setDate(value);
              proposalKey.current = Crypto.randomUUID();
            }}
          />
          <GlowField
            label="Where or call link"
            value={details}
            onChangeText={(value) => {
              setDetails(value);
              proposalKey.current = Crypto.randomUUID();
            }}
            multiline
            maxLength={2000}
          />
          <PillButton
            label="Send proposal"
            loading={busy}
            onPress={() =>
              void run(async () => {
                const parsed = new Date(date);
                if (!Number.isFinite(parsed.getTime()))
                  throw new Error('Use a valid local date and time, such as YYYY-MM-DDTHH:mm.');
                await journey.command('propose_adoption_appointment', {
                  p_application: id,
                  p_kind:
                    app.status === 'approved'
                      ? 'handover'
                      : kind === 'handover'
                        ? 'interview'
                        : kind,
                  p_starts_at: parsed.toISOString(),
                  p_details: details.trim(),
                  p_key: proposalKey.current,
                });
                proposalKey.current = Crypto.randomUUID();
              })
            }
          />
        </Surface>
      )}
      {(app.status === 'approved' || app.status === 'placement_completed') && (
        <Surface style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>Care and handover</Text>
          <Text style={{ color: c.ink2, lineHeight: 21 }}>
            {app.care_requirements || 'Ask the shelter about food, vet records and routine.'}
          </Text>
          {data.handover && (
            <Text style={{ color: c.ink3, fontSize: 13 }}>
              Ready {shortDate(data.handover.acknowledged_at)}
              {data.handover.completed_at ? ` · Handed over ${shortDate(data.handover.completed_at)}` : ''}
            </Text>
          )}
          {owner && app.status === 'approved' && !data.handover && (
            <>
              {adopterChecks.map(([key, title]) => (
                <ConsentCheck
                  key={key}
                  label={title}
                  checked={!!ownerChecks[key]}
                  onChange={(value) => setOwnerChecks((current) => ({ ...current, [key]: value }))}
                />
              ))}
              <PillButton
                label="I’m ready"
                loading={busy}
                onPress={() =>
                  void run(() =>
                    journey.command('acknowledge_adoption_handover', {
                      p_application: id,
                      p_acknowledgments: ownerChecks,
                    }),
                  )
                }
              />
            </>
          )}
          {staff && app.status === 'approved' && (
            <>
              {!data.handover && (
                <Text style={{ color: c.ink3 }}>Waiting for the adopter.</Text>
              )}
              <PillButton
                label="Complete handover"
                disabled={!data.handover || busy}
                onPress={() => selectAction('complete_placement')}
              />
            </>
          )}
        </Surface>
      )}
      {!!data.follow_ups.length && (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>Settling in</Text>
          {data.follow_ups.map((follow) => (
            <FollowUpCard
              key={`${follow.id}.${follow.version}`}
              follow={follow}
              owner={owner}
              staff={staff}
              busy={busy}
              run={run}
              command={journey.command}
            />
          ))}
        </View>
      )}
      <Surface style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>History</Text>
        {data.history.map((event) => (
          <View key={event.id} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: c.accent }} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ fontWeight: '600' }}>{capital(event.new_state ?? 'update')}</Text>
                <Text style={{ color: c.ink3, fontSize: 12 }}>{shortDate(event.created_at)}</Text>
              </View>
              {!!event.reason && <Text numberOfLines={2} style={{ color: c.ink2, fontSize: 13, lineHeight: 18 }}>{event.reason}</Text>}
            </View>
          </View>
        ))}
      </Surface>
      <TextAction label={showAnswers ? 'Hide your answers' : 'View your answers'} onPress={() => setShowAnswers(!showAnswers)} />
      {showAnswers && <Surface style={{ gap: 12 }}>
        {Object.entries(app.answers)
          .filter(([key]) => key !== 'consent')
          .map(([key, value]) => (
            <View key={key} style={{ gap: 2 }}>
              <Text style={{ color: c.ink3, fontSize: 12 }}>{capital(key)}</Text>
              <Text style={{ lineHeight: 21 }}>{String(value)}</Text>
            </View>
          ))}
      </Surface>}
    </NativePage>
  );
}

function AppointmentCard({
  appointment: a,
  owner,
  staff,
  busy,
  run,
  command,
}: {
  appointment: Appointment;
  owner: boolean;
  staff: boolean;
  busy: boolean;
  run: Run;
  command: (name: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const { c } = useTheme();
  const [response, setResponse] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const active = ['proposed', 'confirmed', 'reschedule_requested'].includes(a.status);
  return (
    <Surface style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '600' }}>{capital(a.kind)}</Text>
        <StatusPill label={capital(a.status)} tone="accentSoft" />
      </View>
      <Text style={{ color: c.ink2, fontSize: 14 }}>{shortTime(a.starts_at)}</Text>
      {!!a.details && <Text numberOfLines={2} style={{ color: c.ink2, fontSize: 14, lineHeight: 20 }}>{a.details}</Text>}
      {!!a.response_note && (
        <Text style={{ color: c.ink2, lineHeight: 20 }}>{a.response_note}</Text>
      )}
      {owner &&
        ['proposed', 'confirmed'].includes(a.status) &&
        Date.parse(a.starts_at) > Date.now() && (
          <>
            {a.status === 'proposed' && (
              <PillButton
                compact
                label="Confirm"
                loading={busy}
                onPress={() =>
                  void run(() =>
                    command('respond_adoption_appointment', {
                      p_id: a.id,
                      p_version: a.version,
                      p_response: 'confirm',
                    }),
                  )
                }
              />
            )}
            <TextAction
              label="Ask for another time"
              onPress={() => {
                setResponse('request_reschedule');
                setNote('');
              }}
            />
            <TextAction
              label="Decline"
              onPress={() => {
                setResponse('decline');
                setNote('');
              }}
            />
          </>
        )}
      {staff && active && (
        <>
          {a.status === 'confirmed' && (
            <TextAction
              label="Mark as done"
              onPress={() => {
                setResponse('completed');
                setNote('');
              }}
            />
          )}
          <TextAction
            label="Cancel"
            onPress={() => {
              setResponse('cancelled');
              setNote('');
            }}
          />
        </>
      )}
      {response && active && (
        <View style={{ gap: 10 }}>
          <GlowField
            label="Note"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={2000}
          />
          <PillButton
            compact
            label="Send response"
            loading={busy}
            onPress={() =>
              void run(async () => {
                if (note.trim().length < 5)
                  throw new Error('Please add a note of at least five characters.');
                await command(
                  owner ? 'respond_adoption_appointment' : 'finish_adoption_appointment',
                  {
                    p_id: a.id,
                    p_version: a.version,
                    ...(owner ? { p_response: response } : { p_action: response }),
                    p_note: note.trim(),
                  },
                );
                setResponse(null);
              })
            }
          />
          <TextAction label="Never mind" onPress={() => setResponse(null)} />
        </View>
      )}
    </Surface>
  );
}
function FollowUpCard({
  follow: f,
  owner,
  staff,
  busy,
  run,
  command,
}: {
  follow: FollowUp;
  owner: boolean;
  staff: boolean;
  busy: boolean;
  run: Run;
  command: (name: string, args: Record<string, unknown>) => Promise<unknown>;
}) {
  const { c } = useTheme();
  const [text, setText] = useState(f.update_text);
  const [help, setHelp] = useState(f.needs_help);
  const [reply, setReply] = useState('');
  const due = Date.parse(f.due_at) <= Date.now();
  return (
    <Surface style={{ gap: 12 }}>
      <Text style={{ fontSize: 17, fontWeight: '700' }}>Day {f.day_number} check-in</Text>
      <Text style={{ color: c.ink2 }}>Due {new Date(f.due_at).toLocaleDateString()}</Text>
      {!!f.update_text && <Text style={{ lineHeight: 22 }}>{f.update_text}</Text>}
      {f.needs_help && <StatusPill label="Support requested" tone="yellow" />}
      {!!f.response_message && (
        <Text style={{ lineHeight: 22 }}>Shelter response: {f.response_message}</Text>
      )}
      {owner && due && (
        <>
          <GlowField
            label="How is your pet settling in?"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={3000}
          />
          <ConsentCheck
            label="I would like help from the shelter."
            checked={help}
            onChange={setHelp}
          />
          <PillButton
            label={f.responded_at ? 'Update check-in' : 'Send check-in'}
            loading={busy}
            onPress={() =>
              void run(() =>
                command('submit_adoption_follow_up', {
                  p_id: f.id,
                  p_version: f.version,
                  p_update: text.trim(),
                  p_needs_help: help,
                }),
              )
            }
          />
        </>
      )}
      {owner && !due && (
        <Text style={{ color: c.ink2 }}>
          This check-in opens on its due date. You can message the shelter for help at any time.
        </Text>
      )}
      {staff && f.responded_at && !f.reviewed_at && (
        <>
          <GlowField
            label="Response the adopter will see"
            value={reply}
            onChangeText={setReply}
            multiline
            maxLength={2000}
          />
          <PillButton
            label="Respond and mark reviewed"
            loading={busy}
            onPress={() =>
              void run(() =>
                command('review_adoption_follow_up', {
                  p_id: f.id,
                  p_version: f.version,
                  p_response: reply.trim(),
                }),
              )
            }
          />
        </>
      )}
      {staff && !f.responded_at && (
        <Text style={{ color: c.ink2 }}>Waiting for the adopter’s check-in.</Text>
      )}
    </Surface>
  );
}

/** Five dots joined by a line: done stops are filled, the current one is ringed. */
function Progress({ at }: { at: number }) {
  const { c } = useTheme();
  return <View accessible accessibilityLabel={at >= 0 ? `Step ${at + 1} of ${stops.length}: ${stops[at]}` : 'Ended'}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {stops.map((stop, index) => <View key={stop} style={{ flex: index ? 1 : 0, flexDirection: 'row', alignItems: 'center' }}>
        {index > 0 && <View style={{ flex: 1, height: 2, backgroundColor: index <= at ? c.accent : c.line }} />}
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: index <= at ? c.accent : c.surface2,
          borderWidth: index === at ? 3 : 0, borderColor: withAlpha(c.accent, 0.25) }} />
      </View>)}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
      {stops.map((stop, index) => <Text key={stop} style={{ fontSize: 11, color: index === at ? c.ink : c.ink3,
        fontWeight: index === at ? '600' : '400' }}>{stop}</Text>)}
    </View>
  </View>;
}
