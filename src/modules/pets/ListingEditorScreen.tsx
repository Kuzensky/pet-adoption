import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { api, errorMessage } from './api';
import { listingSchema, type ListingInput } from './schemas';
import { useAuth } from '../auth/provider';
import {
  Page,
  Card,
  FormField,
  Choices,
  Field,
  Body,
  Button,
  Notice,
  Loading,
  SkeletonList,
  Empty,
  ErrorState,
  Heading,
  SectionHeader,
  styles,
} from '../../components/ui';
import { Workspace } from '../../components/Workspace';
import { dashboardGroups, workspaceLinks } from '../administration/navigation';
import { colors, radius, space } from '../../lib/theme';
import { useTheme } from '../../lib/appearance';
import { rescueApi } from '../rescue/api';
import { demo } from './demo';
import { microchipOptions, spayNeuterOptions, vaccinationOptions } from './health';
import { isDemo } from '../../lib/supabase';

const defaults: ListingInput = {
  name: '',
  species: 'dog',
  breed: 'Mixed breed',
  age_group: 'young',
  age_label: '',
  size: 'medium',
  sex: 'unknown',
  description: '',
  care_requirements: '',
  temperament: '',
  vaccination_status: 'unknown',
  spay_neuter_status: 'unknown',
  microchipped: 'unknown',
  health_summary: '',
  health_checked_on: '',
  internal_notes: '',
  medical_notes: '',
};

export default function ListingEditorScreen() {
  useTheme();
  const { id, rescue } = useLocalSearchParams<{ id: string; rescue?: string }>();
  const isNew = id === 'new';
  const { user, loading, signOut, activeShelterId, demoDataEnabled } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const staff = !!user?.roles.some((r) => r === 'staff' || r === 'admin');
  const rescueSource = useQuery({queryKey:['rescue-journey',demoDataEnabled?'demo':'live',user?.id,rescue],enabled:staff&&isNew&&!!rescue,
    queryFn:()=>rescueApi.report({userId:user!.id,demo:isDemo||demoDataEnabled,staff:true},rescue!)});
  const query = useQuery({
    queryKey: ['listings', demoDataEnabled || isDemo ? 'demo' : 'live', user?.id, activeShelterId],
    queryFn: () => api.listings(activeShelterId ?? undefined),
    enabled: staff && !isNew,
  });
  const pet = query.data?.find((p) => p.id === id);
  const form = useForm<ListingInput>({
    resolver: zodResolver(listingSchema),
    defaultValues: defaults,
  });
  const [reason, setReason] = useState('');
  const [alt, setAlt] = useState('');
  const [success, setSuccess] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (pet) {
      form.reset({ ...defaults, ...pet, temperament: pet.temperament.join(', '),
        vaccination_status: pet.vaccination_status ?? 'unknown', spay_neuter_status: pet.spay_neuter_status ?? 'unknown',
        microchipped: pet.microchipped ?? 'unknown', health_summary: pet.health_summary ?? '',
        health_checked_on: pet.health_checked_on?.slice(0, 10) ?? '' });
      setAlt(`${pet.name} at the shelter`);
    }
  }, [pet?.id, pet?.version]);
  const save = useMutation({
    mutationFn: async (data: ListingInput) => {
      const normalized = {
        ...data,
        organization_id: rescueSource.data?.shelter.id ?? activeShelterId,
        temperament: data.temperament
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      if (normalized.temperament.length > 8) throw new Error('Use at most eight temperament tags.');
      if (isNew && rescue) {
        if (!rescueSource.data?.can_manage) throw new Error('Open an authorized resolved report before recording intake.');
        if (isDemo || demoDataEnabled) {
          if (rescueSource.data.report.status!=='resolved') throw new Error('Resolve the rescue before recording animal intake.');
          const created = rescueSource.data.intake_listing_id ?? await api.command('create_animal_and_listing', { p_data: normalized }, user?.id);
          const report = demo.rescues.find(r => r.id === rescue);
          if (report) report.intake_listing_id = String(created);
          return created;
        }
        return api.command('intake_rescued_animal', {p_report:rescue,p_data:normalized},user?.id);
      }
      if (isNew) return api.command('create_animal_and_listing', { p_data: normalized }, user?.id);
      if (reason.trim().length < 5) throw new Error('Explain the listing change.');
      return api.command(
        'edit_listing',
        { p_id: id, p_version: pet?.version, p_data: normalized, p_reason: reason },
        user?.id,
      );
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries();
      setSuccess(
        'Draft saved. Add photos, then submit it for administrator review from the dashboard.',
      );
      if (isNew)
        router.replace({ pathname: '/staff/listings/[id]', params: { id: String(result) } });
    },
  });
  async function upload() {
    setPhotoError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw new Error('Photo library permission is needed to select a pet photo.');
      if (!alt.trim()) throw new Error('Add a short photo description first.');
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
        exif: false,
      });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
        throw new Error('Choose a photo smaller than 5 MB.');
      setUploading(true);
      await api.uploadPhoto(id, asset.uri, alt);
      await queryClient.invalidateQueries({ queryKey: ['listings'] });
      setSuccess('Photo uploaded. Original metadata has been removed by the server.');
    } catch (e) {
      setPhotoError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }
  if (loading || (!isNew && query.isLoading && staff) || (!!rescue && staff && rescueSource.isPending))
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (!staff)
    return (
      <Page>
        <Empty
          title="Shelter staff access required"
          body="Only approved staff or administrators can manage animal intake and listing drafts."
        >
          <Button href="/auth">Sign in</Button>
        </Empty>
      </Page>
    );
  if (rescue && (rescueSource.error || !rescueSource.data?.can_manage)) return <Page><ErrorState error={rescueSource.error ?? new Error('Staff access for the receiving shelter is required.')} /></Page>;
  if (query.error)
    return (
      <Page>
        <ErrorState error={query.error} />
      </Page>
    );
  if (!isNew && !pet)
    return (
      <Page>
        <Empty
          title="Listing not found"
          body="Return to the shelter dashboard to choose a listing."
        >
          <Button href="/dashboard">Dashboard</Button>
        </Empty>
      </Page>
    );
  return (
    <Workspace
      title={isNew ? 'Intake a pet' : `Edit ${pet?.name}`}
      subtitle="Public listing fields and private intake notes are stored separately."
      groups={dashboardGroups(user?.roles ?? [])}
      links={workspaceLinks}
      // The editor is a detail view of Shelter pets; navigating away returns to
      // the dashboard on the section that was chosen.
      activeKey="pets"
      onNavigate={(view) => router.push({ pathname: '/dashboard', params: { view } })}
      account={{
        name: user?.name ?? 'Friend',
        email: user?.email,
        roles: user?.roles ?? [],
        onSignOut: () => void signOut().catch(() => {}),
      }}
    >
      <View style={{ alignItems: 'flex-start' }}>
        <Button href="/dashboard" variant="ghost" icon="arrow-back" small>
          Back to shelter dashboard
        </Button>
      </View>

      <SectionHeader
        title={isNew ? 'Welcome a new little resident.' : `A new chapter for ${pet?.name}.`}
        subtitle="Only approved listings can be seen by visitors."
      />

      {pet?.status === 'published' && (
        <Notice tone="attention">
          Saving changes removes this listing from the public catalog until it is submitted and
          approved again. Existing applications remain on record.
        </Notice>
      )}
      {!!success && <Notice tone="success">{success}</Notice>}

      <View style={{ maxWidth: 760, gap: space.xxl }}>
        <Card>
          <Heading level={2}>Their public story</Heading>
          <FormField control={form.control} name="name" label="Pet’s name" required />
          <FormField control={form.control} name="breed" label="Breed or mix" required />
          <View style={{ gap: space.lg }}>
            {[
              { name: 'species', label: 'Species', options: ['dog', 'cat', 'other'] },
              {
                name: 'age_group',
                label: 'Age group',
                options: ['baby', 'young', 'adult', 'senior'],
              },
              { name: 'size', label: 'Size', options: ['small', 'medium', 'large'] },
              { name: 'sex', label: 'Sex', options: ['female', 'male', 'unknown'] },
            ].map((f) => (
              <Controller
                key={f.name}
                control={form.control}
                name={f.name as 'species'}
                render={({ field }) => (
                  <Choices
                    label={f.label}
                    value={field.value}
                    onChange={field.onChange}
                    options={f.options.map((v) => ({ label: v, value: v }))}
                  />
                )}
              />
            ))}
          </View>
          <FormField
            control={form.control}
            name="age_label"
            label="Age shown on profile"
            placeholder="e.g. About 2 years"
            required
          />
          <FormField
            control={form.control}
            name="description"
            label="Their story"
            multiline
            required
            placeholder="Help adopters get to know their personality and daily life…"
          />
          <FormField
            control={form.control}
            name="temperament"
            label="Temperament tags"
            placeholder="Gentle, Playful, Curious"
            hint="Separate up to eight short tags with commas."
          />
          <FormField
            control={form.control}
            name="care_requirements"
            label="Public care requirements"
            multiline
            required
            placeholder="What kind of home, routine, and support would help this pet thrive?"
          />
        </Card>

        <Card>
          <Heading level={2}>Public health</Heading>
          <Body>Adopters see these facts on the pet’s page. Only publish what the shelter has confirmed; anything left as “Not shared” stays hidden. Private medical notes are kept separately.</Body>
          {([
            { name: 'vaccination_status', label: 'Vaccinations', options: vaccinationOptions },
            { name: 'spay_neuter_status', label: 'Spayed or neutered', options: spayNeuterOptions },
            { name: 'microchipped', label: 'Microchipped', options: microchipOptions },
          ] as const).map((f) => (
            <Controller key={f.name} control={form.control} name={f.name}
              render={({ field }) => <Choices label={f.label} value={field.value} onChange={field.onChange}
                options={f.options.map(o => ({ label: o.label, value: o.value }))} />} />
          ))}
          <FormField control={form.control} name="health_checked_on" label="Last health check (optional)"
            placeholder="YYYY-MM-DD" autoCapitalize="none" autoCorrect={false} />
          <FormField control={form.control} name="health_summary" label="Public health summary (optional)" multiline
            placeholder="For example: healthy at intake, on a sensitive-stomach diet."
            hint="Shown to adopters. Keep diagnoses, medication details and other private notes out of this summary." />
        </Card>

        {!!isNew && (
          <Card tone="attention">
            <Heading level={2}>Private intake record</Heading>
            <Notice tone="attention">
              These notes are for authorized shelter staff. They never appear in the public catalog.
            </Notice>
            <FormField
              control={form.control}
              name="internal_notes"
              label="Internal intake / custody notes"
              multiline
            />
            <FormField
              control={form.control}
              name="medical_notes"
              label="Private medical summary"
              multiline
            />
          </Card>
        )}

        {!isNew && (
          <Card>
            <Heading level={2}>Why are you changing this listing?</Heading>
            <Field
              label="Reason for this listing change"
              value={reason}
              onChangeText={setReason}
              required
              multiline
              hint="At least five characters. This note is recorded in the listing history."
            />
          </Card>
        )}

        {!!save.error && <Notice tone="error">{errorMessage(save.error)}</Notice>}
        <View style={{ alignItems: 'flex-start' }}>
          <Button loading={save.isPending} onPress={form.handleSubmit((data) => save.mutate(data))}>
            {isNew ? 'Create animal & save draft' : 'Save changes as draft'}
          </Button>
        </View>

        {!isNew && pet && <PrivateCareRecord animalId={pet.animal_id} />}

        {!isNew && (
          <Card>
            <Heading level={2}>Profile photos</Heading>
            <Body style={{ fontSize: 14 }}>
              Up to six JPEG or PNG images, 5 MB and 12 megapixels each. The server re-encodes
              photos to remove hidden metadata. Add photos while the listing is a draft.
            </Body>
            {!!pet?.media.length && (
              <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap' }}>
                {pet.media.map((m, i) => (
                  <Image
                    key={m.path || i}
                    source={{ uri: m.url }}
                    accessibilityLabel={m.alt_text}
                    style={{
                      width: 132,
                      aspectRatio: 4 / 3,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.line,
                    }}
                  />
                ))}
              </View>
            )}
            <Field
              label="Description of the next photo"
              value={alt}
              onChangeText={setAlt}
              maxLength={160}
              placeholder="Milo sitting in the shelter garden"
              hint="Describes the photo for adopters using a screen reader."
            />
            {!!photoError && <Notice tone="error">{photoError}</Notice>}
            <View style={[styles.row, { gap: space.md }]}>
              <Button
                loading={uploading}
                disabled={pet?.status !== 'draft' || (pet?.media.length ?? 0) >= 6}
                variant="secondary"
                icon="image-outline"
                onPress={() => void upload()}
              >
                Choose & upload a photo
              </Button>
              <Button href="/dashboard">Return to dashboard for review</Button>
            </View>
          </Card>
        )}
      </View>
    </Workspace>
  );
}

function PrivateCareRecord({ animalId }: { animalId: string }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [notes, setNotes] = useState('');
  const [medical, setMedical] = useState('');
  const [reason, setReason] = useState('');
  const query = useQuery({
    queryKey: ['careRecord', animalId],
    queryFn: () => api.privateRecord(animalId),
  });
  const save = useMutation({
    mutationFn: () =>
      api.command(
        'update_animal_care_record',
        { p_id: animalId, p_internal_notes: notes, p_medical_notes: medical, p_reason: reason },
        user?.id,
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: ['careRecord', animalId] }),
  });
  useEffect(() => {
    if (query.data) {
      setNotes(query.data.internal_notes);
      setMedical(query.data.medical_summaries?.notes ?? '');
    }
  }, [query.data]);
  if (query.isLoading) return <SkeletonList rows={1} />;
  if (query.error) return <ErrorState error={query.error} />;
  return (
    <Card tone="attention">
      <Heading level={2}>Private care record</Heading>
      <Notice tone="attention">
        Only authorized shelter staff can read these records. Updating private notes does not change
        the public listing.
      </Notice>
      <Field
        label="Internal intake / custody notes"
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={10000}
      />
      <Field
        label="Private medical summary"
        value={medical}
        onChangeText={setMedical}
        multiline
        maxLength={10000}
      />
      <Field
        label="Reason for the private record change"
        value={reason}
        onChangeText={setReason}
        required
      />
      {!!save.error && <Notice tone="error">{errorMessage(save.error)}</Notice>}
      {save.isSuccess && <Notice tone="success">Private care record saved.</Notice>}
      <View style={{ alignItems: 'flex-start' }}>
        <Button
          variant="secondary"
          loading={save.isPending}
          disabled={reason.trim().length < 5}
          onPress={() => save.mutate()}
        >
          Save private care record
        </Button>
      </View>
    </Card>
  );
}
