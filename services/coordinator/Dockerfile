FROM oven/bun:1.4.4-debian AS cre-cli
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) checksum=606ff85ab3d7c3c44f5920dbac3241c39689596a92ba3e2d57f3cb6b99a3fed5 ;; \
      arm64) checksum=b65e5bf99c4fb9455746817a13ab3fc7728dde35f7b9f6c82e4c1121c7b56e36 ;; \
      *) printf '%s\n' 'Unsupported CRE CLI architecture' >&2; exit 1 ;; \
    esac; \
    archive="cre_linux_$(dpkg --print-architecture)_ldd2-35.tar.gz"; \
    curl -fsSL "https://github.com/smartcontractkit/cre-cli/releases/download/v1.40.0/$archive" -o "/tmp/$archive"; \
    cd /tmp; \
    printf '%s  %s\n' "$checksum" "$archive" | sha256sum -c -; \
    tar -xzf "$archive"; \
    install -m 0755 "cre_v1.40.0_linux_$(dpkg --print-architecture)" /usr/local/bin/cre

FROM oven/bun:1.4.4-debian
COPY --from=cre-cli /usr/local/bin/cre /usr/local/bin/cre
COPY --from=cre-cli /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
ENV HOST=0.0.0.0 CRE_BIN=/usr/local/bin/cre

WORKDIR /app
COPY cre/package.json cre/bun.lock ./cre/
COPY services/coordinator/package.json services/coordinator/bun.lock ./services/coordinator/
COPY services/seller/package.json services/seller/bun.lock ./services/seller/
COPY services/contract-agent/package.json services/contract-agent/bun.lock ./services/contract-agent/
COPY services/0g-agent/package.json services/0g-agent/bun.lock ./services/0g-agent/
RUN for dir in cre services/coordinator services/seller services/contract-agent services/0g-agent; do \
      (cd "$dir" && bun install --frozen-lockfile) || exit 1; \
    done

COPY cre/ ./cre/
COPY services/ ./services/
WORKDIR /app/services/coordinator
RUN cre version
CMD ["sh", "-ec", "\"$CRE_BIN\" version && exec bun run start"]
