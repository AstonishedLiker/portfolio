# ---- Build stage: compile the Hugo site ----
FROM debian:bookworm-slim AS build

ARG HUGO_VERSION=0.155.3
ARG BASE_URL=https://hexaliker.fr/
ARG COUNTER_ENDPOINT=""
ARG STATS_URL="/stats"

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates tar \
    && rm -rf /var/lib/apt/lists/*

RUN curl -sLJO "https://github.com/gohugoio/hugo/releases/download/v${HUGO_VERSION}/hugo_extended_${HUGO_VERSION}_linux-amd64.tar.gz" \
    && tar -xf "hugo_extended_${HUGO_VERSION}_linux-amd64.tar.gz" -C /usr/local/bin hugo \
    && rm "hugo_extended_${HUGO_VERSION}_linux-amd64.tar.gz"

WORKDIR /src
COPY . .

# Enable the view counter. COUNTER_ENDPOINT empty = same-origin (nginx proxy);
# set to an absolute URL = separately-hosted backend (CORS).
RUN HUGO_PARAMS_ENABLECOUNTER=true \
    HUGO_PARAMS_COUNTERENDPOINT="${COUNTER_ENDPOINT}" \
    HUGO_PARAMS_STATSURL="${STATS_URL}" \
    hugo --gc --minify --baseURL "${BASE_URL}"

# ---- Runtime stage: serve via nginx ----
FROM nginx:alpine

COPY --from=build /src/public /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
