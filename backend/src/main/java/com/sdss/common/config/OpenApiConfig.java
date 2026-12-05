package com.sdss.common.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI sdssOpenApi() {
        String bearerScheme = "bearerAuth";
        String apiKeyScheme = "apiKeyAuth";
        return new OpenAPI()
                .info(new Info()
                        .title("Secure Document Submission System (SDSS) API")
                        .version("2.0.0")
                        .description("REST API for document submission, ClamAV malware scanning, Tika/Tesseract text extraction, collection-based access control, and external developer system onboarding (X-API-Key + optional X-On-Behalf-Of)."))
                .addSecurityItem(new SecurityRequirement().addList(bearerScheme))
                .addSecurityItem(new SecurityRequirement().addList(apiKeyScheme))
                .components(new Components()
                        .addSecuritySchemes(bearerScheme, new SecurityScheme()
                                .name(bearerScheme)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT"))
                        .addSecuritySchemes(apiKeyScheme, new SecurityScheme()
                                .name("X-API-Key")
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .description("Issued once on system activation. Optionally pair with X-On-Behalf-Of: officer@company to narrow access.")));
    }
}
