// Sample trace 0 "Summer recovery courses": the case worked out in the slides.
// It is an ordinary trace: its reference solution follows the slides. Used by tools/build_traces.js.
module.exports = (ERM) => {
  const D = {};

  D.it = {
    id: 'summer-courses-it', title: 'Corsi estivi di recupero', source: 'Traccia 0: il caso svolto nelle slide',
    text: `Si vuole realizzare una base di dati per i corsi di recupero estivi, in cui verranno rappresentati i dati dei partecipanti ai corsi e dei docenti.
I partecipanti sono alunni che hanno avuto il debito in quella materia, oppure studenti esterni che hanno richiesto il passaggio d'istituto. Vengono identificati da una matricola e si vuole memorizzare il codice fiscale, il cognome, l'età, il sesso, la classe e la sezione di appartenenza, il numero di telefono, i corsi che stanno frequentando e hanno frequentato, il giudizio finale e la scuola di provenienza.
I corsi hanno un codice, un titolo, una classe alla quale sono rivolti, un luogo dove sono tenuti e possono avere varie edizioni con date di inizio e fine e numero di partecipanti diversi.
Per gli insegnanti verrà indicato il cognome, l'età e il luogo dove sono nati, il nome del corso che tengono e di quelli che hanno tenuto in passato e tutti i loro recapiti telefonici.
I docenti possono essere dipendenti interni della scuola oppure collaboratori esterni.`,
    operations: [],
    terms: {
      student: ['Studente', 'partecipante, alunno', "Partecipante a un corso di recupero: alunno con debito oppure studente esterno.", [{ w: 'partecipanti', nth: [0, 1] }, 'alunni']],
      debt: ['Studente con debito', 'con debito', "Alunno della scuola che ha avuto il debito nella materia.", ['hanno avuto il debito']],
      extStudent: ['Studente esterno', 'esterno', "Studente di un'altra scuola che ha chiesto il passaggio d'istituto.", ['studenti esterni']],
      course: ['Corso', '', 'Singola attività di recupero, con codice, titolo e classe.', ['corsi', 'corso']],
      edition: ['Edizione', '', 'Singola attivazione di un corso con le proprie date.', ['edizioni']],
      teacher: ['Docente', 'insegnante', 'Chi tiene i corsi: dipendente interno o collaboratore esterno.', ['docenti', 'insegnanti']],
      internal: ['Docente interno', 'interno', 'Docente dipendente della scuola.', ['dipendenti interni']],
      external: ['Docente esterno', 'collaboratore esterno', 'Docente collaboratore esterno.', ['collaboratori esterni']]
    },
    structured: {
      student: ['Studente con debito\nStudente esterno', 'matricola\ncodice fiscale\ncognome\netà\nsesso\nclasse\nsezione\nnumero di telefono\nscuola di provenienza (esterni)', 'edizioni che stanno frequentando\nedizioni che hanno frequentato (giudizio finale)'],
      debt: ['', '', ''],
      extStudent: ['', 'scuola di provenienza', ''],
      course: ['', 'codice\ntitolo\nclasse', 'composto da edizioni'],
      edition: ['', 'data di inizio\ndata di fine\nnumero di partecipanti\nluogo', 'di un corso'],
      teacher: ['Docente interno\nDocente esterno', 'cognome\netà\nluogo di nascita\nrecapiti telefonici (uno o più)', 'edizione corrente\nedizioni passate'],
      internal: ['', '', ''],
      external: ['', '', '']
    },
    n: {
      Student: 'Studente', Debt: 'Studente con debito', ExtStudent: 'Studente esterno', Edition: 'Edizione', Course: 'Corso', Teacher: 'Docente', Internal: 'Docente interno', External: 'Docente esterno', Phone: 'Telefono',
      matricola: 'matricola', cf: 'cf', surname: 'cognome', age: 'eta', sex: 'sesso', sexes: "IN ('M','F')", cls: 'classe', section: 'sezione', phone: 'telefono', school: 'scuola_provenienza', birth: 'data_nascita',
      start: 'data_inizio', end: 'data_fine', count: 'numero_partecipanti', place: 'luogo', id: 'id',
      code: 'codice', title: 'titolo', birthplace: 'luogo_nascita', phones: 'recapiti_telefonici', prefix: 'prefisso', number: 'numero',
      currAtt: 'partecipazione_corrente', pastAtt: 'partecipazione_passata', mark: 'voto', currTeach: 'docenza_corrente', pastTeach: 'docenza_passata', offering: 'erogazione', has: 'possiede', type: 'tipo'
    },
    decisions: {
      age: "Derivabile da una data di nascita: si sostituisce l'attributo «instabile» età con quello «stabile» data_nascita.",
      count: 'Derivabile contando le partecipazioni (operazione di conteggio). Eliminato.'
    },
    notes: {
      C1: 'È la soluzione delle slide: Studente (partecipanti, alunni) e le sue classificazioni con debito / esterni con la stessa sottolineatura ondulata; Corso, Edizione; Docente (insegnanti) con interni / esterni.',
      C2: 'Le quattro entità sono Studente, Corso, Edizione e Docente. Le classificazioni sono entità figlie. Edizione esiste a sé: ha date, partecipanti e luogo propri.',
      C3: 'Come nella slide 3: classificazioni, dati e collegamenti per ogni termine, poi si rilegge la traccia (3.1).',
      C4: 'Come nella slide 4: Studente → con debito, esterno e Docente → interno, esterno, entrambe totali.',
      C5: 'Come nella slide con i domini: cf CHAR(16), cognome VARCHAR(20), eta INT tra 14 e 65, sesso CHAR(1) M/F. Studente ha due identificatori (matricola, cf). recapiti_telefonici è multivalore (1,N) e composto (prefisso, numero). Docente non ha un identificatore naturale: id artificiale. Anche Edizione ha un id.',
      C6: 'Come nello schema concettuale delle slide: partecipazione corrente e passata (con voto) tra Studente ed Edizione, docenza corrente e passata tra Docente ed Edizione, erogazione tra Corso ed Edizione.',
      L1: 'Come nelle slide: età → data_nascita in Studente e Docente; numero_partecipanti eliminato perché si ottiene contando.',
      L2: 'Come nelle slide: figli nel padre per entrambe le gerarchie, con l\'attributo tipo; scuola_provenienza passa a Studente come opzionale.',
      L3: 'recapiti_telefonici (prefisso, numero) si unisce in un solo attributo telefono, la soluzione più comune.',
      L4: 'Come nelle slide: telefono (1,N) diventa l\'entità Telefono collegata a Docente con «possiede».',
      L5: 'Come nelle slide: Studente ha due identificatori, si sceglie matricola (usata da più operazioni); cf resta univoco.'
    }
  };

  D.en = {
    id: 'summer-courses-en', title: 'Summer recovery courses', source: 'Trace 0: the case worked out in the slides',
    text: `We want to build a database for the summer recovery courses, which will hold the data of the participants in the courses and of the teachers.
The participants are pupils who have failed that subject, or external students who have asked to transfer to the school. They are identified by a student number and we want to store the tax code, the surname, the age, the sex, the class and section they belong to, the phone number, the courses they are attending and have attended, the final mark and the school they come from.
The courses have a code, a title, a class they are aimed at, a place where they are held, and they can have several editions with different start and end dates and numbers of participants.
For the teachers we will record the surname, the age and the place where they were born, the name of the course they teach and of those they taught in the past, and all their phone numbers.
Teachers can be internal employees of the school or external collaborators.`,
    operations: [],
    terms: {
      student: ['Student', 'participant, pupil', 'Participant in a recovery course: a pupil who failed the subject or an external student.', [{ w: 'participants', nth: [0, 1] }, 'pupils']],
      debt: ['Recovering student', 'failed', 'Pupil of the school who failed the subject.', ['have failed that subject']],
      extStudent: ['External student', 'external', 'Student from another school who asked to transfer.', ['external students']],
      course: ['Course', '', 'Single recovery activity, with code, title and class.', ['courses', 'course']],
      edition: ['Edition', '', 'Single run of a course with its own dates.', ['editions']],
      teacher: ['Teacher', '', 'Who teaches the courses: internal employee or external collaborator.', ['teachers']],
      internal: ['Internal teacher', 'internal', 'Teacher employed by the school.', ['internal employees']],
      external: ['External teacher', 'external collaborator', 'Teacher who is an external collaborator.', ['external collaborators']]
    },
    structured: {
      student: ['Recovering student\nExternal student', 'student number\ntax code\nsurname\nage\nsex\nclass\nsection\nphone number\nschool they come from (external)', 'editions they are attending\neditions they attended (final mark)'],
      debt: ['', '', ''],
      extStudent: ['', 'school they come from', ''],
      course: ['', 'code\ntitle\nclass', 'made of editions'],
      edition: ['', 'start date\nend date\nnumber of participants\nplace', 'of a course'],
      teacher: ['Internal teacher\nExternal teacher', 'surname\nage\nbirthplace\nphone numbers (one or more)', 'current edition\npast editions'],
      internal: ['', '', ''],
      external: ['', '', '']
    },
    n: {
      Student: 'Student', Debt: 'Recovering student', ExtStudent: 'External student', Edition: 'Edition', Course: 'Course', Teacher: 'Teacher', Internal: 'Internal teacher', External: 'External teacher', Phone: 'Phone',
      matricola: 'student_number', cf: 'tax_code', surname: 'surname', age: 'age', sex: 'sex', sexes: "IN ('M','F')", cls: 'class', section: 'section', phone: 'phone', school: 'previous_school', birth: 'birth_date',
      start: 'start_date', end: 'end_date', count: 'participants_count', place: 'place', id: 'id',
      code: 'code', title: 'title', birthplace: 'birthplace', phones: 'phone_numbers', prefix: 'prefix', number: 'number',
      currAtt: 'current_attendance', pastAtt: 'past_attendance', mark: 'mark', currTeach: 'current_teaching', pastTeach: 'past_teaching', offering: 'offering', has: 'has', type: 'type'
    },
    decisions: {
      age: 'Derivable from a date of birth: the "unstable" attribute age is replaced by the "stable" birth_date.',
      count: 'Derivable by counting the attendances (counting operation). Removed.'
    },
    notes: {
      C1: 'This is the solution of the slides: Student (participants, pupils) and its classifications recovering / external with the same wavy underline; Course, Edition; Teacher with internal / external.',
      C2: 'The four entities are Student, Course, Edition and Teacher. The classifications are child entities. Edition exists on its own: it has its own dates, participants and place.',
      C3: 'As in slide 3: classifications, data and links for each term, then read the trace again (3.1).',
      C4: 'As in slide 4: Student → recovering, external and Teacher → internal, external, both total.',
      C5: 'As in the slide with the domains: tax_code CHAR(16), surname VARCHAR(20), age INT between 14 and 65, sex CHAR(1) M/F. Student has two identifiers (student_number, tax_code). phone_numbers is multivalued (1,N) and composite (prefix, number). Teacher has no natural identifier: artificial id. Edition also has an id.',
      C6: 'As in the conceptual schema of the slides: current and past attendance (with mark) between Student and Edition, current and past teaching between Teacher and Edition, offering between Course and Edition.',
      L1: 'As in the slides: age → birth_date in Student and Teacher; participants_count removed because it is obtained by counting.',
      L2: 'As in the slides: children merged into the parent for both hierarchies, with the type attribute; previous_school moves to Student as optional.',
      L3: 'phone_numbers (prefix, number) is merged into a single attribute phone, the most common solution.',
      L4: 'As in the slides: phone (1,N) becomes the Phone entity linked to Teacher by «has».',
      L5: 'As in the slides: Student has two identifiers, student_number is chosen (used by more operations); tax_code stays unique.'
    }
  };

  return function build(lang) {
    const L = D[lang], n = L.n;
    ERM.names.type = n.type; ERM.names.id = n.id;
    const W = ERM.emptyWork(L.id);
    const C = ERM.COLORS;
    // colours as in the slides: Student green, Course red, Edition blue, Teacher yellow
    const look = {
      student: [C[2], 'solid', null, 'entity'], debt: [C[2], 'wavy', 'student', 'entity'], extStudent: [C[2], 'dashed', 'student', 'entity'],
      course: [C[0], 'solid', null, 'entity'], edition: [C[1], 'solid', null, 'entity'],
      teacher: [C[4], 'solid', null, 'entity'], internal: [C[4], 'wavy', 'teacher', 'entity'], external: [C[4], 'dashed', 'teacher', 'entity']
    };
    const links = { student: ['debt', 'extStudent', 'edition'], debt: ['student'], extStudent: ['student'], course: ['edition'], edition: ['course', 'student', 'teacher'], teacher: ['internal', 'external', 'edition'], internal: ['teacher'], external: ['teacher'] };
    const words = {};
    Object.entries(L.terms).forEach(([k, [name, synonyms, description, ws]]) => {
      const [color, style, parent, kind] = look[k];
      W.terms.push({ id: 't_' + k, name, color, style, parent: parent ? 't_' + parent : null, description, synonyms, links: links[k].map((x) => 't_' + x), kind });
      words[k] = ws;
    });
    const TEXT = L.text;
    const taken = new Array(TEXT.length).fill(false);
    const all = [];
    Object.entries(words).forEach(([k, ws]) => ws.forEach((w) => all.push(typeof w === 'string' ? { w, k } : Object.assign({ k }, w))));
    all.sort((a, b) => b.w.length - a.w.length);
    all.forEach(({ w, k, nth }) => {
      const re = new RegExp('(?<![\\p{L}])' + w.replace(/ /g, '\\s+') + '(?![\\p{L}])', 'giu');
      let m, i = -1;
      while ((m = re.exec(TEXT))) {
        i++;
        if (nth && !nth.includes(i)) continue;
        const s = m.index, e = s + m[0].length;
        let free = true; for (let j = s; j < e; j++) if (taken[j]) free = false;
        if (!free) continue;
        for (let j = s; j < e; j++) taken[j] = true;
        W.highlights.push({ id: ERM.uid('h'), start: s, end: e, term: 't_' + k });
      }
    });
    W.highlights.sort((a, b) => a.start - b.start);
    Object.entries(L.structured).forEach(([k, [classifications, data, lk]]) => { W.structured['t_' + k] = { classifications, data, links: lk }; });
    ERM.sentences(TEXT).forEach((s, i) => { W.coverage[i] = true; });

    // conceptual schema (as in the slides)
    const m = W.conceptual;
    const A = ERM.newAttr;
    const ent = (name, x, y, attrs) => { const e = ERM.newEntity(name, x, y); e.attrs = attrs; m.entities.push(e); return e; };
    const student = ent(n.Student, 30, 30, [
      A(n.matricola, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.cf, { type: 'CHAR(16)', ident: 2 }),
      A(n.surname, { type: 'VARCHAR(20)' }),
      A(n.age, { type: 'INT', constraint: 'BETWEEN 14 AND 65' }),
      A(n.sex, { type: 'CHAR(1)', constraint: n.sexes }),
      A(n.cls, { type: 'CHAR(1)' }),
      A(n.section, { type: 'CHAR(1)' }),
      A(n.phone, { type: 'VARCHAR(15)' })
    ]);
    const debt = ent(n.Debt, 0, 310, []);
    const ext = ent(n.ExtStudent, 170, 310, [A(n.school, { type: 'VARCHAR(100)' })]);
    const edition = ent(n.Edition, 380, 40, [
      A(n.start, { type: 'DATE' }),
      A(n.end, { type: 'DATE' }),
      A(n.count, { type: 'INT', constraint: '>= 0' }),
      A(n.place, { type: 'VARCHAR(50)' }),
      A(n.id, { type: 'INT', ident: 1, constraint: 'AUTO_INCREMENT' })
    ]);
    const course = ent(n.Course, 400, 320, [
      A(n.code, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.title, { type: 'VARCHAR(100)' }),
      A(n.cls, { type: 'CHAR(1)' })
    ]);
    const teacher = ent(n.Teacher, 720, 40, [
      A(n.surname, { type: 'VARCHAR(20)' }),
      A(n.age, { type: 'INT', constraint: 'BETWEEN 22 AND 70' }),
      A(n.birthplace, { type: 'VARCHAR(50)' }),
      A(n.phones, { type: '', max: 'N', sub: [A(n.prefix, { type: 'VARCHAR(5)' }), A(n.number, { type: 'VARCHAR(12)' })] }),
      A(n.id, { type: 'INT', ident: 1, constraint: 'AUTO_INCREMENT' })
    ]);
    const internal = ent(n.Internal, 660, 320, []);
    const external = ent(n.External, 830, 320, []);
    m.generalizations.push({ id: ERM.uid('g'), parent: student.id, children: [debt.id, ext.id], total: true });
    m.generalizations.push({ id: ERM.uid('g'), parent: teacher.id, children: [internal.id, external.id], total: true });
    const rel = (name, a, amin, amax, b, bmin, bmax, attrs = []) => {
      const r = ERM.newRel(name, a.id, b.id);
      r.ends[0].min = amin; r.ends[0].max = amax; r.ends[1].min = bmin; r.ends[1].max = bmax; r.attrs = attrs;
      m.relationships.push(r); return r;
    };
    rel(n.currAtt, student, 0, '1', edition, 0, 'N');
    rel(n.pastAtt, student, 0, 'N', edition, 0, 'N', [A(n.mark, { type: 'INT', constraint: 'BETWEEN 1 AND 10' })]);
    rel(n.currTeach, teacher, 0, '1', edition, 0, '1');
    rel(n.pastTeach, teacher, 0, 'N', edition, 0, '1');
    rel(n.offering, course, 1, 'N', edition, 1, '1');

    // logical design (as in the slides)
    const byName = (mm, x) => mm.entities.find((e) => e.name === x);
    const attrOf = (e, x) => e.attrs.find((a) => a.name === x);
    {
      const st = ERM.logicalState(W, 'L1'); const mm = st.model; st.decisions = {};
      [n.Student, n.Teacher].forEach((x) => {
        const e = byName(mm, x); const a = attrOf(e, n.age);
        a.derived = true; a.removed = true; st.decisions[a.id] = L.decisions.age;
        e.attrs.splice(e.attrs.indexOf(a) + 1, 0, ERM.newAttr(n.birth, { type: 'DATE' }));
      });
      const c = attrOf(byName(mm, n.Edition), n.count); c.derived = true; c.removed = true; st.decisions[c.id] = L.decisions.count;
    }
    {
      const st = ERM.logicalState(W, 'L2'); const mm = st.model;
      const gS = mm.generalizations.find((g) => byName(mm, n.Student).id === g.parent);
      const gT = mm.generalizations.find((g) => byName(mm, n.Teacher).id === g.parent);
      st.decisions = { [gS.id]: { s: 'children-into-parent', label: `${n.Student} → ${n.Debt}, ${n.ExtStudent}` }, [gT.id]: { s: 'children-into-parent', label: `${n.Teacher} → ${n.Internal}, ${n.External}` } };
      ERM.childrenIntoParent(mm, gS.id);
      ERM.childrenIntoParent(mm, gT.id);
    }
    {
      const st = ERM.logicalState(W, 'L3'); const mm = st.model;
      const a = attrOf(byName(mm, n.Teacher), n.phones);
      st.decisions = { [a.id]: { s: 'merge', label: `${n.Teacher}.${n.phones} (${n.prefix}, ${n.number})` } };
      ERM.compositeMerge(mm, a.id, n.phone, 'VARCHAR(20)');
    }
    {
      const st = ERM.logicalState(W, 'L4'); const mm = st.model;
      const p = attrOf(byName(mm, n.Teacher), n.phone);
      st.decisions = { [p.id]: { s: n.Phone, label: `${n.Teacher}.${n.phone} (1,N)` } };
      ERM.multiToEntity(mm, p.id, n.Phone, n.has);
      const pe = byName(mm, n.Phone); pe.x = 740; pe.y = 330; pe.attrs[0].name = n.number;
    }
    {
      const st = ERM.logicalState(W, 'L5'); const mm = st.model; st.decisions = {};
      const pick = (x, c) => { const e = byName(mm, x); st.decisions[e.id] = { s: String(c), label: x }; ERM.choosePK(mm, e.id, c); };
      pick(n.Student, 1); pick(n.Edition, 1); pick(n.Course, 1); pick(n.Teacher, 1); pick(n.Phone, 1);
    }
    W.notes = L.notes;
    return { id: L.id, family: 'summer-courses', order: 0, lang, title: L.title, source: L.source, text: TEXT, operations: L.operations, published: true, updated: '2026-12-16', solution: W };
  };
};
