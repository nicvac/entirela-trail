# EntiRelaTrail

Database design step by step: a web app (HTML + JavaScript, nothing to install) that guides students through the path of the course slides, from the text of a trace to the logical schema. It works as a static site; signing in with Google (Firebase) is optional for students and adds the work saved online and the teacher area.

| Phase | Step | Tool |
|---|---|---|
| Conceptual | 1 Glossary | colour underlining (one colour per main term, same colour with a wavy underline = classification), glossary of the main terms with description, synonyms (classifications included) and links |
| | 2 Entities | classification of the terms (entity / relationship / attribute / derived data) |
| | 3 Structured text | classifications; data marked in the text with the colour of their entity (shared with step 5) or added by hand; links as rows (linked entity + name) + 3.1 coverage check sentence by sentence |
| | 4 Hierarchies | entities and hierarchies drawn from steps 2–3; total/partial by clicking the triangle |
| | 5 Attributes | attributes from step 3, domain (SQL type + constraint), cardinality, composite attributes, keys (composite keys with the red bracket, artificial ID) |
| | 6 Relationships | the links of the structured text become relationships; cardinalities to define (crow's foot), N-ary tool |
| | 7 Conceptual schema | diagram, specification of every attribute by entity, comparison with the solution |
| Logical | L1–L7 | redundant attributes, redundant relationships (cycles), hierarchies, composite attributes, multivalued attributes, primary keys, logical schema; every step works out its schema from the previous one and the student's decisions |

Every step shows the slides (original images, in Italian), the task, the tool and:
- **Step bar** – always visible at the bottom: previous step, **Solution**, **AI review**, **Mark as completed**, next step. Marking a step as completed does not move to the next step; pressing it again removes the completion.
- **Solution** – where the teacher switched it on, available once the step is marked as completed: the reference solution of the step in a floating, resizable window beside the student's work; it closes when the student changes step. **Full solution** at the hand-in page, when it is on for every step and all are completed.
- **AI review** – where the teacher switched it on, available once the step is marked as completed: it creates a PDF with instructions for an AI chatbot (LLM), the student's work and the reference solution. The student uploads it to ChatGPT, Claude, Gemini… and gets a tutor-style review.
- **Full screen** on the slides: ← → (or a swipe) to change slide, Esc to close.
- **Detachable slides**: «Detach» moves the slides of the step into a floating window that stays on screen while the student works (and follows the steps): move it by the title bar, resize it from any edge, reduce it to the title bar and restore it, full screen, download, and «Put back» (or a double click on the title) to dock it in the page again. Position and size are remembered.
- **Slides PDF**: from the start page (or under the slides of any step) students download one PDF with all the slides, step by step, and for each step the explanation of what to do. It is not offered while an assignment hides the slides.

The **Light / Dark** button in the top bar switches the theme (the first time it follows the system setting; the choice is remembered). Printouts and exported images always use the light colours.

## Sample traces (Italian and English)
| Order | Trace | Link name |
|---|---|---|
| 0 | Summer recovery courses – the case worked out in the slides | `summer-courses` |
| 1 | Sports centre – 4 main entities, child entities, one case for every step | `sports-centre` |
| 2 | Educational games platform – adapted from the State exam 2023 | `educational-games-2023` |

They are in the teachers' archive and each has an exercise on the start page. Direct link to an exercise: `https://nicvac.github.io/entirela-trail/#/go/<link name>` opens it in the student's language (otherwise English).

## Publishing (GitHub Pages)
1. Upload the whole folder to the `entirela-trail` repository (`index.html` at the root).
2. *Settings → Pages → Deploy from branch → main / root*.
3. Students open `https://<user>.github.io/entirela-trail/`.

It also works by opening `index.html` directly from disk or from any web server.

The **required operations** of a trace are part of its text: every step that shows the trace shows them after the text (`ERM.fullText`), they can be underlined like the rest, and in 3.1 each one is a sentence to check.

## Languages
- Every language is a file `languages/<code>.json` with neutral identifiers (e.g. `step.C1.task`) and values by name (`{name}`). English and Italian are complete.
- First visit: the browser language if available, otherwise English; the choice is remembered. Missing strings are shown in English.
- `node tools/build_languages.js` embeds the language files in `js/languages.js` (needed when the page is opened from disk).
- A language file added to `languages/` in the GitHub repository is found at run time and listed in the language menu.
- `node tools/i18n_check.js` lists, for each language file, missing and unused strings.
- Traces have a language: of the exercises that exist in more than one language students see theirs, otherwise the English one.

## Teacher area (Google sign-in)
- Roles: who signs in is a **student**; the owner of the project (`ownerEmail` in `config.js` and `isOwner()` in `firestore.rules`) is the **administrator**; the **teachers** are the accounts promoted by the administrator or by another teacher.
- **Users** (`#/admin/users`): every account that has signed in, with search and a filter by role. Teachers can promote, only the administrator can turn a teacher back into a student.
- **Trace archive**: text and solution of the traces, seen only by the teachers in the app. **New trace**: title, language, text, required operations → **author mode**: do the steps yourself with the same tools; what you do becomes the solution. Each step has an explanation that students see with the solution. The traces of the site (`traces/traces.js`) are in the archive too; the ones created or changed here are saved on the cloud.
- **New assignment** on a trace creates an assignment and its link `#/x/<code>`: a copy of text and solution with its own creation date, optional name, students and settings. From one trace you can make as many as you like; the list groups them by trace. Settings, to change at any time:
  - **Solution** and **AI review** on or off for every step (C1–C6, L1–L6), the same for everyone, signed in or not. The final comparisons (7, L7) follow the solution of step 6 and of L6. The AI-review PDF contains the solution of the step;
  - **Publish as an exercise**: the assignment appears on everyone's start page; otherwise only those with the link open it;
  - **Hide the slides**.
- The page of an assignment lists its **students**, i.e. those who opened it signed in: name, email, when they opened it, progress and **Open work**. Those who do not sign in do the assignment all the same and hand in the work file.
- **Open a work**: load the `.json` exported by a student to see it read-only, with solution and AI-review PDF.
- The solutions of the traces of the site are public in this repository: for a graded assignment use a new trace.

## Students
- Start page: **Your assignments** (opened from a link) and **Exercises**.
- Work is saved automatically in the browser (localStorage); **Export** produces the `.json` file to hand in, **Import** resumes it, **Print** produces a summary.
- **Sign in** (optional, any Google account): name and surname the first time; the work is saved online too and the newest copy wins on every computer.

## Firebase
- Project `entirela-trail` (Spark plan, Firestore in eur3, Google sign-in, authorised domain `nicvac.github.io`).
- The web configuration is in `config.js` (public by design); the protection is in `firestore.rules`, to publish from the Firebase console (*Firestore → Rules → Publish*) after every change.
- The Firebase library is served with the site from `js/vendor/` (npm package `firebase` 10.14.1, Apache-2.0).
- The start page reads the exercises from Firestore; without a connection it shows the last ones read, or the traces of the site with everything on.
- Collections: `traces` (archive), `exams` (assignments) with `sol` (solution cut at each step) and `students`, `users`, `teachers`.
- Automatic tests use a cloud simulated in the browser (`js/cloud-fake.js`, enabled with `localStorage['entirelatrail:fakecloud'] = '1'`).

## Structure
```
index.html             application page
config.js              app name, owner of the project, Firebase web configuration
firestore.rules        security rules of the Firestore database
languages/*.json       language files
traces/traces.js       traces of the site (with solutions)
slides/                theory slides (extracted from the PDF, split slides joined)
js/i18n.js             languages
js/model.js            data model and logical-design transformations
js/diagram.js          graphical E-R editor (SVG)
js/steps.js            the steps of the path
js/review.js           full solution, printable summary, AI-review PDF
js/app.js              navigation, teacher area, export
js/store.js            storage: archive, assignments, the student's work
js/cloud.js            Firebase: sign-in, work online, archive, assignments, teachers
js/vendor/             Firebase library (Apache-2.0)
vendor/jspdf.umd.min.js  PDF library (MIT)
fonts/, js/fontdata.js   Atkinson Hyperlegible and JetBrains Mono fonts (SIL OFL)
tools/build_languages.js, tools/i18n_check.js, tools/build_traces.js (+ trace_summer.js, trace_sports.js)
```
