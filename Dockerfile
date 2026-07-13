FROM node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN mkdir -p data && npm run build
RUN npm prune --production

FROM node:22-alpine

WORKDIR /app
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./

VOLUME /app/data
EXPOSE 3000
ENV NODE_ENV=production
# Allow large photo uploads (several 50MB images per request)
ENV BODY_SIZE_LIMIT=256M
CMD ["node", "build"]
