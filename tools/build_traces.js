// Generates traces/traces.js with the sample trace in every language, with its complete reference solution.
// Usage: node tools/build_traces.js
const fs = require('fs');
const path = require('path');
const ERM = require('../js/model.js');

let seq = 0;
ERM.uid = (p = 'x') => p + 'S' + (++seq).toString(36);

/* ===================================================================== */
/* Language data                                                         */
/* ===================================================================== */
const D = {};

D.it = {
  id: 'educational-games-2023-it', title: 'Piattaforma di educational games', source: 'Adattata da Esame di Stato 2023 – Informatica (A038), prima parte',
  text: `Una scuola vuole progettare una piattaforma web per la fruizione di educational games, ovvero videogiochi in ambito educativo, per migliorare l'apprendimento nelle varie materie.
Gli utenti della piattaforma sono docenti oppure studenti: ogni utente appartiene a una sola delle due categorie. Di ogni utente si memorizzano lo username e l'email, entrambi univoci, la password, il nome, il cognome, la data di nascita e l'indirizzo di residenza, composto da via, numero civico, CAP e città. Dei docenti interessano anche uno o più recapiti telefonici. Degli alunni si registrano il codice fiscale, l'età e, solo per i minorenni, l'email di un genitore.
Ciascun docente, una volta completata la registrazione, può creare una o più classi virtuali, ognuna identificata da un nome e da una materia di pertinenza (es. 3B, matematica). Per ogni classe si memorizzano anche la data di creazione e il codice iscrizione (link o QR-code) che il docente condivide con i propri studenti; il codice può essere rigenerato dal docente in qualsiasi momento. Per ogni classe si vuole conoscere il numero degli studenti iscritti.
Nella piattaforma è presente il catalogo dei videogiochi didattici, classificati in base a un elenco di argomenti prestabiliti (es. triangoli, legge di Ohm, verismo), ognuno dei quali ha un nome e una breve descrizione. Per ogni videogioco sono presenti un codice, un titolo, una descrizione breve di massimo 160 caratteri, una descrizione estesa, il numero di monete virtuali che si possono raccogliere all'interno del gioco e fino a tre immagini. Alcuni giochi sono premium: per questi si memorizzano anche il costo annuale della licenza e la data di scadenza; gli altri giochi non hanno informazioni aggiuntive. Un videogioco può essere propedeutico ad altri videogiochi: ad esempio "Frazioni 1" va svolto prima di "Frazioni 2".
Ciascun docente può selezionare uno o più videogiochi del catalogo per includerli in una propria classe virtuale; si memorizza la data in cui il gioco è stato inserito nella classe.
Uno studente si iscrive alle classi cui è stato invitato tramite il relativo codice iscrizione e si memorizza la data di iscrizione. All'interno di ciascuna classe l'alunno trova i link ai videogiochi proposti dal docente. Svolgendo un videogioco, lo studente raccoglie sequenzialmente delle monete tramite quiz o attività da completare: una moneta è un riconoscimento assegnato al raggiungimento di un traguardo educativo. Per ogni moneta raccolta si registrano lo studente, il gioco, la classe in cui il gioco è stato svolto, il numero del traguardo raggiunto, la data e l'ora della raccolta.
Gli studenti possono inoltre lasciare un feedback sui videogiochi, costituito da un punteggio da 1 a 5 e da un commento di massimo 160 caratteri.
Attraverso il numero di monete raccolte da uno studente in ciascun videogioco di una classe si determina una classifica per ciascun gioco e una classifica generale comprensiva di tutti i giochi della classe, che il docente consulta per seguire l'andamento degli studenti.`,
  operations: [
    'Accesso alla piattaforma con username e password (operazione molto frequente).',
    'Elenco in ordine alfabetico dei giochi classificati per uno specifico argomento.',
    'Classifica degli studenti di una classe virtuale in base alle monete raccolte in un certo gioco.',
    'Classifica generale degli studenti di una classe virtuale in base alle monete raccolte in tutti i giochi della classe.',
    'Numero di classi in cui è utilizzato ciascun videogioco del catalogo.',
    'Home del docente: elenco delle sue classi con il numero di studenti iscritti (eseguita moltissime volte al giorno).',
    'Punteggio medio dei feedback ricevuti da ciascun videogioco.'
  ],
  // glossary: the main terms (future main entities); the classifications only in the highlighting key
  terms: {
    user: ['Utente', 'Docente, Studente, Alunno', 'Persona registrata alla piattaforma: un docente oppure uno studente.', ['utenti', 'utente']],
    teacher: ['Docente', '', '', ['docenti', 'docente']],
    student: ['Studente', '', '', ['studenti', 'studente', 'alunni', 'alunno']],
    vclass: ['Classe virtuale', 'Classe', 'Gruppo di studenti creato da un docente per una materia (es. 3B matematica).', ['classi virtuali', 'classe virtuale', 'classi', 'classe']],
    game: ['Videogioco', 'Gioco, Educational game, Videogioco didattico, Premium', 'Gioco educativo presente nel catalogo della piattaforma.', ['educational games', 'videogiochi', 'videogioco', 'giochi', 'gioco']],
    premium: ['Premium', '', '', ['premium']],
    topic: ['Argomento', '', 'Tema prestabilito con cui sono classificati i videogiochi (es. legge di Ohm).', ['argomenti']],
    coin: ['Moneta', 'Riconoscimento', 'Riconoscimento raccolto da uno studente in un gioco di una classe al raggiungimento di un traguardo.', ['monete', 'moneta']]
  },
  // structured text: for each main term classifications, data and links (data of a link in brackets)
  structured: {
    user: ['docenti\nstudenti', 'username (univoco)\nemail (univoca)\npassword\nnome\ncognome\ndata di nascita\nindirizzo di residenza (via, numero civico, CAP, città)\nrecapiti telefonici, uno o più (docente)\ncodice fiscale (studente)\netà (studente)\nemail di un genitore, solo minorenni (studente)', 'Classi virtuali\n- classi create (docente)\n- classi a cui si iscrive (studente) (data di iscrizione)\nVideogiochi\n- videogiochi valutati (studente) (punteggio, commento)\nMonete\n- monete raccolte (studente)'],
    vclass: ['', 'nome\nmateria\ndata di creazione\ncodice iscrizione (può essere rigenerato)\nnumero di studenti iscritti', 'Utenti\n- docente che la crea\n- studenti iscritti\nVideogiochi\n- videogiochi inclusi (data di inserimento)\nMonete\n- monete raccolte nella classe'],
    game: ['premium', 'codice\ntitolo\ndescrizione breve (max 160 caratteri)\ndescrizione estesa\nnumero di monete virtuali\nimmagini, fino a tre\ncosto annuale della licenza (premium)\ndata di scadenza (premium)', 'Argomenti\n- argomenti con cui è classificato\nVideogiochi\n- videogiochi di cui è propedeutico\nClassi virtuali\n- classi in cui è incluso\nMonete\n- monete raccolte nel gioco'],
    topic: ['', 'nome\nbreve descrizione', 'Videogiochi\n- videogiochi classificati'],
    coin: ['', 'numero del traguardo raggiunto\ndata e ora della raccolta', "Utenti\n- studente che la raccoglie\nVideogiochi\n- videogioco in cui è raccolta\nClassi virtuali\n- classe in cui è svolto il gioco"]
  },
  n: { // names in the schema
    User: 'Utente', Teacher: 'Docente', Student: 'Studente', VClass: 'Classe virtuale', Coin: 'Moneta', Game: 'Videogioco', Premium: 'Premium', Topic: 'Argomento', Phone: 'Telefono', Image: 'Immagine',
    username: 'username', email: 'email', password: 'password', first: 'nome', last: 'cognome', birth: 'data_nascita', address: 'indirizzo', street: 'via', number: 'civico', postcode: 'cap', city: 'citta',
    phone: 'telefono', phoneNumber: 'numero', taxcode: 'codice_fiscale', age: 'eta', parentEmail: 'email_genitore',
    code: 'codice_iscrizione', cname: 'nome', subject: 'materia', created: 'data_creazione', enrolled: 'numero_iscritti',
    id: 'id', milestone: 'numero_traguardo', when: 'data_ora',
    gcode: 'codice', title: 'titolo', short: 'descrizione_breve', long: 'descrizione_estesa', maxCoins: 'monete_max', image: 'immagine', imageFile: 'percorso_file',
    licence: 'costo_licenza', expiry: 'data_scadenza', tname: 'nome', tdesc: 'descrizione',
    creates: 'creazione', enrolment: 'iscrizione', enrolDate: 'data_iscrizione', inclusion: 'inclusione', addedOn: 'data_inserimento', classification: 'classificazione', prerequisite: 'propedeuticita',
    feedback: 'feedback', score: 'punteggio', comment: 'commento', collection: 'raccolta', earnedIn: 'assegnazione', playedIn: 'contesto', has: 'possiede', shows: 'possiede', type: 'tipo'
  },
  decisions: {
    age: "Derivabile da data_nascita (attributo della stessa entità). Eliminato: l'età cambia ogni anno, la data di nascita è stabile.",
    enrolled: "Derivabile contando le occorrenze di «iscrizione». Mantenuto: l'operazione «home del docente» lo usa moltissime volte, conviene non ricalcolarlo ogni volta (più memoria, meno tempo)."
  },
  notes: {
    C1: 'Cinque termini principali, ognuno con un colore: Utente, Classe virtuale, Videogioco (sinonimi gioco, educational game), Argomento, Moneta. Le classificazioni hanno lo stesso colore del termine e un simbolo diverso (sottolineatura ondulata): docenti e studenti (alunni) per Utente, premium per Videogioco; nel glossario finiscono tra i sinonimi. Feedback e classifica non sono termini principali: il feedback è un collegamento con dati propri tra studente e videogioco, la classifica si calcola.',
    C2: 'Le entità sono i termini principali con un elenco di proprietà, più le loro classificazioni (Docente, Studente; Premium). Moneta è un\'entità: ha dati propri (traguardo, data e ora) e lega studente, gioco e classe, che altrimenti sarebbero una relazione N-aria (da evitare). La classifica è un dato derivato: si ottiene contando le monete.',
    C3: 'Per ogni termine principale: classificazioni, dati (anche quelli di una sola classificazione, con la classificazione tra parentesi) e collegamenti, con i dati del collegamento tra parentesi. Rileggendo la traccia (3.1) ogni frase deve trovare posto: per esempio «il codice può essere rigenerato» servirà al passo L5 per scartare codice_iscrizione come chiave. Le operazioni richieste non aggiungono dati: si controlla che quelli che usano siano già nella traccia strutturata.',
    C4: 'Utente → Docente, Studente è TOTALE (triangolo pieno): ogni utente appartiene a una delle due categorie. Videogioco → Premium è PARZIALE (triangolo vuoto): ci sono giochi che non sono premium.',
    C5: 'Nel testo: la data di inserimento di un gioco in una classe, la data di iscrizione di uno studente a una classe, punteggio e commento del feedback non sono dati di un\'entità ma del legame tra due entità: si segnano «da assegnare a una relazione» e nel passo 6 diventano attributi di inclusione, iscrizione e feedback. «Recapiti telefonici» diventa l\'attributo telefono (1,N). L\'id di Moneta non è nella traccia: è un attributo artificiale. Nello schema: indirizzo è composto (via, civico, cap, citta); telefono (1,N) e immagine (0,3) sono multivalore; email_genitore è opzionale (0,1). Utente ha due identificatori (username, email) e Studente ne aggiunge un terzo (codice_fiscale): nel modello concettuale si indicano tutti. Moneta non ha un identificatore naturale: si introduce un id artificiale.',
    C6: 'Per le relazioni si usano sostantivi. Le monete collegano studente, gioco e classe: invece di una relazione ternaria si usa l\'entità Moneta con tre relazioni binarie in cui partecipa (1,1): raccolta, assegnazione, contesto. Propedeuticità è una relazione ricorsiva su Videogioco. Iscrizione, inclusione e feedback hanno attributi propri.',
    L1: "eta → eliminata (derivabile da data_nascita, valore non stabile). numero_iscritti → mantenuto per ottimizzare l'operazione più frequente (home del docente), a costo di più memoria e di doverlo aggiornare a ogni iscrizione.",
    L2: "Utente: accorpamento del padre nei figli. Docente e Studente hanno relazioni diverse, quindi accorparli in Utente lo \"sporcherebbe\" con molti attributi nulli. La gerarchia è totale, quindi non si perdono occorrenze. Premium: accorpamento dei figli nel padre. Il figlio ha solo due attributi, che diventano opzionali (0,1), e si aggiunge \"tipo\". La gerarchia è parziale, quindi tipo può valere anche 'videogioco'.",
    L3: 'Indirizzo viene separato in via, civico, cap e citta: le statistiche per città o CAP sono plausibili e sono campi con domini diversi.',
    L4: "telefono (1,N) diventa l'entità Telefono collegata con \"possiede\" (Docente 1,N – Telefono 1,1). immagine (0,3) diventa l'entità Immagine collegata con \"possiede\" (Videogioco 0,3 – Immagine 1,1).",
    L5: "Docente e Studente: username (usato dall'operazione di accesso, la più frequente); email e codice_fiscale restano UNIQUE. Classe virtuale: il codice iscrizione può essere rigenerato (valore non stabile nel tempo), quindi si introduce un ID. Immagine: il percorso del file può cambiare, quindi si usa un ID. Moneta aveva già un id artificiale."
  }
};

D.en = {
  id: 'educational-games-2023-en', title: 'Educational games platform', source: 'Adapted from the Italian State exam 2023 – Computer science (A038), part one',
  text: `A school wants to design a web platform for playing educational games, that is video games used for learning, to improve learning in the various subjects.
The users of the platform are either teachers or students: each user belongs to only one of the two categories. For each user the platform stores the username and the email, both unique, the password, the first name, the last name, the date of birth and the home address, made up of street, house number, postcode and city. For teachers one or more phone numbers are also needed. For pupils the platform records the tax code, the age and, only for minors, the email of a parent.
Each teacher, once registered, can create one or more virtual classes, each identified by a name and a subject (e.g. 3B, mathematics). For each class the platform also stores the creation date and the enrolment code (link or QR code) that the teacher shares with their students; the teacher can regenerate the code at any time. For each class the number of enrolled students must be known.
The platform contains the catalogue of educational video games, classified according to a list of predefined topics (e.g. triangles, Ohm's law, realism), each with a name and a short description. Each video game has a code, a title, a short description of at most 160 characters, a long description, the number of virtual coins that can be collected in the game and up to three images. Some games are premium: for these the annual licence cost and the expiry date are also stored; the other games have no additional information. A video game can be a prerequisite of other video games: for example "Fractions 1" must be played before "Fractions 2".
Each teacher can select one or more video games from the catalogue to include them in one of their virtual classes; the date on which the game was added to the class is stored.
A student enrols in the classes they have been invited to through the related enrolment code, and the enrolment date is stored. Inside each class the pupil finds the links to the video games proposed by the teacher. By playing a video game, the student collects coins one after another through quizzes or activities to complete: a coin is an award given when an educational milestone is reached. For each coin collected the platform records the student, the game, the class in which the game was played, the number of the milestone reached, and the date and time of collection.
Students can also leave feedback on the video games, made of a score from 1 to 5 and a comment of at most 160 characters.
From the number of coins collected by a student in each video game of a class, the platform works out a ranking for each game and an overall ranking covering all the games of the class, which the teacher checks to follow the students' progress.`,
  operations: [
    'Log in to the platform with username and password (very frequent operation).',
    'Alphabetical list of the games classified under a given topic.',
    'Ranking of the students of a virtual class by the coins collected in a given game.',
    'Overall ranking of the students of a virtual class by the coins collected in all the games of the class.',
    'Number of classes in which each video game of the catalogue is used.',
    "Teacher's home page: list of their classes with the number of enrolled students (run very many times a day).",
    'Average feedback score received by each video game.'
  ],
  terms: {
    user: ['User', 'Teacher, Student, Pupil', 'Person registered on the platform: either a teacher or a student.', ['users', 'user']],
    teacher: ['Teacher', '', '', ['teachers', 'teacher']],
    student: ['Student', '', '', ['students', 'student', 'pupils', 'pupil']],
    vclass: ['Virtual class', 'Class', 'Group of students created by a teacher for a subject (e.g. 3B mathematics).', ['virtual classes', 'virtual class', 'classes', 'class']],
    game: ['Video game', 'Game, Educational game, Premium', 'Educational game in the catalogue of the platform.', ['educational games', 'video games', 'video game', 'games', 'game']],
    premium: ['Premium', '', '', ['premium']],
    topic: ['Topic', '', "Predefined theme used to classify the video games (e.g. Ohm's law).", ['topics']],
    coin: ['Coin', 'Award', 'Award collected by a student in a game of a class when a milestone is reached.', ['coins', 'coin']]
  },
  structured: {
    user: ['teachers\nstudents', 'username (unique)\nemail (unique)\npassword\nfirst name\nlast name\ndate of birth\nhome address (street, house number, postcode, city)\nphone numbers, one or more (teacher)\ntax code (student)\nage (student)\nemail of a parent, minors only (student)', 'Virtual classes\n- classes created (teacher)\n- classes they enrol in (student) (enrolment date)\nVideo games\n- video games rated (student) (score, comment)\nCoins\n- coins collected (student)'],
    vclass: ['', 'name\nsubject\ncreation date\nenrolment code (can be regenerated)\nnumber of enrolled students', 'Users\n- teacher who creates it\n- enrolled students\nVideo games\n- video games included (date added)\nCoins\n- coins collected in the class'],
    game: ['premium', 'code\ntitle\nshort description (max 160 characters)\nlong description\nnumber of virtual coins\nimages, up to three\nannual licence cost (premium)\nexpiry date (premium)', 'Topics\n- topics it is classified under\nVideo games\n- video games it is a prerequisite of\nVirtual classes\n- classes it is included in\nCoins\n- coins collected in the game'],
    topic: ['', 'name\nshort description', 'Video games\n- video games classified'],
    coin: ['', 'number of the milestone reached\ndate and time of collection', 'Users\n- student who collects it\nVideo games\n- video game it is collected in\nVirtual classes\n- class in which the game is played']
  },
  n: {
    User: 'User', Teacher: 'Teacher', Student: 'Student', VClass: 'Virtual class', Coin: 'Coin', Game: 'Video game', Premium: 'Premium', Topic: 'Topic', Phone: 'Phone', Image: 'Image',
    username: 'username', email: 'email', password: 'password', first: 'first_name', last: 'last_name', birth: 'birth_date', address: 'address', street: 'street', number: 'house_number', postcode: 'postcode', city: 'city',
    phone: 'phone', phoneNumber: 'number', taxcode: 'tax_code', age: 'age', parentEmail: 'parent_email',
    code: 'enrolment_code', cname: 'name', subject: 'subject', created: 'creation_date', enrolled: 'enrolled_count',
    id: 'id', milestone: 'milestone_number', when: 'collected_at',
    gcode: 'code', title: 'title', short: 'short_description', long: 'long_description', maxCoins: 'max_coins', image: 'image', imageFile: 'file_path',
    licence: 'licence_cost', expiry: 'expiry_date', tname: 'name', tdesc: 'description',
    creates: 'creation', enrolment: 'enrolment', enrolDate: 'enrolment_date', inclusion: 'inclusion', addedOn: 'added_on', classification: 'classification', prerequisite: 'prerequisite',
    feedback: 'feedback', score: 'score', comment: 'comment', collection: 'collection', earnedIn: 'award', playedIn: 'context', has: 'has', shows: 'has', type: 'type'
  },
  decisions: {
    age: 'Derivable from birth_date (attribute of the same entity). Removed: the age changes every year, the date of birth is stable.',
    enrolled: "Derivable by counting the occurrences of «enrolment». Kept: the «teacher's home page» operation uses it very many times, so it is better not to recompute it every time (more memory, less time)."
  },
  notes: {
    C1: 'Five main terms, each with a colour: User, Virtual class, Video game (synonyms game, educational game), Topic, Coin. The classifications have the same colour as the term and a different symbol (wavy underline): teachers and students (pupils) for User, premium for Video game; in the glossary they go among the synonyms. Feedback and ranking are not main terms: feedback is a link with data of its own between student and video game, the ranking is computed.',
    C2: 'The entities are the main terms with a list of properties, plus their classifications (Teacher, Student; Premium). Coin is an entity: it has its own data (milestone, date and time) and links student, game and class, which would otherwise be an N-ary relationship (to be avoided). The ranking is derived data: it is obtained by counting the coins.',
    C3: 'For each main term: classifications, data (also those of only one classification, with the classification in brackets) and links, with the data of the link in brackets. Reading the trace again (3.1), every sentence must find a place: for example «the teacher can regenerate the code» will be used in step L5 to rule out enrolment_code as a key. The required operations add no data: check that the data they use are already in the structured text.',
    C4: 'User → Teacher, Student is TOTAL (filled triangle): every user belongs to one of the two categories. Video game → Premium is PARTIAL (empty triangle): some games are not premium.',
    C5: 'In the text: the date a game is added to a class, the date a student enrols in a class, score and comment of the feedback are not data of an entity but of the link between two entities: they are marked «to be assigned to a relationship» and in step 6 they become attributes of inclusion, enrolment and feedback. «Phone numbers» becomes the attribute phone (1,N). The id of Coin is not in the trace: it is an artificial attribute. In the schema: address is composite (street, house_number, postcode, city); phone (1,N) and image (0,3) are multivalued; parent_email is optional (0,1). User has two identifiers (username, email) and Student adds a third one (tax_code): in the conceptual model they are all marked. Coin has no natural identifier: an artificial id is added.',
    C6: 'Relationships are named with nouns. Coins link student, game and class: instead of a ternary relationship the Coin entity is used, with three binary relationships in which it takes part (1,1): collection, award, context. Prerequisite is a recursive relationship on Video game. Enrolment, inclusion and feedback have their own attributes.',
    L1: "age → removed (derivable from birth_date, a value that is not stable). enrolled_count → kept to optimise the most frequent operation (teacher's home page), at the cost of more memory and of updating it at every enrolment.",
    L2: 'User: parent merged into the children. Teacher and Student have different relationships, so merging them into User would "dirty" it with many null attributes. The hierarchy is total, so no occurrence is lost. Premium: children merged into the parent. The child has only two attributes, which become optional (0,1), and "type" is added. The hierarchy is partial, so type can also be \'video_game\'.',
    L3: 'Address is split into street, house_number, postcode and city: statistics by city or postcode are plausible and the fields have different domains.',
    L4: 'phone (1,N) becomes the Phone entity linked by "has" (Teacher 1,N – Phone 1,1). image (0,3) becomes the Image entity linked by "has" (Video game 0,3 – Image 1,1).',
    L5: 'Teacher and Student: username (used by the login operation, the most frequent one); email and tax_code stay UNIQUE. Virtual class: the enrolment code can be regenerated (a value that is not stable over time), so an ID is added. Image: the file path can change, so an ID is used. Coin already had an artificial id.'
  }
};

/* ===================================================================== */
/* Builder                                                               */
/* ===================================================================== */
function build(lang) {
  const L = D[lang], n = L.n;
  ERM.names.type = n.type; ERM.names.id = n.id;
  const W = ERM.emptyWork(L.id);
  const C = ERM.COLORS;
  const look = {
    user: [C[0], 'solid', null, 'entity'], teacher: [C[0], 'wavy', 'user', 'entity'], student: [C[0], 'wavy', 'user', 'entity'],
    vclass: [C[1], 'solid', null, 'entity'], game: [C[2], 'solid', null, 'entity'], premium: [C[2], 'wavy', 'game', 'entity'],
    topic: [C[3], 'solid', null, 'entity'], coin: [C[4], 'solid', null, 'entity']
  };
  const links = { user: ['vclass', 'game', 'coin'], teacher: [], student: [], vclass: ['user', 'game', 'coin'], game: ['topic', 'vclass', 'coin'], premium: [], topic: ['game'], coin: ['user', 'game', 'vclass'] };
  const words = {};
  Object.entries(L.terms).forEach(([k, [name, synonyms, description, ws]]) => {
    const [color, style, parent, kind] = look[k];
    W.terms.push({ id: 't_' + k, name, color, style, parent: parent ? 't_' + parent : null, description, synonyms, links: links[k].map((x) => 't_' + x), kind });
    words[k] = ws;
  });
  // underlines: every occurrence of the words of each term (longest first)
  const TEXT = ERM.fullText({ text: L.text, operations: L.operations, lang });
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
  ERM.traceSentences({ text: L.text, operations: L.operations, lang }).forEach((s, i) => { W.coverage[i] = true; });

  // conceptual schema
  const m = W.conceptual;
  const A = ERM.newAttr;
  const ent = (name, x, y, attrs) => { const e = ERM.newEntity(name, x, y); e.attrs = attrs; m.entities.push(e); return e; };
  const user = ent(n.User, 260, 20, [
    A(n.username, { type: 'VARCHAR(30)', ident: 1 }),
    A(n.email, { type: 'VARCHAR(100)', ident: 2, constraint: "LIKE '%@%'" }),
    A(n.password, { type: 'VARCHAR(255)' }),
    A(n.first, { type: 'VARCHAR(50)' }),
    A(n.last, { type: 'VARCHAR(50)' }),
    A(n.birth, { type: 'DATE' }),
    A(n.address, { type: '', sub: [A(n.street, { type: 'VARCHAR(100)' }), A(n.number, { type: 'VARCHAR(10)' }), A(n.postcode, { type: 'CHAR(5)', constraint: "GLOB '[0-9][0-9][0-9][0-9][0-9]'" }), A(n.city, { type: 'VARCHAR(50)' })] })
  ]);
  const teacher = ent(n.Teacher, 60, 370, [A(n.phone, { type: 'VARCHAR(15)', max: 'N' })]);
  const student = ent(n.Student, 400, 370, [
    A(n.taxcode, { type: 'CHAR(16)', ident: 3 }),
    A(n.age, { type: 'INT', constraint: 'BETWEEN 10 AND 25' }),
    A(n.parentEmail, { type: 'VARCHAR(100)', min: 0 })
  ]);
  const vclass = ent(n.VClass, 40, 620, [
    A(n.code, { type: 'VARCHAR(20)', ident: 1 }),
    A(n.cname, { type: 'VARCHAR(20)' }),
    A(n.subject, { type: 'VARCHAR(50)' }),
    A(n.created, { type: 'DATE' }),
    A(n.enrolled, { type: 'INT', constraint: '>= 0' })
  ]);
  const coin = ent(n.Coin, 290, 780, [
    A(n.id, { type: 'INT', ident: 1, constraint: 'AUTO_INCREMENT' }),
    A(n.milestone, { type: 'INT', constraint: '> 0' }),
    A(n.when, { type: 'DATETIME' })
  ]);
  const game = ent(n.Game, 840, 460, [
    A(n.gcode, { type: 'VARCHAR(10)', ident: 1 }),
    A(n.title, { type: 'VARCHAR(100)' }),
    A(n.short, { type: 'VARCHAR(160)' }),
    A(n.long, { type: 'TEXT' }),
    A(n.maxCoins, { type: 'INT', constraint: '> 0' }),
    A(n.image, { type: 'VARCHAR(255)', min: 0, max: '3' })
  ]);
  const premium = ent(n.Premium, 850, 760, [
    A(n.licence, { type: 'DECIMAL(8,2)', constraint: '>= 0' }),
    A(n.expiry, { type: 'DATE' })
  ]);
  const topic = ent(n.Topic, 1180, 480, [
    A(n.tname, { type: 'VARCHAR(50)', ident: 1 }),
    A(n.tdesc, { type: 'VARCHAR(255)', min: 0 })
  ]);
  m.generalizations.push({ id: ERM.uid('g'), parent: user.id, children: [teacher.id, student.id], total: true });
  m.generalizations.push({ id: ERM.uid('g'), parent: game.id, children: [premium.id], total: false });
  const rel = (name, a, amin, amax, b, bmin, bmax, attrs = []) => {
    const r = ERM.newRel(name, a.id, b.id);
    r.ends[0].min = amin; r.ends[0].max = amax; r.ends[1].min = bmin; r.ends[1].max = bmax; r.attrs = attrs;
    m.relationships.push(r); return r;
  };
  rel(n.creates, teacher, 0, 'N', vclass, 1, '1');
  rel(n.enrolment, student, 0, 'N', vclass, 0, 'N', [A(n.enrolDate, { type: 'DATE' })]);
  rel(n.inclusion, vclass, 0, 'N', game, 0, 'N', [A(n.addedOn, { type: 'DATE' })]);
  rel(n.classification, game, 1, 'N', topic, 0, 'N');
  rel(n.prerequisite, game, 0, 'N', game, 0, 'N');
  rel(n.feedback, student, 0, 'N', game, 0, 'N', [A(n.score, { type: 'INT', constraint: 'BETWEEN 1 AND 5' }), A(n.comment, { type: 'VARCHAR(160)', min: 0 })]);
  rel(n.collection, student, 0, 'N', coin, 1, '1');
  rel(n.earnedIn, coin, 1, '1', game, 0, 'N');
  rel(n.playedIn, coin, 1, '1', vclass, 0, 'N');

  // logical design: the decisions of each step; the schemas follow from them
  const byName = (mm, x) => mm.entities.find((e) => e.name === x);
  const attrOf = (e, x) => e.attrs.find((a) => a.name === x);
  const cm = W.conceptual;
  {
    const d = ERM.lstate(W, 'L1').decisions;
    d[attrOf(byName(cm, n.Student), n.age).id] = { derived: true, action: 'remove', why: L.decisions.age };
    d[attrOf(byName(cm, n.VClass), n.enrolled).id] = { derived: true, action: 'keep', why: L.decisions.enrolled };
  }
  {
    const st = ERM.lstate(W, 'L3');
    const gU = cm.generalizations.find((g) => byName(cm, n.User).id === g.parent);
    const gV = cm.generalizations.find((g) => byName(cm, n.Game).id === g.parent);
    st.decisions[gU.id] = { s: 'parent-into-children' };
    st.decisions[gV.id] = { s: 'children-into-parent' };
    st.pos[byName(cm, n.Teacher).id] = { x: 40, y: 150 };
    st.pos[byName(cm, n.Student).id] = { x: 400, y: 260 };
    const L3 = ERM.logicalModel(W, 'L3', { marked: true });
    L3.relationships.filter((r) => r.ends.some((e) => e.recard)).forEach((r) => {
      const orig = cm.relationships.find((x) => x.id === r.id) || cm.relationships.find((x) => r.id.startsWith(x.id + '_'));
      st.cards[r.id] = r.ends.map((e, i) => (e.recard ? { min: orig.ends[i].min === '' ? 0 : orig.ends[i].min, max: orig.ends[i].max } : {}));
    });
  }
  {
    const mm = ERM.logicalInput(W, 'L4'), d = ERM.lstate(W, 'L4').decisions;
    [n.Teacher, n.Student].forEach((x) => { d[attrOf(byName(mm, x), n.address).id] = { s: 'split', prefix: '' }; });
  }
  {
    const mm = ERM.logicalInput(W, 'L5'), st = ERM.lstate(W, 'L5');
    const tel = attrOf(byName(mm, n.Teacher), n.phone);
    const img = attrOf(byName(mm, n.Game), n.image);
    st.decisions[tel.id] = { on: true, entity: n.Phone, attr: n.phoneNumber, rel: n.has };
    st.decisions[img.id] = { on: true, entity: n.Image, attr: n.imageFile, rel: n.shows };
    st.pos['mv_' + tel.id] = { x: 300, y: 30 };
    st.pos['mv_' + img.id] = { x: 1180, y: 740 };
  }
  {
    const d = ERM.lstate(W, 'L6').decisions, mm = ERM.logicalInput(W, 'L6');
    [n.Teacher, n.Student, n.Game, n.Topic, n.Coin, n.Phone].forEach((x) => { d[byName(mm, x).id] = { key: '1' }; });
    [n.VClass, n.Image].forEach((x) => { d[byName(mm, x).id] = { key: 'ID' }; });
  }
  W.notes = L.notes;
  return { id: L.id, family: 'educational-games-2023', order: 2, lang, title: L.title, source: L.source, text: L.text, operations: L.operations, published: true, updated: '2026-12-17', solution: W };
}

const SUMMER = require('./trace_summer.js')(ERM);
const SPORTS = require('./trace_sports.js')(ERM);
const traces = [...['en', 'it'].map(SUMMER), ...['en', 'it'].map(SPORTS), ...['en', 'it'].map(build)];
const ATTRS = require('./trace_attrs.js');
traces.forEach((x) => ATTRS(ERM, x));
// step 3: the data come from the attributes marked in the text (step 5.1 solution, shared); the links become rows
// (entity at the other end + name). The headers of the structured text name the linked entity.
const HEAD = {
  Edizioni: 'edition', Corsi: 'course', Lezioni: 'lesson', Iscritti: 'member', Istruttori: 'instructor', Sale: 'room',
  'Classi virtuali': 'vclass', Videogiochi: 'game', Monete: 'coin', Utenti: 'user', Argomenti: 'topic',
  Editions: 'edition', Courses: 'course', Lessons: 'lesson', Members: 'member', Instructors: 'instructor', Rooms: 'room',
  'Virtual classes': 'vclass', 'Video games': 'game', Coins: 'coin', Users: 'user', Topics: 'topic'
};
traces.forEach((x) => {
  const W = x.solution;
  Object.entries(W.structured).forEach(([tid, st]) => {
    let to = '';
    st.rels = [];
    (st.links || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
      if (!/^-/.test(l)) {
        if (!HEAD[l] || !W.terms.some((y) => y.id === 't_' + HEAD[l])) throw new Error(`${x.id}: linked entity «${l}» not found`);
        to = 't_' + HEAD[l]; return;
      }
      st.rels.push({ id: 'l' + (st.rels.length + 1) + '_' + tid + '_' + to, to, name: l.replace(/^-\s*/, '') });
    });
    delete st.data; delete st.links; st.v = 2;
  });
});
// the links of the glossary go both ways
traces.forEach((x) => { const T = x.solution.terms; T.forEach((a) => (a.links || []).forEach((id) => { const b = T.find((z) => z.id === id); if (b && !(b.links || []).includes(a.id)) b.links = [...(b.links || []), a.id]; })); });
fs.writeFileSync(path.join(__dirname, '..', 'traces', 'traces.js'),
  '/* Traces published in EntiRelaTrail. Generated by tools/build_traces.js; it can be replaced by the file downloaded from the teacher area. */\nwindow.ERT_TRACES = ' + JSON.stringify(traces, null, 1) + ';\n');
traces.forEach((x) => console.log(x.lang, x.solution.highlights.length, 'underlines;', x.solution.attrMarks.length, 'attribute passages;', x.solution.conceptual.entities.length, 'entities;',
  'L6 keys:', ERM.logicalModel(x.solution, 'L6').entities.map((e) => e.name + '(' + e.attrs.filter((a) => a.ident === 1).map((a) => a.name) + ')').join(' ')));
