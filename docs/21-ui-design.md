# 21 — UI Design Baseline

**Status:** Locked
**Locked on:** 2026-12-02
**Source of truth:** [`../ui-mockup/index.html`](../ui-mockup/index.html)
**Language:** Bahasa Melayu messages, English structural labels

---

## Purpose

This document records the approved UI direction for CQMS v3. The static
mockup in `ui-mockup/` is the visual reference for the React implementation.

The UI is considered locked. Changes to layout, palette, type, spacing, screen
structure or language rules should be treated as a design decision and recorded
here before implementation.

---

## Screen inventory

| Screen | Mockup file | Primary user |
|---|---|---|
| Welcome / entry | `ui-mockup/index.html` | All users |
| Login | `ui-mockup/login.html` | All users |
| Super Admin dashboard | `ui-mockup/admin-dashboard.html` | Super Admin |
| Student dashboard | `ui-mockup/student-dashboard.html` | Student |
| Class Reports | `ui-mockup/class-reports.html` | Admin, operations, finance |
| Lesson Score | `ui-mockup/lesson-score-form.html` | Teacher |

---

## Brand

| Asset | Value |
|---|---|
| Brand icon | `docs/cqms-icon.png` |
| Mockup copy | `ui-mockup/assets/cqms-icon.png` |
| Usage | Favicon, Apple touch icon, sidebar mark, login mark, gallery mark |
| Mark shape | Circular frame |
| Brand name | CQMS |
| Brand subtitle | Celik Al-Quran |

The icon is the approved brand mark. The standalone SVG placeholder used during
early exploration has been removed.

---

## Visual system

### Palette

| Token | Value | Use |
|---|---|---|
| Canvas | `#EDF4EF` | App background |
| Surface | `#FFFFFF` | Cards and panels |
| Surface soft | `#F7FAF8` | Secondary panels and table headers |
| Ink | `#1D2A24` | Primary text |
| Ink soft | `#43534A` | Secondary text |
| Muted | `#7C8A83` | Labels and helper text |
| Primary | `#0F6B4F` | Primary actions and active states |
| Primary dark | `#0A4E3A` | Hover and sidebar base |
| Primary soft | `#E4F1EA` | Selected backgrounds |
| Gold | `#C9A227` | Accent and selected highlights |
| Gold soft | `#F7EDC9` | Gold-tinted backgrounds |
| Danger | `#B83D36` | Errors and absence |
| Warning | `#B56A0B` | Pending states |
| Info | `#2F6F9F` | Informational states |
| Border | `#DCE6DF` | Default border |
| Border strong | `#CBD9D1` | Emphasised border |

The canvas is intentionally cool with a subtle green tint. It is not warm paper.

### Typography

| Role | Font |
|---|---|
| Display | Manrope |
| Interface | DM Sans |
| Fallback | Avenir Next, Segoe UI, system UI |

Google Fonts are used in the mockup with system fallbacks.

### Shape and depth

- Radii: `7px` to `14px` for most controls and surfaces.
- Cards: `13–14px`.
- Stat cards: `12px`.
- Buttons: `8px`.
- Inputs and selects: `7–8px`.
- Sidebar navigation items: `8px`.
- Pills, badges and avatars remain fully rounded.
- Student hero: `16px`.
- Shadows are restrained and warm-neutral.
- Borders are thin green-grey lines, not warm beige.

### Spacing and layout

| Token | Value |
|---|---|
| Sidebar width | `264px` |
| Top bar height | approximately `76px` |
| Content max width | `1480px` |
| Main horizontal padding | `32px` desktop, `20px` tablet, `14px` mobile |
| Card padding | `22px` desktop, `17px` mobile |
| Grid gap | `20px` desktop, `14px` mobile |

---

## Layout rules

### App shell

- Fixed left sidebar on desktop.
- Sticky top bar with breadcrumb, search, notifications and account menu.
- Main content area with a maximum width and generous whitespace.
- Sidebar scrolls vertically when the menu is taller than the viewport.
- Sidebar footer contains mockup page links only.
- User details are not shown at the bottom of the sidebar.
- User identity and account access remain in the top bar.

### Responsive behaviour

| Breakpoint | Behaviour |
|---|---|
| Above `1180px` | Full desktop grid |
| `980px` and below | Sidebar becomes off-canvas with overlay |
| `760px` and below | Search collapses, auth layout stacks, forms reduce to one column |
| `560px` and below | Stat and summary grids become single column |

### Sidebar

- Background is a deep emerald gradient.
- Active item uses a gold inset marker.
- Navigation labels are English.
- The sidebar is the primary navigation reference.
- Page titles that correspond to sidebar navigation remain English.

---

## Component language

### Cards

- White surface, thin border, 13–14px radius.
- Card title in Bahasa Melayu.
- Card subtitle in Bahasa Melayu.
- Action links remain English.

### Stat cards

- Metric label in English.
- Value in display type.
- Delta and comparison text in Bahasa Melayu.
- Icon in a soft tinted square.

### Status badges

- Colour is always paired with a text label.
- Status values are in Bahasa Melayu.
- Examples: `Selesai`, `Dijadual Semula`, `Tidak Hadir`, `Belum Dibayar`.

### Tables

- Column headers in English.
- Status and semantic values in Bahasa Melayu.
- Row actions in English.
- Horizontal scroll is allowed on narrow screens.
- Pagination text in Bahasa Melayu.

### Forms

- Input labels in English.
- Form control options in English where they are control labels.
- Help text, descriptions and notices in Bahasa Melayu.
- Required fields and validation messages follow the message language policy.
- Primary and secondary actions remain English.

### Charts

- CSS/SVG only in the mockup.
- Line chart for revenue.
- Donut for attendance.
- Legend labels remain English where they are data-series labels.
- Status categories are in Bahasa Melayu.

---

## Screen details

### Welcome / entry

- Single centered card with generous whitespace.
- CQMS icon and brand.
- Description: Selamat datang ke Celik Quran Management System (CQMS),
  sistem aplikasi pengurusan kelas mengaji oleh akademi celikquran.com
- Primary CTA: `Login Sekarang`
- Secondary CTA: `Saya Mahu Daftar`
- No sidebar, gallery or navigation on this screen.

### Login

- Split layout: brand panel and form panel.
- Email and password fields.
- Password visibility toggle.
- Remember-me checkbox and forgot-password action.
- Primary `Sign in` button.
- Mock submit loading state.
- Links to preview the other mockup screens.

### Super Admin dashboard

- KPI cards: Active students, Lessons this month, Collected, Outstanding.
- Revenue overview chart.
- Attendance snapshot.
- Recent lessons table.
- Today’s schedule.
- Teaching quality progress.
- Quick actions.

### Student dashboard

- Welcome hero with next class.
- Credit balance, lessons this month, module progress and next invoice.
- Learning progress and module steps.
- Attendance snapshot.
- Recent lessons.
- Next payment and upcoming classes.

### Class Reports

- Summary totals.
- Search, month, teacher and status filters.
- Class records table with attendance, grade, credit and status.
- Pagination.
- Export current view.

### Lesson Score

- Attendance segmented control.
- Read-only lesson details.
- Module, chapter and page range.
- Checklist.
- Grade cards A, B, C.
- Teacher remarks.
- Lesson summary with credit effect and balance after class.
- Pre-submit guidance.
- Save draft and submit actions.

---

## Language rules

| Surface | Language |
|---|---|
| Page titles aligned with sidebar navigation | English |
| Other page titles | Bahasa Melayu |
| Descriptions, subtitles and helper text | Bahasa Melayu |
| Status and semantic messages | Bahasa Melayu |
| Input labels | English |
| Button text | English |
| Table column headers | English |
| Navigation labels | English |
| Tab labels | English |

Example:

```text
Sidebar:   Dashboard
Page title: Dashboard
Hero:       Selamat pagi, Aisyah.
Table:     Student | Teacher | Status
Cell:      Selesai
Button:    Export report
```

---

## Interaction rules

- Mobile menu opens the off-canvas sidebar.
- Overlay click and Escape close the sidebar.
- Password reveal toggles visibility.
- Tabs switch visual active state.
- Mock form submit shows a loading label.
- All links to unsupported screens use `#` placeholders.
- No API calls, persistence or authentication are implemented in the mockup.

---

## Accessibility

- Focus-visible outlines on interactive elements.
- Status colour is always paired with text.
- Form controls have labels.
- Sidebar toggle exposes `aria-expanded`.
- Overlay and menu behave with keyboard dismissal.
- Reduced-motion preference is respected.
- Contrast is checked against the cool canvas.

---

## Implementation notes

- Port the design tokens first.
- Build the app shell and navigation before individual screens.
- Preserve the language split between structural labels and messages.
- Keep the sidebar scrollable.
- Do not reintroduce sidebar user details.
- Use `docs/cqms-icon.png` as the brand asset.
- Reuse the mockup component shapes in React rather than inventing new ones.

---

## Known limitations

- Static sample data only.
- No real authentication, routing or API.
- Google Fonts require network access.
- Some mockup links are placeholders.
- Charts are illustrative, not data-driven.

---

## Change control

Any change to the following requires an explicit decision:

- Palette or brand icon
- Type families
- Corner-radius system
- Sidebar structure
- Screen inventory
- Language split
- Component patterns

Record the decision in [`19-open-decisions.md`](./19-open-decisions.md) and
update this document and the mockup together.
