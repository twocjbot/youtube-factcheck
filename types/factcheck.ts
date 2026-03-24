export type Verdict =
  | 'true'
  | 'mostly-true'
  | 'mixed'
  | 'mostly-false'
  | 'false'
  | 'unverifiable';

export interface Source {
  title: string;
  url: string;
  snippet: string;
  supports: boolean;
}

export interface Claim {
  id: string;
  text: string;
  category: string;
  timestamp?: string;
  verdict: Verdict;
  confidence: number;
  explanation: string;
  sources: Source[];
}

export interface AnalysisResult {
  videoTitle: string;
  videoUrl: string;
  channelName: string;
  totalClaims: number;
  claims: Claim[];
  overallScore: number;
  summary: string;
}

export interface ExtractedClaim {
  text: string;
  category: string;
  timestamp?: string;
}

export interface PipelineEvent {
  type:
    | 'status'
    | 'transcript'
    | 'claims-extracted'
    | 'claim-updated'
    | 'complete'
    | 'error';
  message?: string;
  transcript?: string;
  claims?: Claim[];
  claim?: Claim;
  result?: AnalysisResult;
}
