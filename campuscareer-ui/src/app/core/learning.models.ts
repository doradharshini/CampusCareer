// Models for Classroom and Prep (classroom-prep-service, port 8082). Mirror docs/classroom-prep-api.md.

// ---------- Classroom ----------
export interface ClassResponse {
  id: number;
  name: string;
  subject: string | null;
  description: string | null;
  teacherEmail: string;
  studentCount: number;
  joinCode: string | null; // only for the teacher / admin
  canManage: boolean;
  createdAt: string;
}
export interface CreateClassRequest {
  name: string;
  subject?: string | null;
  description?: string | null;
}
export interface StudentResponse {
  studentId: number;
  email: string;
  joinedAt: string;
}
export interface LessonResponse {
  id: number;
  classId: number;
  title: string;
  body: string | null;
  linkUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  createdAt: string;
}
export interface AnnouncementResponse {
  id: number;
  classId: number;
  authorEmail: string;
  message: string;
  createdAt: string;
}
export type SubmissionState = 'NOT_SUBMITTED' | 'SUBMITTED' | 'LATE' | 'GRADED';
export interface MySubmission {
  state: SubmissionState;
  submissionId: number | null;
  submittedAt: string | null;
  points: number | null;
  feedback: string | null;
}
export interface AssignmentResponse {
  id: number;
  classId: number;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  maxPoints: number;
  createdAt: string;
  submissionCount: number | null; // teacher view
  mine: MySubmission | null; // student view
}
export interface CreateAssignmentRequest {
  title: string;
  instructions?: string | null;
  dueAt?: string | null;
  maxPoints?: number | null;
}
export interface SubmissionResponse {
  id: number;
  assignmentId: number;
  studentId: number;
  studentEmail: string;
  textAnswer: string | null;
  fileName: string | null;
  fileSize: number | null;
  submittedAt: string;
  late: boolean;
  points: number | null;
  feedback: string | null;
  gradedAt: string | null;
}

// ---------- Prep ----------
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export interface QuestionRequest {
  subject: string;
  topic: string;
  difficulty: Difficulty;
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string | null;
}
export interface QuestionResponse extends QuestionRequest {
  id: number;
  explanation: string | null;
  canEdit: boolean;
}
export interface QuizSummary {
  id: number;
  title: string;
  subject: string | null;
  classId: number | null;
  className: string | null;
  timeLimitMinutes: number;
  questionCount: number;
  published: boolean;
  canManage: boolean;
  attemptCount: number;
  bestPercent: number | null;
  openAttemptId: number | null;
  createdAt: string;
}
export interface QuizDetail {
  quiz: QuizSummary;
  questions: QuestionResponse[];
}
export interface CreateQuizRequest {
  title: string;
  subject?: string | null;
  classId?: number | null;
  timeLimitMinutes: number;
  questionIds: number[];
}
export interface PlayQuestion {
  id: number;
  text: string;
  options: string[];
}
export interface AttemptView {
  attemptId: number;
  quizId: number;
  quizTitle: string;
  startedAt: string;
  deadline: string;
  timeLimitMinutes: number;
  questions: PlayQuestion[];
}
export interface ResultQuestion {
  id: number;
  text: string;
  options: string[];
  correctIndex: number;
  chosenIndex: number | null;
  correct: boolean;
  explanation: string | null;
}
export interface AttemptResult {
  attemptId: number;
  quizId: number;
  quizTitle: string;
  studentEmail: string;
  score: number;
  total: number;
  percent: number;
  late: boolean;
  startedAt: string;
  submittedAt: string;
  questions: ResultQuestion[];
}
export interface AttemptSummary {
  attemptId: number;
  quizId: number;
  quizTitle: string;
  studentEmail: string;
  status: 'IN_PROGRESS' | 'SUBMITTED';
  score: number | null;
  total: number | null;
  percent: number | null;
  late: boolean;
  startedAt: string;
  submittedAt: string | null;
}
export interface TopicProgress {
  subject: string;
  topic: string;
  answered: number;
  correct: number;
  accuracy: number; // 0..1
}
export interface SubjectProgress {
  subject: string;
  answered: number;
  correct: number;
  accuracy: number;
}
export interface ProgressResponse {
  quizzesTaken: number;
  questionsAnswered: number;
  correctAnswers: number;
  accuracy: number;
  subjects: SubjectProgress[];
  topics: TopicProgress[];
  weakTopics: TopicProgress[];
}
export type InterviewStatus = 'NOT_STARTED' | 'PRACTICING' | 'CONFIDENT';
export interface InterviewItem {
  id: number;
  category: string;
  difficulty: Difficulty;
  question: string;
  modelAnswer: string | null;
  status: InterviewStatus | null; // null for teachers / admins
  canDelete: boolean;
}
export interface InterviewRequest {
  category: string;
  difficulty: Difficulty;
  question: string;
  modelAnswer?: string | null;
}
