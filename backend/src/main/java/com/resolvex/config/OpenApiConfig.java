package com.resolvex.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI resolveXOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("ResolveX API")
                        .version("0.1.0")
                        .description("Smart IT Support Management Platform REST API"));
    }
}
