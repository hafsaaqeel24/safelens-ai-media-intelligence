# SafeLens architecture and design

## Product architecture
The first build is a React and TypeScript product prototype inside the managed web-db-user starter. It uses local seeded domain data and client state for the demo surface. The project is structured so the asset, findings, audit, and upload flows can later move behind tRPC procedures and the existing Drizzle database.

## Design direction
Three candidate styles were considered:
- **Signal console / dark enterprise workspace:** probability 0.07.
- **Editorial intelligence desk / warm light workspace:** probability 0.05.
- **Clinical privacy lab / white and cobalt workspace:** probability 0.08.

Chosen direction: **Signal console**, softened with warm off-white surfaces so the product feels operational and trustworthy rather than like a generic dark dashboard.

### Design movement
Signal console: a restrained enterprise operations interface with instrument-like data readouts, quiet surfaces, and high-contrast status signals.

### Core principles
- Put operational context before decoration.
- Make privacy and processing states legible at a glance.
- Use hierarchy, not heavy borders, to separate work areas.
- Make every primary action recoverable and understandable.

### Color philosophy
Ink navy and warm paper create a dependable base. Electric teal marks active intelligence and confirmed processing. Amber and coral are reserved for review and privacy risk so warnings retain meaning.

### Layout paradigm
A fixed navigation rail anchors the workspace. The main content uses asymmetrical horizontal bands: a compact operational header, a wide primary work area, and a narrower activity rail instead of a centered card grid.

### Signature elements
- A small four-dot SafeLens mark that echoes media frames and privacy scanning.
- Thin measurement ticks and uppercase micro-labels for operational metadata.
- Teal-to-ink status bars used as a recurring processing motif.

### Interaction and animation
Interactions use short 160–220ms fades and translate transitions. Uploads show an explicit processing state. Detail panels open with a small vertical reveal. Avoid decorative motion that competes with privacy findings.

### Typography
Use a clean sans-serif system stack for readability, with compact uppercase labels and tabular numerals for metrics. Headlines are medium-weight and tight; body copy is relaxed and short.

### Brand essence
SafeLens gives teams a clear, accountable way to understand sensitive media before they share it. Personality: observant, calm, precise.

### Brand voice
Use direct, reassuring copy. Example lines: “Review what the model found.” and “Your workspace is ready for the next file.”

### Wordmark and logo
The mark is a four-cell lens: two teal cells, one ink cell, and one outlined cell. It is paired with the SafeLens wordmark in a compact header lockup.

### Signature brand color
Signal teal: #14B8A6.
