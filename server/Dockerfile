# Realtime server image. Build from the REPOSITORY ROOT (it needs ../shared):
#   docker build -f server/Dockerfile -t voxly-realtime .
FROM node:22-slim AS build
WORKDIR /src
RUN npm install -g pnpm@10
COPY server/package.json server/pnpm-lock.yaml server/
RUN cd server && pnpm install --frozen-lockfile
COPY shared shared
COPY server server
RUN cd server && pnpm build

# The bundle (dist/server.cjs) has no runtime dependencies: SQLite is built
# into Node.js (node:sqlite) and `ws` is bundled.
FROM node:22-slim
ENV NODE_ENV=production DATA_DIR=/data PORT=8787 HOST=0.0.0.0
WORKDIR /app
COPY --from=build /src/server/dist/server.cjs ./server.cjs
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "server.cjs"]
