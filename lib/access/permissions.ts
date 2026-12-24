import {
  type ApplicationRevision,
  DISCLOSURE_CATEGORIES,
  type DisclosureCategory,
  type RevocationInvalidation,
  type ScopeRevision,
} from "@/lib/contracts";
import { HorizonApiError } from "./errors";

/**
 * Applications always begin with zero financial categories shared
 * per PROJECT-PLAN.md §6.
 */
export const DEFAULT_GRANTED_CATEGORIES: readonly DisclosureCategory[] =
  Object.freeze([]);

/**
 * Prerequisite dependencies between disclosure categories.
 * `invoice_evidence` requires `customer_detail`.
 */
export const DISCLOSURE_DEPENDENCY_MAP: Readonly<
  Record<DisclosureCategory, readonly DisclosureCategory[]>
> = Object.freeze({
  monthly_sales: [],
  buyer_concentration: [],
  unpaid_bills: [],
  customer_detail: [],
  debt_and_cash: [],
  invoice_evidence: ["customer_detail"],
});

export const REVOCATION_RECALL_NOTICE =
  "Access has been revoked and cached summaries, links, AI answers, and affected decision drafts have been invalidated. Revocation prevents future access but cannot recall information already copied.";

/**
 * Deduplicates and orders categories canonically according to DISCLOSURE_CATEGORIES.
 */
export function normalizeDisclosureCategories(
  categories: readonly DisclosureCategory[],
): DisclosureCategory[] {
  const unique = new Set<DisclosureCategory>(categories);
  return DISCLOSURE_CATEGORIES.filter((category) => unique.has(category));
}

export function getWithheldCategories(
  effectiveCategories: readonly DisclosureCategory[],
): DisclosureCategory[] {
  const grantedSet = new Set<DisclosureCategory>(effectiveCategories);
  return DISCLOSURE_CATEGORIES.filter((category) => !grantedSet.has(category));
}

export function getMissingCategoryDependencies(
  categories: readonly DisclosureCategory[],
): DisclosureCategory[] {
  const present = new Set<DisclosureCategory>(categories);
  const missing = new Set<DisclosureCategory>();

  for (const category of present) {
    for (const prerequisite of DISCLOSURE_DEPENDENCY_MAP[category]) {
      if (!present.has(prerequisite)) {
        missing.add(prerequisite);
      }
    }
  }

  return DISCLOSURE_CATEGORIES.filter((category) => missing.has(category));
}

/**
 * Fail-closed effective category resolver.
 * Even if persisted state ever contained `invoice_evidence` without
 * `customer_detail`, the dependent category is stripped before projection.
 */
export function resolveEffectiveLenderCategories(
  grantedCategories: readonly DisclosureCategory[],
): DisclosureCategory[] {
  const present = new Set<DisclosureCategory>(grantedCategories);
  return DISCLOSURE_CATEGORIES.filter((category) => {
    if (!present.has(category)) {
      return false;
    }
    return DISCLOSURE_DEPENDENCY_MAP[category].every((dep) => present.has(dep));
  });
}

export function hasEffectiveCategoryAccess(
  grantedCategories: readonly DisclosureCategory[],
  requiredCategory: DisclosureCategory,
): boolean {
  const effective = resolveEffectiveLenderCategories(grantedCategories);
  return effective.includes(requiredCategory);
}

export function assertCategoryAccess(
  grantedCategories: readonly DisclosureCategory[],
  requiredCategory: DisclosureCategory,
): void {
  if (!hasEffectiveCategoryAccess(grantedCategories, requiredCategory)) {
    const effective = new Set(
      resolveEffectiveLenderCategories(grantedCategories),
    );
    const missingDeps = DISCLOSURE_DEPENDENCY_MAP[requiredCategory].filter(
      (dep) => !effective.has(dep),
    );
    const missingCategories = normalizeDisclosureCategories([
      ...missingDeps,
      requiredCategory,
    ]);

    throw new HorizonApiError(
      "CATEGORY_NOT_SHARED",
      `Disclosure category '${requiredCategory}' is not currently shared.`,
      {
        details: {
          requiredCategory,
          missingCategories,
        },
      },
    );
  }
}

export function assertScopeRevisionMatch(
  expectedScopeRevision: ScopeRevision,
  currentScopeRevision: ScopeRevision,
): void {
  if (expectedScopeRevision !== currentScopeRevision) {
    throw new HorizonApiError(
      "STALE_REVISION",
      "Permission scope has changed since this view was loaded. Refresh and retry.",
      {
        retryable: true,
        details: {
          expectedScopeRevision,
          currentScopeRevision,
        },
      },
    );
  }
}

export function assertApplicationRevisionMatch(
  expectedApplicationRevision: ApplicationRevision,
  currentApplicationRevision: ApplicationRevision,
): void {
  if (expectedApplicationRevision !== currentApplicationRevision) {
    throw new HorizonApiError(
      "STALE_REVISION",
      "Application state has changed since this view was loaded. Refresh and retry.",
      {
        retryable: true,
        details: {
          expectedApplicationRevision,
          currentApplicationRevision,
        },
      },
    );
  }
}

export interface PermissionUpdatePlanInput {
  readonly currentCategories: readonly DisclosureCategory[];
  readonly currentScopeRevision: ScopeRevision;
  readonly expectedScopeRevision: ScopeRevision;
  readonly proposedCategories: readonly DisclosureCategory[];
  readonly cascadeDependentRemovals?: boolean;
}

export interface PermissionUpdatePlan {
  readonly effectiveCategories: DisclosureCategory[];
  readonly addedCategories: DisclosureCategory[];
  readonly revokedCategories: DisclosureCategory[];
  readonly cascadedRemovals: DisclosureCategory[];
  readonly changed: boolean;
  readonly nextScopeRevision: ScopeRevision;
  readonly invalidation: RevocationInvalidation | null;
}

/**
 * Evaluates a proposed disclosure package against current grants, enforcing:
 * - Optimistic concurrency (`expectedScopeRevision === currentScopeRevision`)
 * - Category dependencies (`invoice_evidence` requires `customer_detail`)
 * - Cascading revocation when a prerequisite (`customer_detail`) is unchecked
 * - Explicit invalidation directives when any previously granted category is revoked
 */
export function planPermissionUpdate(
  input: PermissionUpdatePlanInput,
): PermissionUpdatePlan {
  assertScopeRevisionMatch(
    input.expectedScopeRevision,
    input.currentScopeRevision,
  );

  const currentEffective = resolveEffectiveLenderCategories(
    input.currentCategories,
  );
  const currentSet = new Set<DisclosureCategory>(currentEffective);
  const proposedSet = new Set<DisclosureCategory>(
    normalizeDisclosureCategories(input.proposedCategories),
  );
  const cascadeDependentRemovals = input.cascadeDependentRemovals ?? true;

  const cascadedRemovals: DisclosureCategory[] = [];

  for (const category of [...proposedSet]) {
    const prerequisites = DISCLOSURE_DEPENDENCY_MAP[category];
    const missingPrereqs = prerequisites.filter((dep) => !proposedSet.has(dep));
    if (missingPrereqs.length === 0) {
      continue;
    }

    const wasPreviouslyGranted = currentSet.has(category);
    const prereqWasRevoked = missingPrereqs.every((dep) => currentSet.has(dep));

    if (
      cascadeDependentRemovals &&
      wasPreviouslyGranted &&
      prereqWasRevoked
    ) {
      proposedSet.delete(category);
      cascadedRemovals.push(category);
    } else {
      throw new HorizonApiError(
        "DEPENDENCY_VIOLATION",
        `Category '${category}' requires ${missingPrereqs.join(", ")} to be shared.`,
        {
          details: {
            requiredCategory: missingPrereqs[0],
            missingCategories: missingPrereqs,
          },
        },
      );
    }
  }

  const effectiveCategories = normalizeDisclosureCategories([...proposedSet]);
  const effectiveSet = new Set<DisclosureCategory>(effectiveCategories);

  const addedCategories = effectiveCategories.filter(
    (category) => !currentSet.has(category),
  );
  const revokedCategories = currentEffective.filter(
    (category) => !effectiveSet.has(category),
  );
  const normalizedCascaded = normalizeDisclosureCategories(cascadedRemovals);

  const changed =
    addedCategories.length > 0 || revokedCategories.length > 0;
  const nextScopeRevision = changed
    ? input.currentScopeRevision + 1
    : input.currentScopeRevision;

  const invalidation: RevocationInvalidation | null =
    revokedCategories.length > 0
      ? {
          invalidateCachedAnswers: true,
          invalidateEvidenceLinks: true,
          invalidateSummaries: true,
          flagDecisionDraftsForReview: true,
          revokedCategories,
          cascadedRemovals: normalizedCascaded,
          revocationNotice: REVOCATION_RECALL_NOTICE,
        }
      : null;

  return {
    effectiveCategories,
    addedCategories,
    revokedCategories,
    cascadedRemovals: normalizedCascaded,
    changed,
    nextScopeRevision,
    invalidation,
  };
}
