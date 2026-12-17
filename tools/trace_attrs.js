// Reference solution of step 5.1 (attributes in the text) for the sample traces.
// For each trace: the links between two entities that have data of their own (they are not glossary terms:
// name and the keys of the two terms) and, for each attribute, its owner (term key or link key),
// its name (as in the conceptual schema), the passages of the text that name it and the synonyms.
// A passage "words@anchor" is searched after the first occurrence of "anchor"; an attribute with no
// passage is an attribute added by the designer (not in the trace).
// Used by tools/build_traces.js.
const SPEC = {
  'summer-courses-it': {
    note: 'Nel testo: il giudizio finale non è un dato dello studente ma della sua partecipazione passata a un corso, quindi è un attributo della relazione Partecipazione passata (aggiunta al glossario); nello schema si chiama voto, «giudizio finale» è un sinonimo. Il luogo appartiene all\'edizione. Gli id di Edizione e Docente non sono nella traccia: sono attributi aggiunti.',
    rels: { pastAtt: ['ha_frequentato', 'student', 'edition'] },
    attrs: [
      ['student', 'matricola', ['matricola']],
      ['student', 'cf', ['codice fiscale']],
      ['student', 'cognome', ['cognome']],
      ['student', 'eta', ['età']],
      ['student', 'sesso', ['sesso']],
      ['student', 'classe', ['classe@sesso']],
      ['student', 'sezione', ['sezione']],
      ['student', 'telefono', ['numero di telefono']],
      ['pastAtt', 'voto', ['giudizio finale'], 'giudizio finale'],
      ['extStudent', 'scuola_prov', ['scuola di provenienza']],
      ['course', 'codice', ['codice@I corsi hanno']],
      ['course', 'titolo', ['titolo']],
      ['course', 'classe', ['classe@titolo']],
      ['edition', 'luogo', ['luogo@titolo']],
      ['edition', 'data_inizio', ['date di inizio']],
      ['edition', 'data_fine', ['fine@date di inizio']],
      ['edition', 'numero_partecipanti', ['numero di partecipanti']],
      ['edition', 'id', []],
      ['teacher', 'cognome', ['cognome@Per gli insegnanti']],
      ['teacher', 'eta', ['età@Per gli insegnanti']],
      ['teacher', 'luogo_di_nascita', ['luogo dove sono nati']],
      ['teacher', 'recapiti_telefonici', ['recapiti telefonici']],
      ['teacher', 'id', []]
    ]
  },
  'summer-courses-en': {
    note: 'In the text: the final mark is not data of the student but of their past attendance of a course, so it is an attribute of the Past attendance relationship (added to the glossary). The place belongs to the edition. The ids of Edition and Teacher are not in the trace: they are added attributes.',
    rels: { pastAtt: ['attended', 'student', 'edition'] },
    attrs: [
      ['student', 'student_number', ['student number']],
      ['student', 'tax_code', ['tax code']],
      ['student', 'surname', ['surname']],
      ['student', 'age', ['age']],
      ['student', 'sex', ['sex']],
      ['student', 'class', ['class@sex']],
      ['student', 'section', ['section']],
      ['student', 'phone', ['phone number']],
      ['pastAtt', 'mark', ['final mark']],
      ['extStudent', 'previous_school', ['school they come from']],
      ['course', 'code', ['code@The courses have']],
      ['course', 'title', ['title']],
      ['course', 'class', ['class@title']],
      ['edition', 'place', ['place@title']],
      ['edition', 'start_date', ['start@different']],
      ['edition', 'end_date', ['end dates']],
      ['edition', 'participants_count', ['numbers of participants'], 'number of participants'],
      ['edition', 'id', []],
      ['teacher', 'surname', ['surname@For the teachers']],
      ['teacher', 'age', ['age@For the teachers']],
      ['teacher', 'place_of_birth', ['place where they were born']],
      ['teacher', 'phone_numbers', ['phone numbers']],
      ['teacher', 'id', []]
    ]
  },
  'sports-centre-it': {
    note: 'Nel testo: la data di iscrizione non è un dato dell\'iscritto né del corso ma della loro relazione: è un attributo di Iscrizione, aggiunta al glossario. La data della prenotazione e «se il socio si è poi presentato» (presente) sono attributi di Prenotazione. «Nominativo» e «telefono» del genitore appartengono a Iscritto minorenne. L\'id di Lezione non è nella traccia: è un attributo aggiunto.',
    rels: { enrol: ['iscrizione', 'member', 'course'], booking: ['prenotazione', 'member', 'lesson'] },
    attrs: [
      ['member', 'numero_tessera', ['numero di tessera']],
      ['member', 'codice_fiscale', ['codice fiscale']],
      ['member', 'nome', ['nome']],
      ['member', 'cognome', ['cognome']],
      ['member', 'data_nascita', ['data di nascita']],
      ['member', 'eta', ['età']],
      ['member', 'indirizzo', ['indirizzo']],
      ['member', 'via', ['via']],
      ['member', 'civico', ['numero civico']],
      ['member', 'cap', ['CAP']],
      ['member', 'citta', ['città']],
      ['member', 'email', ['email']],
      ['minor', 'nominativo_genitore', ['nominativo']],
      ['minor', 'telefono_genitore', ['telefono@nominativo']],
      ['course', 'codice', ['codice@Il centro propone']],
      ['course', 'nome', ['nome@Il centro propone']],
      ['course', 'livello', ['livello']],
      ['course', 'descrizione', ['descrizione']],
      ['enrol', 'data_iscrizione', ['data di iscrizione']],
      ['instructor', 'matricola', ['matricola']],
      ['instructor', 'codice_fiscale', ['codice fiscale@Gli istruttori']],
      ['instructor', 'nome', ['nome@Gli istruttori']],
      ['instructor', 'cognome', ['cognome@Gli istruttori']],
      ['instructor', 'qualifica', ['qualifiche']],
      ['employee', 'data_assunzione', ['data di assunzione']],
      ['employee', 'stipendio_mensile', ['stipendio mensile']],
      ['contractor', 'partita_iva', ['partita IVA']],
      ['contractor', 'tariffa_oraria', ['tariffa oraria']],
      ['room', 'numero', ['numero@Le sale']],
      ['room', 'nome', ['nome@Le sale']],
      ['room', 'capienza', ['capienza massima']],
      ['lesson', 'data_ora', ['data e ora']],
      ['lesson', 'posti_liberi', ['numero di posti ancora liberi']],
      ['lesson', 'id', []],
      ['booking', 'data_prenotazione', ['data in cui è stata fatta']],
      ['booking', 'presente', ['se il socio si è poi presentato']]
    ]
  },
  'sports-centre-en': {
    note: 'In the text: the enrolment date is data neither of the member nor of the course but of their relationship: it is an attribute of Enrolment, added to the glossary. The booking date and «whether the member then turned up» (turned_up) are attributes of Booking. The parent\'s name and phone number belong to Minor member. The id of Lesson is not in the trace: it is an added attribute.',
    rels: { enrol: ['enrolment', 'member', 'course'], booking: ['booking', 'member', 'lesson'] },
    attrs: [
      ['member', 'card_number', ['card number']],
      ['member', 'tax_code', ['tax code']],
      ['member', 'first_name', ['first name']],
      ['member', 'last_name', ['last name']],
      ['member', 'birth_date', ['date of birth']],
      ['member', 'age', ['age']],
      ['member', 'address', ['address']],
      ['member', 'street', ['street']],
      ['member', 'house_number', ['house number']],
      ['member', 'postcode', ['postcode']],
      ['member', 'city', ['city']],
      ['member', 'email', ['email']],
      ['minor', 'parent_name', ['name@who are minors']],
      ['minor', 'parent_phone', ['phone number@who are minors']],
      ['course', 'code', ['code@offers several']],
      ['course', 'name', ['name@offers several']],
      ['course', 'level', ['level']],
      ['course', 'description', ['description']],
      ['enrol', 'enrolment_date', ['enrolment date']],
      ['instructor', 'staff_number', ['staff number']],
      ['instructor', 'tax_code', ['tax code@Instructors have']],
      ['instructor', 'first_name', ['first name@Instructors have']],
      ['instructor', 'last_name', ['last name@Instructors have']],
      ['instructor', 'qualification', ['qualifications']],
      ['employee', 'hire_date', ['hire date']],
      ['employee', 'monthly_salary', ['monthly salary']],
      ['contractor', 'vat_number', ['VAT number']],
      ['contractor', 'hourly_rate', ['hourly rate']],
      ['room', 'number', ['number@The rooms']],
      ['room', 'name', ['name@The rooms']],
      ['room', 'capacity', ['maximum capacity']],
      ['lesson', 'starts_at', ['date and time'], 'date and time'],
      ['lesson', 'free_places', ['number of places still free']],
      ['lesson', 'id', []],
      ['booking', 'booking_date', ['date it was made']],
      ['booking', 'turned_up', ['whether the member then turned up']]
    ]
  },
  'educational-games-2023-it': {
    note: 'Nel testo: la data di inserimento di un gioco in una classe e la data di iscrizione di uno studente a una classe sono attributi delle relazioni Inclusione e Iscrizione, aggiunte al glossario; punteggio e commento sono attributi della relazione Feedback. «Recapiti telefonici» diventa l\'attributo telefono (1,N). L\'id di Moneta non è nella traccia: è un attributo aggiunto.',
    rels: { enrol: ['iscrizione', 'student', 'vclass'], incl: ['inclusione', 'vclass', 'game'], feedback: ['feedback', 'student', 'game'] },
    attrs: [
      ['user', 'username', ['username']],
      ['user', 'email', ['email']],
      ['user', 'password', ['password']],
      ['user', 'nome', ['nome']],
      ['user', 'cognome', ['cognome']],
      ['user', 'data_nascita', ['data di nascita']],
      ['user', 'indirizzo', ['indirizzo di residenza']],
      ['user', 'via', ['via']],
      ['user', 'civico', ['numero civico']],
      ['user', 'cap', ['CAP']],
      ['user', 'citta', ['città']],
      ['teacher', 'telefono', ['recapiti telefonici'], 'recapito telefonico'],
      ['student', 'codice_fiscale', ['codice fiscale']],
      ['student', 'eta', ['età']],
      ['student', 'email_genitore', ['email di un genitore']],
      ['vclass', 'nome', ['nome@classi virtuali']],
      ['vclass', 'materia', ['materia di pertinenza']],
      ['vclass', 'data_creazione', ['data di creazione']],
      ['vclass', 'codice_iscrizione', ['codice iscrizione']],
      ['vclass', 'numero_iscritti', ['numero degli studenti iscritti']],
      ['topic', 'nome', ['nome@argomenti prestabiliti']],
      ['topic', 'descrizione', ['breve descrizione']],
      ['game', 'codice', ['codice@Per ogni videogioco']],
      ['game', 'titolo', ['titolo']],
      ['game', 'descrizione_breve', ['descrizione breve']],
      ['game', 'descrizione_estesa', ['descrizione estesa']],
      ['game', 'monete_max', ['numero di monete virtuali']],
      ['game', 'immagine', ['immagini']],
      ['premium', 'costo_licenza', ['costo annuale della licenza']],
      ['premium', 'data_scadenza', ['data di scadenza']],
      ['incl', 'data_inserimento', ['data in cui il gioco è stato inserito']],
      ['enrol', 'data_iscrizione', ['data di iscrizione']],
      ['coin', 'numero_traguardo', ['numero del traguardo raggiunto']],
      ['coin', 'data_ora', ["data e l'ora"]],
      ['coin', 'id', []],
      ['feedback', 'punteggio', ['punteggio']],
      ['feedback', 'commento', ['commento']]
    ]
  },
  'educational-games-2023-en': {
    note: 'In the text: the date a game is added to a class and the date a student enrols in a class are attributes of the Inclusion and Enrolment relationships, added to the glossary; score and comment are attributes of the Feedback relationship. «Phone numbers» becomes the phone attribute (1,N). The id of Coin is not in the trace: it is an added attribute.',
    rels: { enrol: ['enrolment', 'student', 'vclass'], incl: ['inclusion', 'vclass', 'game'], feedback: ['feedback', 'student', 'game'] },
    attrs: [
      ['user', 'username', ['username']],
      ['user', 'email', ['email']],
      ['user', 'password', ['password']],
      ['user', 'first_name', ['first name']],
      ['user', 'last_name', ['last name']],
      ['user', 'birth_date', ['date of birth']],
      ['user', 'address', ['home address']],
      ['user', 'street', ['street']],
      ['user', 'house_number', ['house number']],
      ['user', 'postcode', ['postcode']],
      ['user', 'city', ['city']],
      ['teacher', 'phone', ['phone numbers'], 'phone number'],
      ['student', 'tax_code', ['tax code']],
      ['student', 'age', ['age']],
      ['student', 'parent_email', ['email of a parent']],
      ['vclass', 'name', ['name@virtual classes']],
      ['vclass', 'subject', ['subject@identified by']],
      ['vclass', 'creation_date', ['creation date']],
      ['vclass', 'enrolment_code', ['enrolment code']],
      ['vclass', 'enrolled_count', ['number of enrolled students']],
      ['topic', 'name', ['name@predefined topics']],
      ['topic', 'description', ['short description']],
      ['game', 'code', ['code@Each video game has']],
      ['game', 'title', ['title']],
      ['game', 'short_description', ['short description@Each video game has']],
      ['game', 'long_description', ['long description']],
      ['game', 'max_coins', ['number of virtual coins']],
      ['game', 'image', ['images']],
      ['premium', 'licence_cost', ['annual licence cost']],
      ['premium', 'expiry_date', ['expiry date']],
      ['incl', 'added_on', ['date on which the game was added to the class']],
      ['enrol', 'enrolment_date', ['enrolment date']],
      ['coin', 'milestone_number', ['number of the milestone reached']],
      ['coin', 'collected_at', ['date and time of collection'], 'date and time'],
      ['coin', 'id', []],
      ['feedback', 'score', ['score']],
      ['feedback', 'comment', ['comment']]
    ]
  }
};

// adds the attribute catalogue and the passages to the solution of a trace
module.exports = (ERM, trace) => {
  const spec = SPEC[trace.id];
  if (!spec) return;
  const W = trace.solution, TEXT = trace.text;
  W.attrCatalog = []; W.attrMarks = []; W.attrRels = [];
  const used = W.terms.filter((x) => !x.parent).map((x) => x.color);
  const own = {};
  Object.entries(spec.rels).forEach(([k, [name, a, b]]) => {
    const color = ERM.COLORS.slice().reverse().find((c) => !used.includes(c)); used.push(color);
    if (!W.terms.some((x) => x.id === 't_' + a) || !W.terms.some((x) => x.id === 't_' + b)) throw new Error(`${trace.id}: link ${k} between unknown terms`);
    const r = { id: 'r_' + k, name, a: 't_' + a, b: 't_' + b, color };
    W.attrRels.push(r); own[k] = r.id;
  });
  const taken = new Array(TEXT.length).fill(false);
  W.highlights.forEach((x) => { /* glossary words may contain attribute words: they stay separate layers */ });
  spec.attrs.forEach(([owner, name, passages, synonyms]) => {
    if (!own[owner] && !W.terms.some((x) => x.id === 't_' + owner)) throw new Error(`${trace.id}: no term ${owner}`);
    const a = { id: ERM.uid('c'), name, owner: own[owner] || 't_' + owner, synonyms: synonyms || '' };
    W.attrCatalog.push(a);
    passages.forEach((p) => {
      const [words, anchor] = p.split('@');
      const from = anchor ? TEXT.indexOf(anchor) : 0;
      if (from < 0) throw new Error(`${trace.id}: anchor not found: ${anchor}`);
      const re = new RegExp('(?<![\\p{L}])' + words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+') + '(?![\\p{L}])', 'giu');
      re.lastIndex = from;
      let m;
      while ((m = re.exec(TEXT))) {
        const s = m.index, e = s + m[0].length;
        let free = true; for (let i = s; i < e; i++) if (taken[i]) free = false;
        if (!free) continue;
        for (let i = s; i < e; i++) taken[i] = true;
        W.attrMarks.push({ id: ERM.uid('m'), start: s, end: e, attr: a.id });
        return;
      }
      throw new Error(`${trace.id}: passage not found: ${p}`);
    });
  });
  W.attrMarks.sort((x, y) => x.start - y.start);
  if (spec.note) W.notes.C5 = spec.note + ' ' + (W.notes.C5 || '');
};
