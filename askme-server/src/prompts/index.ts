/**
 * Prompts Index
 * 
 * Exports all available MCP prompts for the AskMeMCP server
 */

import { 
  HUMAN_DECISION_PROMPT, 
  generateHumanDecisionPrompt,
  type HumanDecisionArgs 
} from './human-decision.prompt.js';

import { 
  EXPERT_CONSULTATION_PROMPT, 
  generateExpertConsultationPrompt,
  type ExpertConsultationArgs 
} from './expert-consultation.prompt.js';

import { 
  CREATIVE_BRAINSTORM_PROMPT, 
  generateCreativeBrainstormPrompt,
  type CreativeBrainstormArgs 
} from './creative-brainstorm.prompt.js';

// Export individual prompts
export { 
  HUMAN_DECISION_PROMPT, 
  generateHumanDecisionPrompt,
  type HumanDecisionArgs 
};

export { 
  EXPERT_CONSULTATION_PROMPT, 
  generateExpertConsultationPrompt,
  type ExpertConsultationArgs 
};

export { 
  CREATIVE_BRAINSTORM_PROMPT, 
  generateCreativeBrainstormPrompt,
  type CreativeBrainstormArgs 
};

/**
 * Array of all available prompts for easy registration
 */
export const ALL_PROMPTS = [
  HUMAN_DECISION_PROMPT,
  EXPERT_CONSULTATION_PROMPT,
  CREATIVE_BRAINSTORM_PROMPT,
] as const;

/**
 * Map of prompt names to their generator functions
 */
export const PROMPT_GENERATORS = {
  'human-decision': generateHumanDecisionPrompt,
  'expert-consultation': generateExpertConsultationPrompt,
  'creative-brainstorm': generateCreativeBrainstormPrompt,
} as const;

/**
 * Type for all available prompt names
 */
export type PromptName = keyof typeof PROMPT_GENERATORS;