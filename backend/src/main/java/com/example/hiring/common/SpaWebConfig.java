package com.example.hiring.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;

/**
 * FE 빌드 결과(static)를 서비스하고, 클라이언트 라우트(/dashboard 등)는 index.html로 돌려준다.
 * /api/** 는 SPA로 넘기지 않아 존재하지 않는 API는 404가 된다.
 */
@Configuration
public class SpaWebConfig implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
            .addResourceLocations("classpath:/static/")
            .resourceChain(true)
            .addResolver(new PathResourceResolver() {
                @Override
                protected Resource getResource(String resourcePath, Resource location) throws IOException {
                    Resource requested = location.createRelative(resourcePath);
                    if (requested.exists() && requested.isReadable()) {
                        return requested;
                    }
                    if (resourcePath.startsWith("api/") || resourcePath.contains(".")) {
                        return null;
                    }
                    Resource index = location.createRelative("index.html");
                    return index.exists() ? index : null;
                }
            });
    }
}
