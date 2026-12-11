import type {
  AppNotification,
  Course,
  CourseChapter,
  Creator,
  Curriculum,
  Db,
  GameActivity,
  GameConfig,
  GameSettings,
  Lesson,
  MediaItem,
  Question,
  QuestionType,
  Quiz,
  Submission,
  SyllabusChapter,
  TemplateId,
  XpRules,
} from '@/types';

/** Seed is built relative to "now" so relative dates ("2 days ago") stay meaningful. */
export function buildSeed(now = new Date()): Db {
  const at = (daysAgo: number, h = 9, m = 42) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };

  // ---------------------------------------------------------------- creators
  const allPerms = { createCourses: true, uploadMedia: true, configureGames: true, quizzes: true, publishDirectly: false };
  const creators: Creator[] = [
    {
      id: 'ALS-CC-001', name: 'Priya Raman', displayName: 'Priya Raman', email: 'priya.raman@als.example',
      mobile: '+91 98400 12345', bio: 'Primary maths writer. Loves visual models and pizza fractions.',
      board: 'CBSE', subject: 'Mathematics', classes: [1, 2, 3, 4, 5], syllabusVersion: '2026–27',
      status: 'Active', permissions: { ...allPerms }, password: 'Creator@123', mustChangePassword: false,
      allocatedBy: 'Ravi Anand (ALS-SA-001)', createdAt: at(120), lastLoginAt: at(1, 8, 55),
    },
    {
      id: 'ALS-CC-002', name: 'Arun Kumar', displayName: 'Arun Kumar', email: 'arun.kumar@als.example',
      mobile: '+91 98400 22345', bio: '', board: 'CBSE', subject: 'Science', classes: [6, 7, 8],
      syllabusVersion: '2026–27', status: 'Active', permissions: { ...allPerms }, password: 'Creator@123',
      mustChangePassword: false, allocatedBy: 'Ravi Anand (ALS-SA-001)', createdAt: at(100),
    },
    {
      id: 'ALS-CC-003', name: 'Meena Lakshmi', displayName: 'Meena Lakshmi', email: 'meena.lakshmi@als.example',
      mobile: '+91 98400 32345', bio: 'English language and phonics.', board: 'State Board', subject: 'English',
      classes: [1, 2, 3, 4, 5], syllabusVersion: '2026–27', status: 'Active',
      permissions: { ...allPerms, configureGames: false }, password: 'Creator@123', mustChangePassword: false,
      allocatedBy: 'Ravi Anand (ALS-SA-001)', createdAt: at(90),
    },
    {
      id: 'ALS-CC-004', name: 'Karthik S', displayName: 'Karthik S', email: 'karthik.s@als.example',
      mobile: '+91 98400 42345', bio: '', board: 'CBSE', subject: 'Physics', classes: [11, 12],
      syllabusVersion: '2026–27', status: 'Suspended', permissions: { ...allPerms }, password: 'Creator@123',
      mustChangePassword: false, allocatedBy: 'Ravi Anand (ALS-SA-001)', createdAt: at(80),
    },
    {
      id: 'ALS-CC-005', name: 'Divya N', displayName: 'Divya N', email: 'divya.n@als.example',
      mobile: '+91 98400 52345', bio: '', board: 'CBSE', subject: 'Social Science', classes: [6, 7, 8],
      syllabusVersion: '2026–27', status: 'Invited', permissions: { ...allPerms }, password: 'Temp@123',
      mustChangePassword: true, allocatedBy: 'Ravi Anand (ALS-SA-001)', createdAt: at(2),
    },
  ];

  // -------------------------------------------------------------- curricula
  const xpRules: XpRules = { theory: 5, video: 10, game: 15, quiz: 20, badge: { name: 'Fraction Finder', afterGames: 3 } };
  const mathTitles: Record<number, string[]> = {
    1: ['Finding the furry cat', 'What is long, what is round?', 'Mango treat', 'Making 10', 'How many?'],
    2: ['A day at the beach', 'Shapes around us', 'Fun with numbers', 'Shadow story', 'Playing with lines', 'Decoding the secret', 'Jugs and mugs', 'Numbers to 100'],
    3: ['What is in a name?', 'Toy joy', 'Double century', 'Vacation with my nani', 'Fun with shapes', 'House of hundreds', 'Raksha Bandhan', 'Times tables'],
    4: ['Building with bricks', 'Long and short', 'A trip to Bhopal', 'Tick-tick-tick', 'The way the world looks', 'Halves and quarters'],
    5: ['We the travellers', 'Fractions', 'Angles as turns', "We distribute, yet things multiply", 'Far and near', 'The dairy farm', 'Measurement: length and weight'],
  };
  const englishTitles: Record<number, string[]> = {
    1: ['Two little hands', 'Greetings', 'The bubble, the straw and the shoe', 'Lalu and Peelu', 'Mittu and the yellow mango'],
    2: ['Rhymes and stories', 'My best friend', 'Haldi’s adventure', 'I am lucky', 'A smile'],
    3: ['Good morning', 'The magic garden', 'Bird talk', 'Nina and the baby sparrows', 'The yellow butterfly'],
    4: ['Wake up!', 'Neha’s alarm clock', 'Noses', 'The little fir tree', 'Run!', 'Nasruddin’s aim'],
    5: ['Ice-cream man', 'Wonderful waste!', 'Teamwork', 'Flying together', 'My shadow'],
  };
  const genericTitles = (n: number, label: string) => Array.from({ length: n }, (_, i) => `${label} unit ${i + 1}`);
  const mkSyllabus = (board: string, subject: string, code: string, titles: Record<number, string[]>): SyllabusChapter[] =>
    Object.entries(titles).flatMap(([cls, list]) =>
      list.map((title, i) => ({
        id: `SYL-${code}-${cls}-${String(i + 1).padStart(2, '0')}`,
        board, subject, classNo: Number(cls), number: i + 1, title,
      })),
    );
  const curricula: Curriculum[] = [
    { board: 'CBSE', subject: 'Mathematics', syllabusVersion: '2026–27', syllabusStatus: 'Approved', xpRules, chapters: mkSyllabus('CBSE', 'Mathematics', 'MATH', mathTitles) },
    { board: 'State Board', subject: 'English', syllabusVersion: '2026–27', syllabusStatus: 'Approved', xpRules: { ...xpRules, badge: { name: 'Word Wizard', afterGames: 3 } }, chapters: mkSyllabus('State Board', 'English', 'ENG', englishTitles) },
    { board: 'CBSE', subject: 'Science', syllabusVersion: '2026–27', syllabusStatus: 'Approved', xpRules, chapters: mkSyllabus('CBSE', 'Science', 'SCI', { 6: genericTitles(6, 'Science'), 7: genericTitles(6, 'Science'), 8: genericTitles(6, 'Science') }) },
    { board: 'CBSE', subject: 'Social Science', syllabusVersion: '2026–27', syllabusStatus: 'Approved', xpRules, chapters: mkSyllabus('CBSE', 'Social Science', 'SST', { 6: genericTitles(6, 'Social Science'), 7: genericTitles(6, 'Social Science'), 8: genericTitles(6, 'Social Science') }) },
    { board: 'CBSE', subject: 'Physics', syllabusVersion: '2026–27', syllabusStatus: 'Approved', xpRules, chapters: mkSyllabus('CBSE', 'Physics', 'PHY', { 11: genericTitles(6, 'Physics'), 12: genericTitles(6, 'Physics') }) },
  ];
  const syl = (cls: number, n: number) => `SYL-MATH-${cls}-${String(n).padStart(2, '0')}`;

  // ------------------------------------------------------------------ media
  const P = 'ALS-CC-001';
  const media: MediaItem[] = [
    { id: 'MED-0001', creatorId: P, name: 'pizza-fractions.mp4', type: 'video', sizeMb: 186, status: 'Ready', duration: '4:12', uploadedAt: at(20) },
    { id: 'MED-0002', creatorId: P, name: 'pizza-fractions-tamil.mp4', type: 'video', sizeMb: 174, status: 'Uploading', progress: 62, duration: '4:12', uploadedAt: at(0, 9, 30) },
    { id: 'MED-0003', creatorId: P, name: 'fraction-wall.pdf', type: 'pdf', sizeMb: 1.4, status: 'Ready', pages: 2, uploadedAt: at(18) },
    { id: 'MED-0004', creatorId: P, name: 'equivalent-fractions.pptx', type: 'ppt', sizeMb: 8.2, status: 'Ready', pages: 14, uploadedAt: at(17) },
    { id: 'MED-0005', creatorId: P, name: 'practice-sheet.docx', type: 'word', sizeMb: 0.6, status: 'Ready', pages: 3, uploadedAt: at(16) },
    { id: 'MED-0006', creatorId: P, name: 'fraction-lab-scorm.zip', type: 'scorm', sizeMb: 48, status: 'Processing', uploadedAt: at(0, 8, 10) },
    { id: 'MED-0007', creatorId: P, name: 'fraction-song.mp3', type: 'audio', sizeMb: 4.8, status: 'Ready', duration: '2:05', uploadedAt: at(15) },
    { id: 'MED-0008', creatorId: P, name: 'shapes-hero.png', type: 'image', sizeMb: 2.1, status: 'Ready', altText: 'Everyday objects grouped by shape', uploadedAt: at(60) },
    { id: 'MED-0009', creatorId: P, name: 'tables-7-and-8.mp4', type: 'video', sizeMb: 152, status: 'Flagged', duration: '5:40', flaggedReason: 'Reviewer flagged a wrong fact at 2:31 (7 × 8 = 54).', uploadedAt: at(9) },
    { id: 'MED-0010', creatorId: P, name: 'folding-paper-strips.mp4', type: 'video', sizeMb: 140, status: 'Ready', duration: '3:48', uploadedAt: at(14) },
  ];

  // --------------------------------------------------------------- questions
  const questions: Question[] = [];
  let qn = 0;
  const q = (
    classNo: number,
    sylId: string,
    type: QuestionType,
    text: string,
    extra: Partial<Question> = {},
  ): string => {
    qn += 1;
    const id = `Q-${String(qn).padStart(4, '0')}`;
    questions.push({
      id, creatorId: P, classNo, syllabusChapterId: sylId, type, text, options: [], answer: '', pairs: [], order: [],
      marks: 1, explanation: '', difficulty: 'Easy', bloom: 'Understand', status: 'Approved',
      createdAt: at(30 - (qn % 20)), updatedAt: at(10 - (qn % 9)), ...extra,
    });
    return id;
  };
  const opts = (list: string[], correct: number | number[]) =>
    list.map((text, i) => ({ id: `opt-${qn + 1}-${i}`, text, correct: Array.isArray(correct) ? correct.includes(i) : i === correct }));
  const tf = (isTrue: boolean) => opts(['True', 'False'], isTrue ? 0 : 1);
  const C4 = syl(4, 6);

  // Quiz "Check your understanding" (5 questions, 10 marks)
  const qCheck = [
    q(4, C4, 'mcq-single', 'Which picture shows one quarter shaded?', {
      options: opts(['Circle with 1 of 2 parts shaded', 'Circle with 1 of 4 parts shaded', 'Circle with 3 of 4 parts shaded', 'Circle with 1 of 3 parts shaded'], 1),
      marks: 2, explanation: 'A quarter means 1 of 4 equal parts.', difficulty: 'Easy', bloom: 'Understand',
    }),
    q(4, C4, 'true-false', 'Two halves make one whole.', { options: tf(true), marks: 1, explanation: '½ + ½ = 1.', bloom: 'Remember' }),
    q(4, C4, 'fill-blank', 'A pizza cut into 4 equal parts. Each part is one ____ of the pizza.', { answer: 'quarter', marks: 2, explanation: 'Each of 4 equal parts is a quarter.' }),
    q(4, C4, 'match', 'Match each fraction to its name.', {
      pairs: [
        { id: 'p1', left: '½', right: 'one half' },
        { id: 'p2', left: '¼', right: 'one quarter' },
        { id: 'p3', left: '¾', right: 'three quarters' },
      ],
      marks: 3, difficulty: 'Medium', bloom: 'Apply',
    }),
    q(4, C4, 'mcq-single', 'Riya ate 2 of 8 equal slices. What fraction did she eat?', {
      options: opts(['2/8', '8/2', '2/6', '6/8'], 0), marks: 2, difficulty: 'Medium', bloom: 'Apply',
      explanation: '2 slices out of 8 equal slices is 2/8.',
    }),
  ];

  // Chapter test (10 questions, quiz is still Draft)
  const qTest = [
    q(4, C4, 'mcq-single', 'Which is bigger: ½ or ¼?', { options: opts(['½', '¼', 'They are equal'], 0), difficulty: 'Easy', bloom: 'Analyse', explanation: 'Fewer equal parts means bigger parts.' }),
    q(4, C4, 'mcq-single', 'Which fraction equals ½?', { options: opts(['2/4', '1/3', '3/4', '2/3'], 0), difficulty: 'Medium', bloom: 'Understand' }),
    q(4, C4, 'true-false', '¾ is less than ¼.', { options: tf(false), difficulty: 'Easy', bloom: 'Analyse' }),
    q(4, C4, 'fill-blank', 'Half of 10 is ____.', { answer: '5', difficulty: 'Easy', bloom: 'Apply' }),
    q(4, C4, 'ordering', 'Put these fractions in order from smallest to largest.', {
      order: [{ id: 'o1', text: '¼' }, { id: 'o2', text: '½' }, { id: 'o3', text: '¾' }], marks: 2, difficulty: 'Medium', bloom: 'Analyse',
    }),
    q(4, C4, 'mcq-multi', 'Select all fractions that are equal to one half.', { options: opts(['2/4', '3/6', '1/3', '4/8'], [0, 1, 3]), marks: 2, difficulty: 'Hard', bloom: 'Evaluate' }),
    q(4, C4, 'short-answer', 'Explain why ¼ of a big roti can be more than ½ of a small roti.', { answer: 'The wholes are different sizes.', marks: 3, difficulty: 'Hard', bloom: 'Evaluate', status: 'In review' }),
    q(4, C4, 'mcq-single', 'A ribbon is cut into 3 equal pieces. One piece is:', { options: opts(['⅓', '½', '¼', '3'], 0), difficulty: 'Easy' }),
    q(4, C4, 'true-false', 'Quarters of the same whole are always the same size.', { options: tf(true), difficulty: 'Medium', bloom: 'Understand' }),
    q(4, C4, 'fill-blank', '¼ + ¼ = ____', { answer: '½', difficulty: 'Medium', bloom: 'Apply', status: 'Draft' }),
  ];

  // More bank questions for Class 4 Ch 6 (reach ~48)
  const bankTexts: [QuestionType, string, Partial<Question>][] = [
    ['mcq-single', 'How many quarters make a whole?', { options: opts(['2', '3', '4', '8'], 2) }],
    ['mcq-single', 'Which shape is divided into halves?', { options: opts(['A square cut along a diagonal', 'A square cut into 3 strips', 'A circle with one small slice'], 0), difficulty: 'Medium' }],
    ['true-false', 'A fraction has a numerator and a denominator.', { options: tf(true), bloom: 'Remember' }],
    ['fill-blank', 'In ¾, the denominator is ____.', { answer: '4', bloom: 'Remember' }],
    ['match', 'Match the picture description to the fraction.', { pairs: [{ id: 'a', left: 'Bar, 1 of 2 shaded', right: '½' }, { id: 'b', left: 'Pizza, 1 of 4 shaded', right: '¼' }], marks: 2 }],
    ['ordering', 'Order from largest to smallest: ⅓, ½, ¼', { order: [{ id: 'x', text: '½' }, { id: 'y', text: '⅓' }, { id: 'z', text: '¼' }], difficulty: 'Hard', bloom: 'Analyse' }],
    ['short-answer', 'Draw and describe three quarters of a chapati.', { answer: '3 of 4 equal parts shaded.', difficulty: 'Medium', bloom: 'Create', status: 'Draft' }],
    ['mcq-single', 'Meena has 12 marbles. She gives half to Ravi. How many does Ravi get?', { options: opts(['4', '6', '8', '12'], 1), difficulty: 'Medium', bloom: 'Apply' }],
    ['mcq-single', 'What is a quarter of 20?', { options: opts(['4', '5', '10', '15'], 1), difficulty: 'Medium', bloom: 'Apply' }],
    ['true-false', '2/8 and ¼ name the same amount.', { options: tf(true), difficulty: 'Hard', bloom: 'Evaluate' }],
    ['fill-blank', 'Three quarters of 8 is ____.', { answer: '6', difficulty: 'Hard', bloom: 'Apply' }],
    ['mcq-multi', 'Which of these are halves of a whole?', { options: opts(['50 paise of a rupee', '30 minutes of an hour', '6 hours of a day'], [0, 1]), difficulty: 'Hard', bloom: 'Analyse', status: 'In review' }],
    ['mcq-single', 'The top number of a fraction is called the:', { options: opts(['numerator', 'denominator', 'whole'], 0), bloom: 'Remember' }],
    ['mcq-single', 'Which fraction is shaded if 3 of 4 parts are shaded?', { options: opts(['¼', '¾', '⅓', '4/3'], 1) }],
    ['true-false', 'Halves must be equal parts.', { options: tf(true) }],
    ['fill-blank', 'One whole = ____ halves.', { answer: '2' }],
    ['match', 'Match the time to the fraction of an hour.', { pairs: [{ id: 'a', left: '30 minutes', right: '½ hour' }, { id: 'b', left: '15 minutes', right: '¼ hour' }, { id: 'c', left: '45 minutes', right: '¾ hour' }], marks: 3, difficulty: 'Medium', bloom: 'Apply' }],
    ['ordering', 'Order the steps to fold a paper into quarters.', { order: [{ id: 'a', text: 'Fold the paper in half' }, { id: 'b', text: 'Fold it in half again' }, { id: 'c', text: 'Open and count 4 parts' }], difficulty: 'Medium', bloom: 'Apply', status: 'Draft' }],
    ['mcq-single', 'Ali ate ½ of a cake and Sara ate ¼. Who ate more?', { options: opts(['Ali', 'Sara', 'Both ate the same'], 0), difficulty: 'Medium', bloom: 'Analyse' }],
    ['short-answer', 'Why do we need equal parts to name a fraction?', { answer: 'Fractions name equal shares.', difficulty: 'Hard', bloom: 'Evaluate', status: 'In review' }],
    ['mcq-single', 'How many halves are there in 3 wholes?', { options: opts(['3', '5', '6', '9'], 2), difficulty: 'Hard', bloom: 'Apply' }],
    ['true-false', '¼ of 12 is 4.', { options: tf(false), difficulty: 'Medium', bloom: 'Apply' }],
    ['fill-blank', 'Half of 50 rupees is ____ rupees.', { answer: '25', difficulty: 'Easy', bloom: 'Apply' }],
    ['mcq-single', 'Which is NOT equal to ½?', { options: opts(['2/4', '4/8', '3/5', '5/10'], 2), difficulty: 'Hard', bloom: 'Evaluate' }],
    ['mcq-single', 'A clock’s minute hand moves from 12 to 3. What fraction of a turn?', { options: opts(['¼', '½', '¾', '⅓'], 0), difficulty: 'Medium', bloom: 'Apply' }],
    ['true-false', 'A whole can be cut into 8 equal eighths.', { options: tf(true) }],
    ['fill-blank', 'Two quarters make one ____.', { answer: 'half', bloom: 'Understand' }],
    ['match', 'Match the shape to how many equal parts it shows.', { pairs: [{ id: 'a', left: 'Halves', right: '2 parts' }, { id: 'b', left: 'Thirds', right: '3 parts' }, { id: 'c', left: 'Quarters', right: '4 parts' }], marks: 3, status: 'Draft' }],
    ['mcq-single', 'Which fraction is closest to a whole?', { options: opts(['¼', '½', '¾'], 2), difficulty: 'Medium', bloom: 'Analyse' }],
    ['short-answer', 'Share 3 rotis equally among 4 children. How much does each get?', { answer: '¾ of a roti', marks: 3, difficulty: 'Hard', bloom: 'Apply' }],
    ['mcq-single', 'What fraction of the week is one day?', { options: opts(['1/5', '1/7', '1/10', '7/1'], 1), difficulty: 'Medium', bloom: 'Apply' }],
    ['ordering', 'Order the fractions of a 12-piece chocolate: 3 pieces, 6 pieces, 9 pieces (smallest first).', { order: [{ id: 'a', text: '¼' }, { id: 'b', text: '½' }, { id: 'c', text: '¾' }], difficulty: 'Hard', bloom: 'Analyse' }],
    ['true-false', 'Every fraction is less than one.', { options: tf(false), difficulty: 'Hard', bloom: 'Evaluate', status: 'In review' }],
  ];
  for (const [type, text, extra] of bankTexts) q(4, C4, type, text, extra);

  // Multiplication tables (Class 3) – includes the faulty Q4 flagged by the reviewer
  const C3T = syl(3, 8);
  const qTables = [
    q(3, C3T, 'mcq-single', 'What is 7 × 8?', { options: opts(['54', '56', '58', '64'], 1), marks: 1 }),
    q(3, C3T, 'fill-blank', '6 × 4 = ____', { answer: '24' }),
    q(3, C3T, 'true-false', '9 × 3 = 27', { options: tf(true) }),
    q(3, C3T, 'mcq-single', 'Which equals 12?', { options: opts(['12', '3 × 4', '5 × 3', '2 × 5'], [0, 1]), marks: 1, explanation: 'Reviewer: two options are correct.' }),
    q(3, C3T, 'mcq-single', 'What is 8 × 5?', { options: opts(['35', '40', '45'], 1) }),
  ];

  // Shapes Around Us (Class 3 Ch 5) and Numbers to 100 (Class 2 Ch 8) – published; correctRate feeds analytics
  const C3S = syl(3, 5);
  const qShapes = [
    q(3, C3S, 'mcq-single', 'How many corners does a triangle have?', { options: opts(['2', '3', '4'], 1), correctRate: 91 }),
    q(3, C3S, 'true-false', 'A circle has corners.', { options: tf(false), correctRate: 88 }),
    q(3, C3S, 'mcq-single', 'Which object is shaped like a cylinder?', { options: opts(['A dice', 'A drum', 'A ball'], 1), correctRate: 64, difficulty: 'Medium' }),
    q(3, C3S, 'match', 'Match the object to its shape.', { pairs: [{ id: 'a', left: 'Ball', right: 'Sphere' }, { id: 'b', left: 'Dice', right: 'Cube' }], marks: 2, correctRate: 72 }),
    q(3, C3S, 'mcq-multi', 'Select all shapes with 4 equal sides.', { options: opts(['Square', 'Rectangle', 'Rhombus', 'Triangle'], [0, 2]), marks: 2, correctRate: 38, difficulty: 'Hard', bloom: 'Analyse' }),
  ];
  const C2N = syl(2, 8);
  const qNumbers = [
    q(2, C2N, 'mcq-single', 'Which number comes after 69?', { options: opts(['60', '70', '79'], 1), correctRate: 86 }),
    q(2, C2N, 'fill-blank', '4 tens and 3 ones make ____.', { answer: '43', correctRate: 74 }),
    q(2, C2N, 'ordering', 'Put in order: 58, 85, 15', { order: [{ id: 'a', text: '15' }, { id: 'b', text: '58' }, { id: 'c', text: '85' }], correctRate: 47, difficulty: 'Medium', bloom: 'Analyse' }),
    q(2, C2N, 'true-false', '100 is the same as 10 tens.', { options: tf(true), correctRate: 42, difficulty: 'Medium' }),
    q(2, C2N, 'mcq-single', 'Which is the greatest?', { options: opts(['99', '90', '9'], 0), correctRate: 93 }),
  ];
  // Addition (Class 1 Ch 4)
  const C1A = syl(1, 4);
  const qAdd = [
    q(1, C1A, 'mcq-single', '3 + 4 = ?', { options: opts(['6', '7', '8'], 1), status: 'Draft' }),
    q(1, C1A, 'fill-blank', '5 + 5 = ____', { answer: '10', status: 'Draft' }),
  ];

  // ------------------------------------------------------------------- games
  const defaultSettings: GameSettings = { difficulty: 'Easy', timeLimit: 'No limit', attempts: 'Unlimited', shuffle: true, readAloud: true };
  const emptyConfig = (): GameConfig => ({
    pairs: [], items: [], targets: [], range: { min: 1, max: 10, ops: ['+'], count: 10 }, words: [], questionIds: [],
  });
  const games: GameActivity[] = [];
  const game = (
    templateId: TemplateId, title: string, classNo: number, config: Partial<GameConfig>, status: 'Draft' | 'Ready' = 'Ready', creatorId = P,
  ) => {
    const id = `GAME-${String(games.length + 1).padStart(4, '0')}`;
    games.push({ id, creatorId, templateId, title, classNo, status, config: { ...emptyConfig(), ...config }, settings: { ...defaultSettings }, updatedAt: at(5 + games.length) });
    return id;
  };
  const pair = (id: string, a: string, b: string, aKind: 'text' | 'image' = 'image') => ({ id, a: { kind: aKind, text: a }, b: { kind: 'text' as const, text: b } });
  const gMatch = game('match-pairs', 'Match the fraction', 4, {
    pairs: [
      pair('mp1', 'pizza, 1 of 4 shaded', '¼'),
      pair('mp2', 'bar, 1 of 2 shaded', '½'),
      pair('mp3', 'circle, 3 of 4 shaded', '¾'),
      pair('mp4', 'one third', '⅓', 'text'),
      pair('mp5', '2 of 8 shaded', '2/8'),
      pair('mp6', 'two fifths', '2/5', 'text'),
    ],
  });
  const gMemory = game('memory-cards', 'Fraction memory', 4, {
    pairs: [pair('mc1', 'half', '½', 'text'), pair('mc2', 'quarter', '¼', 'text'), pair('mc3', 'three quarters', '¾', 'text'), pair('mc4', 'one third', '⅓', 'text')],
  });
  const gShapes = game('drag-drop', 'Sort the shapes', 3, {
    targets: [{ id: 't1', label: 'Has corners' }, { id: 't2', label: 'No corners' }],
    items: [{ id: 'i1', text: 'Square', targetId: 't1' }, { id: 'i2', text: 'Circle', targetId: 't2' }, { id: 'i3', text: 'Triangle', targetId: 't1' }, { id: 'i4', text: 'Ball', targetId: 't2' }],
  });
  const gShapes2 = game('memory-cards', 'Shape memory', 3, { pairs: [pair('s1', 'cube', 'dice', 'text'), pair('s2', 'sphere', 'ball', 'text'), pair('s3', 'cylinder', 'drum', 'text')] });
  const gNumbers = game('math-challenge', 'Tens and ones sprint', 2, { range: { min: 10, max: 99, ops: ['+'], count: 10 } });
  const gNumbers2 = game('word-puzzle', 'Number names', 2, { words: [{ id: 'w1', word: 'FORTY', clue: '4 tens' }, { id: 'w2', word: 'NINETY', clue: '9 tens' }, { id: 'w3', word: 'HUNDRED', clue: '10 tens' }] });
  const gTables = game('math-challenge', 'Times table race', 3, { range: { min: 2, max: 10, ops: ['×'], count: 12 } });
  const gAdd = game('match-pairs', 'Add and match', 1, { pairs: [pair('a1', '2 + 3', '5', 'text'), pair('a2', '4 + 4', '8', 'text')] }, 'Draft');
  const gAdd1 = game('drag-drop', 'Count the mangoes', 1, {
    targets: [{ id: 't1', label: 'Less than 5' }, { id: 't2', label: '5 or more' }],
    items: [{ id: 'i1', text: '3 mangoes', targetId: 't1' }, { id: 'i2', text: '7 mangoes', targetId: 't2' }],
  });

  // ----------------------------------------------------------------- quizzes
  const quizzes: Quiz[] = [];
  const quiz = (title: string, classNo: number, sylId: string, ids: string[], status: 'Draft' | 'Ready', kind: Quiz['kind'] = 'practice', creatorId = P) => {
    const id = `QZ-${String(quizzes.length + 1).padStart(4, '0')}`;
    quizzes.push({
      id, creatorId, title, classNo, syllabusChapterId: sylId, kind, passMark: 60, timeLimit: '10 min', attempts: '2',
      shuffle: true, showAnswers: false, questionIds: ids, status, updatedAt: at(4 + quizzes.length),
    });
    return id;
  };
  const zCheck = quiz('Check your understanding', 4, C4, qCheck, 'Ready');
  const zTest = quiz('Chapter test', 4, C4, qTest, 'Draft', 'chapter-test');
  // Draft: Q4 has two correct answers, so the quiz cannot be Ready until it is fixed (reviewer flagged it).
  const zTables = quiz('Tables check', 3, C3T, qTables, 'Draft');
  const zShapes = quiz('Shapes quiz', 3, C3S, qShapes, 'Ready');
  const zNumbers = quiz('Numbers quiz', 2, C2N, qNumbers, 'Ready');
  const zAdd = quiz('Addition quick check', 1, C1A, qAdd, 'Ready');

  // ----------------------------------------------------------------- courses
  let lsn = 0;
  let ch = 0;
  const L = (type: Lesson['type'], title: string, extra: Partial<Lesson> = {}, daysAgo = 9 + (lsn % 17)): Lesson => {
    lsn += 1;
    return { id: `LSN-${String(lsn).padStart(4, '0')}`, type, title, estMinutes: type === 'quiz' ? 10 : type === 'game' ? 8 : 6, updatedAt: at(daysAgo), ...extra };
  };
  const C = (title: string, lessons: Lesson[]): CourseChapter => {
    ch += 1;
    return { id: `CH-${String(ch).padStart(4, '0')}`, title, lessons };
  };
  const theory = (title: string, body: string, extra: Partial<Lesson> = {}) =>
    L('theory', title, { theoryHtml: `<p>${body}</p>`, ...extra });
  const yt = (title: string, duration: string, slug: string) =>
    L('video', title, { video: { source: 'youtube', mediaIds: [], youtubeUrl: `https://www.youtube.com/watch?v=als-${slug}`, duration, captionsFile: `${slug}.en.vtt`, completionPercent: 80 } });
  const res = (title: string, name: string, kind: MediaItem['type'], mediaId?: string) =>
    L('resource', title, { resources: [{ id: `rf-${lsn + 1}`, mediaId, name, kind, sizeMb: 1.2, studentCan: 'View and download', status: 'Ready' }] });

  const fracCh1 = C('What is a fraction?', [
    theory('Parts of a whole', 'A <strong>fraction</strong> names equal parts of a whole. When a roti is cut into 4 equal parts, each part is <em>one quarter</em>, written ¼.</p><blockquote><p>Tip: the parts must be equal.</p></blockquote><p>The number on top is the numerator. The number below is the denominator.'),
    L('video', 'Sharing a pizza equally', { video: { source: 'upload', mediaIds: ['MED-0001', 'MED-0002'], duration: '4:12', captionsFile: 'pizza-fractions.en.vtt', completionPercent: 80, thumbnail: 'Frame at 0:42' } }),
    L('game', 'Match the fraction', { gameId: gMatch }),
    L('quiz', 'Check your understanding', { quizId: zCheck }),
  ]);
  const fracCh2 = C('Equivalent fractions', [
    theory('Same amount, different names', 'Fold a strip of paper in half, then in half again. ½ and 2/4 cover the same amount: they are <strong>equivalent fractions</strong>.'),
    L('video', 'Folding paper strips', { video: { source: 'library', mediaIds: ['MED-0010'], duration: '3:48', captionsFile: 'folding-paper-strips.en.vtt', completionPercent: 80 } }),
    L('resource', 'Fraction wall worksheet', { resources: [{ id: 'rf-fw', mediaId: 'MED-0003', name: 'fraction-wall.pdf', kind: 'pdf', sizeMb: 1.4, studentCan: 'View and download', status: 'Ready' }] }),
    L('game', 'Fraction memory', { gameId: gMemory }),
  ]);
  const fracCh3 = C('Comparing fractions', [
    theory('Bigger or smaller?', 'When the whole is the same, the fraction with <strong>fewer equal parts</strong> has bigger pieces. So ½ is bigger than ¼.'),
    L('quiz', 'Chapter test', { quizId: zTest }, 1),
  ]);
  const fracChapters = [fracCh1, fracCh2, fracCh3];

  const shapesChapters = [
    C('Shapes we see', [theory('Shapes at home', 'Look around your home. A clock is a circle, a door is a rectangle.<img src="/brand/mascot.png" alt="Hedgehog pointing at shapes">'), yt('Shape hunt', '3:10', 'shape-hunt'), L('game', 'Sort the shapes', { gameId: gShapes }), L('quiz', 'Shapes quiz', { quizId: zShapes })]),
    C('Corners and sides', [theory('Counting corners', 'A triangle has 3 corners and 3 sides.'), yt('Sides and corners', '2:50', 'sides-corners'), L('game', 'Shape memory', { gameId: gShapes2 }), res('Shape cards', 'shape-cards.pdf', 'pdf')]),
    C('Solid shapes', [theory('Cubes, spheres and cylinders', 'A ball is a sphere. A dice is a cube. A drum is a cylinder.'), yt('Rolling and sliding', '3:30', 'roll-slide'), res('Shape song', 'shape-song.mp3', 'audio')]),
  ];
  const numbersChapters = [
    C('Tens and ones', [theory('Bundles of ten', 'Ten sticks make one bundle. 43 is 4 bundles and 3 sticks.'), yt('Counting bundles', '3:05', 'bundles'), L('game', 'Tens and ones sprint', { gameId: gNumbers }), L('quiz', 'Numbers quiz', { quizId: zNumbers })]),
    C('Number names', [theory('Reading big numbers', 'We read 58 as fifty-eight.'), yt('Number names song', '2:20', 'number-names'), L('game', 'Number names', { gameId: gNumbers2 })]),
  ];
  const tablesChapters = [
    C('Skip counting', [theory('Jumps on a number line', 'Skip counting by 2: 2, 4, 6, 8.'), yt('Frog jumps', '2:45', 'frog-jumps')]),
    C('Tables 7 and 8', [
      theory('Patterns in 7 and 8', 'Look for patterns: 8 × 5 = 40, so 8 × 6 = 48.'),
      L('video', 'Tables 7 and 8', { video: { source: 'library', mediaIds: ['MED-0009'], duration: '5:40', captionsFile: 'tables-7-8.en.vtt', completionPercent: 80 } }),
      L('game', 'Times table race', { gameId: gTables }),
    ]),
    C('Using tables', [theory('Tables in the market', 'If one pencil costs ₹6, four pencils cost 6 × 4 = ₹24.'), L('quiz', 'Tables check', { quizId: zTables })]),
  ];
  // Addition & Subtraction: 11 lessons, 6 complete → 55%
  const addChapters = [
    C('Counting to 10', [theory('Count the mangoes', 'Count each mango once. 1, 2, 3!'), yt('Counting song', '2:10', 'counting-song'), L('game', 'Count the mangoes', { gameId: gAdd1 })]),
    C('Adding small numbers', [
      theory('Putting together', 'When we put 2 apples and 3 apples together, we have 5 apples.'),
      yt('Add with fingers', '2:30', 'add-fingers'),
      L('game', 'Add and match', { gameId: gAdd }, 0),
      L('quiz', 'Addition quick check', { quizId: zAdd }),
    ]),
    C('Taking away', [L('theory', 'Taking away', { theoryHtml: '' }), L('video', 'Take away story', { video: { source: 'upload', mediaIds: [], completionPercent: 80 } }), L('game', 'Take-away game'), L('quiz', 'Subtraction check')]),
  ];
  // Measurement: 10 lessons, 3 complete → 30%
  const measureChapters = [
    C('Measuring length', [theory('Longer and shorter', 'We measure length in centimetres and metres.'), yt('Using a ruler', '3:00', 'ruler'), res('Measuring worksheet', 'practice-sheet.docx', 'word', 'MED-0005'), L('game', 'Measure match'), L('quiz', 'Length quiz')]),
    C('Measuring weight', [L('theory', 'Heavy and light', { theoryHtml: '' }), L('video', 'Balancing scales', { video: { source: 'upload', mediaIds: [], completionPercent: 80 } }), L('resource', 'Weight chart', { resources: [] }), L('game', 'Heavier or lighter'), L('quiz', 'Weight quiz')]),
  ];

  const snap = (c: CourseChapter[]) => JSON.parse(JSON.stringify(c)) as CourseChapter[];
  const courses: Course[] = [
    {
      id: 'CRS-0001', creatorId: P, title: 'Fractions: Visual Models', description: 'Halves and quarters with pizzas, paper strips and fraction walls.',
      board: 'CBSE', subject: 'Mathematics', classNo: 4, syllabusChapterId: syl(4, 6), coverColor: '#1650D8',
      status: 'In review', version: 3, availableForPackages: false, chapters: fracChapters,
      versions: [
        { version: 3, status: 'In review', at: at(2, 16, 5), note: 'Fixed the pizza video captions and re-ordered chapter 2.', submissionId: 'SUB-0006', snapshot: snap(fracChapters) },
        { version: 2, status: 'Changes requested', at: at(12), note: 'Changes requested: captions missing (resolved).', submissionId: 'SUB-0005', snapshot: snap(fracChapters.slice(0, 2)) },
        { version: 1, status: 'Superseded', at: at(25), note: 'First draft.', snapshot: snap([fracCh1]) },
      ],
      createdAt: at(30), updatedAt: at(2, 16, 5), lastEditedLessonId: fracCh3.lessons[1]!.id,
    },
    {
      id: 'CRS-0002', creatorId: P, title: 'Shapes Around Us', description: 'Flat and solid shapes in everyday life.',
      board: 'CBSE', subject: 'Mathematics', classNo: 3, syllabusChapterId: C3S, coverColor: '#0F7B4F', coverImage: 'MED-0008',
      status: 'Published', version: 4, liveVersion: 4, availableForPackages: true, chapters: shapesChapters,
      versions: [
        { version: 4, status: 'Published', at: at(29), note: 'Approved and published 12 Nov.', submissionId: 'SUB-0001', snapshot: snap(shapesChapters) },
        { version: 3, status: 'Superseded', at: at(45), note: 'Previous live version.' },
        { version: 2, status: 'Superseded', at: at(70), note: '' },
        { version: 1, status: 'Superseded', at: at(90), note: '' },
      ],
      createdAt: at(95), updatedAt: at(29),
      stats: { learners: 1980, schools: 12, rating: 4.6, completion: 76, avgScore: 83, gamesPlayed: 5460, journey: { theory: 94, video: 86, game: 74, quiz: 66 } },
    },
    {
      id: 'CRS-0003', creatorId: P, title: 'Numbers to 100', description: 'Tens, ones and number names up to 100.',
      board: 'CBSE', subject: 'Mathematics', classNo: 2, syllabusChapterId: C2N, coverColor: '#8A5300',
      status: 'Published', version: 2, liveVersion: 2, availableForPackages: true, chapters: numbersChapters,
      versions: [
        { version: 2, status: 'Published', at: at(40), note: 'Approved and published.', submissionId: 'SUB-0002', snapshot: snap(numbersChapters) },
        { version: 1, status: 'Superseded', at: at(60), note: '' },
      ],
      createdAt: at(65), updatedAt: at(40),
      stats: { learners: 1440, schools: 9, rating: 4.3, completion: 68, avgScore: 78, gamesPlayed: 3720, journey: { theory: 90, video: 80, game: 69, quiz: 58 } },
    },
    {
      id: 'CRS-0004', creatorId: P, title: 'Multiplication Tables', description: 'Skip counting and tables 2 to 10.',
      board: 'CBSE', subject: 'Mathematics', classNo: 3, syllabusChapterId: C3T, coverColor: '#C0262D',
      status: 'Changes requested', version: 3, availableForPackages: false, chapters: tablesChapters,
      versions: [
        { version: 3, status: 'Draft', at: at(0, 9, 12), note: 'You · editing now' },
        { version: 2, status: 'Changes requested', at: at(3), note: 'Submitted 8 Dec · changes requested 10 Dec', submissionId: 'SUB-0004', snapshot: snap(tablesChapters) },
        { version: 1, status: 'Changes requested', at: at(21), note: 'Submitted 20 Nov · changes requested 22 Nov', submissionId: 'SUB-0003', snapshot: snap(tablesChapters.slice(0, 2)) },
        { version: 0, status: 'Draft', at: at(27), note: 'Created' },
      ],
      createdAt: at(27), updatedAt: at(0, 9, 12),
    },
    {
      id: 'CRS-0005', creatorId: P, title: 'Addition and Subtraction', description: 'Putting together and taking away within 20.',
      board: 'CBSE', subject: 'Mathematics', classNo: 1, syllabusChapterId: C1A, coverColor: '#1650D8',
      status: 'Draft', version: 1, availableForPackages: false, chapters: addChapters,
      versions: [{ version: 1, status: 'Draft', at: at(0, 9, 42), note: 'Editing' }],
      createdAt: at(8), updatedAt: at(0, 9, 42), lastEditedLessonId: addChapters[1]!.lessons[2]!.id,
    },
    {
      id: 'CRS-0006', creatorId: P, title: 'Measurement: Length and Weight', description: 'Rulers, scales and comparing.',
      board: 'CBSE', subject: 'Mathematics', classNo: 5, syllabusChapterId: syl(5, 7), coverColor: '#5B3DB8',
      status: 'Draft', version: 0, availableForPackages: false, chapters: measureChapters,
      versions: [{ version: 0, status: 'Draft', at: at(3), note: 'Created' }],
      createdAt: at(6), updatedAt: at(3),
    },
    {
      id: 'CRS-0007', creatorId: 'ALS-CC-003', title: 'Rhymes and Stories', description: 'Listening and speaking with rhymes.',
      board: 'State Board', subject: 'English', classNo: 2, syllabusChapterId: 'SYL-ENG-2-01', coverColor: '#0F7B4F',
      status: 'Draft', version: 0, availableForPackages: false,
      chapters: [C('Rhymes', [theory('Two little hands', 'Read the rhyme aloud and clap.'), L('video', 'Clap along', { video: { source: 'upload', mediaIds: [], completionPercent: 80 } })])],
      versions: [{ version: 0, status: 'Draft', at: at(4), note: 'Created' }],
      createdAt: at(5), updatedAt: at(4),
    },
  ];

  // Link games and quizzes back to their lessons
  for (const c of courses) {
    for (const chp of c.chapters) {
      for (const l of chp.lessons) {
        if (l.gameId) {
          const g = games.find((x) => x.id === l.gameId);
          if (g) Object.assign(g, { courseId: c.id, lessonId: l.id });
        }
        if (l.quizId) {
          const z = quizzes.find((x) => x.id === l.quizId);
          if (z) Object.assign(z, { courseId: c.id, lessonId: l.id });
        }
      }
    }
  }

  // ------------------------------------------------------------- submissions
  const RA = { reviewerId: 'ALS-SA-001', reviewerName: 'Ravi Anand' };
  const tablesVideo = tablesChapters[1]!.lessons[1]!;
  const tablesQuiz = tablesChapters[2]!.lessons[1]!;
  const submissions: Submission[] = [
    { id: 'SUB-0001', courseId: 'CRS-0002', creatorId: P, version: 4, submittedAt: at(32), status: 'Published', ...RA, note: 'Added solid shapes chapter.', decidedAt: at(29), comments: [] },
    { id: 'SUB-0002', courseId: 'CRS-0003', creatorId: P, version: 2, submittedAt: at(43), status: 'Published', ...RA, note: 'Number names chapter added.', decidedAt: at(40), comments: [] },
    {
      id: 'SUB-0003', courseId: 'CRS-0004', creatorId: P, version: 1, submittedAt: at(21), status: 'Changes requested', ...RA, note: 'First version.',
      reason: 'Chapter 3 is missing. Please add a practice quiz.', decidedAt: at(19),
      comments: [{ id: 'cm-1', authorId: 'ALS-SA-001', authorName: 'Ravi Anand', location: 'Course', text: 'Please add a chapter on using tables with a quiz.', status: 'Resolved', at: at(19), replies: [] }],
    },
    {
      id: 'SUB-0004', courseId: 'CRS-0004', creatorId: P, version: 2, submittedAt: at(3), status: 'Changes requested', ...RA,
      note: 'Added chapter 3 with a quiz.', reason: 'Two lessons need corrections before this can be published. Please fix and resubmit.', decidedAt: at(1, 17, 20),
      comments: [
        { id: 'cm-2', authorId: 'ALS-SA-001', authorName: 'Ravi Anand', location: 'Chapter 2 · Lesson 2.2 · Video', lessonId: tablesVideo.id, text: 'The video says 7 × 8 = 54 at 2:31. Please re-record or trim that part.', status: 'Open', at: at(1, 17, 10), replies: [] },
        { id: 'cm-3', authorId: 'ALS-SA-001', authorName: 'Ravi Anand', location: 'Chapter 3 · Quiz Q4', lessonId: tablesQuiz.id, text: 'Two options are correct (12 and 3 × 4). Make the question one-answer or change type.', status: 'Open', at: at(1, 17, 15), replies: [] },
        { id: 'cm-4', authorId: 'ALS-SA-001', authorName: 'Ravi Anand', location: 'Chapter 1 · Theory', lessonId: tablesChapters[0]!.lessons[0]!.id, text: 'Nice visuals. No change needed.', status: 'Resolved', at: at(1, 17, 5), replies: [] },
      ],
    },
    {
      id: 'SUB-0005', courseId: 'CRS-0001', creatorId: P, version: 2, submittedAt: at(14), status: 'Changes requested', ...RA,
      note: 'Chapters 1 and 2.', reason: 'Videos need captions.', decidedAt: at(12),
      comments: [{ id: 'cm-5', authorId: 'ALS-SA-001', authorName: 'Ravi Anand', location: 'Chapter 1 · Video', lessonId: fracCh1.lessons[1]!.id, text: 'Add English captions (.vtt) to the pizza video.', status: 'Resolved', at: at(12), replies: [{ authorName: 'Priya Raman', text: 'Captions added in v3.', at: at(3) }] }],
    },
    { id: 'SUB-0006', courseId: 'CRS-0001', creatorId: P, version: 3, submittedAt: at(2, 16, 5), status: 'In review', ...RA, note: 'Fixed the pizza video captions and added chapter 3.', comments: [] },
  ];

  // ----------------------------------------------------------- notifications
  const notifications: AppNotification[] = [
    { id: 'NTF-0001', creatorId: P, category: 'reviews', tone: 'error', title: 'Changes requested: Multiplication Tables v2', detail: 'Ravi Anand left 2 comments. Fix and resubmit.', at: at(1, 17, 20), read: false, link: '/reviews/SUB-0004' },
    { id: 'NTF-0002', creatorId: P, category: 'reviews', tone: 'success', title: 'Shapes Around Us v4 is published', detail: 'Approved by Ravi Anand and available for product packages.', at: at(29), read: false, link: '/reviews/SUB-0001' },
    { id: 'NTF-0003', creatorId: P, category: 'system', tone: 'info', title: 'Allocation updated: Class 5 added', detail: 'Super Admin added Class 5 Mathematics to your allocation.', at: at(6), read: false, link: '/allocation' },
    { id: 'NTF-0004', creatorId: P, category: 'announcements', tone: 'warning', title: 'Term 2 content deadline: 20 Dec', detail: 'Submit Term 2 courses for review by 20 Dec so they can be packaged for January.', at: at(0, 8, 0), read: false, link: '/courses' },
    { id: 'NTF-0005', creatorId: P, category: 'announcements', tone: 'success', title: 'New game template enabled: Word Puzzle', detail: 'Word Puzzle is now available for Classes 3–8.', at: at(9), read: true, link: '/games' },
    { id: 'NTF-0006', creatorId: P, category: 'system', tone: 'neutral', title: 'Password changed', detail: 'Your password was changed. If this was not you, contact your Super Admin.', at: at(16), read: true, link: '/settings/security' },
    { id: 'NTF-0007', creatorId: 'ALS-CC-003', category: 'system', tone: 'info', title: 'Welcome to ALS Content Creator', detail: 'Configure games is not granted for your account yet.', at: at(4), read: false, link: '/games' },
  ];

  return {
    seededAt: now.toISOString(),
    creators,
    curricula,
    templates: [
      { id: 'match-pairs', name: 'Match Pairs', description: 'Match two cards that belong together.', classMin: 1, classMax: 8, enabledBySuperAdmin: true },
      { id: 'drag-drop', name: 'Drag and Drop', description: 'Sort items into the right groups.', classMin: 1, classMax: 8, enabledBySuperAdmin: true },
      { id: 'memory-cards', name: 'Memory Cards', description: 'Flip cards and remember the pairs.', classMin: 1, classMax: 5, enabledBySuperAdmin: true },
      { id: 'math-challenge', name: 'Math Challenge', description: 'Timed sums generated from a range.', classMin: 1, classMax: 10, enabledBySuperAdmin: true },
      { id: 'word-puzzle', name: 'Word Puzzle', description: 'Find words from clues.', classMin: 3, classMax: 8, enabledBySuperAdmin: true },
      { id: 'quiz-challenge', name: 'Quiz Challenge', description: 'Fast quiz battle with a timer.', classMin: 6, classMax: 12, enabledBySuperAdmin: true },
    ],
    courses,
    submissions,
    games,
    quizzes,
    questions,
    media,
    notifications,
    activity: [
      { id: 'ACT-0001', creatorId: P, at: at(0, 9, 42), action: 'Edited lesson', target: 'Addition and Subtraction · Add and match' },
      { id: 'ACT-0002', creatorId: P, at: at(0, 9, 12), action: 'Edited course', target: 'Multiplication Tables v3' },
      { id: 'ACT-0003', creatorId: P, at: at(2, 16, 5), action: 'Submitted for review', target: 'Fractions: Visual Models v3' },
      { id: 'ACT-0004', creatorId: P, at: at(3), action: 'Created course', target: 'Measurement: Length and Weight' },
      { id: 'ACT-0005', creatorId: P, at: at(16), action: 'Changed password', target: 'Account' },
    ],
    allocationRequests: [],
    preferences: creators.map((c) => ({
      creatorId: c.id,
      notifications: { reviews: true, announcements: true, system: true, emailDigest: false },
      editor: { autosaveSeconds: 2, defaultLessonMinutes: 6, spellcheckLang: 'en-IN' as const },
      twoStep: false,
    })),
    sessions: [
      { id: 'SES-1', creatorId: P, device: 'Chrome on Windows', location: 'Chennai, IN', lastActive: at(0, 9, 42), current: true },
      { id: 'SES-2', creatorId: P, device: 'Safari on iPad', location: 'Chennai, IN', lastActive: at(3, 20, 15), current: false },
    ],
  };
}
