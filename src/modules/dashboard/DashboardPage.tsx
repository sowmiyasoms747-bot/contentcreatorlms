import { Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { JourneyStrip } from '@/components/common/JourneyStrip';
import { KpiCard, StatTile } from '@/components/common/KpiCard';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionGate } from '@/components/common/PermissionGate';
import { QueryView, EmptyState } from '@/components/common/States';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useCrumbs } from '@/store/chrome';
import { classRange, formatDate, formatNumber, formatTime, greeting, plural, relativeTime } from '@/utils/format';
import { dashboardService } from './service';

export default function DashboardPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Dashboard' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const q = useQuery(() => dashboardService.get(), []);

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${me.name.split(' ')[0]}`}
        subtitle={`${me.board} · ${me.subject} · ${classRange(me.classes)} · allocated by Super Admin`}
        actions={
          <>
            <PermissionGate permission="createCourses" fallback={(r) => <Button disabledReason={r}><Plus /> New course</Button>}>
              <Button onClick={() => navigate('/courses?new=1')}>
                <Plus /> New course
              </Button>
            </PermissionGate>
            <PermissionGate permission="uploadMedia" fallback={(r) => <Button variant="secondary" disabledReason={r}>Upload media</Button>}>
              <Button variant="secondary" onClick={() => navigate('/media?upload=1')}>
                Upload media
              </Button>
            </PermissionGate>
            <PermissionGate permission="quizzes" fallback={(r) => <Button variant="secondary" disabledReason={r}>New quiz</Button>}>
              <Button variant="secondary" onClick={() => navigate('/quizzes?new=1')}>
                New quiz
              </Button>
            </PermissionGate>
          </>
        }
      />
      <QueryView
        q={q}
        skeleton={
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[120px] rounded-card" />
              ))}
            </div>
            <Skeleton className="h-64 rounded-card" />
          </div>
        }
      >
        {(d) => (
          <div className="space-y-4">
            <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard label="My courses" value={d.kpis.courses} hint={`${d.kpis.published} published`} hintTone="success" to="/courses" />
              <KpiCard label="Lessons authored" value={d.kpis.lessons} hint={`+${d.kpis.lessonsThisWeek} this week`} hintTone="success" to="/courses?sort=completeness" />
              <KpiCard label="In review" value={d.kpis.inReview} hint="Waiting on Super Admin" hintTone="warning" to="/courses?tab=in-review" />
              <KpiCard label="Changes requested" value={d.kpis.changesRequested} hint="Fix and resubmit" hintTone="error" to="/courses?tab=changes-requested" />
            </section>

            <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
              <Card>
                <CardHeader title="Continue where you left off" action={d.continueCourse ? `Autosaved ${formatTime(d.continueCourse.updatedAt)}` : undefined} />
                <CardBody>
                  {d.continueCourse ? (
                    <div className="flex flex-col gap-4 rounded-card border border-line bg-[#F8FAFE] p-4 sm:flex-row sm:items-center">
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-ctl bg-gradient-to-br from-primary to-[#4F7FEA] font-heading text-2xl font-bold text-white" aria-hidden>
                        ½
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink">{d.continueCourse.title}</p>
                        <p className="mt-0.5 text-[13px] text-muted">
                          Class {d.continueCourse.classNo}
                          {d.continueLesson && ` · Chapter ${d.continueLesson.chapterIndex}, Lesson ${d.continueLesson.lessonIndex} · ${d.continueLesson.title}`}
                        </p>
                        <ProgressBar value={d.continueCourse.completeness} className="mt-2.5" label={`${d.continueCourse.completeness}% complete`} />
                        <p className="mt-1 text-xs text-muted">{d.continueCourse.completeness}% complete</p>
                      </div>
                      <Button onClick={() => navigate(`/courses/${d.continueCourse!.id}/build${d.continueLesson ? `/${d.continueLesson.id}` : ''}`)}>Open builder</Button>
                    </div>
                  ) : (
                    <EmptyState title="Nothing in progress" description="Start a course from My Allocation." action={<Button onClick={() => navigate('/allocation')}>Go to My Allocation</Button>} className="py-6" />
                  )}
                  <h3 className="mb-3 mt-6 text-sm font-semibold text-ink">Learning journey for primary lessons</h3>
                  <JourneyStrip />
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Needs your attention" action={<Link to="/reviews" className="font-semibold text-primary underline">Reviews</Link>} />
                <CardBody className="pt-3">
                  {d.attention.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted">Nothing needs you right now.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {d.attention.map(({ course, submission }) => {
                        const to = submission ? `/reviews/${submission.id}` : `/courses/${course.id}/build`;
                        const line =
                          course.status === 'Changes requested'
                            ? `${plural(submission?.comments.filter((c) => c.status === 'Open').length ?? 0, 'comment')} from ${submission?.reviewerName ?? 'reviewer'} · ${relativeTime(submission?.decidedAt ?? course.updatedAt)}`
                            : course.status === 'Published'
                              ? `Approved and published · ${formatDate(submission?.decidedAt ?? course.updatedAt)}`
                              : `Submitted v${submission?.version ?? course.version} · ${relativeTime(submission?.submittedAt ?? course.updatedAt)}`;
                        return (
                          <li key={course.id}>
                            <Link to={to} className="flex items-center justify-between gap-3 py-3 hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-ink">{course.title}</span>
                                <span className="block truncate text-[13px] text-muted">{line}</span>
                              </span>
                              <StatusChip status={course.status === 'Submitted' ? 'In review' : course.status} />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Allocation coverage" action="Chapters with published lessons" />
                <CardBody>
                  <ul className="space-y-3.5">
                    {d.coverage.map((c) => (
                      <li key={c.classNo} className="grid grid-cols-[64px_1fr_44px] items-center gap-3 text-[15px]">
                        <Link to={`/allocation?class=${c.classNo}`} className="text-ink hover:text-primary hover:underline">
                          Class {c.classNo}
                        </Link>
                        <div className="relative h-2 overflow-hidden rounded-full bg-[#E6ECF5]" role="img" aria-label={`Class ${c.classNo}: ${c.published}% published, ${c.started}% started`}>
                          <div className="absolute inset-y-0 left-0 rounded-full bg-[#AFC3EE]" style={{ width: `${c.started}%` }} />
                          <div className="absolute inset-y-0 left-0 rounded-full bg-navy" style={{ width: `${c.published}%` }} />
                        </div>
                        <span className="text-right font-semibold">{c.published}%</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-navy" /> Published</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#AFC3EE]" /> Course started</span>
                  </p>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Student engagement" action="Published courses · 30 days" />
                <CardBody>
                  {d.engagement.courses.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted">Data appears here once a course is published.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <StatTile label="Learners" value={formatNumber(d.engagement.learners)} />
                        <StatTile label="Avg completion" value={`${d.engagement.completion}%`} />
                        <StatTile label="Avg quiz score" value={`${d.engagement.avgScore}%`} />
                      </div>
                      <ul className="mt-4 divide-y divide-line">
                        {d.engagement.courses.map((c) => (
                          <li key={c.id}>
                            <Link to={`/analytics?course=${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-bg">
                              <span>
                                <span className="block font-semibold text-ink">{c.title}</span>
                                <span className="block text-[13px] text-muted">
                                  {formatNumber(c.learners)} learners · {c.schools} schools
                                </span>
                              </span>
                              <span className="font-semibold">{c.completion}%</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        )}
      </QueryView>
    </>
  );
}
