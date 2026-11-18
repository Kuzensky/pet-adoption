import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../modules/pets/api';
import { useAuth } from '../modules/auth/provider';
import { Button, Check, Field, Heading, Notice, Body, styles } from './ui';
import { colors, radius, shadow, space, useEscape, useLayout } from '../lib/theme';

export type Action = {
  command: string;
  id?: string;
  title: string;
  description?: string;
  args?: Record<string, unknown>;
};

export function ActionDialog({ action, onClose }: { action: Action | null; onClose: () => void }) {
  if (!action) return null;
  return <ActionForm key={`${action.command}-${action.id}`} action={action} onClose={onClose} />;
}

function ActionForm({ action, onClose }: { action: Action; onClose: () => void }) {
  const { user, refresh, activeShelterId } = useAuth();
  const query = useQueryClient();
  const { isMobile } = useLayout();
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [details, setDetails] = useState('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [validation, setValidation] = useState('');
  const mutation = useMutation({
    mutationFn: async () => {
      const args: Record<string, unknown> = {
        ...(action.id ? { p_id: action.id } : {}),
        p_reason: reason,
        ...action.args,
      };
      if (action.command === 'approve_application') args.p_checklist = checklist;
      if (action.command === 'set_member_role') args.p_shelter = activeShelterId;
      if (action.command === 'schedule_application_interview') {
        const parsed = new Date(date);
        if (!date || !Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now())
          throw new Error('Enter a future interview date and time.');
        args.p_interview_at = parsed.toISOString();
        args.p_interview_details = details;
      }
      if (action.command === 'assign_rescue_report') {
        delete args.p_reason;
        args.p_safety_instructions = reason;
      }
      await api.command(action.command, args, user?.id);
    },
    onSuccess: async () => {
      await query.invalidateQueries();
      await refresh();
      onClose();
    },
  });
  const destructive = /reject|close|fail|decline/.test(action.command);
  useEscape(!mutation.isPending, onClose);
  return (
    // RN's Modal supplies Escape-to-close, a focus trap and focus restoration on
    // web, so the dialog only needs to declare its own labelling.
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!mutation.isPending) onClose();
      }}
    >
      {/* The sheet rides above the keyboard so the note and Confirm stay visible while typing. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          alignItems: 'center',
          justifyContent: isMobile ? 'flex-end' : 'center',
          padding: isMobile ? 0 : space.xl,
        }}
      >
        <View
          aria-modal={true}
          aria-label={action.title}
          style={{
            maxWidth: 560,
            width: '100%',
            maxHeight: isMobile ? '94%' : '92%',
            backgroundColor: colors.surface,
            borderRadius: radius.xl,
            borderBottomLeftRadius: isMobile ? 0 : radius.xl,
            borderBottomRightRadius: isMobile ? 0 : radius.xl,
            boxShadow: shadow.raised,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              paddingHorizontal: space.xxl,
              paddingTop: space.xxl,
              paddingBottom: space.lg,
              borderBottomWidth: 1,
              borderBottomColor: colors.line,
              gap: space.sm,
            }}
          >
            <Heading level={2}>{action.title}</Heading>
            {!!action.description && <Body style={{ fontSize: 14 }}>{action.description}</Body>}
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: space.xxl, gap: space.xl }}
          >
            <Field
              label={
                action.command === 'assign_rescue_report'
                  ? 'Safety instructions'
                  : 'Reason / decision note'
              }
              value={reason}
              onChangeText={setReason}
              multiline
              required
              maxLength={2000}
              hint={action.command === 'assign_rescue_report'
                ? 'Only the volunteer you offer this to sees these instructions.'
                : /rescue/.test(action.command)
                  ? 'This note appears in the report’s history, which the reporter can see. Keep private details out of it.'
                  : 'Decision notes appear in the person’s timeline. Keep private internal details out of this note.'}
            />
            {action.command === 'approve_application' && (
              <View
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: radius.md,
                  padding: space.lg,
                  gap: space.xs,
                }}
              >
                <Body style={{ fontSize: 13, marginBottom: space.xs }}>
                  Confirm each item after your discussion with the adopter. This is a human review,
                  not a score.
                </Body>
                {[
                  ['home_reviewed', 'Home and household discussed'],
                  ['care_discussed', 'Daily care and veterinary needs discussed'],
                  ['consent_confirmed', 'Adopter consent confirmed'],
                  ['interview_completed', 'Interview completed'],
                ].map(([key, label]) => (
                  <Check
                    key={key}
                    label={label}
                    checked={!!checklist[key]}
                    onChange={(value) => setChecklist({ ...checklist, [key]: value })}
                  />
                ))}
              </View>
            )}
            {action.command === 'schedule_application_interview' && (
              <>
                <Field
                  label="Interview date and time (your local time)"
                  placeholder="2026-09-15T14:30"
                  value={date}
                  onChangeText={setDate}
                  required
                  hint="Use YYYY-MM-DDTHH:mm. The adopter sees this in their local time."
                />
                <Field
                  label="Meeting instructions"
                  value={details}
                  onChangeText={setDetails}
                  multiline
                  placeholder="Where to meet or how to join the call…"
                />
              </>
            )}
            {!!validation && <Notice tone="error">{validation}</Notice>}
            {!!mutation.error && <Notice tone="error">{errorMessage(mutation.error)}</Notice>}
          </ScrollView>

          <View
            style={[
              styles.row,
              {
                justifyContent: 'flex-end',
                gap: space.sm,
                paddingHorizontal: space.xxl,
                paddingVertical: space.lg,
                borderTopWidth: 1,
                borderTopColor: colors.line,
                backgroundColor: colors.surfaceAlt,
              },
            ]}
          >
            <Button variant="ghost" disabled={mutation.isPending} onPress={onClose}>
              Cancel
            </Button>
            <Button
              variant={destructive ? 'danger' : 'primary'}
              loading={mutation.isPending}
              onPress={() => {
                setValidation('');
                if (reason.trim().length < (action.command === 'assign_rescue_report' ? 10 : 5)) {
                  setValidation('Please give a more detailed note.');
                  return;
                }
                if (
                  action.command === 'approve_application' &&
                  Object.values(checklist).filter(Boolean).length !== 4
                ) {
                  setValidation('Complete all four checklist items.');
                  return;
                }
                mutation.mutate();
              }}
            >
              Confirm action
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
