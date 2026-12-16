// Sample trace "Sports centre": 4 main entities (Member, Course, Instructor, Room), child entities
// and one case for every step of the path. Used by tools/build_traces.js.
module.exports = (ERM) => {
  const D = {};

  D.it = {
    id: 'sports-centre-it', title: 'Centro sportivo', source: 'Traccia di esercitazione in formato Esame di Stato',
    text: `Un centro sportivo vuole realizzare una piattaforma web per gestire i corsi e le prenotazioni delle lezioni.
Gli iscritti al centro sono identificati dal numero di tessera; di ogni socio si memorizzano anche il codice fiscale, il nome, il cognome, la data di nascita, l'età, l'indirizzo, composto da via, numero civico, CAP e città, e l'email, che può mancare. Per gli iscritti minorenni si registrano anche il nominativo e il telefono di un genitore.
Il centro propone diversi corsi (es. pilates, crossfit, nuoto libero), ciascuno con un codice, un nome, un livello (base, intermedio o avanzato) e una descrizione. Gli iscritti si iscrivono ai corsi che preferiscono e si memorizza la data di iscrizione a ciascun corso.
Gli istruttori hanno una matricola, il codice fiscale, il nome, il cognome e una o più qualifiche (es. istruttore di nuoto, personal trainer). Gli istruttori sono dipendenti del centro, dei quali interessano la data di assunzione e lo stipendio mensile, oppure collaboratori esterni, dei quali interessano la partita IVA e la tariffa oraria. Ogni istruttore appena arrivato è affiancato da un istruttore esperto che gli fa da tutor.
Le sale del centro hanno un numero, un nome e una capienza massima.
Ogni lezione di un corso si svolge in una sala, in una certa data e ora, ed è tenuta da un istruttore. Gli iscritti prenotano le lezioni dei corsi che frequentano: per ogni prenotazione si registrano la data in cui è stata fatta e se il socio si è poi presentato. Per ogni lezione si vuole conoscere in ogni momento il numero di posti ancora liberi.
Il candidato, fatte le opportune ipotesi aggiuntive, sviluppi: 1. un'analisi della realtà di riferimento, giungendo alla definizione di uno schema concettuale della base di dati; 2. il relativo schema logico.`,
    operations: [
      "a) l'elenco delle lezioni di un corso in una settimana, con sala e istruttore;",
      'b) il numero di posti ancora liberi di una lezione (operazione molto frequente: si esegue a ogni prenotazione);',
      'c) gli iscritti a un corso, in ordine alfabetico;',
      'd) il numero di lezioni tenute da ciascun istruttore in un mese;',
      "e) il controllo all'ingresso tramite il numero di tessera (operazione molto frequente)."
    ],
    terms: {
      member: ['Iscritto', 'socio', 'Persona iscritta al centro sportivo, identificata dal numero di tessera.', ['iscritti', 'iscritto', 'socio', 'soci']],
      minor: ['Iscritto minorenne', 'minorenne', 'Iscritto con meno di 18 anni: serve il contatto di un genitore.', ['minorenni']],
      course: ['Corso', '', 'Attività proposta dal centro (es. pilates) con un livello.', ['corsi', 'corso']],
      instructor: ['Istruttore', '', 'Persona che tiene le lezioni; può essere dipendente o collaboratore esterno.', ['istruttori', 'istruttore']],
      employee: ['Dipendente', '', 'Istruttore assunto dal centro, con stipendio mensile.', ['dipendenti']],
      contractor: ['Collaboratore esterno', 'collaboratore', 'Istruttore con partita IVA, pagato a ore.', ['collaboratori esterni']],
      room: ['Sala', '', 'Spazio del centro in cui si svolgono le lezioni.', ['sale', 'sala']],
      lesson: ['Lezione', '', 'Incontro di un corso in una sala, in una data e ora, tenuto da un istruttore.', ['lezioni', 'lezione']],
      booking: ['Prenotazione', '', 'Richiesta di un iscritto di partecipare a una lezione.', ['prenotazioni', 'prenotazione']],
      tutor: ['Tutor', '', "Istruttore esperto che affianca un istruttore appena arrivato.", ['tutor']]
    },
    structured: {
      member: ['Iscritto minorenne', 'numero di tessera (univoco)\ncodice fiscale (univoco)\nnome\ncognome\ndata di nascita\netà\nindirizzo (via, civico, CAP, città)\nemail (può mancare)', 'si iscrive ai corsi (data iscrizione)\nprenota le lezioni (data prenotazione, presente)'],
      minor: ['', 'nominativo del genitore\ntelefono del genitore', ''],
      course: ['', 'codice\nnome\nlivello (base, intermedio, avanzato)\ndescrizione', 'ha iscritti\nha lezioni'],
      instructor: ['Dipendente\nCollaboratore esterno', 'matricola\ncodice fiscale\nnome\ncognome\nqualifiche (una o più)', 'tiene le lezioni\nfa da tutor ad altri istruttori'],
      employee: ['', 'data di assunzione\nstipendio mensile', ''],
      contractor: ['', 'partita IVA\ntariffa oraria', ''],
      room: ['', 'numero\nnome\ncapienza massima', 'ospita le lezioni'],
      lesson: ['', 'data e ora\nposti ancora liberi', 'di un corso\nin una sala\ntenuta da un istruttore\nprenotata dagli iscritti']
    },
    n: {
      Member: 'Iscritto', Minor: 'Iscritto minorenne', Course: 'Corso', Instructor: 'Istruttore', Employee: 'Dipendente', Contractor: 'Collaboratore esterno', Room: 'Sala', Lesson: 'Lezione', Qualification: 'Qualifica',
      card: 'numero_tessera', tax: 'codice_fiscale', first: 'nome', last: 'cognome', birth: 'data_nascita', age: 'eta', address: 'indirizzo', street: 'via', number: 'civico', postcode: 'cap', city: 'citta', email: 'email',
      parentName: 'nominativo_genitore', parentPhone: 'telefono_genitore',
      code: 'codice', cname: 'nome', level: 'livello', levels: "IN ('base','intermedio','avanzato')", desc: 'descrizione',
      staff: 'matricola', qualification: 'qualifica', qualName: 'nome', hired: 'data_assunzione', salary: 'stipendio_mensile', vat: 'partita_iva', rate: 'tariffa_oraria',
      roomNo: 'numero', roomName: 'nome', capacity: 'capienza',
      id: 'id', when: 'data_ora', free: 'posti_liberi',
      enrolment: 'iscrizione', enrolDate: 'data_iscrizione', booking: 'prenotazione', bookDate: 'data_prenotazione', attended: 'presente',
      tutoring: 'tutoraggio', about: 'riguarda', heldIn: 'si_svolge_in', teaches: 'tiene', has: 'possiede', type: 'tipo'
    },
    decisions: {
      age: "Derivabile da data_nascita (stessa entità). Eliminata: l'età cambia ogni anno.",
      free: "Derivabile: capienza della sala meno il numero di prenotazioni della lezione. Mantenuto: l'operazione b si esegue a ogni prenotazione, conviene non ricalcolarlo (più memoria, meno tempo)."
    },
    notes: {
      C1: 'Iscritto e socio sono sinonimi: stesso colore. Iscritto minorenne è una specializzazione di Iscritto; Dipendente e Collaboratore esterno sono specializzazioni di Istruttore: stesso colore del padre, sottolineatura diversa. Prenotazione e tutor si sottolineano perché sono concetti della traccia, anche se diventeranno relazioni.',
      C2: "Lezione è un'entità: lega tre concetti (corso, sala, istruttore) e ha dati propri (data e ora). È il caso della relazione N-aria trasformata in entità. Prenotazione è una relazione con attributi tra Iscritto e Lezione; tutor è una relazione ricorsiva tra istruttori. Le qualifiche non hanno proprietà proprie: sono un attributo (multivalore) di Istruttore.",
      C3: "Ogni frase deve trovare posto nella traccia strutturata. L'ultima frase (richieste al candidato) non contiene dati: si spunta come letta.",
      C4: 'Istruttore → Dipendente, Collaboratore esterno è TOTALE: ogni istruttore è di uno dei due tipi. Iscritto → Iscritto minorenne è PARZIALE: gli iscritti maggiorenni non sono in nessun figlio.',
      C5: "Iscritto ha due identificatori (numero_tessera e codice_fiscale): nel modello concettuale si indicano entrambi. indirizzo è composto; qualifica è multivalore (1,N); email è opzionale (0,1). Lezione non ha un identificatore naturale: si introduce un id artificiale.",
      C6: 'Lezione si collega a Corso, Sala e Istruttore con tre relazioni binarie in cui partecipa (1,1). Iscrizione e prenotazione hanno attributi propri. Tutoraggio è ricorsiva: un istruttore fa da tutor a 0..N istruttori, un istruttore ha al massimo un tutor (0,1).',
      L1: "eta → eliminata (derivabile da data_nascita). posti_liberi → mantenuto per l'operazione b, molto frequente; va aggiornato a ogni prenotazione.",
      L2: 'Entrambe le gerarchie: accorpamento dei figli nel padre. I figli hanno pochi attributi e nessuna relazione propria; accorpare il padre nei figli duplicherebbe le relazioni tiene, tutoraggio, iscrizione e prenotazione. Gli attributi dei figli diventano opzionali (0,1) e si aggiunge «tipo». Per Iscritto la gerarchia è parziale, quindi tipo può valere anche \'iscritto\'.',
      L3: 'indirizzo si separa in via, civico, cap e citta: sono dati con domini diversi e le ricerche per città sono plausibili.',
      L4: 'qualifica (1,N) diventa l\'entità Qualifica collegata con «possiede» (Istruttore 1,N – Qualifica 1,1).',
      L5: "Iscritto: numero_tessera, usato dal controllo all'ingresso (operazione e); codice_fiscale resta UNIQUE. Istruttore: matricola. Corso: codice. Sala: numero. Lezione: id. Qualifica: lo stesso nome di qualifica si ripete per istruttori diversi, quindi nome non basta come chiave: si introduce un ID."
    }
  };

  D.en = {
    id: 'sports-centre-en', title: 'Sports centre', source: 'Practice trace in the format of the Italian State exam',
    text: `A sports centre wants to build a web platform to manage its courses and the bookings of the lessons.
The members of the centre are identified by their card number; for each member the platform also stores the tax code, the first name, the last name, the date of birth, the age, the address, made up of street, house number, postcode and city, and the email, which may be missing. For members who are minors the name and phone number of a parent are also recorded.
The centre offers several courses (e.g. pilates, crossfit, swimming), each with a code, a name, a level (beginner, intermediate or advanced) and a description. Members enrol in the courses they like and the enrolment date for each course is stored.
Instructors have a staff number, the tax code, the first name, the last name and one or more qualifications (e.g. swimming instructor, personal trainer). Instructors are either employees of the centre, for whom the hire date and the monthly salary are needed, or external contractors, for whom the VAT number and the hourly rate are needed. Each newly arrived instructor is supported by an experienced instructor acting as their tutor.
The rooms of the centre have a number, a name and a maximum capacity.
Each lesson of a course takes place in a room, on a given date and time, and is taught by an instructor. Members book the lessons of the courses they attend: for each booking the platform records the date it was made and whether the member then turned up. For each lesson the number of places still free must be known at any time.
The candidate, after making any appropriate additional assumptions, develops: 1. an analysis of the scenario, leading to a conceptual schema of the database; 2. the related logical schema.`,
    operations: [
      'a) the list of the lessons of a course in a week, with room and instructor;',
      'b) the number of places still free in a lesson (very frequent: it runs at every booking);',
      'c) the members enrolled in a course, in alphabetical order;',
      'd) the number of lessons taught by each instructor in a month;',
      'e) the check at the entrance by card number (very frequent operation).'
    ],
    terms: {
      member: ['Member', '', 'Person enrolled in the sports centre, identified by the card number.', ['members', 'member']],
      minor: ['Minor member', 'minor', 'Member under 18: a parent contact is needed.', ['minors']],
      course: ['Course', '', 'Activity offered by the centre (e.g. pilates) with a level.', ['courses', 'course']],
      instructor: ['Instructor', '', 'Person who teaches the lessons; either an employee or an external contractor.', ['instructors', 'instructor']],
      employee: ['Employee', '', 'Instructor hired by the centre, with a monthly salary.', ['employees']],
      contractor: ['External contractor', 'contractor', 'Instructor with a VAT number, paid by the hour.', ['external contractors']],
      room: ['Room', '', 'Space of the centre where the lessons take place.', ['rooms', 'room']],
      lesson: ['Lesson', '', 'Session of a course in a room, on a date and time, taught by an instructor.', ['lessons', 'lesson']],
      booking: ['Booking', '', 'Request of a member to take part in a lesson.', ['bookings', 'booking']],
      tutor: ['Tutor', '', 'Experienced instructor who supports a newly arrived instructor.', ['tutor']]
    },
    structured: {
      member: ['Minor member', 'card number (unique)\ntax code (unique)\nfirst name\nlast name\ndate of birth\nage\naddress (street, house number, postcode, city)\nemail (may be missing)', 'enrols in courses (enrolment date)\nbooks lessons (booking date, turned up)'],
      minor: ['', 'parent name\nparent phone', ''],
      course: ['', 'code\nname\nlevel (beginner, intermediate, advanced)\ndescription', 'has members\nhas lessons'],
      instructor: ['Employee\nExternal contractor', 'staff number\ntax code\nfirst name\nlast name\nqualifications (one or more)', 'teaches lessons\nis the tutor of other instructors'],
      employee: ['', 'hire date\nmonthly salary', ''],
      contractor: ['', 'VAT number\nhourly rate', ''],
      room: ['', 'number\nname\nmaximum capacity', 'hosts the lessons'],
      lesson: ['', 'date and time\nplaces still free', 'of a course\nin a room\ntaught by an instructor\nbooked by members']
    },
    n: {
      Member: 'Member', Minor: 'Minor member', Course: 'Course', Instructor: 'Instructor', Employee: 'Employee', Contractor: 'External contractor', Room: 'Room', Lesson: 'Lesson', Qualification: 'Qualification',
      card: 'card_number', tax: 'tax_code', first: 'first_name', last: 'last_name', birth: 'birth_date', age: 'age', address: 'address', street: 'street', number: 'house_number', postcode: 'postcode', city: 'city', email: 'email',
      parentName: 'parent_name', parentPhone: 'parent_phone',
      code: 'code', cname: 'name', level: 'level', levels: "IN ('beginner','intermediate','advanced')", desc: 'description',
      staff: 'staff_number', qualification: 'qualification', qualName: 'name', hired: 'hire_date', salary: 'monthly_salary', vat: 'vat_number', rate: 'hourly_rate',
      roomNo: 'number', roomName: 'name', capacity: 'capacity',
      id: 'id', when: 'starts_at', free: 'free_places',
      enrolment: 'enrolment', enrolDate: 'enrolment_date', booking: 'booking', bookDate: 'booking_date', attended: 'turned_up',
      tutoring: 'tutoring', about: 'about', heldIn: 'held_in', teaches: 'teaches', has: 'has', type: 'type'
    },
    decisions: {
      age: 'Derivable from birth_date (same entity). Removed: the age changes every year.',
      free: 'Derivable: room capacity minus the number of bookings of the lesson. Kept: operation b runs at every booking, so it is better not to recompute it (more memory, less time).'
    },
    notes: {
      C1: 'Member is used throughout; Minor member is a specialisation of Member, Employee and External contractor are specialisations of Instructor: same colour as the parent, different underline. Booking and tutor are underlined because they are concepts of the trace, even if they will become relationships.',
      C2: 'Lesson is an entity: it links three concepts (course, room, instructor) and has its own data (date and time). It is the case of the N-ary relationship turned into an entity. Booking is a relationship with attributes between Member and Lesson; tutor is a recursive relationship between instructors. Qualifications have no properties of their own: they are a (multivalued) attribute of Instructor.',
      C3: 'Every sentence must find a place in the structured text. The last sentence (requests to the candidate) holds no data: tick it as read.',
      C4: 'Instructor → Employee, External contractor is TOTAL: every instructor is one of the two types. Member → Minor member is PARTIAL: adult members are in no child.',
      C5: 'Member has two identifiers (card_number and tax_code): in the conceptual model both are marked. address is composite; qualification is multivalued (1,N); email is optional (0,1). Lesson has no natural identifier: an artificial id is added.',
      C6: 'Lesson is linked to Course, Room and Instructor by three binary relationships in which it takes part (1,1). Enrolment and booking have their own attributes. Tutoring is recursive: an instructor is the tutor of 0..N instructors, an instructor has at most one tutor (0,1).',
      L1: 'age → removed (derivable from birth_date). free_places → kept for operation b, very frequent; it must be updated at every booking.',
      L2: "Both hierarchies: children merged into the parent. The children have few attributes and no relationships of their own; merging the parent into the children would duplicate the relationships teaches, tutoring, enrolment and booking. The attributes of the children become optional (0,1) and «type» is added. For Member the hierarchy is partial, so type can also be 'member'.",
      L3: 'address is split into street, house_number, postcode and city: they have different domains and searches by city are plausible.',
      L4: 'qualification (1,N) becomes the Qualification entity linked by «has» (Instructor 1,N – Qualification 1,1).',
      L5: 'Member: card_number, used by the check at the entrance (operation e); tax_code stays UNIQUE. Instructor: staff_number. Course: code. Room: number. Lesson: id. Qualification: the same qualification name repeats for different instructors, so name is not enough as a key: an ID is added.'
    }
  };

  return function build(lang) {
    const L = D[lang], n = L.n;
    ERM.names.type = n.type; ERM.names.id = n.id;
    const W = ERM.emptyWork(L.id);
    const C = ERM.COLORS;
    const look = {
      member: [C[0], 'solid', null, 'entity'], minor: [C[0], 'dashed', 'member', 'entity'],
      course: [C[1], 'solid', null, 'entity'],
      instructor: [C[2], 'solid', null, 'entity'], employee: [C[2], 'dashed', 'instructor', 'entity'], contractor: [C[2], 'wavy', 'instructor', 'entity'],
      room: [C[3], 'solid', null, 'entity'], lesson: [C[4], 'solid', null, 'entity'],
      booking: [C[5], 'solid', null, 'relationship'], tutor: [C[7], 'solid', null, 'relationship']
    };
    const links = { member: ['minor', 'course', 'lesson', 'booking'], minor: ['member'], course: ['member', 'lesson'], instructor: ['employee', 'contractor', 'lesson', 'tutor'], employee: ['instructor'], contractor: ['instructor'], room: ['lesson'], lesson: ['course', 'room', 'instructor', 'booking'], booking: ['member', 'lesson'], tutor: ['instructor'] };
    const words = {};
    Object.entries(L.terms).forEach(([k, [name, synonyms, description, ws]]) => {
      const [color, style, parent, kind] = look[k];
      W.terms.push({ id: 't_' + k, name, color, style, parent: parent ? 't_' + parent : null, description, synonyms, links: links[k].map((x) => 't_' + x), kind });
      words[k] = ws;
    });
    const TEXT = L.text;
    const taken = new Array(TEXT.length).fill(false);
    const all = [];
    Object.entries(words).forEach(([k, ws]) => ws.forEach((w) => all.push({ w, k })));
    all.sort((a, b) => b.w.length - a.w.length);
    all.forEach(({ w, k }) => {
      const re = new RegExp('(?<![\\p{L}])' + w.replace(/ /g, '\\s+') + '(?![\\p{L}])', 'giu');
      let m;
      while ((m = re.exec(TEXT))) {
        const s = m.index, e = s + m[0].length;
        let free = true; for (let i = s; i < e; i++) if (taken[i]) free = false;
        if (!free) continue;
        for (let i = s; i < e; i++) taken[i] = true;
        W.highlights.push({ id: ERM.uid('h'), start: s, end: e, term: 't_' + k });
      }
    });
    W.highlights.sort((a, b) => a.start - b.start);
    Object.entries(L.structured).forEach(([k, [classifications, data, lk]]) => { W.structured['t_' + k] = { classifications, data, links: lk }; });
    ERM.sentences(TEXT).forEach((s, i) => { W.coverage[i] = true; });

    // conceptual schema
    const m = W.conceptual;
    const A = ERM.newAttr;
    const ent = (name, x, y, attrs) => { const e = ERM.newEntity(name, x, y); e.attrs = attrs; m.entities.push(e); return e; };
    const member = ent(n.Member, 30, 30, [
      A(n.card, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.tax, { type: 'CHAR(16)', ident: 2 }),
      A(n.first, { type: 'VARCHAR(50)' }),
      A(n.last, { type: 'VARCHAR(50)' }),
      A(n.birth, { type: 'DATE' }),
      A(n.age, { type: 'INT', constraint: 'BETWEEN 6 AND 110' }),
      A(n.address, { type: '', sub: [A(n.street, { type: 'VARCHAR(100)' }), A(n.number, { type: 'VARCHAR(10)' }), A(n.postcode, { type: 'CHAR(5)' }), A(n.city, { type: 'VARCHAR(50)' })] }),
      A(n.email, { type: 'VARCHAR(100)', min: 0 })
    ]);
    const minor = ent(n.Minor, 40, 420, [A(n.parentName, { type: 'VARCHAR(100)' }), A(n.parentPhone, { type: 'VARCHAR(15)' })]);
    const course = ent(n.Course, 430, 40, [
      A(n.code, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.cname, { type: 'VARCHAR(50)' }),
      A(n.level, { type: 'VARCHAR(12)', constraint: n.levels }),
      A(n.desc, { type: 'TEXT' })
    ]);
    const lesson = ent(n.Lesson, 440, 330, [
      A(n.id, { type: 'INT', ident: 1, constraint: 'AUTO_INCREMENT' }),
      A(n.when, { type: 'DATETIME' }),
      A(n.free, { type: 'INT', constraint: '>= 0' })
    ]);
    const room = ent(n.Room, 450, 580, [
      A(n.roomNo, { type: 'SMALLINT', ident: 1 }),
      A(n.roomName, { type: 'VARCHAR(30)' }),
      A(n.capacity, { type: 'INT', constraint: '> 0' })
    ]);
    const instructor = ent(n.Instructor, 820, 40, [
      A(n.staff, { type: 'VARCHAR(10)', ident: 1 }),
      A(n.tax, { type: 'CHAR(16)', ident: 2 }),
      A(n.first, { type: 'VARCHAR(50)' }),
      A(n.last, { type: 'VARCHAR(50)' }),
      A(n.qualification, { type: 'VARCHAR(50)', max: 'N' })
    ]);
    const employee = ent(n.Employee, 760, 360, [A(n.hired, { type: 'DATE' }), A(n.salary, { type: 'DECIMAL(8,2)', constraint: '> 0' })]);
    const contractor = ent(n.Contractor, 990, 360, [A(n.vat, { type: 'CHAR(11)' }), A(n.rate, { type: 'DECIMAL(8,2)', constraint: '> 0' })]);
    m.generalizations.push({ id: ERM.uid('g'), parent: member.id, children: [minor.id], total: false });
    m.generalizations.push({ id: ERM.uid('g'), parent: instructor.id, children: [employee.id, contractor.id], total: true });
    const rel = (name, a, amin, amax, b, bmin, bmax, attrs = []) => {
      const r = ERM.newRel(name, a.id, b.id);
      r.ends[0].min = amin; r.ends[0].max = amax; r.ends[1].min = bmin; r.ends[1].max = bmax; r.attrs = attrs;
      m.relationships.push(r); return r;
    };
    rel(n.enrolment, member, 0, 'N', course, 0, 'N', [A(n.enrolDate, { type: 'DATE' })]);
    rel(n.booking, member, 0, 'N', lesson, 0, 'N', [A(n.bookDate, { type: 'DATE' }), A(n.attended, { type: 'BOOLEAN' })]);
    rel(n.about, lesson, 1, '1', course, 0, 'N');
    rel(n.heldIn, lesson, 1, '1', room, 0, 'N');
    rel(n.teaches, instructor, 0, 'N', lesson, 1, '1');
    rel(n.tutoring, instructor, 0, 'N', instructor, 0, '1');

    // logical design
    const byName = (mm, x) => mm.entities.find((e) => e.name === x);
    const attrOf = (e, x) => e.attrs.find((a) => a.name === x);
    {
      const st = ERM.logicalState(W, 'L1'); const mm = st.model;
      const age = attrOf(byName(mm, n.Member), n.age); age.derived = true; age.removed = true;
      const fr = attrOf(byName(mm, n.Lesson), n.free); fr.derived = true; fr.removed = false;
      st.decisions = { [age.id]: L.decisions.age, [fr.id]: L.decisions.free };
    }
    {
      const st = ERM.logicalState(W, 'L2'); const mm = st.model;
      const gM = mm.generalizations.find((g) => byName(mm, n.Member).id === g.parent);
      const gI = mm.generalizations.find((g) => byName(mm, n.Instructor).id === g.parent);
      st.decisions = { [gM.id]: { s: 'children-into-parent', label: `${n.Member} → ${n.Minor}` }, [gI.id]: { s: 'children-into-parent', label: `${n.Instructor} → ${n.Employee}, ${n.Contractor}` } };
      ERM.childrenIntoParent(mm, gM.id);
      ERM.childrenIntoParent(mm, gI.id);
    }
    {
      const st = ERM.logicalState(W, 'L3'); const mm = st.model;
      const a = attrOf(byName(mm, n.Member), n.address);
      st.decisions = { [a.id]: { s: 'split', label: `${n.Member}.${n.address} (${n.street}, ${n.number}, ${n.postcode}, ${n.city})` } };
      ERM.compositeSplit(mm, a.id, '');
    }
    {
      const st = ERM.logicalState(W, 'L4'); const mm = st.model;
      const q = attrOf(byName(mm, n.Instructor), n.qualification);
      st.decisions = { [q.id]: { s: n.Qualification, label: `${n.Instructor}.${n.qualification} (1,N)` } };
      ERM.multiToEntity(mm, q.id, n.Qualification, n.has);
      const qe = byName(mm, n.Qualification); qe.x = 880; qe.y = 420; qe.attrs[0].name = n.qualName;
    }
    {
      const st = ERM.logicalState(W, 'L5'); const mm = st.model; st.decisions = {};
      const pick = (x, c) => { const e = byName(mm, x); st.decisions[e.id] = { s: String(c), label: x }; ERM.choosePK(mm, e.id, c); };
      pick(n.Member, 1); pick(n.Instructor, 1); pick(n.Course, 1); pick(n.Room, 1); pick(n.Lesson, 1); pick(n.Qualification, 'ID');
    }
    W.notes = L.notes;
    return { id: L.id, family: 'sports-centre', order: 1, lang, title: L.title, source: L.source, text: TEXT, operations: L.operations, published: true, updated: '2026-12-16', solution: W };
  };
};
