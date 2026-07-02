import type { AiToolExecutionResult, AiToolHandler } from './tool.types.js';

export interface ClarifyGroup {
  question: string;
  options: string[];
}

/** Flat (legacy) format */
interface ClarifyFlatArgs {
  question: string;
  options: string[];
  allowMultiple?: boolean;
}

/** New multi-group format */
interface ClarifyGroupsArgs {
  groups: ClarifyGroup[];
}

type ClarifyRequirementArguments = ClarifyFlatArgs | ClarifyGroupsArgs;

function isGroupsFormat(args: ClarifyRequirementArguments): args is ClarifyGroupsArgs {
  return 'groups' in args && Array.isArray((args as ClarifyGroupsArgs).groups);
}

export const clarifyRequirementTool: AiToolHandler<ClarifyRequirementArguments> = {
  name: 'clarifyRequirement',
  async execute(args, _context): Promise<AiToolExecutionResult> {
    if (isGroupsFormat(args)) {
      // Multi-group path
      const groups: ClarifyGroup[] = args.groups
        .filter((g) => g.question?.trim() && Array.isArray(g.options) && g.options.length > 0)
        .map((g) => ({
          question: g.question.trim(),
          options: g.options.map((o) => o.trim()).filter(Boolean).slice(0, 5),
        }));

      if (groups.length === 0) {
        return {
          toolName: 'clarifyRequirement',
          status: 'FAILED',
          result: null,
          errorCode: 'NO_VALID_GROUPS',
          errorMessage: 'No valid clarification groups provided.',
          handoffReason: null,
        };
      }

      return {
        toolName: 'clarifyRequirement',
        status: 'SUCCESS',
        result: {
          groups,
          // Derive flat compat fields from first group so existing consumers still work
          question: groups[0].question,
          options: groups[0].options,
          allowMultiple: true,
        },
        errorCode: null,
        errorMessage: null,
        handoffReason: null,
      };
    }

    // Flat (legacy) path
    const flat = args as ClarifyFlatArgs;
    return {
      toolName: 'clarifyRequirement',
      status: 'SUCCESS',
      result: {
        question: flat.question.trim(),
        options: flat.options.map((opt) => opt.trim()).filter(Boolean),
        allowMultiple: !!flat.allowMultiple,
      },
      errorCode: null,
      errorMessage: null,
      handoffReason: null,
    };
  },
};
