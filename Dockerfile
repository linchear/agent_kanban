# Backend image: runs the pre-built Spring Boot jar (built with `mvn package`
# before deploying, so no Maven toolchain is needed inside Docker).
FROM eclipse-temurin:25-jre-noble

WORKDIR /app

COPY target/agent-kanban-*.jar app.jar

# H2 database files live here; mount a volume to keep board data across restarts
VOLUME /app/data

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]