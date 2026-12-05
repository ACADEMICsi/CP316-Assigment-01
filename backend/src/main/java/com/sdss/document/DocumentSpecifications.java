package com.sdss.document;

import com.sdss.access.AccessPolicy;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Builds SQL-level JPA Specifications enforcing AccessPolicy and search filters inside the database query
 * (ACCESS.md Rule 4).
 */
public final class DocumentSpecifications {

    private DocumentSpecifications() {
    }

    public static Specification<Document> visibleAndMatching(
            AccessPolicy.DocumentReadScope scope,
            UUID collectionIdFilter,
            DocumentStatus statusFilter,
            String externalReferenceFilter,
            String queryText
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // 1. AccessPolicy visibility predicate (default deny)
            List<Predicate> accessBranches = new ArrayList<>();

            if (!scope.readableCollectionIds().isEmpty()) {
                accessBranches.add(root.get("collectionId").in(scope.readableCollectionIds()));
            }

            if (!scope.submitOwnCollectionIds().isEmpty()) {
                List<Predicate> ownConditions = new ArrayList<>();
                if (scope.ownUserId() != null && scope.ownApiClientId() != null) {
                    // API client acting on behalf of a user: must match both
                    ownConditions.add(cb.and(
                            cb.equal(root.get("apiClientId"), scope.ownApiClientId()),
                            cb.or(
                                    cb.equal(root.get("ownerUserId"), scope.ownUserId()),
                                    cb.equal(root.get("submittedOnBehalfOfUserId"), scope.ownUserId())
                            )
                    ));
                } else if (scope.ownUserId() != null) {
                    ownConditions.add(cb.or(
                            cb.equal(root.get("ownerUserId"), scope.ownUserId()),
                            cb.equal(root.get("submittedOnBehalfOfUserId"), scope.ownUserId())
                    ));
                } else if (scope.ownApiClientId() != null) {
                    ownConditions.add(cb.equal(root.get("apiClientId"), scope.ownApiClientId()));
                }

                if (!ownConditions.isEmpty()) {
                    accessBranches.add(cb.and(
                            root.get("collectionId").in(scope.submitOwnCollectionIds()),
                            cb.or(ownConditions.toArray(new Predicate[0]))
                    ));
                }
            }

            if (!scope.subjectViewableCollectionIds().isEmpty() && scope.subjectUserId() != null) {
                accessBranches.add(cb.and(
                        root.get("collectionId").in(scope.subjectViewableCollectionIds()),
                        cb.equal(root.get("subjectUserId"), scope.subjectUserId())
                ));
            }

            if (accessBranches.isEmpty()) {
                return cb.disjunction();
            }
            predicates.add(cb.or(accessBranches.toArray(new Predicate[0])));

            // 2. Optional filters
            if (collectionIdFilter != null) {
                predicates.add(cb.equal(root.get("collectionId"), collectionIdFilter));
            }
            if (statusFilter != null) {
                predicates.add(cb.equal(root.get("status"), statusFilter));
            }
            if (externalReferenceFilter != null && !externalReferenceFilter.isBlank()) {
                String refPattern = "%" + externalReferenceFilter.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(cb.coalesce(root.get("externalReference"), "")), refPattern));
            }
            if (queryText != null && !queryText.isBlank()) {
                String pattern = "%" + queryText.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("originalFileName")), pattern),
                        cb.like(cb.lower(root.get("referenceCode")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("title"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("externalReference"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("extractedText"), "")), pattern)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
