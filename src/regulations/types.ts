import type { Signal, EvidenceSource } from "../compliance/evidence.ts";

export type Rule = {
  title: string;
  reference: string;
  url: string;
  relatedLaw?: { reference: string; url: string };
  guidance: string;
  // A full match needs every concept in one document.
  all: Signal[];
  related?: Signal[];
  scope?: EvidenceSource["scope"];
  conditional?: boolean;
  check?: "minimization" | "presence";
  resolve?: (documents: EvidenceSource[]) => RuleDecision | undefined;
};

export type RuleDecision = {
  status: "FOUND" | "REVIEW" | "N/A";
  reason: string;
  sources: EvidenceSource[];
};

export type Regulation = {
  name: string;
  region: string;
  effective: string;
  reviewed: string;
  rules: Rule[];
};
