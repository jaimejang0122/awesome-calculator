FROM node:26-alpine

ARG APP_COMMIT=local
ENV APP_COMMIT=${APP_COMMIT}

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node index.js server.js ./
COPY --chown=node:node config/flags.json ./config/flags.json
COPY --chown=node:node flags/ ./flags/
COPY --chown=node:node todo/ ./todo/
USER node

EXPOSE 3000

CMD ["node", "server.js"]
