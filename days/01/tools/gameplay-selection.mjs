const suites = ['verify', 'verify-arcade', 'verify-progression'];
const testPaths = new Map(suites.map(suite => [`tools/${suite}.mjs`, [suite]]));
testPaths.set('tools/drive-test.mjs', ['verify', 'verify-arcade']);
const isDocsOrArt = path => /\.md$/i.test(path) ||
  /^(?:art|assets|docs)\/.*\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i.test(path);

export function gameplayPlan(paths, { runs = 1, repeatChanged = false } = {}) {
  const touched = new Set(paths?.flatMap(path => testPaths.get(path) ?? []));
  const all = !paths || paths.some(path => !isDocsOrArt(path) && !testPaths.has(path));
  return suites.filter(suite => all || touched.has(suite)).map(suite => ({
    suite, runs: repeatChanged && touched.has(suite) ? 5 : runs
  }));
}
