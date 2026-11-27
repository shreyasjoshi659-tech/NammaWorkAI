import type {
  CareerInput,
  CertificationsResult,
  RoadmapResult,
  SkillGapResult,
  VoiceParseResult,
} from '../types/career';

const CACHE_PREFIX = 'tp_cache_v3_';

function getCacheKey(kind: string, input: CareerInput): string {
  const signature = `${input.skills.trim()}|${input.job.trim()}|${input.experience.trim()}`;
  return `${CACHE_PREFIX}${kind}_${signature}`;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export async function parseVoiceInput(params: {
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
  targetField: 'all' | 'skills' | 'job' | 'experience';
}): Promise<VoiceParseResult> {
  return postJson<VoiceParseResult>('/api/voice/parse', params);
}

export async function fetchCertifications(
  input: CareerInput,
  options?: { force?: boolean; signal?: AbortSignal }
): Promise<CertificationsResult> {
  const key = getCacheKey('certs', input);
  if (!options?.force) {
    const cached = readCache<CertificationsResult>(key);
    if (cached) return cached;
  }
  const result = await postJson<CertificationsResult>(
    '/api/career/certifications',
    input,
    options?.signal
  );
  writeCache(key, result);
  return result;
}

export async function fetchSkillGap(
  input: CareerInput,
  options?: { force?: boolean; signal?: AbortSignal; refreshCount?: number }
): Promise<SkillGapResult> {
  const key = getCacheKey('skill_gap', input);
  if (!options?.force) {
    const cached = readCache<SkillGapResult>(key);
    if (cached) return cached;
  }
  const body = options?.force ? { ...input, refreshNonce: Date.now(), refreshCount: options?.refreshCount ?? 0 } : input;
  const result = await postJson<SkillGapResult>('/api/career/skill-gap', body, options?.signal);
  if (!options?.force) {
    writeCache(key, result);
  }
  return result;
}

export async function fetchCareerRoadmap(
  input: CareerInput,
  options?: { force?: boolean; signal?: AbortSignal }
): Promise<RoadmapResult> {
  const key = getCacheKey('roadmap', input);
  if (!options?.force) {
    const cached = readCache<RoadmapResult>(key);
    if (cached) return cached;
  }
  const result = await postJson<RoadmapResult>('/api/career/roadmap', input, options?.signal);
  writeCache(key, result);
  return result;
}
