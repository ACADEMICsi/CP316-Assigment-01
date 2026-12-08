package com.sdss.user;

import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import com.sdss.common.security.JwtPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@PreAuthorize("@peopleAccess.canManagePeople(authentication)")
public class UserController {

    private final UserAdminService userAdminService;

    public UserController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping("/directory")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<AuthDtos.ColleagueSummary>> directory(Authentication authentication) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isUser() || caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only internal staff accounts can browse the colleague directory");
        }
        return ResponseEntity.ok(userAdminService.listScopedColleagues(caller.userId()));
    }

    @GetMapping("/resolve")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<AuthDtos.ColleagueSummary> resolveByEmail(
            @RequestParam("email") String email,
            Authentication authentication
    ) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isUser() || caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only internal staff accounts can resolve colleagues by email");
        }
        return ResponseEntity.ok(userAdminService.resolveColleagueByEmail(email, caller.userId()));
    }

    @GetMapping
    public ResponseEntity<List<AuthDtos.UserSummary>> list() {
        return ResponseEntity.ok(userAdminService.listUsers());
    }

    @PostMapping
    public ResponseEntity<AuthDtos.ActionLinkResponse> invite(
            @Valid @RequestBody AuthDtos.InviteUserRequest request,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(userAdminService.inviteUser(request, actor.role(), actor.email()));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<AuthDtos.UserSummary> update(
            @PathVariable UUID id,
            @Valid @RequestBody AuthDtos.UpdateUserRequest request,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return ResponseEntity.ok(userAdminService.updateUser(id, request, actor.userId(), actor.role(), actor.email()));
    }

    @PostMapping("/{id}/reset-link")
    public ResponseEntity<AuthDtos.ActionLinkResponse> createResetLink(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return ResponseEntity.ok(userAdminService.createResetLink(id, actor.role(), actor.email()));
    }
}
