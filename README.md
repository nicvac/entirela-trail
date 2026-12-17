# EntiRelaTrail

Database design step by step: a static web app (HTML + JavaScript, nothing to install) that guides students through the path of the course slides, from the text of a trace to the logical schema.

| Phase | Step | Tool |
|---|---|---|
| Conceptual | 1 Glossary | colour underlining (one colour per main term, same colour with a wavy underline = classification), glossary of the main terms with description, synonyms (classifications included) and links |
| | 2 Entities | classification of the terms (entity / relationship / attribute / derived data) |
| | 3 Structured text | classifications; data marked in the text with the colour of their entity (shared with step 5) or added by hand; links as rows (linked entity + name) + 3.1 coverage check sentence by sentence |
| | 4 Hierarchies | E-R editor: entities, total/partial hierarchies |
| | 5 Attributes | 5.1 attributes in the text: passages marked with the colour of their entity or relationship, synonyms, attributes not in the trace · 5.2 in the schema: domain (SQL type + constraint), cardinality, composite attributes, identifiers |
| | 6 Relationships | binary/recursive relationships with attributes, cardinalities (crow's foot), N-ary relationship → entity |
| Logical | L1–L5 | redundancies, removing hierarchies, composite attributes, multivalued attributes, choice of identifiers |

Every step shows the slides (original images, in Italian), the task, the tool and:
- **Step bar** – always visible at the bottom: previous step, **Solution**, **AI review**, **Mark as completed**, next step. Marking a step as completed does not move to the next step; pressing it again removes the completion.
- **Solution** – available once the step is marked as completed: the reference solution of the step in a floating, resizable window beside the student's work; it closes when the student changes step. **Full solution** at the hand-in page.
- **AI review** – available once the step is marked as completed: it creates a PDF with instructions for an AI chatbot (LLM), the student's work and the reference solution. The student uploads it to ChatGPT, Claude, Gemini… and gets a tutor-style review.
- **Full screen** on the slides: ← → (or a swipe) to change slide, Esc to close.
- **Detachable slides**: «Detach» moves the slides of the step into a floating window that stays on screen while the student works (and follows the steps): move it by the title bar, resize it from any edge, reduce it to the title bar and restore it, full screen, download, and «Put back» (or a double click on the title) to dock it in the page again. Position and size are remembered.
- **Slides PDF**: from the start page (or under the slides of any step) students download one PDF with all the slides, step by step, and for each step the explanation of what to do. It is not offered while a class test hides the slides.

The **Light / Dark** button in the top bar switches the theme (the first time it follows the system setting; the choice is remembered). Printouts and exported images always use the light colours.

## Sample traces (Italian and English)
| Order | Trace | Link name |
|---|---|---|
| 0 | Summer recovery courses – the case worked out in the slides | `summer-courses` |
| 1 | Sports centre – 4 main entities, child entities, one case for every step | `sports-centre` |
| 2 | Educational games platform – adapted from the State exam 2023 | `educational-games-2023` |

Direct link to a trace: `https://nicvac.github.io/entirela-trail/#/go/<link name>` opens it in the student's language (otherwise English). The teacher area shows the link of every trace (🔗 Link). The start page lists all the traces available.

## Publishing (GitHub Pages)
1. Upload the whole folder to the `entirela-trail` repository (`index.html` at the root).
2. *Settings → Pages → Deploy from branch → main / root*.
3. Students open `https://<user>.github.io/entirela-trail/`.

It also works by opening `index.html` directly from disk or from any web server.

## Languages
- Every language is a file `languages/<code>.json` with neutral identifiers (e.g. `step.C1.task`) and values by name (`{name}`). English and Italian are complete.
- First visit: the browser language if available, otherwise English; the choice is remembered. Missing strings are shown in English.
- `node tools/build_languages.js` embeds the language files in `js/languages.js` (needed when the page is opened from disk).
- A language file added to `languages/` in the GitHub repository is found at run time and listed in the language menu.
- `node tools/i18n_check.js` lists, for each language file, missing and unused strings.
- Traces have a language: students see the traces in their language, otherwise the English ones.

## Teacher area
- Login from **Teacher area**. Initial password: `marconi-erlab` (change it from the teacher area and paste the generated line into `config.js`).
- **New trace**: title, language, text, required operations → **author mode**: do the steps yourself with the same tools; what you do becomes the solution. Each step has an explanation that students see with the solution.
- Traces created or changed stay in the teacher's browser. To publish them for everyone: **Download traces.js** and replace `traces/traces.js` in the repository.
- **Class test**: tick it on a trace (optionally hide the slides). Students see no solution and cannot ask for the AI review. In the downloaded `traces.js` the trace is published **without its solution**; the solution stays in the teacher's browser, where the teacher opens the handed-in work, sees the solution and creates the AI-review PDFs. After the test, untick and publish again.
- **Open student's work**: load the `.json` exported by a student to see it read-only, with solution and AI-review PDF.

## Students
- Work is saved automatically in the browser (localStorage).
- **Export** produces the `.json` file to hand in; **Import** resumes the work on another computer; **Print** produces a summary.

## Structure
```
index.html             application page
config.js              app name, fingerprint of the teacher password
languages/*.json       language files
traces/traces.js       published traces (with solutions, except class tests)
slides/                theory slides (extracted from the PDF, split slides joined)
js/i18n.js             languages
js/model.js            data model and logical-design transformations
js/diagram.js          graphical E-R editor (SVG)
js/steps.js            the steps of the path
js/review.js           full solution, printable summary, AI-review PDF
js/app.js              navigation, teacher area, export
js/store.js            storage (to be replaced for Firebase)
vendor/jspdf.umd.min.js  PDF library (MIT)
fonts/, js/fontdata.js   Atkinson Hyperlegible and JetBrains Mono fonts (SIL OFL)
tools/build_languages.js, tools/i18n_check.js, tools/build_traces.js (+ trace_summer.js, trace_sports.js)
```

## Firebase (next phase)
All data access goes through `js/store.js` (`allTraces`, `studentTraces`, `getTrace`, `saveTrace`, `deleteTrace`, `loadWork`, `saveWork`). Moving to Firebase means re-implementing these methods on Firestore and replacing the password login with Firebase Authentication. With a backend, the solution of class tests can stay on the server.
