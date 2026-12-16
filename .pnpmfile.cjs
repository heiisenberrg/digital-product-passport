/**
 * pnpm reads this file on every install, before it resolves dependencies.
 *
 * pnpm links an optional peer whenever the workspace has it, even in a --prod
 * install. Two packages name tools as optional peers that the API never loads
 * when it runs, and the workspace has them as dev dependencies:
 *
 * - @prisma/client: the Prisma CLI and TypeScript, for its older generator.
 *   The API's client comes from the `prisma-client` generator, which needs
 *   neither. The CLI stays a dev dependency of apps/api, for migrations.
 * - @nestjs/swagger: TypeScript, for its compiler plugin, which the API's
 *   build doesn't use.
 *
 * Without this, the API image would carry the CLI, Prisma Studio, TypeScript
 * and what they use: about 230 MB.
 */
const UNUSED_PEERS = {
  '@prisma/client': ['prisma', 'typescript'],
  '@nestjs/swagger': ['typescript'],
};

module.exports = {
  hooks: {
    readPackage(pkg) {
      for (const peer of UNUSED_PEERS[pkg.name] ?? []) {
        delete pkg.peerDependencies?.[peer];
        delete pkg.peerDependenciesMeta?.[peer];
      }
      return pkg;
    },
  },
};
