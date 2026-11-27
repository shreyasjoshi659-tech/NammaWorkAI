export interface CareerInput {
  skills: string;
  job: string;
  experience: string;
  duration?: string;
}

export interface CertificationItem {
  title: string;
  issuer: string;
  badge: string;
  description: string;
  matches: string;
  officialUrl: string;
}

export interface CertificationsResult {
  contextSummary: string;
  certifications: CertificationItem[];
}

export interface SkillGapItem {
  title: string;
  subtitle: string;
  roiTier: 'High ROI' | 'Moderate ROI';
  description: string;
  qualifiesFor: string;
  payLift: string;
  learnUrl: string;
}

export interface SkillGapResult {
  contextSummary: string;
  skillGaps: SkillGapItem[];
}

export interface RoadmapStep {
  phaseLabel: string;
  title: string;
  duration: string;
  description: string;
  opportunitiesUnlocked: string;
}

export interface RoadmapResult {
  totalDuration: string;
  headline: string;
  summary: string;
  steps: RoadmapStep[];
}

export interface VoiceParseResult {
  transcript: string;
  skills?: string;
  job?: string;
  experience?: string;
}
