import { useCallback, useEffect, useState } from 'react';
import { AnalyzeSkillGapView } from './components/AnalyzeSkillGapView';
import { GetCareerRoadmapView } from './components/GetCareerRoadmapView';
import { StartingInputView, type CareerRoute } from './components/StartingInputView';
import { SuggestCertificationsView } from './components/SuggestCertificationsView';
import type { CareerInput } from './types/career';

const DEFAULT_INPUT: CareerInput = {
  skills: 'Forklift operation, barcode scanning, E-way bill verification, Tally ERP stock entry',
  job: 'Warehouse associate at 3PL logistics hub handling inbound staging and dispatch audits',
  experience: '3 years in Indian regional distribution centers (Bhiwandi / Manesar / Sriperumbudur)',
};

function readInitialInput(): CareerInput {
  try {
    const skills = sessionStorage.getItem('tp_skills');
    const job = sessionStorage.getItem('tp_job');
    const experience = sessionStorage.getItem('tp_experience');
    if (skills !== null || job !== null || experience !== null) {
      return {
        skills: skills ?? '',
        job: job ?? '',
        experience: experience ?? '',
      };
    }
  } catch {
    // Ignore storage access failures
  }
  return DEFAULT_INPUT;
}

function normalizeRoute(pathname: string): CareerRoute {
  if (pathname === '/certifications') return '/certifications';
  if (pathname === '/skill-gap') return '/skill-gap';
  if (pathname === '/roadmap') return '/roadmap';
  return '/';
}

const ROUTE_TITLES: Record<CareerRoute, string> = {
  '/': 'NammaWorkAI — Career Assistance',
  '/certifications': 'Suggest Certifications — NammaWorkAI',
  '/skill-gap': 'Analyze Skill Gap — NammaWorkAI',
  '/roadmap': 'Get Career Roadmap — NammaWorkAI',
};

export default function App() {
  const [input, setInput] = useState<CareerInput>(readInitialInput);
  const [route, setRoute] = useState<CareerRoute>(() =>
    normalizeRoute(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  const handleInputChange = useCallback((next: CareerInput) => {
    setInput(next);
    try {
      sessionStorage.setItem('tp_skills', next.skills);
      sessionStorage.setItem('tp_job', next.job);
      sessionStorage.setItem('tp_experience', next.experience);
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const navigate = useCallback((nextRoute: CareerRoute) => {
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== nextRoute) {
        window.history.pushState(null, '', nextRoute);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (route === '/certifications') {
    return <SuggestCertificationsView input={input} onBack={() => navigate('/')} />;
  }

  if (route === '/skill-gap') {
    return <AnalyzeSkillGapView input={input} onBack={() => navigate('/')} />;
  }

  if (route === '/roadmap') {
    return <GetCareerRoadmapView input={input} onBack={() => navigate('/')} />;
  }

  return (
    <StartingInputView input={input} onChange={handleInputChange} onNavigate={navigate} />
  );
}
