import { useState } from 'react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import type { CareerInput } from '../types/career';
import { GeometricBackdrop } from './GeometricBackdrop';

export type CareerRoute = '/' | '/certifications' | '/skill-gap' | '/roadmap';

interface StartingInputViewProps {
  input: CareerInput;
  onChange: (next: CareerInput) => void;
  onNavigate: (route: CareerRoute) => void;
}

export function StartingInputView({ input, onChange, onNavigate }: StartingInputViewProps) {
  const [validationError, setValidationError] = useState<string | null>(null);

  const { phase, activeTarget, statusMessage, toggleDictation } = useVoiceDictation({
    onApplyAll: (fields) => {
      onChange({
        skills: fields.skills || input.skills,
        job: fields.job || input.job,
        experience: fields.experience || input.experience,
      });
      setValidationError(null);
    },
    onApplyField: (field, text) => {
      onChange({
        ...input,
        [field]: text,
      });
      setValidationError(null);
    },
  });

  const handleAction = (route: CareerRoute) => {
    if (!input.skills.trim() && !input.job.trim() && !input.experience.trim()) {
      setValidationError('Enter or speak at least your skills or current job to continue.');
      return;
    }
    setValidationError(null);
    onNavigate(route);
  };

  const isGlobalListening = phase === 'LISTENING' && activeTarget === 'all';
  const isProcessing = phase === 'PROCESSING';

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-gutter-md py-gutter-xl md:px-page-margin md:py-section overflow-hidden">
      <GeometricBackdrop />

      <main className="relative z-10 w-full max-w-[680px] flex flex-col gap-gutter-xl">
        {/* Minimal Header */}
        <header className="flex flex-col gap-gutter-sm">
          <span className="font-display text-headline-sm md:text-headline-md font-bold tracking-tight text-light-primary dark:text-dark-primary">
            NammaWorkAI
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Map your next step at work
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            Speak or type your skills, current job, and experience. No account or personal details needed.
          </p>
        </header>

        {/* Voice-Based Input Bar */}
        <section
          aria-label="Voice input"
          className="flex items-center justify-between gap-gutter-md p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              id="global-voice-btn"
              type="button"
              onClick={() => toggleDictation('all')}
              disabled={isProcessing}
              aria-label={isGlobalListening ? 'Stop voice capture' : 'Speak all details by voice'}
              aria-pressed={isGlobalListening}
              className={`inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary ${
                isGlobalListening
                  ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                  : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container'
              } disabled:opacity-60`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isGlobalListening ? 'stop' : isProcessing ? 'hourglass_top' : 'mic'}
              </span>
            </button>
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Speak your background
              </span>
              <span
                id="voice-status-text"
                aria-live="polite"
                className={`font-body text-body-md ${
                  phase === 'ERROR'
                    ? 'text-light-error dark:text-dark-error'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {statusMessage}
              </span>
            </div>
          </div>
          <span
            id="voice-state-tag"
            className={`hidden sm:inline-flex font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full shrink-0 whitespace-nowrap ${
              phase === 'LISTENING' || phase === 'PROCESSING'
                ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                : phase === 'ERROR'
                  ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {phase}
          </span>
        </section>

        {/* Core Inputs */}
        <form
          id="career-input-form"
          className="flex flex-col gap-gutter-lg"
          onSubmit={(e) => e.preventDefault()}
        >
          {/* Skill Set */}
          <div className="flex flex-col gap-gutter-sm w-full">
            <div className="flex items-center justify-between gap-gutter-sm">
              <label
                htmlFor="skills-input"
                className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Skill Set
              </label>
              <button
                type="button"
                onClick={() => toggleDictation('skills')}
                disabled={isProcessing}
                aria-label={
                  phase === 'LISTENING' && activeTarget === 'skills'
                    ? 'Stop dictating skill set'
                    : 'Dictate skill set'
                }
                aria-pressed={phase === 'LISTENING' && activeTarget === 'skills'}
                className="inline-flex items-center gap-gutter-xs text-light-primary dark:text-dark-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary rounded-sm px-gutter-xs whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  {phase === 'LISTENING' && activeTarget === 'skills' ? 'stop' : 'mic'}
                </span>
                <span className="font-label text-label-sm">
                  {phase === 'LISTENING' && activeTarget === 'skills' ? 'Stop' : 'Voice'}
                </span>
              </button>
            </div>
            <textarea
              id="skills-input"
              rows={2}
              value={input.skills}
              onChange={(e) => {
                setValidationError(null);
                onChange({ ...input, skills: e.target.value });
              }}
              placeholder="e.g. Forklift operation, RF inventory scanning, pallet jack, basic safety checks"
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-body text-body-lg text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none resize-none"
            />
          </div>

          {/* Job Description */}
          <div className="flex flex-col gap-gutter-sm w-full">
            <div className="flex items-center justify-between gap-gutter-sm">
              <label
                htmlFor="job-input"
                className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Job Description
              </label>
              <button
                type="button"
                onClick={() => toggleDictation('job')}
                disabled={isProcessing}
                aria-label={
                  phase === 'LISTENING' && activeTarget === 'job'
                    ? 'Stop dictating job description'
                    : 'Dictate job description'
                }
                aria-pressed={phase === 'LISTENING' && activeTarget === 'job'}
                className="inline-flex items-center gap-gutter-xs text-light-primary dark:text-dark-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary rounded-sm px-gutter-xs whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  {phase === 'LISTENING' && activeTarget === 'job' ? 'stop' : 'mic'}
                </span>
                <span className="font-label text-label-sm">
                  {phase === 'LISTENING' && activeTarget === 'job' ? 'Stop' : 'Voice'}
                </span>
              </button>
            </div>
            <textarea
              id="job-input"
              rows={2}
              value={input.job}
              onChange={(e) => {
                setValidationError(null);
                onChange({ ...input, job: e.target.value });
              }}
              placeholder="e.g. Warehouse associate handling inbound receiving, staging, and order picking"
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-body text-body-lg text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none resize-none"
            />
          </div>

          {/* Experience */}
          <div className="flex flex-col gap-gutter-sm w-full">
            <div className="flex items-center justify-between gap-gutter-sm">
              <label
                htmlFor="experience-input"
                className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Experience
              </label>
              <button
                type="button"
                onClick={() => toggleDictation('experience')}
                disabled={isProcessing}
                aria-label={
                  phase === 'LISTENING' && activeTarget === 'experience'
                    ? 'Stop dictating experience'
                    : 'Dictate experience'
                }
                aria-pressed={phase === 'LISTENING' && activeTarget === 'experience'}
                className="inline-flex items-center gap-gutter-xs text-light-primary dark:text-dark-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary rounded-sm px-gutter-xs whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  {phase === 'LISTENING' && activeTarget === 'experience' ? 'stop' : 'mic'}
                </span>
                <span className="font-label text-label-sm">
                  {phase === 'LISTENING' && activeTarget === 'experience' ? 'Stop' : 'Voice'}
                </span>
              </button>
            </div>
            <input
              id="experience-input"
              type="text"
              value={input.experience}
              onChange={(e) => {
                setValidationError(null);
                onChange({ ...input, experience: e.target.value });
              }}
              placeholder="e.g. 3 years in distribution centers"
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-body text-body-lg text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
            />
          </div>
        </form>

        {validationError && (
          <p
            role="alert"
            className="font-body text-body-md text-light-error dark:text-dark-error bg-light-error-container/30 dark:bg-dark-error-container/30 border border-light-error/40 dark:border-dark-error/40 rounded-md px-gutter-md py-gutter-sm"
          >
            {validationError}
          </p>
        )}

        {/* Three Minimal Navigation Actions */}
        <nav aria-label="Career tools" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-sm">
          <button
            type="button"
            onClick={() => handleAction('/certifications')}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-md rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg text-center transition-colors duration-state-change ease-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary whitespace-nowrap"
          >
            <span>Suggest Certifications</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('/skill-gap')}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-md rounded-[8px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-center transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary whitespace-nowrap"
          >
            <span>Analyze Skill Gap</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('/roadmap')}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-md rounded-[8px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-center transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary whitespace-nowrap"
          >
            <span>Get Career Roadmap</span>
          </button>
        </nav>
      </main>
    </div>
  );
}
