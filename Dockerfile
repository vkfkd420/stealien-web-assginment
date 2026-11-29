FROM node:24.13.1-bookworm-slim AS frontend-build
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci
COPY frontend/ ./
# mock 모드 소스가 ../dataset 을 참조하므로 빌드 시 함께 둔다 (real 빌드 결과물에는 포함되지 않음)
COPY dataset/ /dataset/
RUN npm run build

FROM eclipse-temurin:17-jdk-jammy AS backend-build
WORKDIR /backend
COPY backend/gradlew backend/settings.gradle backend/build.gradle backend/gradle.properties ./
COPY backend/gradle ./gradle
COPY backend/src ./src
COPY --from=frontend-build /frontend/dist ./src/main/resources/static
# 통합 테스트가 ../dataset/events.jsonl 을 시드로 사용한다
COPY dataset/ /dataset/
RUN sh ./gradlew --no-daemon build

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
RUN mkdir /app/data && chown -R 10001:10001 /app
COPY --from=backend-build --chown=10001:10001 /backend/build/libs/web-hiring-starter-0.0.1.jar /app/app.jar
COPY --chown=10001:10001 dataset/events.jsonl /app/dataset/events.jsonl
ENV DATASET_PATH=/app/dataset/events.jsonl
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
