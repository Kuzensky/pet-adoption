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
import { errorMessage } from '../pets/api';
import { chatApi } from '../chat/api';
import type { Appointment, FollowUp } from './journey-types';

const label = (value: string) => value.replaceAll('_', ' ');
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
      <NativeTitle title={app.pet_name ?? 'Adoption journey'} eyebrow={app.shelter_name} />
      <StatusPill
        label={label(app.status)}
        tone={app.status === 'placement_completed' ? 'accent' : 'accentSoft'}
      />
      <Text style={{ color: c.ink2 }}>
        Application {id.slice(0, 8)} · Submitted {new Date(app.created_at).toLocaleDateString()}
      </Text>
      <PillButton
        tone="secondary"
        label={staff ? 'Open adopter conversation' : 'Message shelter'}
        onPress={() => void messageShelter()}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      <Surface style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700' }}>
          Your next step
        </Text>
        <Text style={{ color: c.ink2, lineHeight: 22 }}>
          {app.status === 'submitted'
            ? 'The shelter will review the application and contact the adopter here.'
            : app.status === 'under_review'
              ? 'Discuss questions with the shelter and look out for a meeting proposal.'
              : app.status === 'interview'
                ? 'Review meeting proposals below. Attending a meeting does not automatically approve adoption.'
                : app.status === 'approved'
                  ? 'This pet is reserved for this application. Discuss care, arrange collection, and complete both handover acknowledgments.'
                  : app.status === 'placement_completed'
                    ? 'Your adoption is complete. Check in below after 7 and 30 days, and contact the shelter whenever you need support.'
                    : 'This application has ended. Its decisions and history remain available below.'}
        </Text>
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
            label="Review checklist and approve"
            onPress={() => selectAction('approve_application')}
          />
        )}
        {staff && ['submitted', 'under_review', 'interview'].includes(app.status) && (
          <TextAction
            label="Decline application with a reason"
            onPress={() => selectAction('reject_application')}
          />
        )}
        {staff && app.status === 'approved' && (
          <TextAction
            label="Placement cannot proceed · release reservation"
            onPress={() => selectAction('fail_placement')}
          />
        )}
      </Surface>
      {action && (
        <Surface style={{ gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>{actionTitles[action] ?? label(action)}</Text>
          <Text style={{ color: c.ink2 }}>
            This note is visible to the adopter. Keep private staff information out of it.
          </Text>
          <GlowField
            label="Decision or handover note"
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
            label={
              action === 'complete_placement' ? 'Confirm completed adoption' : 'Record decision'
            }
            loading={busy}
            onPress={() => void commitAction()}
          />
          <TextAction label="Cancel" onPress={() => setAction(null)} />
        </Surface>
      )}
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
          Appointments
        </Text>
        {!data.appointments.length && (
          <Text style={{ color: c.ink2 }}>The shelter has not proposed a meeting yet.</Text>
        )}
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
          <Text style={{ fontSize: 18, fontWeight: '700' }}>Propose a meeting</Text>
          <Text style={{ color: c.ink2 }}>
            A new proposal replaces any active appointment. The adopter confirms the proposed time.
          </Text>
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
            label="Date and time · your local timezone"
            placeholder="YYYY-MM-DDTHH:mm"
            value={date}
            onChangeText={(value) => {
              setDate(value);
              proposalKey.current = Crypto.randomUUID();
            }}
          />
          <GlowField
            label="Location or call link and meeting instructions"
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
          <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
            Care and handover
          </Text>
          <Text style={{ lineHeight: 22 }}>
            {app.care_requirements ||
              'Discuss your pet’s daily care and veterinary needs with the shelter before collection.'}
          </Text>
          <Text style={{ color: c.ink2, lineHeight: 22 }}>
            Ask the shelter about food, medication, veterinary records, the settling-in routine, and
            how to request help. Use your shelter conversation for ongoing support.
          </Text>
          {data.handover && (
            <Text style={{ color: c.ink2 }}>
              Adopter acknowledged {new Date(data.handover.acknowledged_at).toLocaleString()}
              {data.handover.completed_at
                ? ` · Handover completed ${new Date(data.handover.completed_at).toLocaleString()}`
                : ''}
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
                label="Acknowledge readiness for handover"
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
                <Text style={{ color: c.ink2 }}>
                  Waiting for the adopter’s acknowledgment in their journey.
                </Text>
              )}
              <PillButton
                label="Record completed handover"
                disabled={!data.handover || busy}
                onPress={() => selectAction('complete_placement')}
              />
            </>
          )}
        </Surface>
      )}
      {!!data.follow_ups.length && (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
            Settling in
          </Text>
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
        <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
          Submitted information
        </Text>
        {Object.entries(app.answers)
          .filter(([key]) => key !== 'consent')
          .map(([key, value]) => (
            <View key={key} style={{ gap: 4 }}>
              <Text style={{ fontWeight: '700', textTransform: 'capitalize' }}>{label(key)}</Text>
              <Text style={{ color: c.ink2, lineHeight: 22 }}>{String(value)}</Text>
            </View>
          ))}
        <Text style={{ color: c.ink2 }}>
          These answers were saved with the application. Editing your profile does not change them.
        </Text>
      </Surface>
      <Surface style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
          Journey history
        </Text>
        {data.history.map((event) => (
          <View key={event.id} style={{ gap: 4 }}>
            <Text style={{ fontWeight: '700' }}>{label(event.new_state ?? 'Update')}</Text>
            <Text style={{ color: c.ink2, lineHeight: 20 }}>{event.reason}</Text>
            <Text style={{ color: c.ink2, fontSize: 12 }}>
              {new Date(event.created_at).toLocaleString()}
            </Text>
          </View>
        ))}
      </Surface>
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
      <Text style={{ fontSize: 17, fontWeight: '700', textTransform: 'capitalize' }}>
        {label(a.kind)}
      </Text>
      <Text style={{ fontWeight: '600' }}>{new Date(a.starts_at).toLocaleString()}</Text>
      <StatusPill label={label(a.status)} tone="accentSoft" />
      <Text style={{ lineHeight: 22 }}>{a.details}</Text>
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
                label="Confirm appointment"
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
              label="Request another time"
              onPress={() => {
                setResponse('request_reschedule');
                setNote('');
              }}
            />
            <TextAction
              label="Decline appointment"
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
              label="Record meeting as completed"
              onPress={() => {
                setResponse('completed');
                setNote('');
              }}
            />
          )}
          <TextAction
            label="Cancel appointment"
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
            label="Note shared with the other participant"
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
          <TextAction label="Keep current appointment" onPress={() => setResponse(null)} />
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
