import React from 'react';
import {
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Link, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { colors, contactEmail, serif } from '../lib/theme';
import { errorMessage } from '../modules/pets/api';

// React Native Web activates non-button roles with Enter, but not Space.
// Supply the standard Space behavior for our checkbox and radio controls.
function spaceActivation(activate: () => void) {
  return Platform.OS === 'web'
    ? {
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === ' ') {
            event.preventDefault();
            activate();
          }
        },
      }
    : {};
}

export const styles = StyleSheet.create({
  body: { fontSize: 15, lineHeight: 24, color: colors.muted },
  title: { fontFamily: serif, fontSize: 40, lineHeight: 48, color: colors.ink },
  h2: { fontFamily: serif, fontSize: 28, lineHeight: 35, color: colors.ink },
  h3: { fontSize: 18, fontWeight: '600', color: colors.ink },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 8 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 24,
    borderColor: colors.line,
    borderWidth: 1,
    gap: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
});
export function Icon({
  name,
  size = 20,
  color = colors.ink,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} accessible={false} aria-hidden={true} />;
}
export function Body({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.ComponentProps<typeof Text>['style'];
}) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}
export function Heading({ children, level = 1 }: { children: React.ReactNode; level?: 1 | 2 | 3 }) {
  return (
    <Text
      accessibilityRole="header"
      aria-level={level}
      style={level === 1 ? styles.title : level === 2 ? styles.h2 : styles.h3}
    >
      {children}
    </Text>
  );
}
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        color: colors.green,
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 2,
        lineHeight: 18,
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  children,
  onPress,
  href,
  variant = 'primary',
  icon,
  disabled,
  loading,
  small = false,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  href?: Href;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
}) {
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? colors.error : colors.green;
  const control = (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={{
        minHeight: small ? 42 : 48,
        paddingVertical: small ? 9 : 13,
        paddingHorizontal: small ? 15 : 22,
        borderRadius: 10,
        backgroundColor:
          variant === 'primary'
            ? colors.green
            : variant === 'secondary'
              ? colors.pale
              : variant === 'danger'
                ? '#FAECE9'
                : 'transparent',
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderColor: colors.line,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        opacity: disabled || loading ? 0.5 : 1,
      }}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : icon ? (
        <Icon name={icon} size={17} color={fg} />
      ) : null}
      <Text style={{ fontSize: 14, fontWeight: '600', color: fg }}>{children}</Text>
    </Pressable>
  );
  return href && !disabled ? (
    <Link href={href} asChild>
      {control}
    </Link>
  ) : (
    control
  );
}
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function Badge({ value }: { value: string }) {
  const positive = [
    'in_care',
    'published',
    'approved',
    'placement_completed',
    'resolved',
    'completed',
  ].includes(value);
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        backgroundColor: positive ? colors.pale : '#F6EEE2',
      }}
    >
      <Text
        style={{
          fontSize: 11,
          fontWeight: '600',
          color: positive ? colors.green : '#7C6140',
          textTransform: 'capitalize',
        }}
      >
        {value === 'in_care' ? 'Available for adoption' : value.replaceAll('_', ' ')}
      </Text>
    </View>
  );
}
export function Field({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#91998F"
        {...props}
        style={[
          styles.input,
          props.multiline && { minHeight: 110, textAlignVertical: 'top' },
          error && { borderColor: colors.error },
          props.style,
        ]}
      />
      {!!hint && <Body style={{ fontSize: 12 }}>{hint}</Body>}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 12, marginTop: 4 }}>
          {error}
        </Text>
      )}
    </View>
  );
}
export function FormField<T extends FieldValues>({
  control,
  name,
  ...props
}: { control: Control<T>; name: Path<T> } & React.ComponentProps<typeof Field>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          {...props}
          value={String(field.value ?? '')}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      {...spaceActivation(() => onChange(!checked))}
      onPress={() => onChange(!checked)}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        minHeight: 44,
        paddingVertical: 10,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 5,
          borderWidth: 1,
          borderColor: checked ? colors.green : colors.muted,
          backgroundColor: checked ? colors.green : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!!checked && <Icon name="checkmark" size={16} color="white" />}
      </View>
      <Text style={[styles.body, { flex: 1, fontSize: 14, lineHeight: 22 }]}>{label}</Text>
    </Pressable>
  );
}
export function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={{ gap: 9 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === o.value }}
            aria-checked={value === o.value}
            {...spaceActivation(() => onChange(o.value))}
            onPress={() => onChange(o.value)}
            style={{
              paddingHorizontal: 13,
              paddingVertical: 11,
              minHeight: 44,
              borderRadius: 9,
              borderWidth: 1,
              borderColor: value === o.value ? colors.green : colors.line,
              backgroundColor: value === o.value ? colors.pale : colors.surface,
            }}
          >
            <Text style={{ fontSize: 13, color: colors.ink }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function Notice({
  children,
  tone = 'info',
}: {
  children: React.ReactNode;
  tone?: 'info' | 'error' | 'success';
}) {
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={{
        backgroundColor: tone === 'error' ? '#FBEEEA' : colors.pale,
        borderRadius: 12,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
      }}
    >
      <Icon
        name={
          tone === 'error'
            ? 'alert-circle-outline'
            : tone === 'success'
              ? 'checkmark-circle-outline'
              : 'information-circle-outline'
        }
        color={tone === 'error' ? colors.error : colors.green}
      />
      <Text
        style={[
          styles.body,
          { fontSize: 14, flex: 1, color: tone === 'error' ? colors.error : colors.green },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}
export function Loading() {
  return (
    <View style={{ padding: 64, alignItems: 'center', gap: 16 }}>
      <ActivityIndicator color={colors.green} />
      <Body>Just a moment…</Body>
    </View>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <Card>
      <Notice tone="error">{errorMessage(error)}</Notice>
      {!!retry && (
        <Button variant="secondary" onPress={retry}>
          Try again
        </Button>
      )}
    </Card>
  );
}
export function Empty({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <Card style={{ padding: 36, alignItems: 'center' }}>
      <Icon name="leaf-outline" size={34} color={colors.green} />
      <Heading level={3}>{title}</Heading>
      <Body style={{ textAlign: 'center', maxWidth: 440 }}>{body}</Body>
      {children}
    </Card>
  );
}
export function Page({
  children,
  narrow = false,
}: {
  children: React.ReactNode;
  narrow?: boolean;
}) {
  const { width } = useWindowDimensions();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            width: '100%',
            maxWidth: narrow ? 780 : 1200,
            alignSelf: 'center',
            paddingHorizontal: width < 600 ? 20 : 40,
            paddingTop: width < 600 ? 28 : 48,
            paddingBottom: 64,
            gap: 28,
          }}
        >
          {children}
        </View>
        <Footer />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Footer() {
  return (
    <View
      style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 28, marginTop: 'auto' }}
    >
      <View style={{ maxWidth: 1120, width: '100%', alignSelf: 'center', gap: 16 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={{ fontFamily: serif, fontSize: 23, color: colors.ink }}>Kindred.</Text>
          <View style={styles.row}>
            <Link href="/about" style={styles.body}>
              Our shelter
            </Link>
            <Link href="/privacy" style={styles.body}>
              Privacy
            </Link>
            <Link href={`mailto:${contactEmail}` as Href} style={styles.body}>
              Contact us
            </Link>
          </View>
        </View>
        <Body style={{ fontSize: 12 }}>
          A little kindness changes a life. Single-shelter adoption and rescue support.
        </Body>
        <Body style={{ fontSize: 11 }}>
          This platform is not an emergency service. For immediate danger, contact local emergency
          or animal welfare services.
        </Body>
      </View>
    </View>
  );
}
export function TitleBlock({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={{ gap: 12 }}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <Heading>{title}</Heading>
      {!!subtitle && <Body style={{ maxWidth: 680 }}>{subtitle}</Body>}
    </View>
  );
}
