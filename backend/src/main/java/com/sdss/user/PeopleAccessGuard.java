package com.sdss.user;

import com.sdss.common.security.JwtPrincipal;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * Grants people-onboarding access to System Administrators and active HR members.
 */
@Component("peopleAccess")
public class PeopleAccessGuard {

    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;

    public PeopleAccessGuard(UserRepository userRepository, DepartmentRepository departmentRepository) {
        this.userRepository = userRepository;
        this.departmentRepository = departmentRepository;
    }

    public boolean canManagePeople(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof JwtPrincipal principal)) {
            return false;
        }
        return userRepository.findById(principal.userId())
                .filter(user -> user.getStatus() == UserStatus.ACTIVE)
                .map(user -> {
                    if (user.getRole() == UserRole.ADMIN) {
                        return true;
                    }
                    if (user.getDepartmentId() == null) {
                        return false;
                    }
                    return departmentRepository.findById(user.getDepartmentId())
                            .map(dept -> "HR".equalsIgnoreCase(dept.getCode()))
                            .orElse(false);
                })
                .orElse(false);
    }
}
