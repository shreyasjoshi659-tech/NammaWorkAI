import { useCallback, useEffect, useState } from 'react';
import { fetchCareerRoadmap } from '../services/careerApi';
import type { CareerInput, RoadmapResult } from '../types/career';
import { GeometricBackdrop } from './GeometricBackdrop';

interface GetCareerRoadmapViewProps {
  input: CareerInput;
  onBack: () => void;
}

export function GetCareerRoadmapView({ input, onBack }: GetCareerRoadmapViewProps) {
  const [duration, setDuration] = useState<string>(input.duration || '12 Weeks');
  const [data, setData] = useState<RoadmapResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const load = useCallback(
    async (force = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchCareerRoadmap({ ...input, duration }, { force, signal });
        if (!signal?.aborted) {
          setData(result);
          setCompletedSteps([]); // Reset progress on new roadmap load
        }
      } catch (err) {
        if (!signal?.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to build your career roadmap. Please try again.'
          );
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [input, duration]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(false, controller.signal);
    return () => controller.abort();
  }, [load]);

  const toggleStepCompleted = (index: number) => {
    setCompletedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const totalSteps = data?.steps?.length || 0;
  const completedCount = completedSteps.length;
  const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  return (
    <div className="relative min-h-screen flex flex-col items-center px-gutter-md py-gutter-xl md:px-page-margin md:py-section overflow-hidden">
      <GeometricBackdrop />

      <main className="relative z-10 w-full max-w-[680px] flex flex-col gap-gutter-xl">
        {/* Linear Back Navigation */}
        <div className="flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg transition-colors duration-state-change ease-state-change hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Input</span>
          </button>

          {!loading && data && (
            <button
              type="button"
              onClick={() => void load(true)}
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary rounded-sm px-gutter-xs py-gutter-xs whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                refresh
              </span>
              <span>Refresh</span>
            </button>
          )}
        </div>

        {/* Page Header + Full Roadmap Description */}
        <header className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-xs">
            <span className="font-display text-title-lg md:text-headline-sm font-bold tracking-tight text-light-primary dark:text-dark-primary">
              NammaWorkAI
            </span>
            <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container uppercase tabular-nums w-fit">
              {loading ? 'Career Roadmap' : `Roadmap • ${data?.totalDuration || duration}`}
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            {loading ? 'Mapping your step-by-step path' : data?.headline || 'Your Career Roadmap'}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            {loading
              ? 'Sequencing credentials, adjacent skills, and technical milestones around your target timeline...'
              : data?.summary || ''}
          </p>
        </header>

        {/* Target Learning Duration Selector */}
        <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
            Target Learning Duration
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {['4 Weeks', '8 Weeks', '12 Weeks', '24 Weeks', '6 Months'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setDuration(opt);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  duration === opt
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Progress Tracking Bar */}
        {!loading && !error && data && totalSteps > 0 && (
          <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-gutter-md">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Progress: {completedCount} of {totalSteps} steps completed ({progressPercent}%)
              </span>
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
                {totalSteps - completedCount} remaining
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <div
                className="h-full bg-light-primary dark:bg-dark-primary transition-all duration-300 ease-out rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <section aria-label="Loading roadmap steps" className="flex flex-col gap-gutter-md">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant animate-pulse"
              >
                <div className="flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm flex-1">
                    <div className="h-3 w-44 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-5 w-3/4 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <div className="h-6 w-20 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high shrink-0" />
                </div>
                <div className="h-10 w-full rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <div className="h-3 w-52 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="h-4 w-5/6 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Error State */}
        {!loading && error && (
          <section
            role="alert"
            className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-error/50 dark:border-dark-error/50"
          >
            <h2 className="font-title text-title-md text-light-error dark:text-dark-error">
              Unable to generate career roadmap
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {error}
            </p>
            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => void load(true)}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-[8px] bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Edit Input
              </button>
            </div>
          </section>
        )}

        {/* Sequential Milestone Timeline with Vertical Progress Linkage */}
        {!loading && !error && data && (
          <section aria-label="Roadmap steps" className="relative flex flex-col gap-gutter-md">
            {/* Vertical connecting progress line */}
            <div
              aria-hidden="true"
              className="absolute left-6 top-6 bottom-6 w-0.5 bg-light-outline-variant dark:bg-dark-outline-variant pointer-events-none hidden sm:block"
            />

            {data.steps.map((step, index) => {
              const isCompleted = completedSteps.includes(index);
              return (
                <article
                  key={`${step.title}-${index}`}
                  onClick={() => toggleStepCompleted(index)}
                  className={`relative flex flex-col gap-gutter-md p-gutter-lg rounded-md border transition-all cursor-pointer ${
                    isCompleted
                      ? 'bg-light-surface-container dark:bg-dark-surface-container/60 border-light-primary dark:border-dark-primary opacity-90'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
                  }`}
                >
                  <header className="flex items-start justify-between gap-gutter-md">
                    <div className="flex items-start gap-gutter-md min-w-0">
                      {/* Interactive Step Node / Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStepCompleted(index);
                        }}
                        aria-label={isCompleted ? `Mark step ${index + 1} incomplete` : `Mark step ${index + 1} complete`}
                        className={`inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-full font-label text-label-sm transition-colors ${
                          isCompleted
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                            : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary'
                        }`}
                      >
                        {isCompleted ? (
                          <span className="material-symbols-outlined text-sm" aria-hidden="true">
                            check
                          </span>
                        ) : (
                          index + 1
                        )}
                      </button>

                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase">
                          {step.phaseLabel} {isCompleted && '• COMPLETED'}
                        </span>
                        <h2
                          className={`font-title text-title-md ${
                            isCompleted
                              ? 'line-through text-light-outline dark:text-dark-outline'
                              : 'text-light-on-surface dark:text-dark-on-surface'
                          }`}
                        >
                          {step.title}
                        </h2>
                      </div>
                    </div>

                    {/* Duration Badge */}
                    <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container shrink-0 whitespace-nowrap tabular-nums">
                      {step.duration}
                    </span>
                  </header>

                  <p
                    className={`font-body text-body-md text-pretty sm:pl-11 ${
                      isCompleted ? 'text-light-outline dark:text-dark-outline' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {step.description}
                  </p>

                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs sm:ml-11">
                    <span className="font-label text-label-sm text-light-tertiary dark:text-dark-tertiary uppercase">
                      Venues &amp; Opportunities Unlocked
                    </span>
                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                      {step.opportunitiesUnlocked}
                    </p>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
