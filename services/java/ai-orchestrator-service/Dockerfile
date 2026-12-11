FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN apk add --no-cache maven && mvn -B -DskipTests package

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
COPY --from=build /workspace/target/*.jar app.jar
ENV PORT=8088
EXPOSE 8088
ENTRYPOINT ["java", "-jar", "app.jar"]
