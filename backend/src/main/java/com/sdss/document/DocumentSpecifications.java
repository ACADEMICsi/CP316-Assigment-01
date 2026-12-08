package com.sdss.document;

import com.sdss.access.AccessPolicy;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Builds SQL-level JPA Specifications enforcing AccessPolicy and search filters inside the database query
 * (ACCESS.md Rule 4). Includes subquery matching against attached business record links.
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

            // 1. AccessPolicy visibility predicate (default deny; links NEVER grant access)
            List<Predicate> accessBranches = new ArrayList<>();

            if (!scope.readableCollectionIds().isEmpty()) {
                accessBranches.add(root.get("collectionId").in(scope.readableCollectionIds()));
            }

            if (!scope.submitOwnCollectionIds().isEmpty()) {
                List<Predicate> ownConditions = new ArrayList<>();
                if (scope.ownUserId() != null && scope.ownApiClientId() != null) {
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

            if (!scope.sharedDocumentIds().isEmpty()) {
                accessBranches.add(root.get("id").in(scope.sharedDocumentIds()));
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
                Subquery<UUID> linkSub = query.subquery(UUID.class);
                Root<DocumentLink> linkRoot = linkSub.from(DocumentLink.class);
                linkSub.select(linkRoot.get("documentId"))
                        .where(cb.and(
                                cb.equal(linkRoot.get("documentId"), root.get("id")),
                                cb.like(cb.lower(linkRoot.get("recordNumber")), refPattern)
                        ));

                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("externalReference"), "")), refPattern),
                        cb.exists(linkSub)
                ));
            }
            if (queryText != null && !queryText.isBlank()) {
                String pattern = "%" + queryText.trim().toLowerCase(Locale.ROOT) + "%";
                Subquery<UUID> linkSub = query.subquery(UUID.class);
                Root<DocumentLink> linkRoot = linkSub.from(DocumentLink.class);
                linkSub.select(linkRoot.get("documentId"))
                        .where(cb.and(
                                cb.equal(linkRoot.get("documentId"), root.get("id")),
                                cb.or(
                                        cb.like(cb.lower(linkRoot.get("recordNumber")), pattern),
                                        cb.like(cb.lower(linkRoot.get("systemName")), pattern)
                                )
                        ));

                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("originalFileName")), pattern),
                        cb.like(cb.lower(root.get("referenceCode")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("title"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("externalReference"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("extractedText"), "")), pattern),
                        cb.exists(linkSub)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
