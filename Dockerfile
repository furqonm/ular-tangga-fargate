# From the public ECR: Docker Hub refuses CodeBuild after too many downloads
FROM public.ecr.aws/docker/library/node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM public.ecr.aws/docker/library/node:24-alpine
# The game needs Node only: without npm and yarn there is less to attack and less for Trivy to find
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn*
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server/server.mjs ./server/server.mjs
COPY release.json package.json ./
ARG APP_COMMIT=dev
ENV NODE_ENV=production PORT=8080 APP_COMMIT=$APP_COMMIT
USER node
EXPOSE 8080
CMD ["node", "server/server.mjs"]
