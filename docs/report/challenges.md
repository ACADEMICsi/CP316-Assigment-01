# Integration & Compatibility Challenges Log (Assignment 1 — Task 4 iv)

Running log of real technical/integration challenges encountered while integrating the reused and newly developed components, and how each was resolved.

---

## Challenge 1: Silent Port `5432` Collision Between Native Windows PostgreSQL and Docker Desktop (Sprint 0)

- **Components involved:** Document Processing Service (Spring Boot / HikariCP / Flyway) and PostgreSQL `17.12` (`sdss-postgres` Docker container).
- **Symptom:** Running `docker exec -it sdss-postgres psql -U sdss -d sdss` succeeded inside the container, but starting Spring Boot on the host failed with `PSQLException: FATAL: password authentication failed for user "sdss"` (SQL State `28P01`) even though `DB_PASSWORD` matched `infra/.env`.
- **Root cause:** `netstat -ano | findstr :5432` and `Get-Process` revealed two processes bound to port `5432` simultaneously — a pre-installed native Windows `postgres` service (PID `8692`) and Docker Desktop (`com.docker.backend`, PID `8432`). Host connections to `localhost:5432` were routed to the native Windows PostgreSQL instance, which did not have the `sdss` user or database.
- **Resolution:** Parameterized the PostgreSQL host port mapping in `infra/docker-compose.yml` as `"${DB_PORT:-5432}:5432"` and exposed `DB_PORT` in `infra/.env.example` (matching `${DB_PORT:5432}` in `backend/src/main/resources/application.properties`). Developers without a local PostgreSQL service continue using `5432`, while machines with a native PostgreSQL service set `DB_PORT=5433` in their local `.env` and shell environment without altering container internals.
