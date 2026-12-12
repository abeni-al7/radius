---
name: Radius
description: Terraform plan review set as lockout safety tags on a graphite shell.
colors:
  graphite: "#24282c"
  graphite-2: "#33383d"
  graphite-3: "#4a5157"
  on-graphite: "#f3f4f2"
  on-graphite-2: "#bec4c8"
  steel: "#e7e9e7"
  steel-2: "#d6dad8"
  steel-3: "#aeb5b3"
  card: "#ffffff"
  ink: "#16191c"
  ink-2: "#4b5258"
  ink-3: "#6a7177"
  danger: "#c8102e"
  danger-ink: "#a50d26"
  danger-wash: "#fbe9ec"
  warning: "#ff7a00"
  notice: "#0057b8"
  safe: "#007a33"
typography:
  display:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
  title-small:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.2
  count:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-strong:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4
  small:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Barlow Semi Condensed', 'Barlow', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
  code:
    fontFamily: "ui-monospace, 'SFMono-Regular', 'Cascadia Mono', Menlo, Consolas, monospace"
    fontSize: "0.875em"
    fontWeight: 400
rounded:
  square: "0px"
  r: "2px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
components:
  button:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "40px"
  button-hover:
    backgroundColor: "{colors.steel}"
  button-primary:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-graphite}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.graphite-3}"
  button-on-dark:
    backgroundColor: "transparent"
    textColor: "{colors.on-graphite}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "40px"
  button-on-dark-hover:
    backgroundColor: "{colors.graphite-2}"
  button-strong:
    backgroundColor: "{colors.on-graphite}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.card}"
    textColor: "{colors.danger-ink}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "40px"
  button-danger-hover:
    backgroundColor: "{colors.danger-wash}"
  button-small:
    typography: "{typography.small}"
    padding: "0 12px"
    height: "32px"
  button-large:
    padding: "0 24px"
    height: "48px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "8px 12px"
    height: "40px"
  tag:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.square}"
  tag-band-hold:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.card}"
    typography: "{typography.title}"
    padding: "0 16px"
    height: "44px"
  tag-band-review:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "0 16px"
    height: "44px"
  tag-band-note:
    backgroundColor: "{colors.notice}"
    textColor: "{colors.card}"
    typography: "{typography.title}"
    padding: "0 16px"
    height: "44px"
  verdict-band-hold:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.card}"
    typography: "{typography.display}"
    padding: "24px 32px"
  verdict-band-review:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    padding: "24px 32px"
  verdict-band-routine:
    backgroundColor: "{colors.safe}"
    textColor: "{colors.card}"
    typography: "{typography.display}"
    padding: "24px 32px"
  chip-hold:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.card}"
    typography: "{typography.label}"
    rounded: "{rounded.r}"
    padding: "0 6px"
    height: "24px"
  chip-review:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.r}"
    padding: "0 6px"
    height: "24px"
  chip-note:
    backgroundColor: "{colors.notice}"
    textColor: "{colors.card}"
    typography: "{typography.label}"
    rounded: "{rounded.r}"
    padding: "0 6px"
    height: "24px"
  placard-head:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-graphite}"
    padding: "8px"
  segment:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    padding: "0 12px"
    height: "36px"
  segment-selected:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-graphite}"
  tab:
    textColor: "{colors.ink-2}"
    typography: "{typography.title-small}"
    padding: "0 16px"
    height: "44px"
  tab-selected:
    textColor: "{colors.ink}"
  topbar:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-graphite}"
    padding: "8px 32px"
    height: "60px"
  code-block:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.on-graphite}"
    typography: "{typography.code}"
    rounded: "{rounded.r}"
    padding: "12px 16px"
---

# Design System: Radius

## Overview

**Creative North Star: "The Lockout Board"**

Radius reads a Terraform plan the way a maintenance crew reads a lockout board. Each finding is a white card-stock safety tag hung on its resource, opened by a full-width signal band in the ANSI Z535 colours, and the verdict band at the top carries one numbered padlock on a hasp for every hold. The shell around the tags is graphite and steel: a dark top bar, a pale steel ground, white cards, hairline rules. Colour is spent on severity and nothing else, so a red band means the same thing wherever it appears.

The density is that of a work order, not a dashboard. The resources placard runs small type in a tight table under a graphite head, the tags stack worst first in a 7 to 5 column split beside it, and every tag keeps the same field positions (band, title with address, detail, evidence table, "Do this" fix) so two tags compare at a glance. Colour is flat throughout: no gradients, no grain, no glow. Depth is a single pixel of hang under each tag.

Type is Barlow, an industrial grotesque. Barlow Semi Condensed sets every band, heading, table head, tab, count and label; regular Barlow carries prose; a system monospace appears only for HCL, resource addresses and attribute values.

**Key Characteristics:**
- Graphite, steel and card stock for structure; four signal colours for severity only.
- Safety tags with a punched grommet, an alert triangle, a signal word, the rule name and a T-number, in fixed positions.
- Square tags; 2px corners on everything else.
- Hairline steel rules instead of boxes and shadows.
- Severities and actions always carry a word or a symbol beside the colour.

## Colors

A graphite and steel workshop palette with four flat signal colours taken from ANSI Z535.

### Primary
- **Lockout Graphite** (graphite): The structural dark. Top bar, primary buttons, placard table head, code and `moved` blocks, the selected segment, the active tab underline, the hasp bar, padlock bodies and the target outline on a tag.

### Secondary
- **Danger Red** (danger): Hold. The hold verdict band, hold tag bands, hold chips, the danger button border, error borders, and the band in the brand mark.
- **Danger Ink** (danger-ink): Red as text on white or on Danger Wash: danger button text, destroy and replace action words, error messages, "forces replacement" flags.
- **Danger Wash** (danger-wash): The pale red ground behind errors, a bad citation, and attribute rows that force replacement.

### Tertiary
- **Warning Orange** (warning): Review. Verdict band, tag band and chip, always with Ink type on top, never white.
- **Notice Blue** (notice): Note tags and chips with white type, and the global focus ring.
- **Safe Green** (safe): The routine verdict band, and the Create action word in the placard.

### Neutral
- **Graphite 2** (graphite-2): Hover ground for buttons that sit on the graphite bar.
- **Graphite 3** (graphite-3): Primary button hover, borders of on-dark buttons, the divider before the plan source in the top bar.
- **On Graphite** (on-graphite): Text on graphite, and the face of the strong button in the bar.
- **On Graphite 2** (on-graphite-2): Secondary text on graphite (tagline, plan source).
- **Steel** (steel): The page ground; also hover fill, the open placard row, group rows, the diff tray and the comment preview.
- **Steel 2** (steel-2): Inner hairlines: table rows, evidence rows, diff rows, the footer rule, segment dividers.
- **Steel 3** (steel-3): Outer hairlines: card, tag, input and button borders, table head rules, the dashed fix divider and drop zone, the tag's one pixel hang.
- **Card** (card): White card stock for tags, panels, the placard, inputs and default buttons; also white type on red, blue and green bands.
- **Ink** (ink): Body text, and type on Warning Orange.
- **Ink 2** (ink-2): Secondary text: details, hints, table heads, counts, metadata, inactive tabs.
- **Ink 3** (ink-3): Placeholders, empty values, the diff arrow.

### Named Rules
**The Signal Only Rule.** Danger, warning, notice and safe colours appear only where they carry a severity, a verdict, a destructive or creating action, an error, or focus. Structure, chrome and emphasis use graphite.

**The Black On Orange Rule.** Warning Orange always carries Ink type and an Ink padlock, never white; red, blue and green carry white.

## Typography

**Display Font:** Barlow Semi Condensed (with Barlow, system-ui)
**Body Font:** Barlow (with system-ui)
**Label/Mono Font:** system monospace stack (ui-monospace, SFMono-Regular, Cascadia Mono, Menlo, Consolas)

**Character:** An industrial grotesque cut in two widths, the condensed one standing in for the stencilled lettering of a safety tag and the regular one for the instructions printed under it. Numerals are tabular everywhere.

### Hierarchy
- **Display** (700, 2.75rem, 1): The verdict word in the verdict band only. Drops to 2.25rem under 680px.
- **Headline** (700, 2.25rem, 1.1): The intake headline, balanced. Drops to 1.75rem under 680px. The drop zone heading uses the same face at 1.5rem.
- **Title** (700, 1.375rem, 1.2): Section heads such as "Tags", the tag signal word, the wordmark. The empty state heading uses 1.25rem and the examples heading 1.125rem.
- **Title Small** (600, 1.0625rem, 1.2): The rule name in a tag band and the side tabs.
- **Count** (700, 1.75rem, 1.1): Action counts in the verdict band.
- **Body** (400, 1rem, 1.5): Prose, with tabular numerals. Detail text is held to 70ch, intake copy to 62ch.
- **Body Strong** (600, 1.0625rem, 1.4): Tag titles; the verdict sentence uses the same size at 500.
- **Small** (400, 0.875rem, 1.5): Hints, footer, placard and evidence tables, metadata.
- **Label** (600, 0.8125rem, 1.4, sentence case): Evidence table heads and tag field names such as "Do this". Placard heads and group rows use the same face at 0.875rem.
- **Code** (0.875em of its context): Resource addresses, attribute paths and values, HCL blocks, the paste field.

### Named Rules
**The Two Widths Rule.** Condensed for anything that labels, counts or signals; regular for anything a reviewer reads as a sentence. Monospace only for what Terraform itself would print.

**The Breakable Address Rule.** Addresses and attribute paths wrap only after their own separators (`.`, `_`, `[`, `/`, `:`), never mid-word.

## Layout

A full-width graphite top bar (60px, sticky above 680px) carries the wordmark, the plan source and the actions. Under it, once a plan is open, a full-width verdict band runs in the verdict's colour with three columns: verdict, hasp, counts. The work area below splits 7 to 5: tags on the left, a sticky side column of tabs (Resources, Comment, Share, Explain) on the right that scrolls within the viewport. Before a plan, the intake uses the same 7 to 5 split inside a 1240px column, with the drop zone filling most of the viewport height.

Spacing runs on a 4px based scale (s-1 4px, s-2 8px, s-3 12px, s-4 16px, s-5 24px, s-6 32px, s-7 48px). Page gutters are 32px, column gaps 32px, the stack of tags 16px apart, and tag internals 12px. Tables run dense: 6px by 8px cells.

Breakpoints: at 1180px the work area collapses to one column, the side column stops sticking and the band counts move to their own row. At 960px the intake collapses and the plan source leaves the top bar. At 680px the top bar wraps with its actions in an equal grid, gutters drop to 16px, the band stacks, and evidence tables turn into labelled two-column rows.

## Elevation & Depth

Flat. Depth is conveyed by tone (white card stock on a steel ground, graphite for the shell) and by hairline borders, not by shadow. The one exception is the tag's hang: a single pixel of Steel 3 below each tag, so it reads as card stock hanging off the board.

### Shadow Vocabulary
- **Tag hang** (`box-shadow: 0 1px 0 var(--steel-3)`): On safety tags only.

### Named Rules
**The One Pixel Hang Rule.** No shadows anywhere except the tag's 1px hang. Panels, the placard, buttons and the verdict band stay flat.

## Shapes

Tags, panels and the placard are square-cornered rectangles, like die-cut card stock. Everything a hand operates (buttons, inputs, segments, chips, flags, citation buttons, code blocks) takes a 2px corner. The only round shape is the grommet: a 16px punched hole in steel with a 3px pale rim at the left of each tag band, repeated on the intake's drop zone band. Borders are 1px hairlines; the drop zone uses a 2px dashed Steel 3 border and the fix field inside a tag sits under a 1px dashed rule.

### Named Rules
**The Die Cut Rule.** Tags have square corners and a grommet; nothing else gets the grommet, and no tag gets rounded.

## Components

### Buttons
Plain and workmanlike: a white face, a hairline border, 600 weight label, an optional 16px line icon on the left.
- **Shape:** gently squared (2px), 40px high, 16px side padding. Small is 32px with 0.875rem type; large is 48px with 1.0625rem.
- **Primary:** Lockout Graphite face, On Graphite type. The main action of each panel (Copy comment, Copy link, Explain) and the large "Open plan.json" in the drop zone; one per panel.
- **Default:** Card face, Steel 3 border, Ink type; hover shifts to a Steel face and an Ink 2 border.
- **On dark:** in the top bar, transparent with a Graphite 3 border and On Graphite type; hover fills Graphite 2. The bar's main action ("Open plan") is the strong variant: an On Graphite face with Graphite type.
- **Danger:** Card face, Danger Red border, Danger Ink type; hover fills Danger Wash.
- **Hover / Focus:** background and border transition over 140ms on the house ease. Focus is a 3px Notice Blue outline 2px out (On Graphite on dark). Disabled drops to 55% opacity.

### Chips
- **Style:** solid signal colour, condensed 700 at 0.8125rem, 24px high, 2px corners. Each chip is a T-number linking a placard row to its tag ("T3").
- **State:** hold red with white, review orange with Ink, note blue with white.

### Cards / Containers
- **Corner Style:** square.
- **Background:** Card on the Steel ground.
- **Shadow Strategy:** flat; tags alone carry the 1px hang.
- **Border:** 1px Steel 3.
- **Internal Padding:** 16px for panels; 16px with a 40px left inset on tag bodies so text clears the grommet.

### Inputs / Fields
- **Style:** Card face, 1px Steel 3 border, 2px corners, 40px minimum, 8px by 12px padding. Field labels are Barlow 600 at 0.9375rem above the input, 4px apart. The paste field is monospace at 0.8125rem.
- **Focus:** the border turns Notice Blue and the 3px focus outline sits flush.
- **Error / Disabled:** errors are a Danger Wash box with a Danger Red border and Danger Ink text at 500.

### Navigation
- **Top bar:** graphite, 60px, wordmark (the tag mark plus "Radius" in condensed 700), the plan source after a Graphite 3 divider, actions to the right.
- **Tabs:** condensed 600 at 1.0625rem in Ink 2 over a 2px Steel 3 rule; the selected tab turns Ink with a 3px graphite underline.
- **Segmented filter:** a bordered Card strip of 36px segments split by Steel 2 hairlines, each with a count; the pressed segment fills graphite.

### Safety Tag (signature)
The finding. A square white card with a 44px signal band across the top holding, in order: the grommet, the alert triangle (absent on notes), the signal word ("Hold", "Review", "Note", the note word set italic as on a Z535 notice), a hairline, the rule name, and the tag number right-aligned ("T1"). The body follows in fixed order: the title with the resource address as an underlined monospace link, the detail paragraph, an evidence table of attribute, before, after, and a "Do this" field under a dashed rule with the fix and, for renames, a graphite `moved` block with a copy button. A lock jumping to a tag outlines it 3px in graphite and briefly brightens its band (900ms).

### Verdict Band and Hasp (signature)
A full-width band in the verdict's colour: a 40px alert triangle (a circled check for routine), the verdict word at display size, one sentence beneath. Beside it a graphite hasp bar holds up to eight numbered padlocks, one per hold, each a button that jumps to its tag and lifts 2px on hover; extra holds show as "+n". Action counts follow as Terraform symbols with words (`+ Create`, `~ Update`, `-/+ Replace`, `- Destroy`, `→ Moved`) over condensed numerals, split by hairlines in the current colour at 35%.

### Resources Placard
A dense table on Card with a sticky graphite head in condensed type: number (R1...), action symbol and word, resource address with a chevron, and tag chips. Module groups are Steel rows with the module address in monospace and a count. Opening a row tints it Steel and inserts an attribute diff in place: before struck through in Ink 2, an arrow, after, and rows that force replacement in Danger Wash with a red "forces replacement" flag.

## Do's and Don'ts

### Do:
- **Do** open every finding with a full-width signal band carrying the grommet, the signal word, the rule name and a T-number, and keep the body fields in the same order on every tag.
- **Do** put a word or Terraform's own symbol beside every severity and action colour.
- **Do** use Barlow Semi Condensed for bands, headings, table heads, tabs and counts, and regular Barlow for sentences.
- **Do** keep tags square and give everything operable a 2px corner.
- **Do** separate with hairlines (Steel 2 inside, Steel 3 outside) rather than boxes or shadows.
- **Do** set type on Warning Orange in Ink.

### Don't:
- **Don't** use danger, warning, notice or safe colours for decoration, branding accents or emphasis that is not a severity, verdict, action, error or focus.
- **Don't** add shadows beyond the tag's 1px hang, or gradients, glows or texture anywhere.
- **Don't** round a tag or put a grommet on anything that is not a tag or the tag shaped drop band.
- **Don't** set prose in the condensed face, or anything other than Terraform output in monospace.
- **Don't** show a severity or action by colour alone.
