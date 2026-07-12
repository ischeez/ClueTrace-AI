FROM node:20-alpine

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY prisma ./prisma
COPY src ./src
COPY nest-cli.json tsconfig.json tsconfig.build.json prisma.config.ts ./

RUN pnpm exec prisma generate
RUN pnpm run build
RUN pnpm prune --prod

ENV NODE_ENV=production
EXPOSE 3011
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q --spider http://127.0.0.1:3011/health || exit 1
CMD ["node", "dist/main.js"]
