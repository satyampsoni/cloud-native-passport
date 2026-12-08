# Limitations and assumptions

**Printing**
- The browser cannot confirm physical output; confirmation is manual by design.
- Browsers round CSS page sizes to whole device pixels, so Chrome's print document measures about 75.1 × 45.1 mm. The pdf-lib PDF is exactly 75.00 × 45.00 mm. Use calibration offsets for any residual drift.
- Label size, margins and scaling must be set in the print dialog/driver; web pages cannot select a printer or paper size. Safari's custom paper support is weaker than Chrome's; use Chrome or Edge at the desk.
- Variable-data mode prints the decorative code on top of the pre-printed chevrons, if your roll has them. For such rolls, untick *Print in variable mode* for the code lines in the template editor, or use stock without chevrons.
- The PDF is raster (600 DPI) so that every script shapes correctly; vector text is used in browser printing. Thermal printers at 203/300 DPI resample the PDF.
- Not tested on physical printers in this build; verify with the test print before the event.

**Text**
- Width estimates use exact metrics for IBM Plex (Latin/Latin Extended) and conservative estimates for other scripts rendered with device fallback fonts, plus a 3% safety margin. Devanagari/CJK glyph height and appearance depend on the fonts installed on the desk computer.
- The decorative code transliterates only Latin-based names.

**Platform**
- Passport numbers have room for 999,999 passports. A rolled-back registration can skip a number (sequence semantics); numbers are never reused.
- The desk lists the 500 most recent matching registrations (search narrows it); CSV export includes all.
- No rate limiting on `/register`. If abuse is a concern, enable Vercel Firewall rate limiting or BotID for that route.
- Duplicate detection is by trimmed, lower-cased email; it does not merge Gmail dot/plus aliases.
- Local mode stores data in a JSON file on the machine running the server and has a single admin account. It is not available on Vercel (read-only, per-instance filesystem).
- The SQL migration targets Supabase Postgres 15+ (`security_invoker` views). It was validated locally on Postgres 14 with an equivalent view-ownership substitution and stubbed `auth`/`storage` schemas, not against a live Supabase project.
