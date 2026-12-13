FROM node:20-alpine

ARG APP_COMMIT=local
ENV APP_COMMIT=${APP_COMMIT}

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node index.js server.js ./
USER node

EXPOSE 3000

CMD ["node", "server.js"]
