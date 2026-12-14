FROM node:24-alpine

RUN apk add --no-cache tzdata
ENV TZ=America/Sao_Paulo \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npx next build && chmod +x scripts/docker-entrypoint.sh

ENV NODE_ENV=production
EXPOSE 3000

ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
