import type { Course, GameActivity, MediaItem, Question, Quiz, Submission } from './index';

export interface CourseSummary extends Course {
  lessonCount: number;
  completeLessons: number;
  completeness: number;
  games: number;
  quizzes: number;
  latestSubmissionId?: string;
  openComments: number;
}

export interface SubmissionListItem extends Submission {
  courseTitle: string;
  classNo: number;
  courseStatus?: Course['status'];
  liveVersion?: number;
}

export interface SubmissionDetail extends Submission {
  course: CourseSummary | null;
}

export interface MediaUsage {
  courseId: string;
  courseTitle: string;
  lessonId?: string;
  lessonTitle: string;
  published: boolean;
}

export interface MediaWithUsage extends MediaItem {
  usage: MediaUsage[];
}

export interface QuestionWithUsage extends Question {
  usedIn: number;
}

export interface QuizSummary extends Quiz {
  courseTitle?: string;
  marks: number;
}

export interface QuizDetail extends Quiz {
  courseTitle?: string;
  questions: Question[];
}

export interface GameSummary extends GameActivity {
  courseTitle?: string;
}

export interface DashboardData {
  kpis: { courses: number; published: number; lessons: number; lessonsThisWeek: number; inReview: number; changesRequested: number };
  continueCourse: { id: string; title: string; classNo: number; completeness: number; updatedAt: string } | null;
  continueLesson?: { id: string; title: string; type: string; chapterIndex: number; lessonIndex: number };
  attention: { course: CourseSummary; submission?: Submission }[];
  coverage: { classNo: number; chapters: number; published: number; started: number }[];
  engagement: {
    learners: number;
    completion: number;
    avgScore: number;
    courses: { id: string; title: string; learners: number; schools: number; completion: number }[];
  };
}

export interface AnalyticsRow {
  id: string;
  title: string;
  classNo: number;
  version: number;
  schools: number;
  learners: number;
  completion: number;
  avgScore: number;
  rating: number;
  gamesPlayed: number;
}

export interface AnalyticsData {
  range: string;
  days: number;
  courseFilter: string;
  courses: { id: string; title: string }[];
  kpis: { learners: number; completion: number; avgScore: number; gamesPlayed: number };
  journey: { step: string; completion: number }[];
  hardest: { id: string; text: string; correctRate: number; quizTitle: string; courseTitle: string }[];
  rows: AnalyticsRow[];
  trend: { date: string; activeLearners: number; gamesPlayed: number }[];
}
