import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../modules/pets/api';
import { useAuth } from '../modules/auth/provider';
import { Button, Card, Check, Field, Heading, Notice, Body, styles } from './ui';
import { colors } from '../lib/theme';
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
  const { user, refresh } = useAuth();
  const query = useQueryClient();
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
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!mutation.isPending) onClose();
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: '#172D2580',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <View
          style={{
            maxWidth: 560,
            width: '100%',
            maxHeight: '92%',
            backgroundColor: 'white',
            borderRadius: 20,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 24, gap: 20 }}
          >
            <Heading level={2}>{action.title}</Heading>
            {!!action.description && <Body>{action.description}</Body>}
            <Field
              label={
                action.command === 'assign_rescue_report'
                  ? 'Safety instructions'
                  : 'Reason / decision note'
              }
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={2000}
              hint="Application decision notes appear in the adopter’s timeline. Keep private internal details out of this note."
            />
            {action.command === 'approve_application' && (
              <Card>
                <Body>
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
              </Card>
            )}
            {action.command === 'schedule_application_interview' && (
              <>
                <Field
                  label="Interview date and time (your local time)"
                  placeholder="2026-09-15T14:30"
                  value={date}
                  onChangeText={setDate}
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
            <View style={[styles.row, { justifyContent: 'flex-end' }]}>
              <Button variant="ghost" disabled={mutation.isPending} onPress={onClose}>
                Cancel
              </Button>
              <Button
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
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
