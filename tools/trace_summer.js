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
    // glossary of the slides: only the main terms (the future main entities). The classifications are terms of the
    // highlighting key only (same colour, wavy underline) and their words go among the synonyms of the main term.
    terms: {
      student: ['Studente', 'Partecipante, Alunno, Studente esterno, Hanno debito', '', [{ w: 'partecipanti', nth: [0, 1] }, 'studenti', 'alunni']],
      debt: ['Con_debito', '', '', ['hanno avuto il debito']],
      extStudent: ['Esterno', '', '', ['esterni']],
      course: ['Corso', '', 'Attività recupero', ['corsi', 'corso']],
      edition: ['Edizione', '', 'Singola attivazione del corso con proprie date', ['edizioni']],
      teacher: ['Docente', 'Insegnante, Collaboratore esterno, Dipendente interno', 'Chi tiene i corsi (attuali e passati)', ['docenti', 'insegnanti']],
      internal: ['Interno', '', '', ['dipendenti']],
      external: ['Esterno', '', '', ['collaboratori esterni']]
    },
    // structured text of the slides: classifications, data and links of the main terms
    structured: {
      student: ['con debito\nesterni', 'matricola\nCF\ncognome\netà\nsesso\nclasse\nsezione\nnum. telefono\nscuola di provenienza (esterno)', 'Edizioni\n- edizioni che stanno frequentando\n- edizioni che hanno frequentato (voto finale)'],
      course: ['', 'codice\ntitolo\nclasse', ''],
      edition: ['', 'data inizio\ndata fine\nnumero partecipanti\nluogo', 'Corsi\n- composto da'],
      teacher: ['interni\nesterni', 'cognome\netà\nluogo nascita\nrecapiti telefonici', 'Edizioni\n- edizione corrente\n- edizione passata']
    },
    n: {
      Student: 'Studente', Debt: 'Con_debito', ExtStudent: 'Esterno', Edition: 'Edizione', Course: 'Corso', Teacher: 'Docente', Internal: 'Interno', External: 'Esterno', Phone: 'Telefono',
      matricola: 'matricola', cf: 'cf', surname: 'cognome', age: 'eta', sex: 'sesso', sexes: "IN ('m','f')", cls: 'classe', section: 'sezione', phone: 'telefono', school: 'scuola_prov', birth: 'data_nascita',
      start: 'data_inizio', end: 'data_fine', count: 'numero_partecipanti', place: 'luogo', id: 'id',
      code: 'codice', title: 'titolo', birthplace: 'luogo_di_nascita', phones: 'recapiti_telefonici', prefix: 'prefisso', number: 'numero',
      currAtt: 'partecipazione_corrente', pastAtt: 'partecipazione_passata', mark: 'voto', currTeach: 'docenza_corrente', pastTeach: 'docenza_passata', offering: 'erogazione', has: 'possiede', type: 'tipo'
    },
    decisions: {
      age: "Attributo «instabile»: si rimpiazza con l'attributo «stabile» data_nascita.",
      count: 'Derivabile da operazioni di conteggio delle occorrenze (le partecipazioni). Eliminato.'
    },
    notes: {
      C1: 'Come nella slide 1: quattro termini principali, ognuno con un colore: Studente (verde, anche i sinonimi partecipanti e alunni), Corso (rosso), Edizione (blu), Docente (giallo). Le classificazioni hanno lo stesso colore e un simbolo diverso (sottolineatura ondulata): «hanno avuto il debito» ed «esterni» per Studente, «dipendenti» e «collaboratori esterni» per Docente. Nel glossario restano solo i termini principali: le parole delle classificazioni sono tra i sinonimi.',
      C2: 'Le entità sono i termini principali Studente, Corso, Edizione e Docente, più le loro classificazioni (Con_debito, Esterno; Interno, Esterno). Edizione è un\'entità: ha un elenco di proprietà (date, luogo, numero di partecipanti) e ha lo stesso livello di astrazione di Corso e Studente. Nome e telefono invece non hanno proprietà proprie e sono dati di un altro concetto: sono attributi.',
      C3: 'Come nella slide 3: per ogni termine del glossario classificazioni, dati (termini secondari) e collegamenti, poi si rilegge la traccia originale (3.1). «Scuola di provenienza» è un dato dei soli studenti esterni; «voto finale» è un dato del collegamento con le edizioni frequentate.',
      C4: 'Come nella slide 4: Studente → Con_debito, Esterno e Docente → Interno, Esterno; entrambe le gerarchie sono totali (triangolo pieno).',
      C5: 'Nel testo: il giudizio finale è il voto delle edizioni frequentate, cioè un attributo da assegnare a una relazione: nel passo 6 diventa l\'attributo voto di partecipazione_passata; il luogo appartiene all\'edizione; gli id di Edizione e Docente sono attributi artificiali, non presenti nella traccia. Nello schema, come nelle slide: Studente ha due identificatori (matricola, cf); recapiti_telefonici è multivalore (1,N) e composto (prefisso, numero); Edizione e Docente hanno l\'attributo artificiale id. Domini: quelli delle slide (cf CHAR(16), cognome VARCHAR(20), eta INT in [14,65], sesso CHAR(1) in {m,f}, data_inizio DATE) e, per gli altri attributi, i tipi più adatti (es. classe INT tra 1 e 5, id INT AUTO_INCREMENT).',
      C6: 'Come nello schema concettuale delle slide: partecipazione corrente e partecipazione passata (con voto) tra Studente ed Edizione, docenza corrente e docenza passata tra Docente ed Edizione, erogazione tra Corso ed Edizione.',
      L1: 'Come nelle slide: eta → data_nascita in Studente e Docente (attributo instabile rimpiazzato da uno stabile); numero_partecipanti eliminato perché si ottiene contando le partecipazioni.',
      L2: 'Come nelle slide: accorpamento dei figli nel padre per entrambe le gerarchie; scuola_prov passa a Studente e si aggiunge tipo ∈ {con_debito, esterno} per Studente e tipo ∈ {interno, esterno} per Docente.',
      L3: 'Come nelle slide: prefisso e numero si uniscono nell\'attributo telefono, la soluzione più comune per un telefono.',
      L4: 'Come nelle slide: telefono (1,N) diventa l\'entità Telefono collegata a Docente con «possiede» (Docente 1,N – Telefono 1,1).',
      L5: 'Come nelle slide: Studente ha due identificatori e si sceglie matricola; Edizione e Docente usano id, Corso codice, Telefono numero.'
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
      student: ['Student', 'Participant, Pupil, External student, Have failed', '', [{ w: 'participants', nth: [0, 1] }, 'students', 'pupils']],
      debt: ['With_debt', '', '', ['have failed that subject']],
      extStudent: ['External', '', '', ['external']],
      course: ['Course', '', 'Recovery activity', ['courses', 'course']],
      edition: ['Edition', '', 'Single run of the course with its own dates', ['editions']],
      teacher: ['Teacher', 'External collaborator, Internal employee', 'Who teaches the courses (current and past)', ['teachers']],
      internal: ['Internal', '', '', ['employees']],
      external: ['External', '', '', ['external collaborators']]
    },
    structured: {
      student: ['with debt\nexternal', 'student number\ntax code\nsurname\nage\nsex\nclass\nsection\nphone number\nschool they come from (external)', 'Editions\n- editions they are attending\n- editions they attended (final mark)'],
      course: ['', 'code\ntitle\nclass', ''],
      edition: ['', 'start date\nend date\nnumber of participants\nplace', 'Courses\n- made up of'],
      teacher: ['internal\nexternal', 'surname\nage\nplace of birth\nphone numbers', 'Editions\n- current edition\n- past edition']
    },
    n: {
      Student: 'Student', Debt: 'With_debt', ExtStudent: 'External', Edition: 'Edition', Course: 'Course', Teacher: 'Teacher', Internal: 'Internal', External: 'External', Phone: 'Phone',
      matricola: 'student_number', cf: 'tax_code', surname: 'surname', age: 'age', sex: 'sex', sexes: "IN ('m','f')", cls: 'class', section: 'section', phone: 'phone', school: 'previous_school', birth: 'birth_date',
      start: 'start_date', end: 'end_date', count: 'participants_count', place: 'place', id: 'id',
      code: 'code', title: 'title', birthplace: 'place_of_birth', phones: 'phone_numbers', prefix: 'prefix', number: 'number',
      currAtt: 'current_attendance', pastAtt: 'past_attendance', mark: 'mark', currTeach: 'current_teaching', pastTeach: 'past_teaching', offering: 'offering', has: 'has', type: 'type'
    },
    decisions: {
      age: 'Unstable attribute: it is replaced by the stable attribute birth_date.',
      count: 'Derivable by counting the occurrences (the attendances). Removed.'
    },
    notes: {
      C1: 'As in slide 1: four main terms, each with a colour: Student (green, also the synonyms participants and pupils), Course (red), Edition (blue), Teacher (yellow). The classifications have the same colour and a different symbol (wavy underline): «have failed that subject» and «external» for Student, «employees» and «external collaborators» for Teacher. Only the main terms stay in the glossary: the words of the classifications are among the synonyms.',
      C2: 'The entities are the main terms Student, Course, Edition and Teacher, plus their classifications (With_debt, External; Internal, External). Edition is an entity: it has a list of properties (dates, place, number of participants) and the same level of abstraction as Course and Student. Name and phone instead have no properties of their own and are data of another concept: they are attributes.',
      C3: 'As in slide 3: for each term of the glossary classifications, data (secondary terms) and links, then read the original trace again (3.1). «School they come from» is data of the external students only; «final mark» is data of the link with the editions attended.',
      C4: 'As in slide 4: Student → With_debt, External and Teacher → Internal, External; both hierarchies are total (filled triangle).',
      C5: 'In the text: the final mark is the mark of the editions attended, that is an attribute to assign to a relationship: in step 6 it becomes the attribute mark of past_attendance; the place belongs to the edition; the ids of Edition and Teacher are artificial attributes, not in the trace. In the schema, as in the slides: Student has two identifiers (student_number, tax_code); phone_numbers is multivalued (1,N) and composite (prefix, number); Edition and Teacher have the artificial attribute id. Domains: those of the slides (tax_code CHAR(16), surname VARCHAR(20), age INT in [14,65], sex CHAR(1) in {m,f}, start_date DATE) and, for the other attributes, the most suitable types (e.g. class INT between 1 and 5, id INT AUTO_INCREMENT).',
      C6: 'As in the conceptual schema of the slides: current attendance and past attendance (with mark) between Student and Edition, current teaching and past teaching between Teacher and Edition, offering between Course and Edition.',
      L1: 'As in the slides: age → birth_date in Student and Teacher (unstable attribute replaced by a stable one); participants_count removed because it is obtained by counting the attendances.',
      L2: 'As in the slides: children merged into the parent for both hierarchies; previous_school moves to Student and type ∈ {with_debt, external} is added to Student, type ∈ {internal, external} to Teacher.',
      L3: 'As in the slides: prefix and number are merged into the attribute phone, the most common solution for a phone.',
      L4: 'As in the slides: phone (1,N) becomes the Phone entity linked to Teacher by «has» (Teacher 1,N – Phone 1,1).',
      L5: 'As in the slides: Student has two identifiers and student_number is chosen; Edition and Teacher use id, Course code, Phone number.'
    }
  };

  return function build(lang) {
    const L = D[lang], n = L.n;
    ERM.names.type = n.type; ERM.names.id = n.id;
    const W = ERM.emptyWork(L.id);
    const C = ERM.COLORS;
    // colours as in the slides: Student green, Course red, Edition blue, Teacher yellow
    // colours of the slides: Student green, Course red, Edition blue, Teacher yellow; classifications wavy
    const look = {
      student: [C[2], 'solid', null, 'entity'], debt: [C[2], 'wavy', 'student', 'entity'], extStudent: [C[2], 'wavy', 'student', 'entity'],
      course: [C[0], 'solid', null, 'entity'], edition: [C[1], 'solid', null, 'entity'],
      teacher: [C[4], 'solid', null, 'entity'], internal: [C[4], 'wavy', 'teacher', 'entity'], external: [C[4], 'wavy', 'teacher', 'entity']
    };
    // links of the glossary of the slides
    const links = { student: ['edition'], debt: [], extStudent: [], course: ['edition'], edition: ['course', 'teacher', 'student'], teacher: ['edition'], internal: [], external: [] };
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

    // conceptual schema of the slides (attributes and domains as written there)
    const m = W.conceptual;
    const A = ERM.newAttr;
    const ent = (name, x, y, attrs, hint) => { const e = ERM.newEntity(name, x, y); e.attrs = attrs; if (hint) e.hint = hint; m.entities.push(e); return e; };
    const student = ent(n.Student, 30, 30, [
      A(n.matricola, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.cf, { type: 'CHAR(16)', ident: 2 }),
      A(n.surname, { type: 'VARCHAR(20)' }),
      A(n.age, { type: 'INT', constraint: 'BETWEEN 14 AND 65' }),
      A(n.sex, { type: 'CHAR(1)', constraint: n.sexes }),
      A(n.cls, { type: 'INT', constraint: 'BETWEEN 1 AND 5' }),
      A(n.section, { type: 'CHAR(1)' }),
      A(n.phone, { type: 'VARCHAR(15)' })
    ]);
    const debt = ent(n.Debt, 0, 330, [], n.Student);
    const ext = ent(n.ExtStudent, 170, 330, [A(n.school, { type: 'VARCHAR(50)' })], n.Student);
    const edition = ent(n.Edition, 400, 30, [
      A(n.start, { type: 'DATE' }),
      A(n.end, { type: 'DATE' }),
      A(n.count, { type: 'INT', constraint: '>= 0' }),
      A(n.place, { type: 'VARCHAR(50)' }),
      A(n.id, { type: 'INT', constraint: 'AUTO_INCREMENT', ident: 1 })
    ]);
    const course = ent(n.Course, 410, 360, [
      A(n.code, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.title, { type: 'VARCHAR(50)' }),
      A(n.cls, { type: 'INT', constraint: 'BETWEEN 1 AND 5' })
    ]);
    const teacher = ent(n.Teacher, 760, 30, [
      A(n.surname, { type: 'VARCHAR(20)' }),
      A(n.age, { type: 'INT', constraint: 'BETWEEN 18 AND 70' }),
      A(n.birthplace, { type: 'VARCHAR(50)' }),
      A(n.phones, { type: '', max: 'N', sub: [A(n.prefix, { type: 'VARCHAR(5)' }), A(n.number, { type: 'VARCHAR(10)' })] }),
      A(n.id, { type: 'INT', constraint: 'AUTO_INCREMENT', ident: 1 })
    ]);
    const internal = ent(n.Internal, 700, 330, [], n.Teacher);
    const external = ent(n.External, 880, 330, [], n.Teacher);
    m.generalizations.push({ id: ERM.uid('g'), parent: student.id, children: [debt.id, ext.id], total: true });
    m.generalizations.push({ id: ERM.uid('g'), parent: teacher.id, children: [internal.id, external.id], total: true });
    // participation of each entity (min, max), read from the crow's feet of the slides
    const rel = (name, a, amin, amax, b, bmin, bmax, attrs = []) => {
      const r = ERM.newRel(name, a.id, b.id);
      r.ends[0].min = amin; r.ends[0].max = amax; r.ends[1].min = bmin; r.ends[1].max = bmax; r.attrs = attrs;
      m.relationships.push(r); return r;
    };
    rel(n.currAtt, student, 0, 'N', edition, 0, 'N');
    rel(n.pastAtt, student, 0, 'N', edition, 0, 'N', [A(n.mark, { type: 'INT', constraint: 'BETWEEN 1 AND 10' })]);
    rel(n.currTeach, teacher, 0, 'N', edition, 1, 'N');
    rel(n.pastTeach, teacher, 0, 'N', edition, 1, 'N');
    rel(n.offering, course, 0, 'N', edition, 1, '1');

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
      ERM.compositeMerge(mm, a.id, n.phone, 'VARCHAR(15)');
    }
    {
      const st = ERM.logicalState(W, 'L4'); const mm = st.model;
      const p = attrOf(byName(mm, n.Teacher), n.phone);
      st.decisions = { [p.id]: { s: n.Phone, label: `${n.Teacher}.${n.phone} (1,N)` } };
      ERM.multiToEntity(mm, p.id, n.Phone, n.has);
      const pe = byName(mm, n.Phone); pe.x = 790; pe.y = 380; pe.attrs[0].name = n.number;
    }
    {
      const st = ERM.logicalState(W, 'L5'); const mm = st.model; st.decisions = {};
      const pick = (x, c) => { const e = byName(mm, x); st.decisions[e.id] = { s: String(c), label: x }; ERM.choosePK(mm, e.id, c); };
      pick(n.Student, 1); pick(n.Edition, 1); pick(n.Course, 1); pick(n.Teacher, 1); pick(n.Phone, 1);
    }
    W.notes = L.notes;
    return { id: L.id, family: 'summer-courses', order: 0, lang, title: L.title, source: L.source, text: TEXT, operations: L.operations, published: true, updated: '2026-12-17', solution: W };
  };
};
