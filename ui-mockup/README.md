# CQMS v3 — UI Mockup

Static UI mockup for CQMS v3 at `app.celikquran.com`.

**Status:** Locked. See [`../docs/21-ui-design.md`](../docs/21-ui-design.md)
for the approved UI baseline and implementation rules.

No backend, build step or package install is required.

## Screens

| File | Screen |
|---|---|
| `index.html` | Welcome / entry screen |
| `login.html` | Email + password sign-in |
| `admin-dashboard.html` | Super Admin dashboard |
| `student-dashboard.html` | Student dashboard |
| `class-reports.html` | Class report list and filters |
| `lesson-score-form.html` | Teacher lesson score form |

## View locally

Open `index.html` directly in a browser.

Or serve the folder:

```bash
cd ui-mockup
python3 -m http.server 4174
```

Then open:

```text
http://localhost:4174
```

## Design direction

- **Palette:** cool green-tinted canvas `#EDF4EF`, deep emerald `#0F6B4F`, muted gold `#C9A227`.
- **Type:** Manrope for display and DM Sans for interface text.
- **Shape:** tighter 7–14px radii, thin green-grey borders, restrained shadows.
- **Tone:** calm, operational, trustworthy. Dense enough for daily admin work without looking like a generic analytics template.
- **Status language:** colour is always paired with a label and a dot, never colour alone.

## Shared components

- App shell with fixed sidebar and responsive off-canvas navigation
- Top bar with breadcrumb, search, notifications and account menu
- Stat cards
- Line chart and donut chart, rendered with CSS/SVG only
- Data tables with status badges and pagination
- Quick actions, schedule list, progress bars
- Login split layout with password visibility toggle
- Lesson score form with attendance, module, checklist, grade and notes
- Mock form submission state

## Notes

- All content is static sample data.
- Descriptions and semantic messages are in Bahasa Melayu by default.
- Page titles aligned with sidebar navigation remain in English.
- Input labels, button text and table column headers remain in English.
- English is available as a secondary message language in the product design.
- The brand icon is sourced from `docs/cqms-icon.png` and copied to `ui-mockup/assets/cqms-icon.png` for self-contained preview.
- Google Fonts are loaded from the network. The design falls back to system fonts if offline.
- No production data, credentials or API calls are included.
- The mockup is intentionally presentation-only. It does not implement auth, routing or business rules.

## Next steps

1. Review the four screens and the shared visual language.
2. Approve or adjust the palette, density and navigation model.
3. Use the approved components as the basis for the React implementation.
