import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  colors,
  motion,
  radius,
  shadow,
  space,
  transition,
  useEscape,
  useInteraction,
  useLayout,
} from '../lib/theme';
import { Badge, Icon, MenuItem, Popover, styles } from './ui';
import { Wordmark } from './Wordmark';
import type { Role } from '../modules/pets/types';

export type NavItem = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
};
export type NavGroup = { label: string; items: NavItem[] };
/** Destinations outside the workspace that the dashboard already linked to. */
export type NavLink = {
  href: Href;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
};

const SIDEBAR = 248;
const RAIL = 72;
const CONTENT_WIDTH = 1120;

function NavButton({
  item,
  active,
  variant,
  onPress,
}: {
  item: NavItem;
  active: boolean;
  variant: 'full' | 'rail';
  onPress: () => void;
}) {
  const fg = active ? colors.primaryHover : colors.ink;
  const { active: interacting, handlers } = useInteraction();
  return (
    <Pressable
      accessibilityRole="button"
      // The label is the accessible name in every variant, including the icon
      // rail where it is visually hidden.
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      aria-current={active ? 'page' : undefined}
      onPress={onPress}
      {...handlers}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: variant === 'rail' ? 'center' : 'flex-start',
          gap: space.md,
          minHeight: 44,
          paddingHorizontal: variant === 'rail' ? 0 : space.md,
          borderRadius: radius.sm,
          backgroundColor: active
            ? colors.primarySoft
            : interacting
              ? colors.surfaceAlt
              : 'transparent',
          borderLeftWidth: 3,
          borderLeftColor: active ? colors.primary : 'transparent',
        },
        transition('background-color', motion.fast),
      ]}
    >
      <Icon name={item.icon} size={19} color={active ? colors.primary : colors.muted} />
      {variant === 'full' && (
        <Text
          numberOfLines={1}
          style={{ fontSize: 14, fontWeight: active ? '600' : '500', color: fg, flexShrink: 1 }}
        >
          {item.label}
        </Text>
      )}
    </Pressable>
  );
}

/** Same visual language as NavButton, but navigates out of the workspace. */
function NavLinkButton({ link, variant }: { link: NavLink; variant: 'full' | 'rail' }) {
  const { active, handlers } = useInteraction();
  return (
    <Link href={link.href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={variant === 'rail' ? link.label : undefined}
        {...handlers}
        // Flattened for <Link asChild>, which forwards a single style object.
        style={StyleSheet.flatten([
          {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: variant === 'rail' ? 'center' : 'flex-start',
            gap: space.md,
            minHeight: 44,
            paddingHorizontal: variant === 'rail' ? 0 : space.md,
            borderRadius: radius.sm,
            backgroundColor: active ? colors.surfaceAlt : 'transparent',
            borderLeftWidth: 3,
            borderLeftColor: 'transparent',
          },
          transition('background-color', motion.fast),
        ])}
      >
        <Icon name={link.icon} size={19} color={colors.muted} />
        {variant === 'full' && (
          <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '500', color: colors.ink }}>
            {link.label}
          </Text>
        )}
      </Pressable>
    </Link>
  );
}

function NavList({
  groups,
  links,
  activeKey,
  onNavigate,
  variant,
}: {
  groups: NavGroup[];
  links: NavLink[];
  activeKey: string;
  onNavigate: (key: string) => void;
  variant: 'full' | 'rail';
}) {
  return (
    <View style={{ gap: variant === 'rail' ? space.sm : space.xl }}>
      {groups.map((group, index) => (
        <View key={group.label} style={{ gap: space.xs }}>
          {variant === 'full' ? (
            <Text
              style={[
                styles.overline,
                { color: colors.muted, paddingHorizontal: space.md, marginBottom: space.xs },
              ]}
            >
              {group.label.toUpperCase()}
            </Text>
          ) : (
            index > 0 && (
              <View
                aria-hidden={true}
                style={{
                  height: 1,
                  backgroundColor: colors.line,
                  marginVertical: space.sm,
                  marginHorizontal: space.md,
                }}
              />
            )
          )}
          {group.items.map((item) => (
            <NavButton
              key={item.key}
              item={item}
              active={item.key === activeKey}
              variant={variant}
              onPress={() => onNavigate(item.key)}
            />
          ))}
        </View>
      ))}
      {links.length > 0 && (
        <View style={{ gap: space.xs }}>
          {variant === 'full' ? (
            <Text
              style={[
                styles.overline,
                { color: colors.muted, paddingHorizontal: space.md, marginBottom: space.xs },
              ]}
            >
              BROWSE
            </Text>
          ) : (
            <View
              aria-hidden={true}
              style={{
                height: 1,
                backgroundColor: colors.line,
                marginVertical: space.sm,
                marginHorizontal: space.md,
              }}
            />
          )}
          {links.map((link) => (
            <NavLinkButton key={link.label} link={link} variant={variant} />
          ))}
        </View>
      )}
    </View>
  );
}

function AccountMenu({
  name,
  email,
  roles,
  onSignOut,
  closeKey,
}: {
  name: string;
  email?: string;
  roles: Role[];
  onSignOut: () => void;
  closeKey: string;
}) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const [anchor, setAnchor] = React.useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const trigger = React.useRef<React.ComponentRef<typeof View>>(null);
  const { hovered, handlers } = useInteraction();
  // Close whenever the page underneath changes.
  React.useEffect(() => setOpen(false), [closeKey]);
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={`Account menu for ${name}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => {
          trigger.current?.measureInWindow((x, y, width, height) => {
            setAnchor({ x, y, width, height });
            setOpen(true);
          });
        }}
        {...handlers}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            minHeight: 44,
            paddingHorizontal: space.sm,
            borderRadius: radius.sm,
            backgroundColor: hovered || open ? colors.surfaceAlt : 'transparent',
          },
          transition('background-color', motion.fast),
        ]}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: radius.pill,
            backgroundColor: colors.primarySoft,
            borderWidth: 1,
            borderColor: colors.primaryBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryHover }}>
            {initial}
          </Text>
        </View>
        <Icon name="chevron-down" size={15} color={colors.muted} />
      </Pressable>
      <Popover
        visible={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        label={`Account menu for ${name}`}
      >
        <View
          style={{
            paddingHorizontal: space.md,
            paddingTop: space.sm,
            paddingBottom: space.md,
            gap: space.sm,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{name}</Text>
          {!!email && (
            <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={2}>
              {email}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            {roles.map((role) => (
              <Badge key={role} value={role} />
            ))}
          </View>
        </View>
        <View aria-hidden={true} style={{ height: 1, backgroundColor: colors.line }} />
        <MenuItem label="Settings" icon="settings-outline" onPress={() => { setOpen(false); router.push('/settings'); }} />
        <MenuItem label="Activity" icon="time-outline" onPress={() => { setOpen(false); router.push('/activity'); }} />
        <MenuItem
          label="Sign out"
          icon="log-out-outline"
          tone="danger"
          onPress={() => {
            setOpen(false);
            onSignOut();
          }}
        />
      </Popover>
    </>
  );
}

/**
 * The shared dashboard workspace: full sidebar on desktop, icon rail on tablet,
 * and a navigation drawer on mobile. RN's Modal supplies Escape-to-close, focus
 * trapping and focus restoration on web, so the drawer inherits all three.
 */
export function Workspace({
  title,
  subtitle,
  groups,
  links = [],
  activeKey,
  onNavigate,
  account,
  banner,
  children,
}: {
  title: string;
  subtitle?: string;
  groups: NavGroup[];
  links?: NavLink[];
  activeKey: string;
  onNavigate: (key: string) => void;
  account: { name: string; email?: string; roles: Role[]; onSignOut: () => void };
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { isMobile, isDesktop } = useLayout();
  const { width } = useWindowDimensions();
  const [drawer, setDrawer] = React.useState(false);
  useEscape(drawer, () => setDrawer(false));
  // A width change can strand the drawer open behind a sidebar.
  React.useEffect(() => {
    if (!isMobile) setDrawer(false);
  }, [isMobile]);

  const railWidth = isDesktop ? SIDEBAR : RAIL;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surfaceAlt }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {!isMobile && (
          <View
            style={{
              width: railWidth,
              backgroundColor: colors.surface,
              borderRightWidth: 1,
              borderRightColor: colors.line,
            }}
          >
            <View
              style={{
                height: 64,
                justifyContent: 'center',
                alignItems: isDesktop ? 'flex-start' : 'center',
                paddingHorizontal: isDesktop ? space.lg : 0,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
              }}
            >
              <Wordmark size="sm" />
            </View>
            <ScrollView
              contentContainerStyle={{
                padding: isDesktop ? space.md : space.sm,
                paddingTop: space.lg,
                gap: space.lg,
              }}
            >
              <NavList
                groups={groups}
                links={links}
                activeKey={activeKey}
                onNavigate={onNavigate}
                variant={isDesktop ? 'full' : 'rail'}
              />
            </ScrollView>
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{
              minHeight: 64,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingHorizontal: isMobile ? space.lg : space.xxl,
              paddingVertical: space.sm,
              backgroundColor: colors.surface,
              borderBottomWidth: 1,
              borderBottomColor: colors.line,
            }}
          >
            {isMobile && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open navigation menu"
                accessibilityState={{ expanded: drawer }}
                aria-expanded={drawer}
                onPress={() => setDrawer(true)}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginLeft: -space.sm,
                }}
              >
                <Icon name="menu" size={24} color={colors.ink} />
              </Pressable>
            )}
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text
                accessibilityRole="header"
                aria-level={1}
                numberOfLines={1}
                style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}
              >
                {title}
              </Text>
              {!!subtitle && (
                <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
                  {subtitle}
                </Text>
              )}
            </View>
            <AccountMenu
              name={account.name}
              email={account.email}
              roles={account.roles}
              onSignOut={account.onSignOut}
              closeKey={activeKey}
            />
          </View>

          <ScrollView
            style={{ flex: 1, backgroundColor: colors.surfaceAlt }}
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            // Staff forms are long: keep the focused field above the keyboard, and drag to dismiss it.
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          >
            {banner}
            {/* Same padding-then-max-width shape as WorkspaceBanner so the
                banner and the page content share one column edge. */}
            <View style={{ padding: isMobile ? space.lg : space.xxl }}>
              <View style={{ maxWidth: CONTENT_WIDTH, gap: space.xxl }}>{children}</View>
            </View>
          </ScrollView>
        </View>
      </View>

      <Modal
        visible={drawer}
        transparent
        animationType="none"
        onRequestClose={() => setDrawer(false)}
      >
        <Pressable
          accessibilityLabel="Close navigation menu"
          onPress={() => setDrawer(false)}
          style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.overlay }}
        >
          <View
            aria-label="Dashboard navigation"
            onStartShouldSetResponder={() => true}
            style={{
              width: Math.min(288, width - 56),
              backgroundColor: colors.surface,
              boxShadow: shadow.raised,
            }}
          >
            <View
              style={{
                height: 64,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: space.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
              }}
            >
              <Wordmark size="sm" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close navigation menu"
                onPress={() => setDrawer(false)}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="close" size={22} color={colors.ink} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: space.md, gap: space.lg }}>
              <NavList
                groups={groups}
                links={links}
                activeKey={activeKey}
                onNavigate={(key) => {
                  onNavigate(key);
                  setDrawer(false);
                }}
                variant="full"
              />
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

/** Full-bleed strip under the top bar, used for the demo-workspace notice. */
export function WorkspaceBanner({ children }: { children: React.ReactNode }) {
  const { isMobile } = useLayout();
  return (
    <View style={{ paddingHorizontal: isMobile ? space.lg : space.xxl, paddingTop: space.lg }}>
      <View style={{ maxWidth: CONTENT_WIDTH }}>{children}</View>
    </View>
  );
}
