import { expect, test } from 'claude-code/testing'

import { isTestRun } from './hooks/runner.ts'

test('commands that run tests are recognised', async () => {
  for (const c of ['npm test', 'npm run test:unit', 'cd app && pytest -q', 'CI=1 npx jest', './gradlew clean test', 'timeout 60 go test ./...', 'cargo test 2>&1 | tail -50', 'bundle exec rspec', 'python3 -m pytest', 'npm run test-unit', 'yarn test-ci', 'npm run test.e2e', 'poetry run python -m pytest', 'uv run python -m pytest', 'pnpm vitest', 'sudo -E pytest']) {
    expect(isTestRun(c)).toBe(true)
  }
})

test('commands that only mention a runner are left alone', async () => {
  for (const c of ['grep -rn jest src', 'cat jest.config.js', 'ls node_modules/vitest', 'echo "a && npm test"', 'git commit -m "fix pytest"', 'pip install pytest']) {
    expect(isTestRun(c)).toBe(false)
  }
})
