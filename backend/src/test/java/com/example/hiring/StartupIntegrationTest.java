package com.example.hiring;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "spring.datasource.url=jdbc:h2:mem:startup-test;DB_CLOSE_DELAY=-1"
)
class StartupIntegrationTest {
    @Autowired
    private TestRestTemplate client;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Test
    void connectsJpaToTheConfiguredDatabase() {
        try (EntityManager entityManager = entityManagerFactory.createEntityManager()) {
            Number result = (Number) entityManager.createNativeQuery("SELECT 1").getSingleResult();
            assertThat(result.intValue()).isEqualTo(1);
        }
    }

    @Test
    void doesNotProvideASampleApi() {
        // /api/** 는 로그인이 필요하므로 비로그인 요청은 샘플 API 유무와 관계없이 401 이다.
        ResponseEntity<String> response = client.getForEntity("/api/health", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
