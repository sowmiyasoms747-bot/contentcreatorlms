// Shared domain types. IDs and shapes are kept compatible with the Super Admin portal
// (creator, curriculum and content types) so both portals can later share an API.

export type CreatorStatus = 'Active' | 'Suspended' | 'Invited';

export type PermissionKey = 'createCourses' | 'uploadMedia' | 'configureGames' | 'quizzes' | 'publishDirectly';

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  createCourses: 'Create courses',
  uploadMedia: 'Upload media',
  configureGames: 'Configure games',
  quizzes: 'Quizzes and tests',
  publishDirectly: 'Publish directly',
};

export interface Creator {
  id: string; // ALS-CC-001
  name: string;
  displayName: string;
  email: string;
  mobile: string;
  bio: string;
  photo?: string;
  board: string;
  subject: string;
  classes: number[];
  syllabusVersion: string;
  status: CreatorStatus;
  permissions: Record<PermissionKey, boolean>;
  password: string; // demo only, never do this for real
  mustChangePassword: boolean;
  allocatedBy: string;
  createdAt: string;
  lastLoginAt?: string;
}

export type PublicCreator = Omit<Creator, 'password'>;

export interface SyllabusChapter {
  id: string; // SYL-MATH-4-06
  board: string;
  subject: string;
  classNo: number;
  number: number;
  title: string;
}

export interface Curriculum {
  board: string;
  syllabusVersion: string;
  syllabusStatus: 'Approved';
  subject: string;
  chapters: SyllabusChapter[];
  xpRules: XpRules;
}

export interface XpRules {
  theory: number;
  video: number;
  game: number;
  quiz: number;
  badge: { name: string; afterGames: number };
}

export type LessonType = 'theory' | 'video' | 'resource' | 'game' | 'quiz';

export type StudentCan = 'View' | 'View and download' | 'Download' | 'Launch package' | 'Listen';

export interface ResourceFile {
  id: string;
  mediaId?: string;
  name: string;
  kind: MediaType;
  sizeMb: number;
  studentCan: StudentCan;
  status: MediaStatus;
}

export interface VideoContent {
  source: 'upload' | 'library' | 'youtube';
  mediaIds: string[];
  youtubeUrl?: string;
  duration?: string; // m:ss
  captionsFile?: string;
  completionPercent: number;
  thumbnail?: string;
}

export interface Lesson {
  id: string; // LSN-0001
  type: LessonType;
  title: string;
  estMinutes: number;
  updatedAt: string;
  theoryHtml?: string;
  video?: VideoContent;
  resources?: ResourceFile[];
  gameId?: string;
  quizId?: string;
}

export interface CourseChapter {
  id: string; // CH-0001
  title: string;
  lessons: Lesson[];
}

export type CourseStatus = 'Draft' | 'Submitted' | 'In review' | 'Changes requested' | 'Published';

export interface VersionEntry {
  version: number;
  status: 'Draft' | 'Submitted' | 'In review' | 'Changes requested' | 'Approved' | 'Published' | 'Withdrawn' | 'Superseded';
  at: string;
  note: string;
  submissionId?: string;
  snapshot?: CourseChapter[];
}

export interface Course {
  id: string; // CRS-0001
  creatorId: string;
  title: string;
  description: string;
  board: string;
  subject: string;
  classNo: number;
  syllabusChapterId: string;
  coverColor: string;
  coverImage?: string;
  status: CourseStatus;
  version: number; // working version
  liveVersion?: number; // currently published version, if any
  availableForPackages: boolean;
  chapters: CourseChapter[];
  versions: VersionEntry[];
  createdAt: string;
  updatedAt: string;
  lastEditedLessonId?: string;
  stats?: CourseStats;
}

export interface CourseStats {
  learners: number;
  schools: number;
  rating: number;
  completion: number; // %
  avgScore: number; // %
  gamesPlayed: number;
  journey: { theory: number; video: number; game: number; quiz: number };
}

export type SubmissionStatus = 'Submitted' | 'In review' | 'Changes requested' | 'Approved' | 'Published' | 'Withdrawn';

export interface ReviewComment {
  id: string;
  authorId: string;
  authorName: string;
  location: string;
  lessonId?: string;
  text: string;
  status: 'Open' | 'Resolved';
  at: string;
  replies: { authorName: string; text: string; at: string }[];
}

export interface Submission {
  id: string; // SUB-0001
  courseId: string;
  creatorId: string;
  version: number;
  submittedAt: string;
  status: SubmissionStatus;
  reviewerId: string;
  reviewerName: string;
  note: string;
  reason?: string;
  decidedAt?: string;
  comments: ReviewComment[];
}

export interface GameTemplate {
  id: TemplateId;
  name: string;
  description: string;
  classMin: number;
  classMax: number;
  enabledBySuperAdmin: boolean;
}

export type TemplateId = 'match-pairs' | 'drag-drop' | 'memory-cards' | 'math-challenge' | 'word-puzzle' | 'quiz-challenge';

export interface CardSide {
  kind: 'text' | 'image';
  text: string; // for image cards this is the description / alt text
}

export interface GamePair {
  id: string;
  a: CardSide;
  b: CardSide;
}

export interface GameConfig {
  pairs: GamePair[]; // match pairs, memory cards
  items: { id: string; text: string; targetId: string }[]; // drag and drop
  targets: { id: string; label: string }[];
  range: { min: number; max: number; ops: ('+' | '-' | '×' | '÷')[]; count: number }; // math challenge
  words: { id: string; word: string; clue: string }[]; // word puzzle
  questionIds: string[]; // quiz challenge
}

export interface GameSettings {
  difficulty: 'Easy' | 'Medium' | 'Hard';
  timeLimit: 'No limit' | '1 min' | '2 min' | '5 min';
  attempts: 'Unlimited' | '1' | '2' | '3';
  shuffle: boolean;
  readAloud: boolean;
}

export interface GameActivity {
  id: string; // GAME-0001
  creatorId: string;
  templateId: TemplateId;
  title: string;
  classNo: number;
  courseId?: string;
  lessonId?: string;
  status: 'Draft' | 'Ready';
  config: GameConfig;
  settings: GameSettings;
  updatedAt: string;
}

export type QuestionType = 'mcq-single' | 'mcq-multi' | 'true-false' | 'fill-blank' | 'match' | 'short-answer' | 'ordering';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  'mcq-single': 'Multiple choice (one answer)',
  'mcq-multi': 'Multiple choice (multiple answers)',
  'true-false': 'True or false',
  'fill-blank': 'Fill in blank',
  match: 'Match',
  'short-answer': 'Short answer',
  ordering: 'Ordering',
};

export const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  'mcq-single': 'MCQ',
  'mcq-multi': 'MCQ (multi)',
  'true-false': 'True or false',
  'fill-blank': 'Fill in blank',
  match: 'Match',
  'short-answer': 'Short answer',
  ordering: 'Ordering',
};

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type Bloom = 'Remember' | 'Understand' | 'Apply' | 'Analyse' | 'Evaluate' | 'Create';

export interface QuestionOption {
  id: string;
  text: string;
  correct: boolean;
  image?: string;
}

export interface Question {
  id: string; // Q-0001
  creatorId: string;
  classNo: number;
  syllabusChapterId: string;
  type: QuestionType;
  text: string;
  options: QuestionOption[]; // mcq, true/false
  answer: string; // fill in blank, short answer
  pairs: { id: string; left: string; right: string }[]; // match
  order: { id: string; text: string }[]; // ordering (correct order)
  marks: number;
  explanation: string;
  difficulty: Difficulty;
  bloom: Bloom;
  status: 'Draft' | 'In review' | 'Approved';
  correctRate?: number; // analytics, published only
  createdAt: string;
  updatedAt: string;
}

export interface Quiz {
  id: string; // QZ-0001
  creatorId: string;
  title: string;
  classNo: number;
  syllabusChapterId?: string;
  courseId?: string;
  lessonId?: string;
  kind: 'practice' | 'chapter-test';
  passMark: number;
  timeLimit: 'No limit' | '5 min' | '10 min' | '15 min' | '20 min' | '30 min';
  attempts: 'Unlimited' | '1' | '2' | '3';
  shuffle: boolean;
  showAnswers: boolean;
  questionIds: string[];
  status: 'Draft' | 'Ready';
  updatedAt: string;
}

export type MediaType = 'video' | 'image' | 'pdf' | 'ppt' | 'word' | 'scorm' | 'audio';
export type MediaStatus = 'Ready' | 'Uploading' | 'Processing' | 'Flagged';

export interface MediaItem {
  id: string; // MED-0001
  creatorId: string;
  name: string;
  type: MediaType;
  sizeMb: number;
  status: MediaStatus;
  progress?: number;
  duration?: string;
  pages?: number;
  altText?: string;
  flaggedReason?: string;
  uploadedAt: string;
}

export type NotificationCategory = 'reviews' | 'announcements' | 'system';

export interface AppNotification {
  id: string;
  creatorId: string;
  category: NotificationCategory;
  tone: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  title: string;
  detail: string;
  at: string;
  read: boolean;
  link?: string;
}

export interface ActivityEntry {
  id: string;
  creatorId: string;
  at: string;
  action: string;
  target: string;
}

export interface AllocationRequest {
  id: string;
  creatorId: string;
  classes: number[];
  subjects: string[];
  reason: string;
  at: string;
}

export interface Preferences {
  creatorId: string;
  notifications: { reviews: boolean; announcements: boolean; system: boolean; emailDigest: boolean };
  editor: { autosaveSeconds: number; defaultLessonMinutes: number; spellcheckLang: 'en-IN' | 'en-GB' | 'en-US' | 'ta-IN' };
  twoStep: boolean;
}

export interface Session {
  id: string;
  creatorId: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface Db {
  seededAt: string;
  creators: Creator[];
  curricula: Curriculum[];
  templates: GameTemplate[];
  courses: Course[];
  submissions: Submission[];
  games: GameActivity[];
  quizzes: Quiz[];
  questions: Question[];
  media: MediaItem[];
  notifications: AppNotification[];
  activity: ActivityEntry[];
  allocationRequests: AllocationRequest[];
  preferences: Preferences[];
  sessions: Session[];
}

export interface SearchResult {
  kind: 'course' | 'lesson' | 'question' | 'media';
  id: string;
  title: string;
  subtitle: string;
  link: string;
}
