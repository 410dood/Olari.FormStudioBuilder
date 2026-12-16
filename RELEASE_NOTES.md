## 0.28.1 (Check: warnings are not problems)
Heather, OLA-2148: "section title repeats the template title" looked like an error, and showed when the template title does not print.
- FIX (designer, Check): warnings have their own amber count ("1 warning") and amber text on the field; red "problems" are only real problems. Applies to every warning (repeated section title, own wording empty, wording of another field).
- FIX (designer, Check): no repeated-title warning when "Template title on the document" is off (it was already left out when the section title does not print).
- No widget XML change.

## 0.28.0 (the form saves its own answers)
Follow-up to 0.27.5: the workaround for late save replies is gone; the form now owns saving (src/answerSaver.ts).
- NEW (viewer): with On change and the new "Last saved" attribute set, the form saves itself: one save at a time, after 1.5 s without typing (5 s at most). A save counts only when the "Last saved" date has moved; otherwise it is sent again, also right after the connection is back.
- NEW (viewer): after two failed saves in a row the form says "Not saved yet" until the answers are stored; the browser asks before a page with unsaved answers is closed.
- REMOVED: the list of own earlier writes and the 2-minute guard of 0.27.5. Pages no longer need an Events widget for the form (PDF forms still do).
- FIX (viewer): after Unlock with the staff questions open, the questions looked editable but could not be clicked until the page was reloaded.
- Widget XML change: new attribute property savedAtAttr (Last saved).

## 0.27.5 (typing on a slow computer no longer stops the form or drops text)
THP production, 12/15: "Minified React error #185" in the CCA. When keys queued up on a slow or frozen page, React counted the follow-up renders of all those keys as one endless chain (limit 50; each key added 3), stopped the form and text was lost.
- FIX (fill form): a key renders the form only. The answers go to the widget and to Mendix once, at the next free moment, and at once on a click, on leaving a field and when the page or form closes.
- FIX (fill form): the collapsed-sections effect ran after every render; it now runs only when the sections change.
- FIX (fill form): an earlier write of our own that arrives late is no longer taken for server data (it put old text back); a page refresh in the same moment as a key no longer undoes the key; a change undone at once is still written.
- FIX (fill form): typing on while a save was on its way lost the newer text on slow internet: the save response put the older text back. The form now keeps the newer text and writes it again.
- FIX (designer preview): the same error closed the whole designer when someone typed in Preview on a frozen page; the answers are now handed on the same way.
- FIX (error log): widgetVersion comes from package.json (it said 0.8.4 since October); 8 stack lines instead of 4.
- No widget XML change.

## 0.27.4 (Check warns when own wording is empty)
Bill, 12/15: a field on "My own wording" with the text cleared does not print at all, and Check said nothing.
- NEW (designer, Check): warning "Its own wording is empty, so this field does not print on the document.", with "Use Standard wording" under it (sets How this prints back to Standard). Not for text blocks, built-in grids, or fields with per-answer texts. Save is still never blocked by Check.
- No widget XML change.

## 0.27.3 (own wording without the colon is kept)
Heather, OLA-2146 #2: in "My own wording" she took the colon out after the question, saved and published; on reopening the field showed Standard again and the document still printed "?:". The wording was saved, but "label, then the answer" was read as the standard row with or without the colon. Reproduced on the local SBIRT draft before the fix.
- FIX (designer): label and answer on one line with no colon stays "My own wording" when the field is opened again.
- FIX (document, PDF, preview): that field prints as the same question/answer row as its neighbours (same line, same dash when unanswered), without the colon. Fields on Standard, wordings that keep the colon and imported "answer on the next line" templates print as before.
- No widget XML change.

## 0.27.2 (the answer stays beside the question, whatever the label length)
Bill, 12/15: on a filled SBIRT, "Have you ever gotten religious help for using?" (46 characters) printed its Yes under the question and "Have you ever been arrested because of using?" (45) printed it beside. The empty Printed output preview showed every row beside, so the author could not see it coming.
- FIX (document, PDF, preview): the 45-character label rule is gone. In "Answer beside the question" the answer follows the label; a long label wraps inside its column (up to 60% of the row). The answer still goes under the label when the answer itself is long (over 140 characters or more than one line) or the field is set to "Answer under the question".
- No widget XML change.

## 0.27.1 (a grid title that repeats the section title is left out)
Bill, 12/14, OLA-2139: a built-in grid printed its own title row right under a section title with the same words ("Assessment / Diagnoses" twice).
- FIX (document and PDF): the grid's title row is not printed when it is the same as the section title printed above it. If the section title is switched off or the two differ, the grid title prints as before.
- No widget XML change.

## 0.27.0 (a section can leave its title off the document)
Bill, 12/14, after OLA-2139: every section title prints since 0.26.0, so a section named like its template printed the same words twice ("Discharge Summary" under "Discharge Summary").
- NEW (designer, Section settings): "Print section title on the document", on for every section. Off: that section's title is not printed on the document or the PDF; the form on screen still shows it. Output settings > Section titles > "Do not print" still turns all of them off. Stored on the section's fields as `sectionTitleHidden` (like "Allow user to hide/show this section"); templates without it print as before.
- NEW (designer, Check): a section whose title is the same as the template title is a warning ("... repeats the template title, so the document prints it twice."), with "Don't print this section title" under it. Only when section titles print. Nothing is left out without the author choosing it. Save is still never blocked by Check.
- No widget XML change.

## 0.26.0 (answer right after the label; section titles all print; Template settings)
Heather, OLA-2139 Document Feedback 12/11.
- CHANGE (document and PDF, "Beside the question"): the answer starts right after the label and its colon ("Referrals Made: Left on Own Accord"). It sat in a fixed column a third of the way across the page, far from a short label. The same for a field set to "Beside the question" on a template with another placement. Long answers still drop under the label; matrix rows are unchanged.
- FIX (section titles): with "Section titles: Print as headings", a section whose title is the same as the template title was left out, so one section printed its title and the next did not. Every section title prints now. Still left out: the title of a section that holds only a built-in grid with the same label (the label prints).
- CHANGE (designer, Template settings): "Template title on the document" is in Template settings, under the template title. It is the page's own checkbox (`.fs-dsg-printtitle` in the same `.fs-designer` block): the widget shows its state and clicks it, and the page saves it as before. A page without that checkbox shows no box.
- REMOVED (designer, Template settings): the "Template description" box. The description people see is the one on the template's Edit pop-up. A description already stored in a template is kept, and `{form_description}` still prints it.
- No widget XML change.

## 0.25.1 (CSS clean-up)
Bill, 12/9 night: "Dead CSS" from the OLA-2131 report.
- REMOVED: the CSS of the parts that went in 0.25.0: the mode tab strip (`.rjsf-builder__modes`, `.rjsf-builder__mode`), the Document Output workspace (`.rjsf-builder__document-output-*`) with its document style preview (`.rjsf-builder__output-style-row`, `-title`, `-preview`) and token preview (`.rjsf-builder__token-preview*`), and the full-width preview panel (`.rjsf-builder__panel--preview-full`, also taken out of 45 selector lists it shared with live selectors). 66 rules in all, 231 lines. Every other rule is unchanged and in the same order (checked selector by selector). Nothing changes on screen.
- No widget XML change.

## 0.25.0 (one section order everywhere; a copy prints its own answer; Output settings)
Heather, OLA-2131 Document Feedback 12/9.
- FIX (section order): after a section was moved in the designer (dragged, Up / Down, or its Section order), the document and the PDF showed the new order, but the section rail of the page still listed the sections in the order they were made, and "Jump to next required" went to the first empty question in that old order. Detox PIE Note with three shift sections: the document read 3rd, 1st, 2nd shift, the rail 3rd, 2nd, 1st, and with the 3rd shift filled in the jump went to the 2nd shift. One order is now used everywhere: the form on screen, the document output and the PDF, the rail and its counts, "Jump to next required", and the designer's Up / Down and drag. A section sits at the lowest Section order of its fields; a field without one counts as its place in the list; on a tie the section that comes first goes first. This was already the document and PDF rule. A scan of all 190 local template versions (88 published, 43 draft, 59 retired) found no form, document, PDF or rail order that changes. On 10 "ZZ" test templates, whose untitled fields print before the titled section but sit after it in the field list, "Jump to next required" now follows the document as well. Stored templates are not changed.
- FIX (section rail): the rail list moves into the page's sections card when the page draws that card again, or draws it after the widget (the list stayed in the old card, or never showed). Same look, same page hook.
- FIX (designer: a copy prints its own answer): Duplicate (Ctrl+D), Paste (Ctrl+V) and "Create fields" give the new field its own document wording, and so does a new Key. Every name the field prints under now names the field itself: `{key}`, `{key_label}`, a choice's `{key_value}`, a total's `{key_band}`, `{key_max}` and `{key_display}`, matrix rows and data grid columns, written `{x}`, `{%x%}` or `{!x!}`, in the wording and in every per-answer text. Formatting codes such as `{\b` stay, and names of other fields are left alone. Before, a copy of "Purpose of Contact" kept `{purpose_of_contact}` and printed the original's answer in the document and the PDF.
- CHANGE: a copy made by Duplicate is not bound to the original's shared field, and neither is a pasted field when the template already has that shared field. A shared field is on a template once, under its own key ("Create fields" already worked this way).
- NEW (designer, Check): a field whose own wording is just the label and answer of another field, as on a copy made before 0.25.0, is a warning: "Its document wording prints the answer of "<label>"." Under it, "Print its own answer" points the wording at the field's own label and answer, with the same bold and line breaks (or back to Standard when its type has no such answer). Undo takes it back. Wording that names another field inside a sentence is not flagged. None of the 4,345 fields of the 190 local template versions is flagged; a template copied the way Heather did it is. Save is still never blocked by Check.
- CHANGE (designer): no Preview and Document Output tabs any more, and no tab strip. Preview is the canvas's own Preview, with "Preview as" Staff filling it in, Client, signing mode, or Printed output. While it shows, the toolbox and the properties are left out and the preview takes the whole width. Printed output is drawn as a page: a white sheet at its natural height on a light backdrop. The template's document settings moved to "Output settings ▾", next to "Template settings ▾": Answer placement, Spacing, Unanswered questions, Section titles, and "Show what does not print" (the muted notes where an item is left out; off at first). Opening it switches the canvas to Preview as Printed output, so each change shows at once. A field's own Document Output tab in its properties is unchanged.
- CHANGE (designer): the raw template JSON is for Olari admins only. The widget puts a small "JSON" button in an element with class `fs-designer-admin` inside the same `.fs-designer` block, which the page renders for Olari admins only. Without that element there is no way into the JSON view. The button opens the JSON view and closes it again, and the view has "Back to the designer".
- CHANGE (Spacing): Spacing now spreads the questions themselves. The space above and below each printed question row is 2 px with Compact (as before), 9 px with A little more (was 5) and 16 px with Spacious (was 9). Paragraphs, headings and a matrix's own rows keep their spacing. This is the document output on every page and in the PDF.
- Page hooks, by class only: `.fs-designer-admin` (new, optional: the JSON entry), `.fs-designer-actions` and `.fs-doc-rail .fs-rail-card.fs-rail-sections` (else `.fs-doc-rail`) as before. New markup: `div.rjsf-builder-admin[data-fs-admin-tools] > button.rjsf-builder-admin__json[data-fs-json-entry][aria-pressed]`; the JSON view `div.rjsf-builder__json[data-fs-json-view]` with `button[data-fs-json-back]`; `button[data-fs-output-settings]` and its pop-up `[data-fs-output-settings-pop]` with `select[data-fs-output-setting="outputLayout|outputDensity|outputUnanswered|outputGroupTitles"]` and `input[data-fs-output-notes]`; `.rjsf-builder__print-page[data-fs-preview-print]`; `.rjsf-builder__layout--canvas-only`; Check `.rjsf-builder__rail-item--warning` and `button.rjsf-builder__rail-fix[data-fs-problem-fix="wordingOtherField"]`; the CSS variable `--fsdoc-row-gap` on `.fsdoc`. Gone: `.rjsf-builder__modes` with its Designer, JSON Editor, Preview and Document Output tabs, and the Document Output workspace (`.rjsf-builder__document-output-*`).
- No widget XML change.

## 0.24.4 (answers are fixed once the signer signs)
Bill, dev stand-up 12/8 (Grievance Form on the client signing page): after the client had drawn the signature, the questions "Filled in by" that client could still be changed until Next was tapped.
- CHANGE (the signer's own turn, `turnStart` = auto): from the first signature or initials box signed, the signer's own questions are disabled, in the document and in the bar. A tap on a signed box takes the signature back, as before; with no box signed the questions can be changed again. On a locked question the bar says "<label>: signed, so it can no longer be changed. To change it, tap your signature to take it back." ("initials" for an initials-only signer).
- CHANGE: a tap on a box is refused while a required question of that signer has no answer: the turn goes to the question and says "Please answer this question before you sign." No drawing is asked for. Optional questions do not block; they are fixed as they stand.
- A disabled answer keeps its dark text on a light grey field (`.fs-turn__input:disabled`).
- The staff-started walk (`turnStart` = trigger) is unchanged: its questions come in document order, after boxes too.
- No widget XML change.

## 0.24.3 (the page owns the template title)
- REMOVED (viewer, document preview with `previewFlow` = continuous): the widget no longer prints the template title above each section's document output (`<div class="rjsf-builder__document-preview-heading">`), and its CSS is gone. The page prints the title itself and applies the template's "print title" setting; on the client signing page and the portal the widget copy showed the name a second time, and the PDF page hid it with CSS. Continuous still strips the card around each section. Section titles (`fsdoc-group`), the designer's print title and the PDF HTML title block are unchanged.
- No widget XML change (the description of "Preview flow" still mentions the heading; it is text only and will be corrected with the next XML change).

## 0.24.2 (reopened answers: no "Not signed" in the fill form)
- FIX (fill form of a page that runs the signer's own turn: `turnFor` set, `turnStart` = auto): after "Edit answers" the places that cannot be tapped (the client's date, printed name and title lines, other signers' boxes) printed "Not signed" with the greyed look of a finished document, because the reopened draft keeps its signer rows and none has a turn. While no line has a turn, every place of a line that is still open is drawn as on a draft never sent. A place of a line that is signed or waived, and of a signer the document has no row for, is unchanged; so are staff pages, the designer, the document output and the PDF.
- No widget XML change.

## 0.24.1 (tap a box again after "Edit answers"; the tap waits for the last answer)
Found testing 0.24.0 on the client signing page.
- FIX: after "Edit answers" no box could be tapped any more. The reopened draft keeps its signer rows (open, no turn), and the tap test read "rows, but nobody has a turn" as a document nobody can sign any more. A box is now tappable when its signer's row is open, or when the document has no rows yet; not when the row is signed or waived, or the document has rows but none for that signer. A tappable box is drawn with its prompt as on a draft never sent (it showed "Not signed" behind the "Tap to sign" mark).
- CHANGE: the tap presses Continue once every answer the fill forms on the page wrote has arrived in the page's data (the attribute shows the written value; at most 2.5 seconds), instead of after a fixed 60 ms. The fill form writes its answers on every change, with no delay of its own, so this is normally the next frame. The 20 seconds of the noted box count from that press.
- No widget XML change.

## 0.24.0 (tap a signing box to continue; "Edit answers" during signing)
Bill, dev stand-up 12/7 (client signing, portal): a client who had answered the questions tapped the signature box and nothing happened until they found Continue; and once in the signing step there was no way back to the answers.
- NEW (fill form of a page that runs the signer's own turn: `turnFor` set, `turnStart` = auto): while the page shows its Continue button (class `fs-turn-autostart`, shown and not disabled), every open signature and initials box of that signer is a button: `<div class="fs-place-host fs-place-host--tap" role="button" tabindex="0" data-fs-tap="signature|initials" aria-label="Tap to sign: <caption>">`, with the turn's own mark in the box (`<span class="fs-place__turn" data-turn="todo" data-fs-pretap><span>Tap to sign</span></span>`, "Tap to initial" for initials). A tap, Enter or Space notes the box (`window.__olariTurnTap` = `{cid, signer, part, no, at}`), takes the focus off the answer being typed and presses the page's Continue. When the server has taken the answers the signing turn starts and that box is the first one signed: with no drawing yet "Draw your signature" opens and "Use this signature" fills it, with the drawing of this sitting it is signed at once. Boxes of other signers, signed boxes, date / name / title lines, staff pages, the designer and Preview are unchanged (no Continue button, no button).
- The noted box is used once and only for 20 seconds. It is dropped when Continue is refused (`showMissingRequired` turns true: the page shows what is missing, exactly as when Continue is pressed), when Continue is pressed by hand, and by the first turn that starts, whether it has that box or not. A second tap while the first is on its way does nothing.
- NEW (the signer's own turn, before Next is sent): when the page has a button with class `fs-turn-unlock` that is not disabled (it may be hidden; the widget presses it), the bar shows "Edit answers" (`button.fs-turn__btn--unlock[data-fs-turn-unlock]`, quiet style, first in the bar's buttons). It drops everything of this turn (the boxes tapped, the signer's own answers typed in the turn, a signature or initials drawn in this turn; a drawing kept from an earlier document of the sitting stays), shows "Opening your answers…" with the bar's buttons disabled and presses the page button. The page's action puts the document back to its answer step; the same widget then shows the fill form again. If the document is still in its signing step after 15 seconds the turn opens again with "Your answers could not be opened. Please try again, or ask a staff member for help."
- The staff-started walk (`turnStart` = trigger) has neither.
- No widget XML change. Page hooks by class: `fs-turn-autostart` (existing, Continue) and `fs-turn-unlock` (new, optional).

## 0.23.1 (widths that complete a row)
Found testing 0.23.0: beside an initials place of a sixth the statement could only snap to a half, so the row held 8 of 12 and the next initials box flowed up into it (box, text, next box on one line, in the designer and on the client signing page).
- NEW (designer): a field's width also stops on Two thirds (8 of 12) and Five sixths (10 of 12), by dragging its edge or with the arrow keys: third, half, two thirds, five sixths, full. A statement of five sixths beside initials of a sixth, or of two thirds beside a third, fills the row. An initials place keeps sixth, third, half, full. Dragging to Full now needs the pointer in the last twelfth of the row (it switched at three quarters).
- The widths 8 and 10 are also kept when a field is copied or dropped with "Snap resize" on (they were pulled to 6 and 12). New components keep their default widths; stored templates are not changed and render as before.
- No widget XML change.

## 0.23.0 (initials beside their statement; initials-only signers)
Heather, dev stand-up 12/7 (the "Overdose Preparedness" template: three statements, each with the resident's initials in front).
- FIX (document output: client signing, portal, Preview, the Document Output tab and the PDF): a signing place and what the designer put beside it in the same row print side by side. The document output printed every item on its own line, so the statement placed to the right of an initials box came out under the box and read as belonging to the next one. A row is what the designer's 12-column grid shows: items of one section (and section column) in order until the next width does not fit; items a visibility rule hides take no room. Markup: `<div class="fsdoc-signrow [fsdoc-signrow--initials]">` with one `<div class="fsdoc-signrow__cell [fsdoc-signrow__cell--place fsdoc-signrow__cell--<part>]" style="flex-grow: <width>">` per item. Each cell takes room by its designer width; a place never grows past its own box (initials 120 px, the others 340 px), so the text starts right after the box. A phone keeps initials beside their text (the box is never under 64 px); a row with a signature line or a typed line stacks on a phone.
- Stored templates: only a row that holds a place AND something else changes (it printed stacked, it now prints as designed). Rows without a place and rows of places only print as before. Nothing is stored differently.
- NEW (designer): the width of an initials place also stops on a sixth of the row (2 of 12 columns, about the box itself), by dragging its edge or with the arrow keys: sixth, third, half, full. Other fields keep third, half, full. A new initials place is still a third wide. With "Snap resize" off every width from 1 to 12 was and is possible.
- CHANGE (designer, Check; decision of 12/7): a signer may have initials boxes only. A signer needs at least one signature or initials box (was: a signature box); a signer with only a date, printed name or title is still a problem. Texts: "... has no signature or initials box on the template. Every signer needs one before the template can be published.", "... has places on the template but no signature or initials box. ...", "Nothing on the template yet. Place a signature or initials box before you publish."
- CHANGE (signing turn): a signer whose only boxes on the page are initials is asked for the initials alone ("Draw your initials", one pad, "Use these initials"); it asked for a signature drawing too. The turn then sends an empty `signature`, the `initials` drawing and the tapped places (`{"initials.1":"<time>", ...}`). The bar offers "Draw new initials", the count has no "to sign", and the signer's date place shows today's date after the first initials. Initials drawn without a signature are not kept for the next document of the sitting (the kept drawing needs a signature).
- No widget XML change.

## 0.22.0 (one drawing across both kinds of template)
- CHANGE: the drawing of a sitting (0.18.0) is kept on `window.__olariTurnInk` instead of inside the widget, so the fixed layout (PDF) form widget 0.11.0 uses the same one. A hand-over with flexible layout and fixed layout documents asks for one drawing. Same owner (the client's chart), same 20 minutes, `window.olariForgetSignature()` still clears it.
- CHANGE (designer, Check): a signer without a signature box is a problem also when the template has no place at all yet (before, Check said "No problems"), and the texts say that every signer needs a box before the template can be published (publish rule of 12/4) instead of "prints with the signatures at the end".
- FIX: a question answered in the document during the turn no longer shows "Not answered" above its input on a phone.
- CHANGE: the drawing window says "You draw your signature (and your initials) once".
- FIX: "Draw a new signature" in the bar opens empty pads (the old drawing stayed on the pad and new strokes went on top of it). Cancel keeps the earlier drawing.
- CHANGE: when the signature of this sitting is kept and only the initials are missing (an earlier document had none), the window is "Draw your initials" with the initials pad alone and "Use these initials". It showed both pads under "Draw your signature".
- No widget XML change.

## 0.21.0 (the signer's own turn starts in the document)
Heather, dev stand-up 12/4: four steps per document (Continue, Start signing, Tap to sign, Finish) were too many, the box she had just signed for still had to be tapped, and a client-filled field was asked for in the bar where nobody looked.
- CHANGE (the signer's own turn: client signing, portal; `turnStart` = auto): no "Ready to sign?" bar and no "Start signing". The places are live as soon as the document waits for the signer. A tap on a box (or the bar's Sign) with no drawing yet opens "Draw your signature"; "Use this signature" fills the box that was tapped. After that a tap signs and the turn moves to the next open place. The drawing of an earlier document of the same sitting is used at once (0.18.0 memory); "Draw a new signature" is in the bar on the first place.
- CHANGE: the bar's last button is "Next" (was "Finish"); it goes to what still waits and sends the turn when nothing does. The bar's instruction is dark and semi-bold.
- NEW: the date signed shows in the signer's date place as soon as their signature is in its box (today's date; the server writes the real one when the turn is sent).
- NEW: a question the signer fills in during their turn ("Filled in by") is typed in the document, in place of its printed answer; the bar only names it. A question that is not a printed row, or not on screen, is still asked for in the bar.
- NEW: a signer who has no place and no question on the page (a signer of the document type, or a document without boxes) gets a bar "Read the document, then tap Sign." and a small window over the document: the signer's statement, the drawing of this sitting (or the pad) and Sign. It sends the turn with no places. A page button with class `fs-turn-autostart` (client signing: Continue) opens that window at once when it was pressed in the last 30 seconds.
- NEW: signer states with a key `sigline.page.N` (a signer of the document type whose signature prints at the end) are read; their kind comes from the state's `kind`. A state may carry `statement`.
- The staff-started walk (`turnStart` = trigger) is unchanged.
- No widget XML change.

## 0.20.0 (Options layout; "template" in the designer)
Heather, 12/3 (OLA-2116 item 1g; the owner confirmed she meant the options in columns, as on the CARITAS paper forms) and the stand-up wording decision.
- NEW: Properties > "Options layout" (under Option style) for Radio buttons, with one or several answers, and Yes / No: Default, Stacked (one per line), Side by side, 2 columns, 3 columns, 4 columns. Stored on the field as `optionLayout` = "stacked", "row", "columns2", "columns3" or "columns4"; Default stores nothing and looks exactly as before. Columns fill top to bottom, then left to right (the CARITAS release-of-information lists read down each column, and the conversion stored their options in that order), balanced like newspaper columns: the first columns take one option more, so the chosen number of columns is always filled when there are at least that many options, and a long option only makes its row taller. A column is never narrower than 140 px, so a half-width field, a label in front of the options or a phone shows fewer columns (4, 3, 2, 1) instead of squeezing them; the widget measures each options box for this. A long option wraps inside its column with its box on the first line. Works with Standard and Modern options and either label Position, in the designer, Preview and the fill form.
- The printed document (Document Output, PDF) still prints the chosen answers only ("Question: A, B"), so the layout does not show there.
- A Dropdown, with one or several answers, is a list box and has no Options layout; change its type to Radio buttons to lay its options out. Changing a field to any type other than Radio buttons or Yes / No drops the setting.
- CHANGE (designer wording): what the designer builds is a "template". Template settings (the button and its tooltip), Template title, Template description, Save template (designer only; a page's own Save caption still wins; the viewer keeps Save form), Check: "Look for problems in this template", "No problems. This template is ready to save.", "No visibility rules on this template.", "Visibility rule points at ..., which is not on this template.", Template definition JSON, Position "Default (use template label layout)", Document Output "Same as template (...)", "Differs from template", "Reset to template settings", "This field overrides the template's document settings", "These apply to the whole template", "unanswered (template setting)", text blocks "Edit on the template" / "Editing on the template", the text block help ("Static text shown on the template. Tokens like {token_key} are filled from the answers and client data."), Line ("Draws a horizontal rule on the template") and Spacer ("Adds vertical space on the template") help, the text editor's "Write the text shown on the template", "Changes show on the template as you type", "Untitled template", the toolbox group "Template content" and "A line across the template", "... is already on this template", copy field tooltips, Calculated total ("No summable fields on this template yet"), the token labels Template title / Template description, and the signer texts ("This template has no signers yet", "not a signer of this template", "... a signer this template no longer has", "has no place on the template", "Nothing on the template yet", "on any template").
- Text about filling in keeps "form": the Preview notes ("Fill the form as staff first"), "when the form opens", "Hide label (form and document)", "Not shown to the person filling in the form" (Page break), Form Data tokens, client data tool tooltips ("Prints ... on the form"), "End of form" (wizard). The viewer, client signing and portal texts are unchanged.
- No widget XML change.

## 0.19.0 (OLA-2116: indent and line spacing, Position on checkboxes and radios, the form title in the print previews)
Heather, 12/3 (OLA-2116 Document Feedback, items 1c, 1g and 1a).
- NEW (text toolbar, every rich editor: text block on the form, Edit text window, a question's own wording): Decrease indent and Increase indent, also Tab and Shift+Tab in the text. The paragraph or heading under the caret (or every one the selection touches) moves in or out by 24 px, at most 6 steps; stored as `style="margin-left: …px"` on the paragraph, like alignment. Text typed outside any paragraph becomes a paragraph first. In a list the buttons and Tab nest or un-nest the list item (the browser's own list indent). Shift+Tab with nothing to outdent moves the focus back as before.
- NEW (text toolbar): Line spacing: Default, Single (1.0), 1.15, 1.5, Double (2.0), on the paragraph(s) under the caret or in the selection; stored as `style="line-height: …"`. Choosing one also takes any line spacing off the text inside the paragraph: pasted Word text carries its own spacing on spans, which kept a paragraph stuck in double spacing. Default also takes it off a pasted wrapper around the paragraph.
- CHANGE: Clear formatting (Tx) also takes line spacing, indent, paragraph margins and first-line indent off the paragraph(s) under the caret or in the selection. Alignment stays, also with a selection (the browser's own Clear formatting takes it off; it is put back).
- NEW (Position on a single Checkbox): Properties > Label display > Position "In front of field" puts the checkbox text in the label column (the form's Label width) and the box where the other answers start. "Above field" and "Default" look as before. A Modern (card) checkbox, a hidden label and a cell narrower than 350 px keep box and text.
- CHANGE (Position on Radio buttons, Yes / No and multi-choice checkboxes): with the field's own Position "In front of field" the question stays beside the options down to a 260 px wide cell (a half-width field in the designer); below 350 px it used to move above the options like a text box does. The options wrap in their column. Position "Default" is unchanged.
- FIX (label beside choice options): a Radio buttons, Yes / No or multi-choice question shown beside its options lines up with the first option's line at every width; it was centred on the whole option block, so it sat 10 to 100 px low once the options wrapped or stacked (a half-width field). This covers the form's "Label layout: inline" as well as a field's own "In front of field". Modern pills line up on the first pill's text.
- FIX: Modern multi-choice pills no longer have an empty line above their text (the hidden checkbox was kept in the flow by the app theme). The pills are shorter.
- NEW (designer only): the Document Output tab's Document preview and Preview as "Printed output" show the form title on top, as the finished document prints it (`<h2 class="rjsf-builder__print-title" data-fs-print-title>`, 18 px, a thin rule under it). Nothing when the form has no title; never in the viewer. The Mendix page hides it when the form's "Form title on the document" is off.
- Position is a form setting: the printed document still places answers by Document Output > Answer placement, as before.
- FIX: client data tools and shared fields can be dropped anywhere on the form. A "Staff can edit" client data tool or a shared field dropped on a field (before / after it), a column, "Drop here to append in this section" or "Drop here to add outside any section" now adds the same field a click adds, at that place; before, the drop was highlighted and nothing was added (only the gap above a section took them). "More client data…" items can be dragged onto the form like the pinned client data tools; a click still adds them at the end.
- No widget XML change.

## 0.18.4 (long tool names end in "…")
Found by the 12/3 end-to-end run: in the 240 px toolbox "Client primary address (full)" and "Emergency contact relationship" were cut off without an ellipsis.
- FIX: a tool name that does not fit ends in "…" (the full name is still in the tooltip).
- No widget XML change.

## 0.18.3 (OLA-2116: Key box, "Section titles")
Heather, 12/3 (OLA-2116 Document Feedback).
- FIX: the Key box of a field can be emptied and retyped, and an underscore can be typed at the end. The key is cleaned and made unique when the box is left or Enter is pressed (Escape or an empty box puts the old key back). Before, each keystroke was cleaned at once: clearing the box refilled it with "field" and "name_" lost its underscore while typing.
- CHANGE: Document Output > "Group titles" is now "Section titles" (also in the "nothing under it is printed" note).
- No widget XML change.

## 0.18.2 (one builder panel for both designers)
Bill, 12/3: "the builder panels look different across both ... one more unification pass". With PDF form designer 0.10.5.
- CHANGE: the designer's toolbox is 240 px wide (was up to 280) and has no "Builder panels" title row; the collapse button sits at the right end of the "Find a tool" line. Search box text and padding match the PDF form designer's.
- No widget XML change.

## 0.18.1 (designer head on one line)
Bill, 12/3, on the form designer: "it takes up half the screen ... signers could even go in a separate popup". He picked the one-bar mock-up.
- CHANGE: the designer no longer has a toolbar card. Undo, Check, Save form and the page's own buttons (Publish, Close) are drawn on the page's title row when the page has a host for them: an element with class `fs-designer-actions` inside the same `.fs-designer` block. A page without a host keeps them in a slim row of their own.
- CHANGE: Form title, Form description, Label layout, Label width, Fill mode and the two Snap switches are behind one "Form settings" button beside the Designer | JSON Editor | Preview | Document Output tabs, at every width (it was like this on narrow screens only).
- The viewer's header is unchanged.
- No widget XML change.

## 0.18.0 (one drawing for a list of agreements)
Bill, 12/3, client signing with several documents: "to a client it's a list of agreements"; like DocuSign, the same signature and a tap, as long as it is the same session.
- NEW: a client who drew their signature in the guided turn signs the next documents of the same sitting by tapping. The "Ready to sign?" bar says so and "Start signing" goes straight to the places; "Draw a new signature" opens the drawing step. A document that also asks for initials the client has not drawn yet opens the drawing step with the signature already there.
- The drawing is kept in the page only, for the same client and 20 minutes at most; `window.olariForgetSignature()` drops it (the client signing page calls it when a hand-over starts or ends). Never for the staff-started walk.
- No widget XML change.

## 0.17.3 (printed name shows before signing)
Bill, 12/3, CARITAS forms in client signing: "the resident's name isn't showing up".
- CHANGE: a signer's Printed name place shows the signer's name as soon as the document waits on that signer (it was an empty line until they finished). The date still appears at signing. A document nobody can sign any more keeps the empty line.
- No widget XML change.

## 0.17.2 (designer head on one line, like the PDF form designer)
Bill, 12/1: save vertical space above the canvas, and the same in both designers (PDF form widget 0.10.3).
- CHANGE: the designer's canvas head is one line: Design | Preview, then (design) "Simulate visibility rules" or (preview) Desktop | Phone width, Preview as, Start again. The "Live preview" title row is gone and the help text is the second line. Four rows above the canvas become two.
- No widget XML change.

## 0.17.1 (Fill from Prior on the final document)
OLA-2096, THP: the CCA's final document did not show which answers were carried forward from the earlier CCA ("need to clearly see prior answers separate from new answers").
- NEW: the document output of a staff viewer (Preview mode and the PDF page, `FormStudio.FormDoc_Pdf`) prints the Fill from Prior marks of the fill form. An answer carried forward unchanged gets a "From prior" tag, a changed one "Updated" with "Previously: <earlier answer>" in bold under it, an answer not given before "New". The tag sits inside the answer cell, so every answer layout (beside, above, inline, label under the line) keeps its shape; a matrix or a custom template gets the tag on a line under it. Each tag is a bordered word, so it reads on a black-and-white print.
- NEW: a legend line on top of each section that has marks: "Fill from Prior · Started from <template · locked date · by>. N answers carried forward · N updated · N new." and what the three tags mean.
- CHANGE: the marks were worked out for the staff fill form only; now also when the viewer shows the document output. Client audience (portal, kiosk, client signing) still never sees them, the designer never does, and a section without a baseline (`priorAnswersJsonAttr` empty or not bound) prints exactly as before.
- No widget XML change. The PDF page must bind `priorAnswersJsonAttr` (and `priorSourceTextAttr` for the legend) on its viewer, as `SNIP_Document_FormStudio_UserFacing` already does.

## 0.17.0 (text blocks: edit on the form, Edit text window, alignment, color and size)
Bill, 12/1, after the mock-up on the real designer (Caritas documents: 31 Word files, the Resident Handbook alone 10,155 words, centred text in 29 of them): long text was typed into a 371 px box in the Properties panel that grew to the full length of the text, with the toolbar scrolling away. He chose the recommendations, removed the small panel editor for text blocks, and asked for text color and size as well.
- NEW (edit on the form): double-click a text block (Fixed text, Heading, Subheading) on the designer canvas, or click "Edit text" in its corner buttons, and it becomes the editor where it sits, at the width it prints. The toolbar is pinned to the top of the scrolling preview while you scroll through the text; the caret lands where you double-clicked. Done, Esc or selecting another field finishes; the corner buttons give way while editing. Empty blocks say "Text block: double-click to add text." The stored text is the raw template (tokens stay `{client.full_name}`), not the resolved preview.
- NEW (Edit text window): "Open large editor" (Properties panel) or the expand button in the toolbar on the form opens the same editor in a large window: the text on a page at print width (816 px), the form title, style and word count in the header. The form behind it follows the typing. Done (or Esc) keeps the changes; Cancel puts back the text the block held when the window opened. Clicking outside does not close it.
- CHANGE (Properties panel): a text block's Content shows a short excerpt, the word count, "Edit on the form" and "Open large editor" instead of the small editor ("Editing on the form" + "Done editing" while it is being edited). The document-output template editor of questions keeps its small editor (it gains the new buttons too).
- NEW (toolbar, every rich editor): Align left / Center / Right / Justify (Ctrl+L / E / R / J) on the paragraph, heading or list item under the caret; the button of the current alignment is lit. Stored as `style="text-align: …"` on the paragraph (an `align` attribute is converted, an explicit left is dropped).
- NEW (toolbar): Text color, a fixed palette (Default, Gray #5b6270, Red #b42318, Orange #b54708, Green #067647, Blue #1849a9, Purple #6941c6), and Text size (Small 0.85em, Normal, Large 1.2em, Larger 1.45em). Stored as `<span style="color / font-size">` (the browser's `<font>` tags are converted); Default and Normal take the color or size off again. Sizes are relative, so they scale inside headings. The PDF is rendered by headless Chrome (Document Generation), so the stored styles print as shown.
- No widget XML change.

## 0.16.1 (Topaz signature pad in the signing walk)
Bill, 11/30: the signature pad (SigWeb) in the Form Studio walk, as on PDF forms.
- NEW: in a walk staff start ("Sign here with the client", turnStart trigger) on a computer, the drawing step offers "Use signature pad" next to "Your signature" and "Use pad" next to "Your initials". The first click loads `/resources/SigWebTablet.js` when needed and switches the pad on ("Sign on the pad, then click Take from pad."); the button then reads "Take from pad" and puts the pad's signature into the box, with the white made clear. No pad, no SigWeb or nothing signed yet: the same blue notices as the PDF form ("No signature pad detected. You can still fill out this form. …"). The pad switches off when the drawing step closes. Phones and tablets (no hover, coarse pointer) never see the buttons and never load SigWeb; a walk that starts by itself (kiosk, portal) does not offer the pad, as on PDF forms. Same helpers and words as mendix.PdfTemplateDesigner "walk11" (`src/sigweb.ts`).
- CHANGE: a drawing box shows an image it did not draw itself (typed name, pad) at its own shape, centred, instead of stretched to the box.
- No widget XML change.

## 0.16.0 (one toolbox with the PDF form designer, "Filled in by", empty places say why)
Bill, 11/30 (after the Review Document Editing call): unify the builder panel with the PDF form designer, a "Filled in by" choice on Form Studio questions, and a finished document must never show an empty or "Sign here" box without saying why. The PDF form widget (mendix.PdfTemplateDesigner 0.10.0) gets the same toolbox and the same words.
- NEW (designer, toolbox): one toolbox for both designers, in this order: search ("Find a tool…"), Placing for, Fills in, Signs, Form content, Client data, then the tools only Form Studio has (Layout, Chart tables, Shared fields). Every tool is a code chip and a name with a tooltip, in the PDF form designer's look (`src/toolbox.ts` holds the names, chips, tooltips and search words).
  - Fills in: Text field (T), Number (#), Date / time (CAL), Dropdown (SEL), Radio buttons (RAD), Yes / No (Y/N), Checkbox (CHK), Rating grid (GRD), Data grid (DG), Calculated total (SUM). Was three groups (Basic, Choice, Special).
  - Signs: Signature (SIG), Initials (INI), Date signed (DT), Printed name (NM), in the colour of the signer under Placing for.
  - Form content: Heading (H1), Subheading (H2), Fixed text (FX, was Paragraph), Line (LN, was Divider), Spacer (SP), Page break (PB).
  - Client data ("auto-filled"): Client full name, Client date of birth, Client chart ID, Current date, Provider name (labels from the token catalog), and "More client data…", a search over the whole catalog. One adds a read-only text block that prints the label and the value (`<p><strong>Label:</strong> {token}</p>`, block style paragraph, label hidden); it fills itself and is never an answer. Under "Staff can edit": the client fields of before (a question prefilled from client data).
  - Layout: Section, Data grid (compact rows). Chart tables: the six system templates (was "System templates"). Shared fields: unchanged.
  - Search finds a tool by its name, the name it had before (Text input, Select, Radio group, Check box, Paragraph, Divider, Matrix / rating grid, System templates, Date field) or its group ("No tools match your search." otherwise). The inline insert picker on the canvas searches the same words.
  - Placing for (shown when the Signers source is bound) sits at the top with the signer's colour and the line under it ("1 signature · 2 initials · 1 field", "Nothing on the form yet. Prints with the signatures at the end.", "N signature boxes, signed while drafting", "Signed while drafting. No rights, no order."). It now starts at "Anyone, not tracked" (it started at the client signer) and it also decides who fills in a new question (see Filled in by).
  - What a tool adds is unchanged: the same field type, block style, key and stored label as in 0.15.1 (a new Fixed text block is still labelled "Paragraph", a Line still "Divider"). Only names, chips and grouping changed; the Type list and the text block Style list show the new names.
- NEW ("Filled in by"): the Staff only checkbox (Validation tab) is now a choice: Anyone (default), Staff only (stored as before: `staffOnly: true`, every staff-only rule unchanged), or "<signer>, during their turn" (stored as `owner` = the signer key, the PDF form widget's property). A signer can own text, number, date, dropdown, radio, yes/no and checkbox questions outside repeat groups; never together with Staff only. `owner` is read by normalizeComponent, cleared by the Type switch when the new type cannot have it and when the question joins a repeat group, and written to fieldsManifest (`owner`, with `required: false`: the question is checked when its signer finishes, not at "Send for signature"). A new question placed while Placing for names a signer gets that signer as owner.
  - Designer: an owned question shows a "Filled in by <signer>" chip and a bar in the signer's colour; Check reports a question whose signer the form no longer has.
  - While drafting, staff can fill an owned question in (as on PDF forms). In client fill mode (audience client) a question of a staff or other signer is shown locked and keeps its stored answer; a question of the client signer stays open.
  - In the signer's guided turn each of their questions is a stop in page order (fill form item or document preview row, attributes `data-fs-owner` / `data-fs-okey` / `data-fs-cid`; a question not on screen is asked after the places). The bar shows its input (text, number, date / time, dropdown, radio, yes/no, checkbox, several choices); a required one blocks Finish with the same messages as places. Finish sends `answers` = JSON `{componentKey: value}` (string, number, boolean or array of strings). The draw dialog counts "N to fill in · N to initial · N to sign". With "Sign here with the client" the turn now also opens when the signer has questions of their own (it needed initials before).
- NEW (empty places say why): once nobody can sign a place any more, an empty place shows a reason in small grey italics instead of an empty box or a prompt: "Not signed" (a box that is not tracked after drafting, a signer not on the document, a signer whose line is still open when nobody has a turn any more, a signed line without its signature), "Waived" (the line was waived; also its date, name and title) or "Not initialed" (initials the signer left empty; "(optional)" stays under the box). A date, name or title of a signed line that has no value gets no word. While a signer still has or will get a turn the place keeps its prompt and fading. Signing style Simple keeps its plain boxes. The same in the fill form, the document preview, the printed output and the PDF HTML (`emptyPlaceReason`, `isSigningFinished`).
- No widget XML change.

## 0.15.1 (fixes from the first app test of 0.15.0)
- FIX: once a document has left drafting (it has signer rows in `__lines`), an empty place that can no longer be signed draws as an empty box without its "Sign here" / "... initials here" prompt: a signature box that is not tracked (answers are locked from then on), a place whose signer is not on the document, and a place of a line that is signed or waived. The completed PDF printed the grey "Sign here" prompt of an untracked box.
- FIX (Heather 11/30, "current date/time prefill went missing"): "Default from token" offers Current date / Current time / Current date/time again (group "Now"). They fell out when the token catalog was split by kind: only client and document tokens were listed, while prefill still resolved `sys.date` / `sys.datetime`. Prefill still runs only while the answers can be edited, so a completed document never shows the viewing date.
- No widget XML change.

## 0.15.0 (signer places on question forms, guided signing turn)
Parity with the PDF form widget (mendix.PdfTemplateDesigner 0.9.0): a question form can hold the places where its signers sign, initial and get their date and name printed, and the client signs them in one guided turn. New file `src/signing.tsx` holds the signer model, the place renderer, the turn and the checks.
- NEW (definition): a place is a component of type `signature` with `signer` (`sigline.<client|staff|other>[.n]`), `signPart` (`initials` | `date` | `name` | `title`; absent = signature) and `placeNo` (initials only, from 1, unique per signer on the form). A signature without `signer` is "Anyone, not tracked" (the draw / type box stored in the answers, as before). `normalizeComponent`, the Type switch and `fieldsManifest` carry the three properties; the manifest writes `required: false` for a place (a place is never an answer, so the server's required-answer count does not see it; the component keeps its own `required` for initials, which the signing turn reads). The server derives the place key: signer / signer.initials.placeNo / signer.date / .name / .title.
- NEW (designer): toolbox group **Signing** with a "Placing for" picker (the form's signers + "Anyone, not tracked") and Signature, Initials, Date signed, Printed name (click or drag; Initials / Date / Name need a signer). A selected signature shows the place properties instead of the field tabs: Signer, Kind of place, "Shown to the signer as", Required (initials). Places show on the canvas in their signer's colour (client teal, staff violet, other amber, anyone grey); signer keys are never shown. Check adds: a signer with places but no signature, a place of a signer the form no longer has, signature boxes not tracked (PDF form wording). The group only shows when the Signers datasource is bound.
- NEW (fill form, document preview, printed output, PDF HTML): one place renderer for all of them. A signature place is a box on a ruled line with its caption under it; once signed it shows the signature image and, in small text, "e-signed by <name> on <date and time>". Initials are a small box; Date signed / Printed name / Title a ruled line that fills itself. Values come from the token context (`sigline.x`, `.name`, `.date`, `.datetime`, `.title`, `.initials.<k>`, `.initials`); signer states from `__lines` (a later step is faded, a place of a line that closed without it is greyed). Places are never written to the answers and never count as required, answered, missing or prior answers.
- NEW (viewer): guided signing turn, XML `turnFor` (none | client), `turnStart` (auto | trigger) and `onTurnFinish` (action variables `signature`, `initials`, `places`, `answers`). The turn line is the first line in `__lines` of that kind that is open and whose turn it is. Auto: a "Ready to sign?" bar appears once the document has a place of that signer; "Start signing" opens one dialog to draw (or type) the signature, plus initials when the signer has initials places, then the bar walks every place in page order: Sign / Add initials / Skip (optional initials) / Back / Next, a tap on a place signs it or takes it back, Finish sends signature + initials (cropped PNG data URLs), places (`{"signature": time, "signature.2": ..., "initials.<placeNo>": ...}`) and `answers` = "{}". Missing required initials block Finish with the PDF widget's messages. Trigger: the turn opens on a click on an element with class `pdf-turn-start`, only when the signer has initials on the form (a lone signature keeps the page's own signature step). Several widget instances on one page (one per section) share one turn: the first instance with the open line owns it and walks the places of every instance.
- NEW (page hooks): while a turn is offered the body carries `fs-turn-on` (and `fs-turn-walking` while walking), so a page can hide its own signature bar; every widget root carries `data-fs-instance`.
- NEW (signing style Simple, `__paper` = "true" in the token context): no turn; a signature / initials place is the draw / type box and Date / Name / Title a text box, stored in the answers under the component key and printed from there.
- CHANGE: a signature box that is not tracked now prints through the same renderer (its drawing or typed name on a ruled line) instead of the raw stored value.
- New XML properties: `signersSource` (list datasource) with `signerKeyAttr` and `signerTitleAttr` (String), `turnFor`, `turnStart`, `onTurnFinish`. All optional or defaulted; a page that sets none of them and a form without places behave as in 0.14.0.

## 0.14.0 (OLA-2080: Fill from Prior, carried answers marked for staff)
THP feedback: after "Fill from Prior" a carried answer looked exactly like a typed one. The viewer now compares every answer with the answers the server copied (the baseline) and marks it. Staff fill form only (viewer, audience not `client`, no document preview); view state only, nothing is saved; the designer, the document preview, Preview's Printed output, document output and PDF HTML are unchanged.
- NEW (widget XML, both optional, in the Form context object list next to `formDataAttr`): `priorAnswersJsonAttr` ("Prior answers JSON": the exact answers JSON that was copied) and `priorSourceTextAttr` ("Prior source text", e.g. "CCA · locked 10/14/2026 · J. Smith"). Not bound or empty = no change at all.
- Per answer (strings trimmed, numbers as text, arrays sorted, object keys sorted; "", null, false and [] count as empty; both sides go through the same `sanitizeFormData`): **carried** = the prior answer is unchanged, **updated** = the prior answer was changed or cleared, **new** = answered now with no prior answer (a value seeded from the chart this session is not "new"). "Answered" is the same test as the section counts (`hasOutputValue`); the normalized value is only used to tell carried from updated. Data grids, matrices and repeat groups compare as whole answers (a data grid's row id is ignored). Text blocks, signatures, chart grids and calculated totals are skipped; questions hidden by a visibility rule are not counted.
- Field marks, rendered by the fill form's field template (`FsFieldTemplate`, RJSF's FieldTemplate plus the marks; every other form uses RJSF's own): `data-fs-prior="carried"` (grey bar + "From prior" tag), `"updated"` (blue bar + "Updated" tag + a bold "Previously: <answer>" line under the field, printed the way the document prints it: option labels, dates, Yes/No; "(blank)" when it prints empty; cut at 200 characters), `"new"` ("New" tag). The tag and the "Previously" line are real text (selectable, read by screen readers). The tag sits AFTER the question label on the same line ("Addendum * [From prior]"); on a Staff only question both tags show, prior tag last ("<label> [Staff only] [From prior]"); fields without a direct label (checkbox, hidden label, matrix, repeat group / data grid) show the tag on its own line above the field. A cleared required answer shows "Previously: ..." (red) and the missing-answer message together.
- Banner above the fill form: "Started from <source text or 'an earlier document'>. N answers carried forward · M updated · K new." (`role="status"`), with a view filter All | Carried forward | Changes (`aria-pressed`). The filter keeps the answers that were in that group when it was clicked, so a field does not disappear while it is edited; sections with nothing to show are hidden (not in wizard mode). Never saved.
- Section headers: "· N carried forward · M updated" after the "prefilled from chart" part.
- Cleanup (before release): the prior side is worked out once per baseline (comparable values and "Previously" texts), only the current answers per keystroke; the banner counts come from the marks; the section "carried forward / updated" counts ride on the existing section stats (`summarizeSections` / `buildSectionStats`), no separate channel; the marks are rendered from React through their own context (stable while no mark changes) instead of an after-every-render DOM pass; one `data-fs-prior` attribute instead of three classes, one tag rule sharing the "Staff only" pill; "Updated" is blue, no longer the same amber as "Staff only"; no dark-mode block (the builder is always light). `findFillFormField` stays for the missing-answer pass.
- Widget XML change: two optional attribute properties added.

## 0.13.0 (OLA-2070 follow-up: "label under the answer line", Page break in the toolbox)
- NEW: Answer placement **"Label under the answer line"**, as a form setting (Document style) and as a field override (Document Output > Answer placement). The answer prints on a ruled line with the question small under it, like a paper form ("Maria Blizzard / Name"). An unanswered row keeps an empty line to write on (no dash). Stored as `builderOptions.outputLayout = "below"` / component `outputPlacement = "below"`; the field override also applies to a plain "label: answer" own wording. Same markup as the other layouts (label first); CSS `column-reverse` does the swap, so the HTML still reads with no styles. Field overrides "Beside" / "Under" still work inside the new layout. Every row that prints this way gets `fsdoc-row--below` (the field override, or the form's "below" layout for a row without its own placement), resolved in `renderOutputRow`; the CSS has no layout-specific `:not()` chains (cleanup before release, printed result unchanged).
- NEW: **Page break** in the toolbox (Formatting group) and in a text block's Style list (`blockStyle = "pageBreak"`). Prints `<div class="fs-page-break"></div>` (the same marker as the text editor's Page break button, which stays). Invisible on the fill form; a dashed "Page break" bar on the designer canvas and in the designer's Document preview (not in the viewer or PDF sheet), styled by the same rule as the text editor's page break in `FormStudioBuilder-pdf.css` (cleanup: one rule, the label text differs). The text block Style list is built from the toolbox's formatting presets. The help text says Wizard fill mode is a screen split, not a PDF page break.
- `hasMeaningfulHtml` counts a page break as content.
- Verified 2026-11-18 on the FS-Portal branch: CARITAS "Personal Property and Funds" signed PDF = 2 pages, labels under the lines on page 1, the signing statement starts page 2; a "Beside the question" form unchanged.
- No widget XML change.

## 0.12.0 (designer: Check, rules in plain words, Preview as, edge resize)
Designer only; the viewer (portal, signing, staff document editor) is unchanged. All four are view state: nothing new is saved in the definition.
- NEW: **Check.** A Check button next to Save runs the checks on the form as it stands: duplicate field key, a choice (dropdown / radio) with no options, a visibility rule whose source field is not on the form, and a `{prefix.token}` that is not in the token catalog (with "Did you mean ..." when a close match exists; skipped when no token catalog is loaded). A red "N problems" pill with previous / next steps through them; a green "No problems" pill when clean. Each problem shows as a red message and outline on its field, and in a new Problems list in the right panel (click an entry to select the field). Check opens that list and jumps to the first problem. Save is never blocked; saving also turns the marks on.
- NEW: **Rules in plain words.** A field with a visibility rule shows a chip such as `Shown when "Has allergies" is Yes` (every operator in words; several rules read "... and 2 more", or "or" in any-mode). A field that other fields read shows "Controls N fields". Selecting a field outlines the field(s) it reads from (dashed amber, "Source of the selected field") and the fields that read it (dashed blue, "Depends on the selected field"). The right panel has a new Logic list with every rule as a sentence; a rule whose source is gone says "(missing)". Click an entry to select the field.
- NEW: **Design | Preview** at the top of the canvas, and the existing Preview tab uses the same preview. Preview has Desktop | Phone width (a 390 px device frame that really switches to the narrow `fs-formpane` layout), "Preview as" (Staff filling it in / Client, signing mode = staff-only questions left out exactly as with audience "client" / Printed output = the PDF document output for the answers given) and Start again. Answers given in Preview are local to the designer: they are no longer written to the form data attribute (the old Preview tab did write them). The Document Output preview prints the Preview answers once there are any.
- NEW: **Resize by the right edge.** Each field in the designer has an edge handle (`role="slider"`): drag to snap to third (4/12), half (6/12) or full (12/12) by how far across the row the pointer is (with "Snap to resize" off it follows the pointer in single columns); a badge shows the width while dragging; ArrowLeft / ArrowRight step third, half, full. The width is applied on release, so a drag is one undo step, and it is the same `columnSpan` that is saved in the definition (the handle's `aria-valuetext` and the JSON Editor show it; there is no separate Properties control for a field's width). An existing finer width (for example 8/12) is left alone unless you drag or step it. This replaces the corner grip on fields; section column grips are unchanged.
- FIX (found in the browser test): the Desktop preview frame shrank to its content (about 400 px in a 614 px canvas, almost the same as Phone); it now fills the canvas. The "Preview as" label no longer wraps onto two lines; the whole group wraps instead.
- FIX: **Preview runs through the real answer path.** Preview used to keep raw form answers, so a calculated total stayed 0, score bands and rules keyed on a total never fired, and Printed output printed no score. Preview answers now go through the same normalisation as the real fill form (one shared function: section-switch carry-over, sanitize incl. totals, staff-only lock), then into local state only. Preview also has its own section switches and section counts: switching a section off in Preview no longer writes `__sectionVisibility` into the real form data, "Start again" undoes it, and Printed output leaves the section out. The fill form itself is unchanged (same order of operations, same saved answers).
- FIX: **The right panel follows the canvas.** Selecting a field on the canvas (also the one already selected), or adding one from the palette, now shows Properties even when Check had left the panel on Problems. Clicking an entry in the Problems or Logic list keeps that list open (it used to switch to Properties).
- FIX: **Edge resize no longer loses fine widths.** A press or wobble on the handle (under about 12 px of movement) changes nothing, and a drag that ends on the stop nearest the field's starting width (third, half, full) leaves an in-between width such as 3/12 or 8/12 as it was. A real drag to another stop still snaps and is still one undo step; keyboard stepping is unchanged. `snapColumnSpan` takes an optional list of stops, and the drag snap, the snap-off drag and the handle's `aria-valuenow` use it instead of separate hand-written thresholds.
- On the designer canvas a field with a visibility rule shows the "Shown when ..." sentence only; the eye badge is no longer shown next to it.
- Cleanup (no behaviour change): the token check uses `extractTemplateTokens` (so `{% ... %}` and `{! ... !}` references are checked too) and `resolveComputedTokenValue` instead of its own parser and `sys.*` list; the known-token set and "Did you mean" answers are built once per catalog and the check is off in the viewer; strings without a brace are not scanned; the selected field's source / dependant outlines come from the rule scan instead of a second pass; one rule-chip block; one `renderSegment` for the four segment buttons; one preview flag; `withoutStaffOnlyComponents` shared by the client audience and the client Preview; Preview's form context and widget map are built once; stable empty maps for the viewer; the old corner-grip CSS, a duplicate tab block and hard-coded tints / greens are gone (the Check pill green is now the existing "done" green).
- No widget XML change.

## 0.11.1 (viewer housekeeping, no behaviour change)
- The two after-every-render DOM passes of the viewer (missing-answer marks, locked fields) now leave at once when `showMissingRequired` / `lockClientAnswers` are off and nothing was ever marked, so ordinary viewers (staff editor, PDF capture, legacy pages) no longer scan their fill form on every render.
- The stacked read-only preview HTML (`previewAnswerLayout = stacked`) is memoized.
- Lock mode change handler: one serialization of the stored answers per change instead of two, and the staff-only answer keys are worked out once per definition.
- One `isMissingRequired` predicate behind both "next required question" and the missing-answer marks.
- No widget XML change.

## 0.11.0 ("Staff only" questions)
- NEW (designer): per-question setting "Staff only" (Validation tab, next to Required): "Staff only: hidden from the client when the client fills in this form." Stored on the component as `staffOnly: true` (written only when true) and mirrored in `fieldsManifest`. Works on every component, text blocks included. Ticking it on a field of a repeatable group applies to the whole group (a group's rows are one answer); a calculated total that adds up a staff-only question is saved as staff only too. Staff-only items carry a small "Staff only" marker on the designer canvas and in the fill form.
- NEW (viewer, XML property `audience`, default `staff`): `client` takes the staff-only components out of the definition the instance works with, so they are not rendered in the fill form or the document preview, not counted (section stats, required, missing-answer marks) and not prefilled. Their stored answers are kept aside and written back unchanged with every save; an audience-filtered definition is never written back.
- NEW (viewer, XML expression property `lockClientAnswers`, default false): fill form in which only staff-only questions can be edited. Every other question is rendered inert with a locked look and keeps its stored value (also enforced in the change handler); prefill and missing-answer marks apply to the staff-only questions only.
- Prefill from a chart token (`prefillTokenKey`) now also works for a multi-select choice question when the chart value is one of its options (by value or label); an empty multi-select answer (`[]`) no longer counts as answered for prefill.
- Widget XML change: two properties added at the end (`audience`, `lockClientAnswers`). Existing placements keep today's behaviour; PDF output is unchanged for forms without staff-only questions.

## 0.8.6 (multi-select default values)
- FIX: "Default value" for a multi-select dropdown / checkbox-list field was a free-text box whose input was normalized on every keystroke against the option values, so partial text was dropped and the box could never be typed into. Choice fields with options now get a real picker in Value & prefill: a checklist of the field's options for multi-select (stored as string[] in option order, labels shown, values stored) and a dropdown with "None" for single-select. Other field types keep the text box. No definition JSON format change; schema generation already emitted array defaults.
- FIX: clearing every option on a multi-select field that has configured defaults now sticks. The dropdown widget emits [] instead of undefined, and sanitizeFormData keeps an explicit [] for such fields, so RJSF no longer re-applies the schema default and re-checks the cleared options.
- Value & prefill group peek shows "N defaults" for array defaults.
- Changing a choice field's default (checklist or dropdown) also mirrors the value into the designer canvas data (updateComponentDefaultValue), so Live Preview / Preview show the new default immediately instead of whatever RJSF captured on the first click.
- No widget XML change.

## 0.1.35 (shared fields prefill from registry value)
- Shared-field placements (`sharedFieldRef`) now prefill in the viewer from the token context like `prefillTokenKey` fields do — the context carries the newest shared answer (server resolves it via FormAnswer), so "reads from intake" works on first open. Same weak semantics: applied only while the field has no answer.

## 0.1.34 (token system unification — one grammar, one catalog, split bindings)
Implements the widget side of `.concord/plans/token-system-unification-spec.md` (greenfield; pairs with the FormStudio registry rework of the same date).
- ONE catalog parser: `parseTokenCatalog()` reads catalog schema v2 (`{"version":2,"tokens":[{key,kind,label,fieldType,options,canonical,source?}]}`). Legacy map/JSON-schema catalog shapes and both old parsers (`parseTokenCatalogSchemaJson`, `parseSharedFieldCatalog`) are removed. All three pickers (Default-from-token, Shared Fields palette, doc-output token search) are filters over this one catalog by `kind` (client|doc|computed|sharedField).
- Prefix-partitioned token scope (`buildTokenScope`): bare keys resolve ONLY from the form's own data; dotted keys ONLY from the registry context. A client/doc token can no longer silently shadow a form field (the old `{...formTokens, ...context}` merge is gone). Field keys remain structurally dot-free (`normalizeKey`).
- Computed tokens are `sys.date` / `sys.time` / `sys.datetime` (catalog-driven with built-in fallback); `__currentdate|time|datetime|today|now|nowtime` kept as resolver aliases for one release.
- Component binding split: `prefillTokenKey` (weak; seeds a value on open) vs `sharedFieldRef` (strong; the field IS the shared field). Legacy `tokenKey` is parsed (shared.* → sharedFieldRef, else prefillTokenKey) and never written back.
- Shared-field placements get a REDUCED properties panel: Key, Type, options, multi-select, Placeholder, Default value, Default from token, validation and repeat-group are hidden (definition-owned); Label, label display, Required (Validation tab), Description, visibility rules and layout stay editable.
- Shared-field source `templateCode` is provenance/display only ("reads from …"); `fieldKey`/the `shared.*` key is the identity (spec amendment: template Code de-load-beared).
- No widget XML change.

## 0.1.33 (content-block polish: heading hierarchy, Hide label default, no Signature palette item)
- FIX ("subheader reverts to header"): the app theme sizes h2 (26px) and h3 (24px) almost identically, so a Subheader was visually indistinguishable from a Header in the live form and document preview. The block was stored correctly as `<h3>` all along. Widget CSS now gives authored rich text a clear hierarchy in `.rjsf-builder__content-block` and `.rjsf-builder__document-preview-body`: h2 22px/700, h3 16px/600.
- Content Block components are created with "Hide label" checked by default (palette insert, drop, and type-switch to Content Block); existing components keep their stored setting.
- Removed "Signature" from the designer palette (Special group) — signatures are handled at the form/document level. The `signature` field TYPE remains fully supported so existing templates keep rendering, and it still appears in the Type dropdown for such fields.
- No widget XML change.

## 0.1.32 (rich-text formatting for Document Output + Content Block)
- NEW (designer): the per-field "Document output template" editor is now a rich-text editor (contentEditable) with a formatting toolbar — Header/Subheader/Normal paragraph styles, Bold, Italic, Underline, Strikethrough, bulleted/numbered lists, and Clear formatting (legacy form-builder parity). Templates are stored as HTML; `asHtmlSnippet` already passed HTML through to preview and PDF, so no renderer change was needed. Existing plain-text templates load unchanged (escaped, newlines → `<br />`) and stay plain text until formatted. Token chips still insert `{token}` at the caret (`insertText` via a saved selection range).
- NEW (designer): the Content Block "Content" editor uses the same rich editor — a free-form formattable text element that covers the legacy Header/SubHeader elements (H/h toolbar buttons emit `<h2>`/`<h3>`; ContentBlockWidget already renders raw HTML in the fill form and document output).
- No widget XML change (no re-registration needed).

## 0.1.31 (checkbox tokens print Yes/No)
- Document-output tokens for checkbox fields now resolve through formatValueForPrint ("Yes"/"No") instead of raw "true"/"false" — matches yesno/switch behaviour. Needed for narrative templates like "{client.firstName}'s reply was {wish_to_be_dead}".

## 0.1.30 (OLA-1485 print system templates)
- Document Output / PDF (resolveDocumentOutputHtml) now renders systemDatagrid2 components from systemSectionHtmlJson slot HTML (withdrawalScale, vitals, meds, allergies, diagnoses). Previously system template sections were silently skipped in every generated PDF.

## 0.1.29 (OLA-1485 snippets)
- NEW (viewer fill form only): SNIPPETS â€” canned-text insertion on text and textarea inputs. Two new OPTIONAL properties on the Form context object: `snippetsJsonAttr` (String attribute, Data) supplying a JSON array `[{id,name,text,scope}]` (server-side pre-filtered; `name`/`text` arrive URI-encoded via Mendix urlEncode and are decoded with `decodeURIComponent`, falling back to the raw value; invalid/empty JSON = feature fully off, zero UI change), and `onManageSnippets` (action, Events) which, when set, renders a "Manage library" link in the popover footer. While a text/textarea field is focused a quiet pill button ("âš¡ Snippets") floats under the field's right edge; clicking it (or typing `/` in an EMPTY field) opens an anchored popover: search, Mine/Team scope pills (Mine = scope "Personal"), keyboard navigation (ArrowUp/Down, Enter inserts, Esc closes and refocuses the field). Insertion happens at the cursor (append when no cursor), prefixes a space when the preceding character isn't whitespace, keeps focus in the field, and dispatches a native `input` event so React/RJSF onChange (and autosave) fire. Implemented DOM-side over the viewer fill container, so it also works for text inputs inside repeat groups and datagrid text cells; date/time/select/checkbox widgets are untouched (`input[type=text]` + `textarea` only). Designer, preview panel, and document output are untouched.

## 0.1.28 (OLA-1679)
- FIX (designer, OLA-1679 item 2 "Multiple columns does not work"): multi-column sections now have an explicit "Drop here for column N" drop zone at the bottom of every column lane. Previously an empty column had NO drop target: the only no-target drop zone was the section-level one, and both `addComponentInSection` and `moveComponentToSection` defaulted a target-less drop to column 1 â€” so fields could never be placed directly into column 2+ (users had to stack fields in one column, resize the section, then drag between existing fields). Palette drops and existing-field drags both accept the new per-lane zone; the explicit column index flows through `handleDropOnTarget` â†’ `onPreviewDropField`/`onPreviewMoveComponent` (new optional trailing `sectionColumn` argument â€” backward compatible). `resolveSectionMeta` also now resolves a section's column count as the MAX `sectionColumns` across the section's components instead of the first/target component only, so drops into partially-updated sections keep the multi-column layout.
- FIX (OLA-1679 item 7 "Date in form can write more than the YYYY"): new `DateInputWidget` (registered as the `date` widget on all three Form instances) clamps the year segment of a typed date to 4 digits in `onChange` (controlled write-back) and sets `max="9999-12-31"` on the input. Applies to form date fields, repeat-group date fields, and datagrid date columns (all resolve the `date` widget name).
- NEW (OLA-1679 item 6): `Time` datagrid column type (`{ type: "time" }` â€” HH:mm). The form-level `Time` field type already existed since 0.1.2x; this adds the missing DataGrid column option: palette entry in the column type dropdown, `format: "time"` schema, `ui:widget: "time"`, and document-output/PDF cells already format via `formatValueForPrint(..., "time")` (12h AM/PM display). `DataGridColumnType` already included `time`, so stored definitions are unaffected.
- VERIFIED (OLA-1679 item 3 "form always starts with the first option"): reproduces only on widget builds older than 0.1.17. Since 0.1.17 all three Form instances pass `experimental_defaultFormStateBehavior={{ constAsDefaults: "skipOneOf" }}`, so untouched selects/radios/yesno/matrix write NOTHING into AnswersJson, and the RJSF SelectWidget renders a leading blank placeholder option whenever the field has no explicit default (verified by rendering `@rjsf/core@6.3.1` against this widget's exact `oneOf`-const schema: blank `<option value="" selected>` present, `getDefaultFormState` returns `{}`). Explicit designer defaults still apply (`schema.default`), stored answers still hydrate, scoring unaffected. NOTE: documents saved under pre-0.1.17 builds may already contain silently-seeded first-option answers in AnswersJson â€” those are real stored data and are NOT rewritten.
- VERIFIED (OLA-1679 item 1): an output-capable static text component already exists â€” `Content Block` (palette group "Special"). Renders while filling (read-only, token-substituted, raw HTML passthrough so `<h1>`/`<h2>` header/subheader markup works) and prints in document output (default output template = its content). Stores no answer.

## 0.1.27
- FIX (correctness, clinical PDF): the document-output/preview renderers (`resolveDocumentOutputHtml` for the preview bodyHtml and `buildPrintDocumentHtml` for the print/PDF html) now evaluate per-component `visibilityRules` via `isComponentVisibleForSummary` â€” the same evaluator the live form renderer uses. Previously only section-switch visibility was honoured, so e.g. every PHQ-9 interpretation contentBlock band printed simultaneously in a locked PDF regardless of the score.

## 0.1.26
- Designer: fields whose `tokenKey` matches a SHARED catalog entry (fieldType + code:fieldKey source) now LOCK Key, Type and the "Default from token" binding in the Properties panel (disabled controls with explanatory tooltips; the help line under the binding explains what stays editable). Per-placement properties - label, required, placeholder, description, layout, visibility - remain editable. Ordinary fields and client-record token bindings (e.g. client.dob) are unchanged; the token dropdown stays the escape hatch there. The JSON editor can still bypass the lock - the Mendix publish gate remains the authoritative check (incl. the new reader-side type validation).

## 0.1.25
- NEW: "Shared fields" palette group in the designer toolbox, fed by `tokenCatalogSchemaJsonAttr`. The token catalog map now supports rich object values (`{"<tokenKey>": {label, fieldType, defaultLabel, options, canonical, source, sourceType}}`) alongside the legacy `{"<tokenKey>": "Display name"}` string format. Entries with a `fieldType` and a `code:fieldKey` `source` render as draggable/clickable palette items; inserting one produces a fully configured component Ã¢â‚¬â€ key (from the source fieldKey, uniquified), type, label (`defaultLabel`), select/radio options (+ per-option labels), and the `tokenKey` binding Ã¢â‚¬â€ with zero manual property edits. Each entry shows its ownership: "reads from &lt;template code&gt;" for standard shared reads, "canonical" for `IsCanonical` definitions. Inserting a token that is already bound on the form selects the existing field instead of duplicating it.
- The "Default from token" dropdown is unchanged (escape hatch for cross-template binding); it now also accepts `label` on object-valued catalog entries.
- Renaming the key of a token-bound field in the Properties panel now shows a warning (not a block Ã¢â‚¬â€ the authoritative gate is the Mendix publish flow, which validates renames, type drift, and canonical key collisions).

## 0.1.24
- NEW: Viewer document-preview mode. New optional expression property `showDocumentPreview` (Behavior, defaults false). Viewer only: when the expression is true, the viewer renders the resolved document output narrative (`buildResolvedOutputArtifacts(...).bodyHtml`) in a read-only `.rjsf-builder__document-preview` card instead of the fill form. The viewer header behavior is unchanged; when the resolved html is empty a muted "No document output template content yet." placeholder is shown.
- FIX: Matrix answers were applied at the form ROOT instead of the matrix component key, so selecting a matrix radio in the viewer never persisted (and could strip previously saved matrix answers on the next change). `MatrixGridField` now follows the RJSF v6 field `onChange` contract Ã¢â‚¬â€ `(formData, path, errorSchema, id)` Ã¢â‚¬â€ passing `fieldPathId.path`/`$id` so the change lands on the component key (`{<key>: {rowKey: optionValue}}`). Falls back to the legacy single-argument call when `fieldPathId` is absent.

## 0.1.23
- Added two new designer field types for palette parity with the .NET builder:
  - `Matrix / rating grid` (`matrix`): PHQ-9-style question grid Ã¢â‚¬â€ N question rows (`matrixRows: [{key,label}]`) sharing one option column set (the standard `options`/`optionLabels`/`optionScores` conventions from 0.1.19, edited with the same Options grid incl. the Score column). Renders as a table with one radio per row/option cell (custom `matrixGrid` RJSF field, `ui:field: "matrixGrid"`); narrow widths get horizontal scrolling. Schema is `type: "object"` with one `type: "string"` + `oneOf` property per row, so the `constAsDefaults: "skipOneOf"` guard keeps untouched grids unchecked and nothing is written into AnswersJson until the user answers (empty matrix objects are stripped on save). Answers are stored under the component key as `{rowKey: optionValue}`.
  - A required matrix emits `required: [<all row keys>]` inside the object schema and counts as complete (section/overall completion) only when every row has an answer.
  - `Calculated total` sums the selected option's score across ALL matrix rows (PHQ-9 totals); unscored matrices fall back to summing numeric option values per row. Matrix rows are excluded from repeat groups and from the "Default from token" prefill dropdown (like datagrid/system templates).
  - Matrix rows are editable in the Properties panel (add/remove/reorder, label + stable row key); per-row tokens `{<key>_<rowKey>}` / `{<key>_<rowKey>_label}` are available in document output templates, the default template prints one `Row label: Answer` line per row, and PDF HTML prints a `Question | Answer` table. Import accepts `matrixRows`, `x-matrix-rows`, `rows`, or `questions` arrays (objects with `key`/`label`-style fields or plain strings).
  - `Slider` (`slider`): a numeric range input (`type: "number"` schema with `minimum`/`maximum`/`multipleOf`, `ui:widget: "range"` Ã¢â‚¬â€ the RJSF RangeWidget, which shows the current value next to the track). Min/Max/Step are editable in the right panel's Validation tab and default to 0/10/1. Sliders are summable in Calculated total, support "Default from token" prefill (numeric coercion), work as visibility-rule sources with the numeric operators from 0.1.21, and print their numeric value.

## 0.1.22
- System templates are now model-extensible (no more hard-coded-only XML slots):
  - New optional attribute `systemTemplatesConfigJsonAttr` (Data group) accepts a JSON array (or `{templates:[...]}`) of extra template definitions: `{type, label, titlePrefix?, keyBase?, slotProperty?|systemTemplateSlotProperty?|slotKey?, rowIdKey?, documentOutputTemplate?, columns:[{key,label,type?,required?,columnSpan?,options?}]}`. Defaults: `keyBase` is camelized from `type`, `slotProperty` is `<keyBase>Datagrid2`, column types fall back to `text`. Entries colliding with a built-in type or duplicated within the config are ignored; built-ins always win.
  - Config templates appear in the designer toolbox SYSTEM TEMPLATES group and in the System Template slot dropdown exactly like the six built-ins, and inserting one creates a `systemDatagrid2` component with the configured columns.
  - At runtime a config template's slot has no dedicated widget XML slot, so the placeholder now renders model-supplied HTML from the existing `systemSectionHtmlJsonAttr` map keyed by the template's `slotProperty` (same trust model as document output). Built-in slots keep their configured widget snippets; the HTML fallback also applies to built-ins whose slot has no widget configured.
  - `SystemTemplateType`/`SystemTemplateSlotProperty` are widened to accept config-defined values; all template lookups (type, slot property, key inference, schema/output building) consult the merged registry.

## 0.1.21
- Added six visibility-rule operators for parity with the .NET builder (now 10 total): `Greater than`, `Less than`, `Greater or equal`, `Less or equal` (numeric comparisons; the rule value must parse as a number, otherwise the rule never matches), and `Contains` / `Starts with` (case-sensitive string comparisons; on multi-select fields `Contains` matches when the value is one of the selected options and `Starts with` when any selected option starts with the value).
- Conditional show/hide is still driven through the generated JSON Schema: numeric operators emit `exclusiveMinimum`/`exclusiveMaximum`/`minimum`/`maximum` bounds and the string operators emit escaped `pattern` constraints, so SchemaJson/UiSchemaJson consumers see standard keywords. Completion counters and section summaries use the same operator semantics.
- The rule Value input now shows for every operator except `Truthy`/`Falsy`.

## 0.1.20
- Added per-field token prefill binding ("Default from token", .NET `x-token-key` parity):
  - Choice of token comes from the same catalog that feeds the Document Output token picker (`tokenCatalogSchemaJsonAttr` labels plus any runtime `tokenContext` keys). Stored as `tokenKey` on the component; `x-token-key`, `xTokenKey` and `defaultFromToken` are accepted on import for .NET compatibility.
  - In viewer mode the widget resolves the token against the runtime token context (`tokenContextJsonAttr` / `tokenContextSource`) at render time and shows it as the field's value Ã¢â‚¬â€ but ONLY while the field has no saved answer, and nothing is written into form data (AnswersJson) until the user actually edits the form (no phantom-answer regression; the first real edit persists the visible prefills together with the edit).
  - Values are coerced per field type: yes/no and switch/checkbox accept yes/no/true/false-style values, dates are normalized to YYYY-MM-DD, times to HH:MM (12-hour input accepted), numbers parsed (integers truncated), and dropdown/radio prefills apply only when the token value matches an option value or label. Unmatchable values are ignored.
  - Not available on Calculated total, Data grid, System datagrid, Content block, Signature, multi-select fields, or fields inside repeat groups. Prefill is skipped entirely when the form data attribute is read-only (e.g. locked documents).
  - Completion counters and required tracking still reflect saved data only Ã¢â‚¬â€ a prefilled-but-untouched field counts as unanswered until the user edits the form.

## 0.1.19
- Added per-option scoring for choice fields (.NET builder parity):
  - Dropdown and Radio group options now have an optional numeric `Score` column in the Properties options editor; Yes/No fields get a compact "Scores (optional)" block with Yes/No score inputs.
  - Scores are stored as an `optionScores` map (`{"<option value>": <number>}`) on the component; per-option `score`/`points` keys inside imported option objects and a component-level `optionScores`/`optionScoreMap`/`scores` map are also parsed for .NET-import compatibility.
  - `Calculated total` fields now sum the score of the selected option for any scored choice field (multi-select sums the scores of all selected options); unscored choice fields keep the previous behavior of parsing numeric option values. Yes/No fields are now valid total sources.
  - Untouched scored fields contribute nothing (the `constAsDefaults: "skipOneOf"` guard from 0.1.17 still applies).

## 0.1.18
- Added four new designer field types for palette parity with the .NET builder (OLA-1679):
  - `Yes/No` (`yesno`): a fixed two-option choice rendered as Yes/No radio buttons. Schema is `type: "string"` with `oneOf: [{const:"yes",title:"Yes"},{const:"no",title:"No"}]` and `ui:widget: "radio"`, so it follows the same `constAsDefaults: "skipOneOf"` guard as other choice fields Ã¢â‚¬â€ untouched fields write nothing into form data. Values are stored as `"yes"`/`"no"`; document output and PDF print render them as `Yes`/`No`.
  - `Switch` (`switch`): a boolean toggle. Schema is `type: "boolean"` (same as checkbox) and it renders through the standard checkbox widget styled as a toggle pill via the `rjsf-builder__field--switch` class. Prints as `Yes`/`No`.
  - `Time` (`time`): a time-of-day input. Schema is `type: "string", format: "time"` with `ui:widget: "time"` (native RJSF TimeWidget). Prints as 12-hour time (e.g. `2:30 PM`).
  - `Content Block` (`contentBlock`): a static text block with a multiline `contentText` property edited in the Properties panel. Renders in viewer/preview as static content with the standard token substitution (`{token_key}`, `{%token_key%}`, `{!token_key!}`) applied against form and client tokens. It stores no answer: it is excluded from saved form data (AnswersJson), from required tracking, and from section/overall completion counters. Its resolved content still flows into document output and PDF HTML via the document output template (defaults to the content itself).

## 0.1.17
- Fixed radio groups and selects rendering with the first option pre-selected (and silently writing that option into the saved form data) when the field had no value. Root cause: RJSF v6 treats `const` values inside `oneOf` choice schemas as defaults (`constAsDefaults: "always"` is the library default), so `getDefaultFormState` seeded every untouched choice field with its first option. Fixed by passing `experimental_defaultFormStateBehavior={{ constAsDefaults: "skipOneOf" }}` to all three Form instances (viewer, preview, full preview).

## 0.1.16
- Added "Hide form title and description" toggle on the Document Output config panel to optionally exclude the form title and description from the PDF HTML output.
- Extracted PDF document output styles into a standalone CSS file (`RjsfFormBuilder-pdf.css`). Add to your Mendix theme folder to style PDF HTML rendered outside the widget.
- Restored `rjsf-builder__pdf-html` and `rjsf-builder__pdf-body` classes on the generated HTML document tags.
- Added missing `.rjsf-builder__pdf-block--table` and `.rjsf-builder__pdf-block--system` modifier classes to the external CSS file.

## 0.1.15
- Fixed form data hydration so previously saved answers are restored when reopening a form in viewer mode. Root cause was a race condition between definition and form data hydration effects that caused saved values to be sanitized against an empty state.

## 0.1.14
- Added live form completion metrics as optional Integer output attributes inside the Form context datasource:
  - `Field count`: total number of fields in the form definition
  - `Required field count`: number of required fields
  - `Section count`: number of distinct sections
  - `Completion percent`: percentage (0Ã¢â‚¬â€œ100) of trackable fields that have a value
  - All four update live as the user fills in the form or modifies the definition
- Simplified the Layout toolbox to two starters: `Section (1 column)` and `Data grid (compact rows)`. Removed `Columns (2)`, `Columns (3)`, and `Collapsible panel` since columns can be adjusted after adding a section and every section already supports collapsing natively.
- New sections now default to collapsible (`Section collapsible` is checked by default when adding a section).

## 0.1.13
- Added `Show viewer header` so the full viewer header row can be shown or hidden from widget properties.
- Moved the Studio Pro editor-preview placeholder for `Viewer header widget` to the top of the preview card so it better matches the runtime layout.

## 0.1.12
- Added a PDF-oriented output pipeline on top of the existing document-output renderer:
  - writes full print-shell HTML to `resolvedPdfHtmlAttr`
  - supports system-template HTML injection via `systemSectionHtmlJsonAttr`
  - adds optional viewer-side `On export PDF` action and `Export PDF button text`
- Added a top-level builder `Document Output` workspace for assembled print preview, with `Rendered` / `HTML` modes and form-level PDF header/footer template editing.
- Added form-level PDF header/footer templates with token resolution and optional `hide if empty` behavior.
- Added an optional `Viewer header widget` property so Mendix content can be placed in the viewer header next to the Save button.
- Matched PDF section-column rendering to the form layout so multi-column sections render as multi-column print output where possible.
- Added PDF print-layout fallbacks for wide content and improved page-break behavior for section titles, tables, and structured blocks.
- Viewer mode can now optionally render the left navigation panel while still respecting `Show components panel` and `Show section panel` Studio Pro settings.
- Simplified the viewer left navigation panel:
  - removed the redundant per-field card list
  - kept section chips only
  - added section progress text like `1 of 2`
  - added orange warning state for sections with incomplete required fields
- Removed `Column 1`, `Column 2`, and similar lane labels from preview and viewer mode while preserving them for editable designer-only layout affordances.

## 0.1.11
- Added viewer-mode bulk section controls so end users can `Expand all` and `Collapse all` sections without switching back to preview.
- Improved viewer section presentation to better match designer preview with clearer section cards and reduced internal spacing.
- Tightened runtime form density across viewer/preview:
  - reduced field, section, and grid gaps
  - reduced label/help spacing and control padding
  - shortened default textarea height for dense clinical forms
- Locked textarea resizing to vertical while keeping textarea width pinned to the parent container.
- Reworked repeatable array group rendering:
  - replaced brittle stock array layout with widget-owned row/card templates
  - aligned add/remove/reorder actions consistently
  - removed root-only section controls from nested repeat-group rows
- Added repeatable-group field ordering tools in Properties:
  - explicit `Up` / `Down` ordering within a repeatable group
  - drag-and-drop ordering with a dedicated field-order handle
- Refined repeatable-group styling so row controls, row headers, and add-row actions render consistently in both builder and runtime preview.
- Fixed checkbox rendering regression introduced by the denser spacing pass by scoping compact input rules away from checkbox/radio controls and restoring boolean-field layout/sizing.

## 0.1.10
- Added default field document-output templates so new and existing fields show `Label: Answer` output until a form admin customizes the template.
- Added `Reset to Default` beside the `Template` editor to restore the standard document-output template after custom edits.
- Refined right-panel UX with 3 tabs: `Properties`, `Document Output`, and `Validation`.
- Redesigned Document Output token inserter for narrow panels:
  - single `Token source` selector (`Form Data`, `Client Data`, `Computed tokens`)
  - single searchable token list
  - recent token chips for quick reinsert
  - taller template editor textarea for easier authoring
- Added computed token source option in token picker:
  - `__currentdate`
  - `__currenttime`
  - `__currentdatetime`
- Added builder-only token catalog support via `tokenCatalogSchemaJsonAttr`:
  - accepts JSON schema/catalog (including `type: object` + `properties`)
  - uses schema keys/titles to populate `Client Data` token options in builder
  - does not supply runtime token values
- Clarified token data property descriptions in widget configuration:
  - `tokenContextJsonAttr` / `tokenContextSource` are runtime value providers
  - `tokenCatalogSchemaJsonAttr` is builder-only token metadata for picker UX
- Added non-technical token insert UX for `Document output template`:
  - searchable `Form Data tokens` picker
  - searchable `Client Data tokens` picker
  - one-click inline insertion at cursor position in the template textbox using `{token_key}` syntax
- Added token picker support for form fields, datagrid field/column helper tokens, and client/context tokens provided by Mendix.
- Removed the default fallback description text (`System template widget slot.`) for `systemDatagrid2` fields; descriptions now render only when explicitly configured by the form admin.
- Renamed the builder field type label from `System Datagrid2 Placeholder` to `System Template`.
- Removed snippet-specific legacy handling from system template fields (`systemTemplateSnippet`), so rendering now relies only on the configured system template slot.
- Updated system template helper copy to clarify that any Mendix widget can be placed in each system template slot.
- Locked `systemDatagrid2` component type in the Properties panel so system template fields cannot be accidentally changed to regular question types.
- Added developer-configurable Mendix widget placeholders for all system datagrid templates:
  - `Active Medications Datagrid2`
  - `Active Allergies Datagrid2`
  - `Chart Diagnosis Datagrid2`
  - `Billing Diagnosis Datagrid2`
  - `Active Billing Codes Datagrid2`
  - `Most Recent Drug Test Datagrid2`
- Wired system template placeholders to render configured Mendix widgets in builder preview and viewer runtime when present, with placeholder fallback when not configured.
- Updated the widget icon (`RjsfFormBuilder.icon.png` / `.dark.png`).
- Moved datagrid configuration out of the right-side Properties panel into a dedicated popup editor:
  - added `Datagrid settings` quick-action button on datagrid items in Live Preview
  - added compact `Open datagrid settings` launcher in Properties
  - added modal dialog for full datagrid column configuration (row identity key, columns, types, options, reorder, add/remove)
  - supports close via backdrop click and `Esc`
- Added datagrid-oriented template building support:
  - new layout template: `Data grid (compact rows)`
  - new system template starter: `Active Medications`
  - new repeat-group option: `Use data grid row layout (RJSF v6 Layout Grid)`
  - repeat-group uiSchema now supports RJSF v6 `LayoutGridField` + `ui:layoutGrid` for compact row rendering while preserving add/edit/delete behavior
- RJSF v6 compatibility hardening for Live Preview:
  - restored section grouping/rendering by resolving preview field keys from v6 path/id shapes
  - restored drag/drop reorder and resize handles by matching preview keys against component metadata
  - hardened root object-template detection and formContext access for v5/v6 compatibility
- Added dropdown multi-select mode:
  - new `Multi-Select dropdown` option for `select` fields
  - schema/uiSchema generation for array-based select values
  - default value normalization and safe coercion between single-select and multi-select
  - improved empty-output handling for multi-select values in document rendering
- Added radio multi-select mode:
  - new `Multi-select radio options` toggle for `radio` fields
  - schema/uiSchema generation for array-based radio values
  - radio multi-select renders as checkbox group while preserving single-select radio mode
- Improved options editor behavior:
  - moved `Options (one per line)` directly below `Type`
  - switched to draft editing with normalization on blur so typing spaces/newlines is not disrupted
- Upgraded choice options editor UX:
  - replaced single textarea editing with structured rows (`Order`, `Label`, `Value`, `Remove`)
  - added row reordering (`Up`/`Down`) and quick add/remove controls
  - added label/value mapping support in schema via `oneOf` (`const` + `title`)
- Added core `datagrid` field type (array-of-objects):
  - new `Datagrid` field type in toolbox
  - schema generation as `type: array` with `items: { type: object, properties... }`
  - per-column builder configuration (`key`, `label`, `type`, `required`, `span`, `options`)
  - per-column reorder/add/delete controls in properties panel
  - optional row identity key (`Row identity key`) to support bidirectional updates
  - row rendering via RJSF v6 `LayoutGridField` + `ui:layoutGrid` for compact grid rows
  - datagrid row data normalization/sanitization integrated into form-data handling
- Updated system template reference implementation:
  - `Active Medications` now inserts a dedicated `systemDatagrid2` placeholder field with predefined columns
- Updated system template integration for datagrid placeholders:
  - removed the token-output placeholder mode for system datagrid templates
  - added a dedicated `systemDatagrid2` component type for placeholders that host Mendix DataGrid2 snippets
  - replaced the old token placeholder UI with a specialized placeholder card that preserves column/row-id context
- Expanded document output rich-text support:
  - added RTF color table parsing (`\colortbl`) and color runs (`\cfN ... \cf0`)
  - improved handling of inline bold/italic/underline control words
- Simplified field properties:
  - removed `Section column index` and `Column span (1-12)` inputs from the panel (layout handled via drag/resize tools)
- Refined checkbox rendering in preview/viewer:
  - explicit checkbox sizing, border, checkmark, focus, and theme contrast styles
  - fixed duplicate checkbox visuals by disabling host-theme pseudo-element overlays in scoped boolean field labels
- Updated section toggle copy to `Allow user to hide/show this section`.
- Preserved user-entered spacing for text inputs where intended (`placeholder`, `pattern`, repeat-group title).

## 0.1.8
- Moved section-level controls from the Properties panel into each section header menu in Live Preview:
  - `Section collapsible`
  - `Section collapsed by default`
  - `Allow viewer to hide/show this section`
  - `Section (name/title key)`
  - `Section order`
  - `Section columns`
- Reduced right-panel clutter by removing duplicate section controls now managed in the section menu.
- Moved `Label display` directly under `Label` in Properties.
- Converted `Label display` into a compact single-row layout (hide-label toggle + position select) without a surrounding border.
- Added inline tooltip help (`?`) for `Hide field output if empty` to clarify finalized document behavior.

## 0.1.7
- Added section-level visibility switching for end users in Viewer/Preview mode.
- Added per-field `Allow viewer to hide/show this section` control under Document output template settings.
- Added section visibility persistence in form data (`__sectionVisibility`) and final document output filtering by section visibility.
- Added per-field `Hide field output if empty` control for final document rendering.
- Added per-field label display controls:
  - hide/show label
  - field-level label position override (default, above, in front)
- Wired field label controls into generated uiSchema via class-based rendering rules.
- Added basic RTF-like support in document output rendering:
  - line breaks (`\\line`, `\\par`)
  - bold (`\\b ... \\b0` or `{\\b ...}`)
  - italic (`\\i ... \\i0` or `{\\i ...}`)
  - underline (`\\ul ... \\ul0` or `{\\ul ...}`)

## 0.1.6
- Added a dedicated `Validation` panel in field properties with per-field validation controls.
- Added numeric validation options (`minimum`, `maximum`, `multipleOf`) for `number` and `integer` fields.
- Added string validation options (`minLength`, `maxLength`, `pattern`) for `text`, `textarea`, and `email` fields.
- Moved `Show layout tools` from runtime toolbar toggle into Studio Pro Designer properties.
- Added `Show section panel` Designer setting to control section shortcut chips in the Components panel.
- Converted Designer visibility settings and `Live validate` to optional Boolean expressions with safe defaults when unset (`true` for Designer visibility flags, `false` for live validation).
- Tightened repeatable-group action styling so move/remove/add controls render consistently in a compact aligned bar.

## 0.1.5
- Fixed multi-column live-preview resizing so field `columnSpan` is applied and editable inside section columns.
- Added section-level column resize control in the section header (drag to adjust section columns up to 12).
- Standardized section column handling across parser, normalizer, editor, and preview to support up to 12 columns consistently.
- Improved section lane assignment stability by assigning deterministic `sectionColumn` values when missing.
- Prevented cross-section and in-section reorder/move operations from unintentionally resetting field `columnSpan`.

## 0.1.4
- Replaced the `Document output template` hover tooltip with an expandable in-panel token help accordion.
- Added full token behavior guidance in the accordion, including syntax, precedence, and computed-token support.
- Added collapsible support for all titled sections in builder preview.
- Added preview-level bulk actions to collapse or expand all sections.

## 0.1.3
- Fixed live-preview drag-and-drop reordering so existing fields update immediately after drop.
- Improved preview ordering stability by honoring component order metadata during render.
- Fixed Undo behavior by making snapshot pop/apply deterministic.
- Added an inline info tooltip beside `Document output template` describing token syntax and save-time resolution behavior.
- Stabilized preview drop targets to reduce layout disruption during reorder/resize interactions.

## 0.1.2
- Added token-aware document output template support in field properties and preview rendering.
- Added optional mapped form-level title and description support with safer persistence behavior.
- Fixed form-definition persistence regression when reopening existing forms.
- Improved designer layout density and section contrast for better readability.
- Added clickable `COMPONENTS` section chips that scroll to the matching preview section with target highlighting.
- Preserved user-entered spacing for configurable text fields where trailing spaces are intentional.

## 0.1.1
- Updated project documentation with setup, build, and maintenance guidance.
- Added `docs/DEVELOPMENT.md`.
- Expanded README with project structure, scripts, and Mendix tooling configuration notes.

## 0.1.0
- Recovered pluggable widget source structure from packaged artifact.
- Renamed widget project from `PdfRjsfFormBuilder` to `RjsfFormBuilder`.
- Rebuilt and validated the widget build pipeline.

