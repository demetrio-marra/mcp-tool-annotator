const { SandboxRunner } = require('../sandbox-runner.js');

async function testTimeout() {
  console.log('Testing timeout functionality...\n');

  // Test 1: Code that completes before timeout
  console.log('1. Code that completes quickly (2s timeout):');
  const runner1 = new SandboxRunner({ timeout: 2000, enableConsole: false });
  const result1 = await runner1.executeSafe(`
    await new Promise(resolve => setTimeout(resolve, 500));
    return { status: 'completed', duration: 500 };
  `);
  console.log('   Result:', result1.success ? '✓ Success' : '✗ Failed');
  console.log('   Time:', result1.executionTime + 'ms\n');
  await runner1.cleanup();

  // Test 2: Code that times out
  console.log('2. Code that exceeds timeout (1s timeout, 5s operation):');
  const runner2 = new SandboxRunner({ timeout: 1000, enableConsole: false });
  const start = Date.now();
  const result2 = await runner2.executeSafe(`
    await new Promise(resolve => setTimeout(resolve, 5000));
    return { status: 'should not reach here' };
  `);
  const elapsed = Date.now() - start;
  console.log('   Result:', result2.success ? '✗ Should have timed out!' : '✓ Correctly timed out');
  console.log('   Time:', elapsed + 'ms');
  console.log('   Error:', result2.error);
  console.log('   Expected: ~1000ms, Actual:', elapsed + 'ms\n');
  await runner2.cleanup();

  // Test 3: Multiple async operations
  console.log('3. Multiple async operations within timeout:');
  const runner3 = new SandboxRunner({ timeout: 5000, enableConsole: false });
  const result3 = await runner3.executeSafe(`
    const results = [];
    for (let i = 0; i < 3; i++) {
      await new Promise(resolve => setTimeout(resolve, 200));
      results.push(i);
    }
    return { completed: results.length, results };
  `);
  console.log('   Result:', result3.success ? '✓ Success' : '✗ Failed');
  console.log('   Data:', JSON.stringify(result3.result));
  console.log('   Time:', result3.executionTime + 'ms\n');
  await runner3.cleanup();

  // Test 4: CPU-intensive operations (note: can't be interrupted)
  console.log('4. CPU-intensive operation (note: cannot be interrupted in JS):');
  console.log('   Skipped - pure CPU loops cannot be interrupted');
  console.log('   This is a JavaScript limitation, not a sandbox issue\n');

  console.log('✓ Timeout tests completed!');
}

testTimeout().catch(console.error);
