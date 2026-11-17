import { useState } from 'react';
import { Share, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import type { Action } from '../../components/ActionDialog';
import { Badge, Body, Button, Card, CardHeader, Choices, Empty, ErrorState, Field, Notice, SectionHeader, SkeletonList, styles } from '../../components/ui';
import { space } from '../../lib/theme';
import { teamApi, type CreatedInvitation, type InvitationRole, type ShelterMember } from './team-api';

const roleLabel = (role: string) => role === 'admin' ? 'Administrator' : role[0].toUpperCase() + role.slice(1);

/**
 * The active shelter's team: invite staff and administrators by single-use
 * code, see pending invitations, and change roles of people already on the
 * team. Everything is scoped to the active shelter on the server.
 */
export function TeamSection({ shelterName, onAction }: { shelterName: string; onAction: (a: Action) => void }) {
  const { user, activeShelterId: shelter, demoDataEnabled } = useAuth();
  const client = useQueryClient();
  const scope = [demoDataEnabled ? 'demo' : 'live', user?.id, shelter];
  const members = useQuery({ queryKey: ['shelter-members', ...scope], enabled: !!shelter,
    queryFn: async (): Promise<ShelterMember[]> => demoDataEnabled
      // Sample team: the demo's fictional profiles; no live accounts involved.
      ? (await api.profiles()).filter(p => p.memberships?.some(m => m.role !== 'adopter')).map(p => ({ user_id: p.id,
          full_name: p.full_name, roles: (p.memberships ?? []).map(m => m.role).filter(r => r !== 'adopter') }))
      : teamApi.members(shelter!) });
  const invitations = useQuery({ queryKey: ['shelter-invitations', ...scope], enabled: !!shelter && !demoDataEnabled,
    queryFn: () => teamApi.invitations(shelter!) });
  const [role, setRole] = useState<InvitationRole>('staff');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [created, setCreated] = useState<CreatedInvitation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function invite() {
    if (!shelter) return;
    setBusy(true); setError('');
    try {
      setCreated(await teamApi.invite(shelter, role, email, note));
      setEmail(''); setNote('');
      await client.invalidateQueries({ queryKey: ['shelter-invitations'] });
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setError('');
    try { await teamApi.revoke(id); await client.invalidateQueries({ queryKey: ['shelter-invitations'] }); }
    catch (e) { setError(errorMessage(e)); }
  }
  const share = (value: CreatedInvitation) => void Share.share({ message:
    `You're invited to join ${shelterName} on PawLink as ${roleLabel(value.role).toLowerCase()}. In PawLink, open Settings › Join a shelter team and enter this code: ${value.code}. It expires ${new Date(value.expires_at).toLocaleDateString()}.` });

  if (!shelter) return <Notice tone="attention">Choose an active shelter in Settings to manage its team.</Notice>;
  return <View style={{ gap: space.xxl }}>
    <View style={{ gap: space.lg }}>
      <SectionHeader title={`Invite to ${shelterName}`} />
      {demoDataEnabled ? <Notice tone="attention">
        Invitations add real people to a real shelter, so they are only available with live data. Turn off the Project demo in Settings to invite staff.
      </Notice> : <Card>
        <Body>Create a single-use code for someone you have verified. It works for 7 days, only with a saved account, and only for {shelterName}.</Body>
        <Choices label="Role" value={role} onChange={value => setRole(value as InvitationRole)}
          options={[{ label: 'Staff', value: 'staff' }, { label: 'Administrator', value: 'admin' }]} />
        <Field label="Their email (optional)" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" maxLength={254} hint="If set, only an account with this email can use the code." />
        <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={200} />
        {!!error && <Notice tone="error">{error}</Notice>}
        <Button loading={busy} onPress={() => void invite()} icon="person-add-outline">Create invitation</Button>
        {created && <Notice tone="success">
          Invitation code for a new {roleLabel(created.role).toLowerCase()}: {created.code}. It is shown only now. Share it privately.
        </Notice>}
        {created && <Button variant="secondary" icon="share-outline" onPress={() => share(created)}>Share invitation</Button>}
      </Card>}
    </View>

    {!demoDataEnabled && <View style={{ gap: space.lg }}>
      <SectionHeader title="Invitations" count={invitations.data?.filter(i => i.status === 'pending').length ?? 0} countLabel="pending" />
      {invitations.isLoading ? <SkeletonList /> : invitations.error ? <ErrorState error={invitations.error} />
        : invitations.data?.length ? invitations.data.map(item => <Card key={item.id}>
          <CardHeader title={`${roleLabel(item.role)}${item.email ? ` · ${item.email}` : ''}`}
            meta={item.status === 'accepted' ? `Accepted by ${item.accepted_name ?? 'a member'}`
              : item.status === 'pending' ? `Expires ${new Date(item.expires_at).toLocaleDateString()}`
              : `Created ${new Date(item.created_at).toLocaleDateString()}`}
            badges={<Badge value={item.status} />} />
          {!!item.note && <Body>{item.note}</Body>}
          {item.status === 'pending' && <View style={[styles.row, { gap: space.sm }]}>
            <Button small variant="danger" onPress={() => void revoke(item.id)}>Revoke invitation</Button>
          </View>}
        </Card>) : <Empty title="No invitations yet." body="Invitations you create for this shelter appear here." />}
    </View>}

    <View style={{ gap: space.lg }}>
      <SectionHeader title={`${shelterName} team`} count={members.data?.length ?? 0} countLabel="people" />
      <Notice tone="attention">Role changes apply only to {shelterName} and take effect on the person's next request.</Notice>
      {members.isLoading ? <SkeletonList /> : members.error ? <ErrorState error={members.error} />
        : members.data?.length ? members.data.map(member => <Card key={member.user_id}>
          <CardHeader title={member.full_name} badges={<View style={[styles.row, { gap: 6 }]}>
            {member.roles.map(r => <Badge key={r} value={r} />)}</View>} />
          <View style={[styles.row, { gap: space.sm, flexWrap: 'wrap' }]}>
            {(['volunteer', 'staff', 'admin'] as const).map(r => {
              const has = member.roles.includes(r);
              return <Button key={r} small variant={has ? 'danger' : 'secondary'} disabled={member.user_id === user?.id && r === 'admin' && has}
                onPress={() => onAction({ command: 'set_member_role',
                  title: `${has ? 'Remove' : 'Give'} ${roleLabel(r).toLowerCase()} access for ${member.full_name}`,
                  args: { p_user_id: member.user_id, p_role: r, p_grant: !has, p_shelter: shelter } })}>
                {has ? `Remove ${r}` : `Make ${r}`}
              </Button>;
            })}
          </View>
        </Card>) : <Empty title="No team members yet." body="Invite staff above, or approve volunteer requests." />}
    </View>
  </View>;
}
