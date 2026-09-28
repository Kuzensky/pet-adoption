# PawLink UI/UX layout plan

Status: implemented in the PawLink native app. The optional dark appearance selector remains deferred; Settings shows only working controls and device-following accessibility behavior.

## Direction and boundaries

Use Kabi's navigation structure as a reference: primary destinations, deeper screens pushed above navigation, a separate first-run flow, and grouped settings. The relevant read-only references are Kabi's `src/app/(tabs)/_layout.tsx`, `src/app/_layout.tsx`, `src/app/onboarding/index.tsx`, and `src/app/settings/index.tsx`. Do not copy Kabi's fitness features, code, icons, or color themes. The native app is not a scaled-down landing page: it uses edge-to-edge task screens and platform navigation, while the web landing remains a separate marketing experience.

PawLink serves one shelter. Its current journeys are browsing approved pets, applying to adopt, privately reporting an animal, volunteering, and role-approved shelter administration. The plan does not add chat, favorites, maps, donations, public rescue feeds, or automated matching. Current source routes live under `app/`; the dashboard views are defined in `src/modules/administration/navigation.ts`.

## Visual system

| Purpose | Color | Use |
| --- | --- | --- |
| Light background and cards | `#FFFFFF` | Page, toolbar, dock, cards |
| Dark text | `#111111` | Headings and body text |
| Primary blue | `#2E5FB6` | Primary buttons, selected navigation, links, focus ring |
| Pressed blue | `#204B98` | Pressed and hover state for blue controls |
| Yellow accent | `#FFD447` | Mascot and helpful callouts; pair with dark text/icons |
| Red accent | `#B83232` | Report action and urgent visual cues, always with words/icons |
| Inverse text | `#FFFFFF` | Text on blue or black |

Keep the native canvas white. Use blue as the primary, yellow for upbeat illustration, and restrained red for reporting. Express success, warning, and error states with explicit words and icons, not color alone. Yellow is not a text color on white. Use Bricolage Grotesque ExtraBold for native display headings and Inter for native body, navigation, and forms. The web landing retains its own Archivo Black display face. Keep generous spacing, rounded but restrained controls, visible focus, and at least 44-pixel touch targets.

Plan a light default and an optional black-background dark mode. In dark mode, use white text and cards or panels with black/white contrast; keep blue and yellow accent roles consistent. Offer System, Light, and Dark appearance choices only once the preference is actually persisted.

## Information architecture

### Mobile app shell

On iOS use four icon-only destinations in the visible, untinted system tab bar: **Home**, **Find pets**, **Activity**, and **Report**. Use filled SF Symbols and retain accessible names. Android and mobile web retain the custom three-destination navigation pill and separate Report bubble. Keep Report visible to signed-out visitors. It opens the form; it never submits directly.

The native top row shows the PawLink wordmark on the left and one circular Account avatar placeholder on the right. Account opens a dedicated profile page with activity and settings destinations. Signed-out users see a sign-in action; role workspace access stays tied to approved permissions. Do not crowd the top row with search and filter controls; put those at the top of Find pets.

The dock stays visible on Home, Find pets, and Activity. Pet detail, application, report, authentication, settings, and workspace tasks are pushed screens with a clear Back control; the dock may hide while completing forms. Preserve the current screen and filter state when returning from a detail screen. Activity opens a sign-in explanation for guests; Home and Find pets remain usable without an account.

```text
Top toolbar:  PawLink / page title                     Account
Content:      Screen heading -> primary task -> supporting details
Bottom (iOS): [Home icon   Search icon   Activity icon   Report icon]
```

### Tablet and desktop

At tablet widths, use a compact navigation rail with accessible labels and a toolbar. At desktop widths, use a full sidebar for signed-in workspaces and a horizontal public header for visitors. The public header carries Home, Find pets, How it works, Volunteer, Report an animal, and Account/Sign in. Keep the public header and workspace sidebar mutually exclusive, as the current root layout already does. The workspace sidebar groups items by **You**, **Shelter**, **Administration**, and **Volunteering** according to approved roles; an account with several roles sees all permitted groups rather than a separate app.

Use the existing responsive boundaries as the initial layout guide: mobile below 768 px, tablet from 768 px, and full desktop sidebar from 1024 px. Verify the smallest supported web width at 320 px. The header may collapse navigation into a menu; the Report action must remain discoverable.

## Screen layout and actions

| Screen | Main layout | Primary action | Current source / planned destination |
| --- | --- | --- | --- |
| Home | Native: concise greeting, search entry, Browse/Report shortcuts, approved pet rows, and signed-in activity counts. Web: public landing hero and adoption explanation. | Find a pet | Existing `/` |
| Find pets | Search field, species chips, expandable age/size/sex/availability filters, result count, responsive pet cards. | Open pet profile | Existing `/pets` |
| Pet profile | Photo gallery, name and availability, quick facts, temperament, care needs, adoption explanation. | Apply to adopt | Existing `/pets/[id]` |
| Application | Short progress indicator and grouped questions; show saved answers only if saving is implemented. | Submit application | Existing `/pets/[id]/apply`; sign-in gate keeps the intended pet |
| Report an animal | Safety notice, private contact details, location/description, urgency, consent, confirmation receipt. | Submit private report | Existing `/report`; available to guests |
| Activity | My applications, My reports, Notifications, and approved role-workspace shortcut. Show current status and next step on each item. | Open relevant update | New hub route or initial view of `/dashboard` |
| Volunteer | What volunteering involves, request status, and approved assignment entry. | Express interest / Open assignments | Existing `/volunteer` and `/dashboard?view=assignments` |
| Account and Settings | Account details and grouped settings; see below. | Contextual Save or Sign in | Planned `/settings`; existing `/auth`, `/privacy`, `/about` |
| Shelter workspace | Queues and task counts first; listing drafts, adoption review, rescue triage. | Open next item needing action | Existing `/dashboard` views |
| Admin workspace | Listing approvals, people/access, audit and delivery. | Open next item needing action | Existing `/dashboard` views |

The signed-in Home summary and Activity hub are navigation changes. They should read from the existing application, rescue, and notification endpoints. Do not show made-up counts or status badges. Empty states should explain what will appear and point to an action.

## Role-aware navigation

| Person | Home/Find pets | Activity and workspace |
| --- | --- | --- |
| Visitor | Browse pets and open Report | Sign-in prompt for private history; no blocked public browsing |
| Adopter | Browse, apply, report | My applications, My reports, Notifications |
| Approved volunteer | All adopter access | My assignments plus personal activity |
| Staff | All adopter access | Shelter pets, Application review, Rescue triage plus personal activity |
| Administrator | All staff access | Listing approvals, People & access, Audit & delivery plus personal activity |

Role approval remains authoritative. Never display a staff/admin control merely because a visitor chose a role during onboarding. Preserve the existing human review and privacy boundaries.

## Settings plan

Use a grouped, single-column screen on mobile and a narrow two-column layout on desktop. Put the account summary at the top; each row has a clear label, current value, and destination. Show only controls that have working storage or server behavior.

1. **Account:** name and email summary, verification state, password reset entry, approved roles, Sign out. Name editing requires an actual profile update flow; until then it is display-only.
2. **Appearance and accessibility:** System/Light/Dark when persisted; reduced motion follows the device by default. Keep font scaling and screen-reader labels native. Do not present inert switches.
3. **Updates:** link to the existing Notifications inbox. Add email or push preference toggles only after matching backend/device delivery controls exist.
4. **Help and privacy:** How it works, Volunteer information, Privacy, shelter contact, and a clear note that Report is not an emergency service.
5. **About:** PawLink version and shelter identity. Keep developer, Supabase, and internal workflow details out of user-facing settings.

Put destructive account actions in a separate confirmed flow only if the product implements them. No settings item should expose another adopter's, reporter's, or volunteer's private data.

## Onboarding plan

On native first launch, present three short screens before Home. On web, open the public landing page directly and offer the same explanation through How it works. Onboarding is skippable and does not demand an account. A direct link to a pet or report takes priority over first-run onboarding.

| Step | Heading | Content | Action |
| --- | --- | --- | --- |
| 1 | Welcome to PawLink. | One shelter, thoughtful adoption, and an original line-art dog mascot. | Continue or Explore as guest |
| 2 | Meet them. Know them. | Browse approved pets, read care needs, and start a conversation with the shelter. | Continue, Back, or Skip |
| 3 | Look out for every paw. | Explain private reporting and that PawLink is not emergency dispatch. | Choose Browse pets or Report an animal |

Use a progress label such as `2 of 3`, Back, and Skip, with one large primary button near the bottom safe area. On completion, remember only that the introduction was seen and route to the selected existing destination. If the user later signs up, show a small contextual tip in Activity rather than repeating the tour. Request device permissions only when their feature needs them. Do not ask for pet preferences, address, or personal history during this introduction; the existing application and report forms gather the information they need.

## Implementation order and acceptance checks

1. Establish the black/white and blue/yellow tokens and shared type hierarchy. Update the wordmark, hero, buttons, focus treatment, cards, and status presentation without changing protected workflow logic.
2. Build the public/adopter shell and mobile dock. Keep route links, browser history, deep links, and form return paths working. Add the Activity hub using existing endpoints.
3. Add Settings with real destinations and only persisted controls. Add role-aware workspace shortcuts and verify all combinations of approved roles.
4. Add skippable onboarding and first-run routing. Ensure guests can browse/report, signup returns to the requested action, and direct links are honored.
5. Validate 320 px mobile, tablet, desktop, iOS, Android, web, keyboard/screen-reader navigation, reduced motion, contrast, empty/loading/error states, and the existing application/report/privacy tests. Run the project typecheck, tests, and platform exports after implementation.

The plan is complete when every visible route has one obvious primary action, the public and role-specific journeys can be reached without hidden navigation, settings controls have real effects, and onboarding can be completed or skipped without blocking public use.

## Implementation note

The native app now uses white, cobalt, yellow, and restrained red with Inter body text and Bricolage Grotesque display text. Home, Find pets, Activity, Report, pet detail, Account, and Settings have task-focused layouts with no page-wide landing container or website footer; the web landing remains separate. The native introduction uses an original vector dog mascot. Pet and profile imagery use deliberate placeholders until approved assets arrive. iOS uses the visible, untinted native tab bar with four filled icon-only SF Symbols, including Report. Android and mobile web retain the custom split navigation geometry. The misfiled identity document on one live listing is quarantined in client code; a shelter administrator must delete the source Storage object and media record. Browser tests cover the primary public, adopter, staff, report, and mobile navigation journeys. iOS and Android exports verify bundling; onboarding, Account, and navigation were visually checked in an iPhone simulator. A full tap-through on Android remains a release QA item.
