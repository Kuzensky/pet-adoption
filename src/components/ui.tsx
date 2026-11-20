import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  useWindowDimensions,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Link, usePathname, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import {
  bp,
  colors,
  contactEmail,
  display,
  motion,
  radius,
  serif,
  shadow,
  space,
  transition,
  useEscape,
  useInteraction,
  useLayout,
  themedStyles,
} from '../lib/theme';
import { useTheme } from '../lib/appearance';
import { errorMessage } from '../modules/pets/api';
import { NativeText } from './NativeTypography';
import Animated from 'react-native-reanimated';
import { PressScale, rise } from './motion';

const Text = Platform.OS === 'web' ? RNText : NativeText;

// React Native Web activates non-button roles with Enter, but not Space.
// Supply the standard Space behavior for our checkbox and radio controls.
function spaceActivation(activate: () => void): Pick<PressableProps, 'onKeyDown'> {
  return Platform.OS === 'web'
    ? {
        onKeyDown: (event) => {
          if (('key' in event ? event.key : event.nativeEvent.key) === ' ') {
            event.preventDefault();
            activate();
          }
        },
      }
    : {};
}

export const styles = themedStyles(() => StyleSheet.create({
  body: { fontSize: 15, lineHeight: 23, color: colors.muted },
  title: {
    fontFamily: display,
    fontSize: 28,
    lineHeight: 34,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  h2: { fontFamily: display, fontSize: 20, lineHeight: 26, color: colors.ink },
  h3: { fontSize: 16, fontWeight: '600', lineHeight: 24, color: colors.ink },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.sm },
  // Cards are filled surfaces with no outline or shadow.
  card: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  input: {
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    minHeight: 46,
    fontSize: 15,
    fontFamily: Platform.OS === 'web' ? undefined : 'Inter_400Regular',
    color: colors.ink,
    // A filled box with a hairline border stays visible on both the page and white cards.
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  overline: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, lineHeight: 16 },
}));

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
  const { width } = useWindowDimensions();
  const compact = width < bp.sm;
  return (
    <RNText
      accessibilityRole="header"
      aria-level={level}
      style={[
        level === 1 ? styles.title : level === 2 ? styles.h2 : styles.h3,
        compact && level === 1 && { fontSize: 24, lineHeight: 30 },
        compact && level === 2 && { fontSize: 18, lineHeight: 24 },
      ]}
    >
      {children}
    </RNText>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <Text style={[styles.overline, { color: colors.primary }]}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

const buttonTones = themedStyles((): Record<
  ButtonVariant,
  { bg: string; hover: string; fg: string; border: string }
> => ({
  primary: {
    bg: colors.primary,
    hover: colors.primaryHover,
    fg: colors.onPrimary,
    border: 'transparent',
  },
  secondary: {
    bg: colors.surfaceAlt,
    hover: colors.line,
    fg: colors.ink,
    border: 'transparent',
  },
  ghost: {
    bg: 'transparent',
    hover: colors.primarySoft,
    fg: colors.primary,
    border: 'transparent',
  },
  danger: {
    bg: colors.dangerSoft,
    hover: colors.highlightSoft,
    fg: colors.danger,
    border: 'transparent',
  },
  // Approval actions use the same high-contrast blue as other primary actions.
  success: { bg: colors.primary, hover: colors.primaryHover, fg: colors.onPrimary, border: 'transparent' },
}));

export function Button({
  children,
  onPress,
  href,
  variant = 'primary',
  icon,
  disabled,
  loading,
  small = false,
  fullWidth = false,
  accessibilityLabel,
  pill = false,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  href?: Href;
  variant?: ButtonVariant;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  pill?: boolean;
}) {
  const tone = buttonTones[variant];
  const iconOnly = children === undefined;
  const { active, handlers } = useInteraction();
  const control = (
    <PressScale haptic={false}
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      {...handlers}
      // Flattened, not an array: expo-router's <Link asChild> clones this
      // Pressable onto an anchor and only forwards a single style object.
      style={StyleSheet.flatten([
        {
          minHeight: 44,
          paddingVertical: small ? 9 : 11,
          paddingHorizontal: iconOnly ? 10 : small ? 14 : 18,
          borderRadius: pill ? radius.pill : radius.sm,
          backgroundColor: active ? tone.hover : tone.bg,
          borderWidth: tone.border === 'transparent' ? 0 : 1,
          borderColor: tone.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          gap: space.sm,
          opacity: disabled || loading ? 0.5 : 1,
        },
        transition('background-color, border-color', motion.fast),
      ])}
    >
      {loading ? (
        <ActivityIndicator color={tone.fg} size="small" />
      ) : icon ? (
        <Icon name={icon} size={17} color={tone.fg} />
      ) : null}
      {!iconOnly && (
        <Text style={{ fontSize: 14, fontWeight: '600', color: tone.fg }}>{children}</Text>
      )}
    </PressScale>
  );
  return href && !disabled ? (
    <Link href={href} asChild>
      {control}
    </Link>
  ) : (
    control
  );
}

export type Tone = 'neutral' | 'info' | 'attention' | 'success' | 'danger';

const tonePalette = themedStyles((): Record<Tone, { bg: string; fg: string; border: string; dot: string }> => ({
  neutral: { bg: colors.surfaceAlt, fg: colors.ink, border: colors.line, dot: colors.ink },
  info: {
    bg: colors.primarySoft,
    fg: colors.primaryHover,
    border: colors.primaryBorder,
    dot: colors.primary,
  },
  attention: {
    bg: colors.attentionSoft,
    fg: colors.highlightInk,
    border: colors.highlightBorder,
    dot: colors.ink,
  },
  success: {
    bg: colors.successSoft,
    fg: colors.successInk,
    border: colors.successBorder,
    dot: colors.success,
  },
  danger: {
    bg: colors.dangerSoft,
    fg: colors.danger,
    border: colors.dangerBorder,
    dot: colors.danger,
  },
}));

// Maps the statuses the system already uses onto badge tones. No status value is
// renamed or invented here; unrecognized values fall back to neutral so audit
// actions and temperament tags render sensibly.
const statusTones: Record<string, Tone> = {
  draft: 'neutral',
  withdrawn: 'neutral',
  closed: 'neutral',
  unknown: 'neutral',
  adopter: 'neutral',
  low: 'neutral',
  normal: 'neutral',
  submitted: 'info',
  new: 'info',
  offered: 'info',
  in_progress: 'info',
  staff: 'info',
  admin: 'info',
  volunteer: 'info',
  pending: 'attention',
  pending_review: 'attention',
  under_review: 'attention',
  interview: 'attention',
  on_hold: 'attention',
  triaged: 'attention',
  urgent: 'attention',
  in_care: 'success',
  published: 'success',
  approved: 'success',
  placement_completed: 'success',
  resolved: 'success',
  completed: 'success',
  accepted: 'success',
  rejected: 'danger',
  declined: 'danger',
  placement_failed: 'danger',
};

export function statusTone(value: string): Tone {
  return statusTones[value] ?? 'neutral';
}

/**
 * The single status badge. Its text node is always the raw status string so
 * status stays greppable and readable without color; the leading dot is the
 * non-color indicator.
 */
export function Badge({ value, tone }: { value: string; tone?: Tone }) {
  const palette = tonePalette[tone ?? statusTone(value)];
  const friendly = value === 'in_care';
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: space.sm + 2,
        paddingVertical: 4,
        borderRadius: radius.pill,
        backgroundColor: palette.bg,
        maxWidth: '100%',
      }}
    >
      <View
        style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.dot }}
        aria-hidden={true}
      />
      <Text
        style={{
          fontSize: 12,
          fontWeight: '600',
          lineHeight: 17,
          color: palette.fg,
          // Raw status strings are lowercase and are cased by CSS so the text
          // node itself stays exactly the status value. The already-written
          // friendly label is left alone.
          textTransform: friendly ? 'none' : 'capitalize',
          flexShrink: 1,
        }}
      >
        {value === 'in_care' ? 'Available for adoption' : value.replaceAll('_', ' ')}
      </Text>
    </View>
  );
}

export function Card({
  children,
  style,
  tone,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  tone?: Exclude<Tone, 'neutral'>;
}) {
  const accent = tone ? tonePalette[tone] : null;
  return (
    <View
      style={[styles.card, accent && { backgroundColor: accent.bg }, style]}
    >
      {children}
    </View>
  );
}

/** Card header: title on the left, badges or actions on the right. */
export function CardHeader({
  title,
  meta,
  badges,
  actions,
}: {
  title: string;
  meta?: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        gap: space.md,
      }}
    >
      <View style={{ gap: 2, flexShrink: 1, minWidth: 0 }}>
        <Heading level={3}>{title}</Heading>
        {!!meta && <Text style={{ fontSize: 12, color: colors.muted }}>{meta}</Text>}
      </View>
      {(badges || actions) && (
        <View
          style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}
        >
          {badges}
          {actions}
        </View>
      )}
    </View>
  );
}

/** Section title with an optional count derived from the data already on screen. */
export function SectionHeader({
  title,
  subtitle,
  count,
  countLabel,
  tone = 'neutral',
  actions,
}: {
  title: string;
  subtitle?: string;
  count?: number;
  countLabel?: string;
  tone?: Tone;
  actions?: React.ReactNode;
}) {
  const palette = tonePalette[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        flexWrap: 'wrap',
        gap: space.md,
      }}
    >
      <View style={{ gap: 6, flexShrink: 1, minWidth: 0 }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}
        >
          <Heading level={2}>{title}</Heading>
          {count !== undefined && (
            <View
              style={{
                paddingHorizontal: space.sm + 2,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: palette.bg,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: palette.fg }}>
                {countLabel ? `${count} ${countLabel}` : String(count)}
              </Text>
            </View>
          )}
        </View>
        {!!subtitle && <Body style={{ fontSize: 14, maxWidth: 640 }}>{subtitle}</Body>}
      </View>
      {actions}
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  required,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string; required?: boolean }) {
  const id = React.useId();
  const [focused, setFocused] = React.useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.label}>
        {label}
        {!!required && (
          <Text style={{ color: colors.danger }} aria-hidden={true}>
            {' *'}
          </Text>
        )}
      </Text>
      <TextInput
        // The accessible name stays exactly the visible label; `required` is
        // conveyed by aria-required and the asterisk, never by renaming.
        accessibilityLabel={label}
        aria-required={required}
        aria-describedby={describedBy}
        placeholderTextColor={colors.muted}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          props.multiline && { minHeight: 108, textAlignVertical: 'top', paddingTop: space.md },
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
          props.style,
        ]}
      />
      {!!hint && (
        <Text
          nativeID={hintId}
          style={[styles.body, { fontSize: 12, lineHeight: 18, marginTop: 4 }]}
        >
          {hint}
        </Text>
      )}
      {!!error && (
        <View
          style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 4 }}
          nativeID={errorId}
        >
          <Icon name="alert-circle" size={14} color={colors.danger} />
          <Text
            accessibilityRole="alert"
            style={{ color: colors.danger, fontSize: 12, lineHeight: 18, flexShrink: 1 }}
          >
            {error}
          </Text>
        </View>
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
    <PressScale haptic={false}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      {...spaceActivation(() => onChange(!checked))}
      onPress={() => onChange(!checked)}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space.md,
        minHeight: 44,
        paddingVertical: 10,
      }}
    >
      <View
        style={[
          {
            width: 22,
            height: 22,
            borderRadius: 6,
            borderWidth: checked ? 0 : 1,
            borderColor: colors.lineStrong,
            backgroundColor: checked ? colors.primary : colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 1,
          },
          transition('background-color, border-color', motion.fast),
        ]}
      >
        {!!checked && <Icon name="checkmark" size={15} color="white" />}
      </View>
      <Text style={[styles.body, { flex: 1, fontSize: 14, lineHeight: 22, color: colors.ink }]}>
        {label}
      </Text>
    </PressScale>
  );
}

function ChoiceOption({
  option,
  selected,
  onSelect,
}: {
  option: { label: string; value: string };
  selected: boolean;
  onSelect: () => void;
}) {
  const { hovered, handlers } = useInteraction();
  return (
    <PressScale haptic={false}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      {...spaceActivation(onSelect)}
      {...handlers}
      onPress={onSelect}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: space.md + 2,
          paddingVertical: 10,
          minHeight: 44,
          borderRadius: radius.pill,
          backgroundColor: selected
            ? colors.highlight
            : hovered
              ? colors.line
              : colors.surfaceAlt,
        },
        transition('background-color, border-color', motion.fast),
      ]}
    >
      {!!selected && <Icon name="checkmark" size={14} color={colors.onHighlight} />}
      <Text
        style={{
          fontSize: 13,
          fontWeight: selected ? '600' : '400',
          color: selected ? colors.onHighlight : colors.ink,
        }}
      >
        {option.label}
      </Text>
    </PressScale>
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
    <View style={{ gap: space.sm }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        {options.map((o) => (
          <ChoiceOption
            key={o.value}
            option={o}
            selected={value === o.value}
            onSelect={() => onChange(o.value)}
          />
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
  tone?: 'info' | 'attention' | 'error' | 'success';
}) {
  const key: Tone = tone === 'error' ? 'danger' : tone;
  const palette = tonePalette[key];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={{
        backgroundColor: palette.bg,
        borderRadius: radius.lg,
        padding: space.lg,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space.md,
      }}
    >
      <Icon
        name={
          tone === 'error'
            ? 'alert-circle-outline'
            : tone === 'success'
              ? 'checkmark-circle-outline'
              : tone === 'attention'
                ? 'warning-outline'
                : 'information-circle-outline'
        }
        size={18}
        color={palette.fg}
      />
      <Text style={[styles.body, { fontSize: 14, lineHeight: 21, flex: 1, color: palette.fg }]}>
        {children}
      </Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: space.xxxl * 2, alignItems: 'center', gap: space.lg }}>
      <ActivityIndicator color={colors.primary} />
      <Body>Just a moment…</Body>
    </View>
  );
}

/** Static placeholder block — deliberately unanimated so it needs no motion opt-out. */
export function Skeleton({
  height = 14,
  width = '100%',
}: {
  height?: number;
  width?: number | `${number}%`;
}) {
  return (
    <View
      aria-hidden={true}
      style={{ height, width, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}
    />
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <View style={{ gap: space.xl }} accessibilityLiveRegion="polite" aria-busy={true}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.card}>
          <Skeleton height={18} width="45%" />
          <Skeleton height={12} width="80%" />
          <Skeleton height={12} width="60%" />
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <Card>
      <Notice tone="error">{errorMessage(error)}</Notice>
      {!!retry && (
        <Button variant="secondary" icon="refresh-outline" onPress={retry}>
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
    <Card style={{ padding: space.xxxl, alignItems: 'center', gap: space.md }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: space.xs,
        }}
      >
        <Icon name="paw-outline" size={22} color={colors.primary} />
      </View>
      <Heading level={3}>{title}</Heading>
      <Body style={{ textAlign: 'center', maxWidth: 420, fontSize: 14 }}>{body}</Body>
      {!!children && (
        <View
          style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap', marginTop: space.sm }}
        >
          {children}
        </View>
      )}
    </Card>
  );
}

export type Column<T> = {
  key: string;
  header: string;
  /** Flex weight on wide screens. */
  flex?: number;
  align?: 'left' | 'right';
  /** `low` columns are dropped from the stacked mobile layout. */
  priority?: 'high' | 'low';
  render: (row: T) => React.ReactNode;
};

/**
 * Renders as a real table on wide screens and as stacked cards below `bp.md`,
 * so an operational list never forces the page to scroll sideways.
 */
export function DataTable<T>({
  columns,
  rows,
  keyExtractor,
  label,
}: {
  columns: Column<T>[];
  rows: T[];
  keyExtractor: (row: T) => string;
  label: string;
}) {
  const { isMobile } = useLayout();
  if (isMobile) {
    const visible = columns.filter((c) => c.priority !== 'low');
    return (
      <View style={{ gap: space.md }}>
        {rows.map((row) => (
          <Card key={keyExtractor(row)} style={{ gap: space.md, padding: space.lg }}>
            {visible.map((column) => (
              <View key={column.key} style={{ gap: 4 }}>
                <Text style={[styles.overline, { color: colors.muted }]}>
                  {column.header.toUpperCase()}
                </Text>
                <View style={{ alignItems: 'flex-start' }}>{column.render(row)}</View>
              </View>
            ))}
          </Card>
        ))}
      </View>
    );
  }
  return (
    <View
      role="table"
      aria-label={label}
      style={{
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        overflow: 'hidden',
        boxShadow: shadow.card,
      }}
    >
      <View
        role="row"
        style={{
          flexDirection: 'row',
          gap: space.lg,
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          backgroundColor: colors.surfaceAlt,
          borderBottomWidth: 1,
          borderBottomColor: colors.line,
        }}
      >
        {columns.map((column) => (
          <Text
            key={column.key}
            role="columnheader"
            style={[
              styles.overline,
              {
                color: colors.muted,
                flex: column.flex ?? 1,
                textAlign: column.align ?? 'left',
              },
            ]}
          >
            {column.header.toUpperCase()}
          </Text>
        ))}
      </View>
      {rows.map((row, index) => (
        <View
          key={keyExtractor(row)}
          role="row"
          style={{
            flexDirection: 'row',
            gap: space.lg,
            alignItems: 'center',
            paddingHorizontal: space.lg,
            paddingVertical: space.md,
            borderTopWidth: index === 0 ? 0 : 1,
            borderTopColor: colors.line,
            minHeight: 56,
          }}
        >
          {columns.map((column) => (
            <View
              key={column.key}
              role="cell"
              style={{
                flex: column.flex ?? 1,
                minWidth: 0,
                alignItems: column.align === 'right' ? 'flex-end' : 'flex-start',
              }}
            >
              {column.render(row)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Anchored menu built on RN's Modal, which already gives us Escape-to-close,
 * a focus trap and focus restoration on web.
 */
export function Popover({
  visible,
  onClose,
  anchor,
  label,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  anchor: { x: number; y: number; width: number; height: number } | null;
  label: string;
  children: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  useEscape(visible, onClose);
  if (!visible) return null;
  const panelWidth = Math.min(280, width - space.xl * 2);
  const left = anchor
    ? Math.max(
        space.md,
        Math.min(anchor.x + anchor.width - panelWidth, width - panelWidth - space.md),
      )
    : width - panelWidth - space.md;
  const top = anchor ? Math.min(anchor.y + anchor.height + space.sm, height - 80) : 64;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" onPress={onClose} style={{ flex: 1 }}>
        <View
          aria-label={label}
          // Swallow presses so tapping the panel itself does not reach the backdrop.
          onStartShouldSetResponder={() => true}
          style={{
            position: 'absolute',
            top,
            left,
            width: panelWidth,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.line,
            boxShadow: shadow.raised,
            padding: space.sm,
            gap: 2,
          }}
        >
          {children}
        </View>
      </Pressable>
    </Modal>
  );
}

export function MenuItem({
  label,
  icon,
  onPress,
  tone = 'default',
}: {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  tone?: 'default' | 'danger';
}) {
  const fg = tone === 'danger' ? colors.danger : colors.ink;
  const { active, handlers } = useInteraction();
  return (
    <PressScale haptic={false}
      accessibilityRole="button"
      onPress={onPress}
      {...handlers}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          minHeight: 44,
          paddingHorizontal: space.md,
          borderRadius: radius.sm,
          backgroundColor: active
            ? tone === 'danger'
              ? colors.dangerSoft
              : colors.surfaceAlt
            : 'transparent',
        },
        transition('background-color', motion.fast),
      ]}
    >
      {!!icon && <Icon name={icon} size={17} color={fg} />}
      <Text style={{ fontSize: 14, fontWeight: '500', color: fg }}>{label}</Text>
    </PressScale>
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
  // Subscribes to the theme so the page repaints when the palette changes.
  useTheme();
  const path = usePathname();
  const compact = width < bp.sm;
  const native = Platform.OS !== 'web';
  const floatingDock = Platform.OS !== 'ios' && width < bp.md && ['/', '/pets', '/activity'].includes(path);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: native ? colors.background : colors.surfaceAlt }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: floatingDock ? 88 : native ? 44 : 0 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View
          style={{
            width: '100%',
            maxWidth: native ? undefined : narrow ? 720 : 1160,
            alignSelf: 'center',
            paddingHorizontal: native ? 20 : compact ? space.lg : space.xxxl,
            paddingTop: native ? space.lg : compact ? space.xxl : space.xxxl + space.sm,
            paddingBottom: native ? space.xxl : space.xxxl + space.xl,
            gap: native ? space.xl : space.xxl,
          }}
        >
          {/* Staff pages rise in like the rest of the app. */}
          <Animated.View entering={rise(0)} style={{ gap: native ? space.xl : space.xxl }}>{children}</Animated.View>
        </View>
        {!native && <Footer />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Footer() {
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: colors.line,
        backgroundColor: colors.surface,
        paddingHorizontal: width < bp.sm ? space.lg : space.xxxl,
        paddingVertical: space.xxxl,
        marginTop: 'auto',
      }}
    >
      <View style={{ maxWidth: 1160, width: '100%', alignSelf: 'center', gap: space.lg }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={{ fontFamily: display, fontSize: 18, color: colors.charcoal }}>
            Paw<Text style={{ color: colors.primary }}>Link</Text>
          </Text>
          <View style={[styles.row, { gap: space.xl }]}>
            <Link href="/about" style={[styles.body, { fontSize: 14, color: colors.primary }]}>
              Our shelter
            </Link>
            <Link href="/privacy" style={[styles.body, { fontSize: 14, color: colors.primary }]}>
              Privacy
            </Link>
            <Link
              href={`mailto:${contactEmail}` as Href}
              style={[styles.body, { fontSize: 14, color: colors.primary }]}
            >
              Contact us
            </Link>
          </View>
        </View>
        <Body style={{ fontSize: 13 }}>
          A little kindness changes a life. Single-shelter adoption and rescue support.
        </Body>
        <Body style={{ fontSize: 12 }}>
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
    <View style={{ gap: space.md }}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <Heading>{title}</Heading>
      {!!subtitle && (
        <Body style={{ maxWidth: 660, fontSize: 16, lineHeight: 26 }}>{subtitle}</Body>
      )}
    </View>
  );
}
