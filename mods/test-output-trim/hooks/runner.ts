// The program being run, anchored: a command that only mentions a runner (grep jest, cat jest.config.js) is not a run.
const RUNNER =
  /^(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test(?:[:.-][\w:.-]*)?|t)|jest|vitest|mocha|pytest|py\.test|tox|nose2|phpunit|rspec|ctest|(?:rake|mix|dotnet|swift|deno)\s+test|mvn\s+(?:-\S+\s+)*test|gradlew?\s+(?:\S+\s+)*test|go\s+test|cargo\s+(?:nextest\s+run|test)|python3?\s+-m\s+(?:pytest|unittest)|xcodebuild\b.*\stest)(?![\w.-])/

// Words that run another program, removed to reach the one that matters.
const WRAPPERS = [
  /^[A-Za-z_]\w*=\S*\s+/,
  /^(?:env|time|nice|sudo)\s+(?:-\S+\s+)*/,
  /^(?:exec|command|then|do)\s+/,
  /^timeout\s+(?:-\S+\s+)*\S+\s+/,
  /^(?:npx|bunx)\s+(?:-\S+\s+)*/,
  /^(?:bundle|poetry|uv|pipenv|pnpm)\s+(?:exec|run)\s+(?=(?:jest|vitest|mocha|pytest|rspec|rake|python3?\s+-m)\b)/,
  /^(?:yarn|pnpm)\s+(?=(?:jest|vitest|mocha)\b)/,
]

const program = (step: string): string => {
  let s = step.trim()
  for (let changed = true; changed; ) {
    changed = false
    for (const w of WRAPPERS) {
      const cut = s.replace(w, '')
      if (cut !== s) {
        s = cut
        changed = true
      }
    }
  }
  // ./gradlew and node_modules/.bin/jest are named by their last path part.
  return s.replace(/^\S*\//, '')
}

export function isTestRun(command: string, extra: RegExp | null = null): boolean {
  if (extra?.test(command)) return true
  // Quoted text is an argument, never a program.
  const bare = command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, 'Q')
  return bare.split(/&&|\|\||;|\||\n|\(|\)/).some(step => RUNNER.test(program(step)))
}
