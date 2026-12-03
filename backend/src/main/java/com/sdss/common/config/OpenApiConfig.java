package com.sdss.common.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI sdssOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Secure Document Submission System (SDSS) API")
                        .version("1.0.0")
                        .description("REST API for document submission, malware scanning, text extraction, OCR, and administration."));
    }
}
