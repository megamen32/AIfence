/* Serve the existing "pg_isready -U ..." Docker healthcheck on this stand.
 * Postgres is PID 1 and may adopt this process if Docker kills the shell.
 * Exit 0 (ready) or 1 (unavailable), both safe for a reaped backend.
 * All other invocations go to the original Debian pg_isready entry point.
 */
#include <libpq-fe.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static int docker_probe(int argc, char **argv)
{
    if (argc != 3 || strcmp(argv[1], "-U") != 0)
        return 0;
    pid_t parent = getppid();
    if (parent == 1)
        return 1;
    char path[64], args[512];
    snprintf(path, sizeof(path), "/proc/%ld/cmdline", (long)parent);
    FILE *file = fopen(path, "rb");
    if (!file)
        return getppid() == 1;
    size_t n = fread(args, 1, sizeof(args) - 1, file);
    fclose(file);
    args[n] = 0;
    const char *end = args + n;
    const char *flag = args + strlen(args) + 1;
    if (flag >= end || strcmp(flag, "-c") != 0)
        return getppid() == 1;
    const char *command = flag + 3;
    return command < end && strncmp(command, "pg_isready -U ", 14) == 0;
}

int main(int argc, char **argv)
{
    if (!docker_probe(argc, argv)) {
        execv("/usr/bin/pg_isready", argv);
        perror("pg_isready");
        return 1;
    }
    const char *keys[] = {"user", "connect_timeout", NULL};
    const char *values[] = {argv[2], "1", NULL};
    PGPing status = PQpingParams(keys, values, 0);
    puts(status == PQPING_OK ? "accepting connections" : "not accepting connections");
    return status == PQPING_OK ? 0 : 1;
}
