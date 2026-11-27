import { useCallback, useEffect, useState } from 'react';
import { fetchSkillGap } from '../services/careerApi';
import type { CareerInput, SkillGapResult } from '../types/career';
import { GeometricBackdrop } from './GeometricBackdrop';

interface AnalyzeSkillGapViewProps {
  input: CareerInput;
  onBack: () => void;
}

export function AnalyzeSkillGapView({ input, onBack }: AnalyzeSkillGapViewProps) {
  const [data, setData] = useState<SkillGapResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState<number>(0);

  const load = useCallback(
    async (force = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const nextCount = force ? refreshCount + 1 : refreshCount;
        if (force) {
          setRefreshCount(nextCount);
        }
        const result = await fetchSkillGap(input, { force, signal, refreshCount: nextCount });
        if (!signal?.aborted) {
          setData(result);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to analyze skill gaps. Please try again.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [input, refreshCount]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(false, controller.signal);
    return () => controller.abort();
  }, [load]);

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

        {/* Page Header */}
        <header className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-xs">
            <span className="font-display text-title-lg md:text-headline-sm font-bold tracking-tight text-light-primary dark:text-dark-primary">
              NammaWorkAI
            </span>
            <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container uppercase w-fit">
              Skill Gap Analysis
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            High-return skills to learn next
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            {loading
              ? 'Identifying high-return adjacent skills that build on your current background...'
              : data?.contextSummary ||
                'Adjacent skills that build directly on your background and qualify you for higher-paying technical and lead roles.'}
          </p>
        </header>

        {/* Loading State */}
        {loading && (
          <section aria-label="Loading skill gap analysis" className="flex flex-col gap-gutter-md">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant animate-pulse"
              >
                <div className="flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm flex-1">
                    <div className="h-5 w-3/4 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-4 w-1/2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <div className="h-6 w-20 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high shrink-0" />
                </div>
                <div className="h-10 w-full rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
                  <div className="h-4 w-48 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="h-4 w-28 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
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
              Unable to analyze skill gap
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

        {/* Skill Gap Cards */}
        {!loading && !error && data && (
          <section
            aria-label="Recommended skills for asymmetric returns"
            className="flex flex-col gap-gutter-md"
          >
            {data.skillGaps.map((item, index) => (
              <article
                key={`${item.title}-${index}`}
                className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <header className="flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {item.title}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    className={`font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full shrink-0 whitespace-nowrap ${
                      item.roiTier === 'High ROI'
                        ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                        : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {item.roiTier}
                  </span>
                </header>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  {item.description}
                </p>
                <footer className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm text-light-tertiary dark:text-dark-tertiary">
                    Qualifies for: {item.qualifiesFor}
                  </span>
                  <div className="flex items-center gap-gutter-md">
                    <span className="font-label text-label-sm text-light-outline dark:text-dark-outline tabular-nums">
                      {item.payLift}
                    </span>
                    <a
                      href={item.learnUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        if (item.learnUrl) {
                          window.open(item.learnUrl, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Learn Skill</span>
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        open_in_new
                      </span>
                    </a>
                  </div>
                </footer>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
